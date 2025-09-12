import { serve } from "https://deno.land/std@0.224.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.53.1'
import { Resend } from 'npm:resend@2.0.0'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface SendNDARequest {
  ndaId: string;
}

// Rate limiting configuration
interface RateLimitStore {
  [key: string]: {
    count: number;
    resetTime: number;
  };
}

const rateLimitStore: RateLimitStore = {};

interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
}

interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetTime: number;
}

function rateLimit(identifier: string, config: RateLimitConfig): RateLimitResult {
  const now = Date.now();
  const key = identifier;
  
  // Clean up expired entries
  for (const storeKey in rateLimitStore) {
    if (rateLimitStore[storeKey].resetTime < now) {
      delete rateLimitStore[storeKey];
    }
  }
  
  let entry = rateLimitStore[key];
  
  if (!entry || entry.resetTime < now) {
    entry = {
      count: 0,
      resetTime: now + config.windowMs
    };
    rateLimitStore[key] = entry;
  }
  
  if (entry.count >= config.maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      resetTime: entry.resetTime
    };
  }
  
  entry.count++;
  
  return {
    allowed: true,
    remaining: config.maxRequests - entry.count,
    resetTime: entry.resetTime
  };
}

function getClientIdentifier(req: Request): string {
  const ip = req.headers.get('x-forwarded-for') || 
            req.headers.get('x-real-ip') || 
            'unknown';
  
  return ip.split(',')[0].trim();
}

// Security validation functions
interface ValidationResult {
  isValid: boolean;
  errors: string[];
}

function validateRequestPayload(payload: any, requiredFields: string[] = []): ValidationResult {
  const errors: string[] = [];
  
  if (!payload || typeof payload !== 'object') {
    errors.push('Invalid payload format');
    return { isValid: false, errors };
  }
  
  for (const field of requiredFields) {
    if (!(field in payload) || payload[field] === undefined || payload[field] === null) {
      errors.push(`Missing required field: ${field}`);
    }
  }
  
  const payloadSize = JSON.stringify(payload).length;
  if (payloadSize > 1000000) { // 1MB limit
    errors.push('Payload too large');
  }
  
  return {
    isValid: errors.length === 0,
    errors
  };
}

function validateUUID(uuid: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(uuid);
}

async function logSecurityEvent(supabase: any, eventType: string, details: any, req: Request) {
  try {
    if (supabase) {
      await supabase
        .from('security_audit_log')
        .insert({
          event_type: eventType,
          resource_type: 'api',
          details: {
            ...details,
            user_agent: req.headers.get('user-agent'),
            timestamp: new Date().toISOString()
          }
        });
    }
  } catch (error) {
    console.error('Failed to log security event:', error);
  }
}

const resend = new Resend(Deno.env.get('RESEND_API_KEY'))

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  // Rate limiting
  const clientId = getClientIdentifier(req);
  const rateLimitResult = rateLimit(clientId, { windowMs: 60 * 1000, maxRequests: 2 }); // 2 emails per minute
  
  if (!rateLimitResult.allowed) {
    await logSecurityEvent(null, 'rate_limit_exceeded', { 
      endpoint: 'send-nda',
      ip: clientId,
      resetTime: rateLimitResult.resetTime 
    }, req);
    
    return new Response(
      JSON.stringify({ error: 'Rate limit exceeded' }),
      { 
        status: 429,
        headers: { 
          ...corsHeaders, 
          'Content-Type': 'application/json',
          'Retry-After': String(Math.ceil((rateLimitResult.resetTime - Date.now()) / 1000))
        } 
      }
    );
  }

  try {
    console.log('Starting send-nda function...');
    
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: {
          headers: { Authorization: req.headers.get('Authorization')! },
        },
      }
    )

    console.log('Supabase client created, parsing request body...');
    const rawBody = await req.json().catch(() => ({}));
    
    // Validate request payload
    const validation = validateRequestPayload(rawBody, ['ndaId']);
    if (!validation.isValid) {
      return new Response(
        JSON.stringify({ error: 'Invalid request', details: validation.errors }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    const { ndaId } = rawBody;
    
    // Validate UUID format
    if (!validateUUID(ndaId)) {
      return new Response(
        JSON.stringify({ error: 'Invalid NDA ID format' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    console.log('NDA ID received:', ndaId);

    // Get NDA details
    console.log('Fetching NDA details from database...');
    const { data: nda, error: ndaError } = await supabaseClient
      .from('ndas')
      .select(`
        *,
        profiles!rep_id(full_name, company_name)
      `)
      .eq('id', ndaId)
      .single();

    console.log('NDA fetch result:', { nda: !!nda, error: ndaError });

    if (ndaError || !nda) {
      console.error('NDA not found error:', ndaError);
      throw new Error('NDA not found');
    }

    // Generate secure access token for customer portal
    console.log('Generating access token...');
    const { data: tokenData, error: tokenError } = await supabaseClient
      .rpc('generate_nda_access_token', {
        nda_uuid: ndaId,
        expiry_hours: 168 // 7 days
      });

    if (tokenError) {
      console.error('Error generating access token:', tokenError);
      throw new Error('Failed to generate secure access token');
    }
    console.log('Access token result:', { tokenData, tokenError });

    // Generate secure download URL with token
    const downloadUrl = `${Deno.env.get('SUPABASE_URL')}/functions/v1/download-nda?nda_id=${ndaId}&token=${tokenData}`;
    
    console.log('Generated secure download URL:', downloadUrl);

    // Send email notification to client
    console.log('Sending email notification to client...');
    const customerPortalUrl = tokenData 
      ? `https://xckbpzgkkbjoutgvtpjr.lovableproject.com/secure-portal?token=${tokenData}`
      : downloadUrl;

    try {
      const emailResponse = await resend.emails.send({
        from: `${nda.profiles?.company_name || 'Legal Team'} <noreply@pivotcloud.net>`,
        to: [nda.client_email],
        subject: `NDA Ready for Review - ${nda.client_company || nda.client_name}`,
        html: `
          <!DOCTYPE html>
          <html>
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>NDA Ready for Review</title>
          </head>
          <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
              <h1 style="color: white; margin: 0; font-size: 28px;">Non-Disclosure Agreement</h1>
              <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0 0; font-size: 16px;">Ready for Your Review</p>
            </div>
            
            <div style="background: white; padding: 30px; border: 1px solid #e1e5e9; border-radius: 0 0 10px 10px;">
              <p style="font-size: 18px; margin-bottom: 20px;">Dear ${nda.client_name},</p>
              
              <p>Your Non-Disclosure Agreement is ready for review and signature. This document has been prepared by <strong>${nda.profiles?.full_name || 'our legal team'}</strong> from <strong>${nda.profiles?.company_name || 'our organization'}</strong>.</p>
              
              <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 25px 0;">
                <h3 style="margin: 0 0 15px 0; color: #495057;">Document Details:</h3>
                <ul style="margin: 0; padding-left: 20px;">
                  <li><strong>Client:</strong> ${nda.client_company || nda.client_name}</li>
                  <li><strong>Document ID:</strong> ${ndaId}</li>
                  <li><strong>Created:</strong> ${new Date(nda.created_at).toLocaleDateString()}</li>
                </ul>
              </div>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="${customerPortalUrl}" 
                   style="display: inline-block; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); 
                          color: white; padding: 15px 30px; text-decoration: none; border-radius: 25px; 
                          font-weight: bold; font-size: 16px; box-shadow: 0 4px 15px rgba(102, 126, 234, 0.4);">
                  📄 Review & Download NDA
                </a>
              </div>
              
              <div style="background: #e3f2fd; border-left: 4px solid #2196f3; padding: 15px; margin: 25px 0;">
                <p style="margin: 0; font-size: 14px; color: #1565c0;">
                  <strong>🔒 Secure Access:</strong> This link provides secure access to your NDA document. 
                  ${tokenData ? 'The link will expire in 7 days for security purposes.' : ''}
                </p>
              </div>
              
              <p style="margin-top: 25px;">Please review the document carefully. If you have any questions or concerns, don't hesitate to reach out to us.</p>
              
              <p style="margin-bottom: 5px;">Best regards,</p>
              <p style="margin: 0; font-weight: bold;">${nda.profiles?.full_name || 'Legal Team'}</p>
              <p style="margin: 0; color: #666;">${nda.profiles?.company_name || 'Our Organization'}</p>
            </div>
            
            <div style="text-align: center; padding: 20px; color: #666; font-size: 12px;">
              <p>This is an automated message. Please do not reply to this email.</p>
              <p>If you did not expect this document, please contact us immediately.</p>
            </div>
          </body>
          </html>
        `,
      });

      console.log('Email sent successfully:', emailResponse);
    } catch (emailError) {
      console.error('Failed to send email:', emailError);
      // Don't fail the whole operation if email fails
    }

    // Update NDA status to sent with download URL
    const { error: updateError } = await supabaseClient
      .from('ndas')
      .update({
        esign_url: downloadUrl,
        esign_status: 'sent',
        status: 'sent',
        updated_at: new Date().toISOString()
      })
      .eq('id', ndaId);

    if (updateError) {
      throw new Error('Failed to update NDA');
    }

    // Log the send event for security audit
    await supabaseClient
      .from('security_audit_log')
      .insert({
        event_type: 'nda_sent',
        resource_type: 'nda',
        resource_id: ndaId,
        details: {
          download_url: downloadUrl,
          access_token_generated: !!tokenData,
          email_sent: true
        }
      });

    console.log(`NDA ${ndaId} sent with download URL:`, downloadUrl);

    return new Response(
      JSON.stringify({ 
        success: true, 
        signingUrl: downloadUrl,
        requestId: ndaId,
        customerPortalToken: tokenData
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );

  } catch (error) {
    console.error('Error sending NDA:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});

async function generatePDFContent(htmlContent: string): Promise<string> {
  // Convert HTML to plain text for now
  let textContent = htmlContent
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\n\s*\n/g, '\n\n')
    .trim();

  // For now, return the text content as base64
  // In production, use a proper HTML to PDF converter like puppeteer
  const encoder = new TextEncoder();
  const data = encoder.encode(textContent);
  return btoa(String.fromCharCode(...data));
}