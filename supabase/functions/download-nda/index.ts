import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.53.1";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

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
function validateUUID(uuid: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(uuid);
}

function sanitizeFilename(filename: string): string {
  return filename.replace(/[^\w\s\-_.]/g, '').replace(/\s+/g, '_').substring(0, 100);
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

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  // Rate limiting
  const clientId = getClientIdentifier(req);
  const rateLimitResult = rateLimit(clientId, { windowMs: 5 * 60 * 1000, maxRequests: 10 }); // 10 requests per 5 minutes
  
  if (!rateLimitResult.allowed) {
    await logSecurityEvent(null, 'rate_limit_exceeded', { 
      endpoint: 'download-nda',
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
    const url = new URL(req.url);
    const ndaId = url.searchParams.get('nda_id');
    const token = url.searchParams.get('token');
    const inline = url.searchParams.get('inline') === 'true';
    const format = url.searchParams.get('format') || 'html';

    // Validate inputs
    if (!ndaId || !validateUUID(ndaId)) {
      return new Response(
        JSON.stringify({ error: 'Invalid NDA ID' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: {
          headers: { 
            Authorization: req.headers.get('Authorization') || '',
          },
        },
      }
    );

    let nda;

    if (token) {
      // Secure token-based access
      console.log('Using token-based access for NDA:', ndaId);
      
      // Validate the access token
      const { data: tokenData, error: tokenError } = await supabaseClient
        .from('nda_access_tokens')
        .select('*')
        .eq('token', token)
        .eq('nda_id', ndaId)
        .gt('expires_at', new Date().toISOString())
        .maybeSingle();

      if (tokenError || !tokenData) {
        console.error('Invalid or expired token:', { tokenError, hasToken: !!tokenData });
        throw new Error('Invalid or expired access token');
      }

      // Update access tracking
      await supabaseClient
        .from('nda_access_tokens')
        .update({ 
          accessed_at: new Date().toISOString(),
          access_count: (tokenData.access_count || 0) + 1
        })
        .eq('id', tokenData.id);

      // Get NDA details using service role (since token is validated)
      const supabaseServiceClient = createClient(
        Deno.env.get('SUPABASE_URL') ?? '',
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
      );

      const { data: ndaData, error: ndaError } = await supabaseServiceClient
        .from('ndas')
        .select(`
          *,
          profiles!rep_id(full_name, company_name)
        `)
        .eq('id', ndaId)
        .maybeSingle();

      if (ndaError || !ndaData) {
        console.error('NDA not found:', { ndaError, hasNda: !!ndaData });
        throw new Error('NDA not found');
      }

      nda = ndaData;
    } else {
      // Direct access - user must be authenticated and authorized
      console.log('Using direct authenticated access for NDA:', ndaId);
      
      // First, verify the user has access to this NDA using regular client
      const { data: userCheck } = await supabaseClient
        .from('ndas')
        .select('id')
        .eq('id', ndaId)
        .maybeSingle();

      if (!userCheck) {
        console.error('User does not have access to NDA:', ndaId);
        throw new Error('NDA not found or access denied');
      }

      // If user has access, get full NDA data using service role
      const supabaseServiceClient = createClient(
        Deno.env.get('SUPABASE_URL') ?? '',
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
      );

      const { data: ndaData, error: ndaError } = await supabaseServiceClient
        .from('ndas')
        .select(`
          *,
          profiles!rep_id(full_name, company_name)
        `)
        .eq('id', ndaId)
        .maybeSingle();

      if (ndaError) {
        console.error('Database error:', ndaError);
        throw new Error(`Database error: ${ndaError.message}`);
      }

      if (!ndaData) {
        console.error('NDA not found for ID:', ndaId);
        throw new Error('NDA not found');
      }

      nda = ndaData;
    }

    console.log('Download NDA query result:', { nda: !!nda, ndaId });

    // Generate PDF content
    const pdfContent = await generatePDFContent(nda.content, nda);

    // Determine content disposition based on inline parameter
    const safeFilename = sanitizeFilename(`NDA_${nda.client_company || nda.client_name}`);
    const contentDisposition = inline 
      ? `inline; filename="${safeFilename}.pdf"`
      : `attachment; filename="${safeFilename}.pdf"`;

    // Log download event
    const supabaseServiceClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );
    
    await logSecurityEvent(supabaseServiceClient, 'nda_download', {
      nda_id: ndaId,
      client_identifier: clientId,
      token_used: !!token,
      inline_view: inline
    }, req);

    // Return PDF content
    return new Response(pdfContent, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/pdf',
        'Content-Disposition': contentDisposition,
      },
    });

  } catch (error) {
    console.error('Error downloading NDA:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});

async function generatePDFContent(htmlContent: string, nda: any): Promise<Uint8Array> {
  try {
    // Create proper HTML document for PDF generation
    const htmlDocument = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>NDA - ${nda.client_company || nda.client_name}</title>
        <style>
          body {
            font-family: 'Times New Roman', serif;
            line-height: 1.6;
            margin: 40px;
            color: #000;
            background: white;
          }
          .header {
            text-align: center;
            margin-bottom: 30px;
            border-bottom: 2px solid #000;
            padding-bottom: 20px;
          }
          .content {
            margin: 20px 0;
            white-space: pre-wrap;
          }
          .signature-section {
            margin-top: 60px;
            page-break-inside: avoid;
          }
          .signature-line {
            border-bottom: 1px solid #000;
            width: 300px;
            margin: 20px 0 5px 0;
            display: inline-block;
          }
          .signature-block {
            margin: 40px 0;
          }
          @media print {
            body { margin: 20px; }
            .no-print { display: none; }
          }
          @page {
            margin: 1in;
            size: letter;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>NON-DISCLOSURE AGREEMENT</h1>
          <p><strong>Client:</strong> ${nda.client_company || nda.client_name}</p>
          <p><strong>Date:</strong> ${new Date(nda.created_at).toLocaleDateString()}</p>
        </div>
        
        <div class="content">
${htmlContent
  .replace(/<br\s*\/?>/gi, '\n')
  .replace(/<\/p>/gi, '\n\n')
  .replace(/<[^>]*>/g, '')
  .replace(/&nbsp;/g, ' ')
  .replace(/&amp;/g, '&')
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/\n\s*\n\s*\n/g, '\n\n')
  .trim()}
        </div>
        
        <div class="signature-section">
          <h3>SIGNATURES</h3>
          
          <div class="signature-block">
            <p><strong>${nda.client_company || nda.client_name}</strong></p>
            <div class="signature-line"></div>
            <p>Signature</p>
            <br>
            <div class="signature-line"></div>
            <p>Print Name</p>
            <br>
            <div class="signature-line"></div>
            <p>Title</p>
            <br>
            <div class="signature-line"></div>
            <p>Date</p>
          </div>
          
          <div class="signature-block">
            <p><strong>${nda.profiles?.company_name || 'IT Services Company'}</strong></p>
            <div class="signature-line"></div>
            <p>Signature</p>
            <br>
            <div class="signature-line"></div>
            <p>Print Name: ${nda.profiles?.full_name || 'Representative'}</p>
            <br>
            <div class="signature-line"></div>
            <p>Title</p>
            <br>
            <div class="signature-line"></div>
            <p>Date</p>
          </div>
        </div>
      </body>
      </html>
    `;

    // Use our PDF generation edge function
    const response = await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/generate-pdf`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        htmlContent: htmlDocument,
        filename: `NDA-${nda.client_name || 'Document'}`
      })
    });

    if (!response.ok) {
      throw new Error(`PDF generation failed: ${response.statusText}`);
    }

    const pdfBuffer = await response.arrayBuffer();
    return new Uint8Array(pdfBuffer);
  } catch (error) {
    console.error('Error generating PDF:', error);
    
    // Fallback to simple text document
    const fallbackContent = `
NON-DISCLOSURE AGREEMENT

Client: ${nda.client_company || nda.client_name}
Date: ${new Date(nda.created_at).toLocaleDateString()}

${htmlContent.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim()}

This is a text version. For full formatting, please contact support.
    `;
    
    return new TextEncoder().encode(fallbackContent);
  }
}