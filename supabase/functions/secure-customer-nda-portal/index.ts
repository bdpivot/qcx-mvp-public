import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  console.log('Secure customer portal accessed:', req.url);
  
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    console.log('Handling CORS preflight');
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log('Processing request...');
    const url = new URL(req.url);
    const token = url.searchParams.get('token');
    console.log('Token received:', token ? 'present' : 'missing');

    if (!token) {
      console.log('No token provided');
      return new Response('Access token required', { 
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'text/plain' }
      });
    }

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );
    console.log('Supabase client created');

    // Verify token and get NDA
    console.log('Querying database for token:', token.substring(0, 10) + '...');
    const { data: tokenData, error: tokenError } = await supabaseClient
      .from('nda_access_tokens')
      .select(`
        *,
        ndas(
          id,
          client_name,
          client_company,
          content,
          status,
          created_at,
          expires_at,
          profiles!rep_id(full_name, company_name)
        )
      `)
      .eq('token', token)
      .gt('expires_at', new Date().toISOString())
      .single();

    console.log('Database query result:', { 
      hasData: !!tokenData, 
      error: tokenError?.message,
      tokenFound: !!tokenData?.token,
      ndaFound: !!tokenData?.ndas
    });

    if (tokenError || !tokenData) {
      console.log('Token validation failed:', tokenError);
      return new Response('Invalid or expired access token', { 
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'text/plain' }
      });
    }

    const nda = tokenData.ndas;
    if (!nda) {
      console.log('No NDA found for token');
      return new Response('NDA not found', { 
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'text/plain' }
      });
    }
    
    console.log('Found NDA for client:', nda.client_name);
    const downloadUrl = `${Deno.env.get('SUPABASE_URL')}/functions/v1/download-nda?nda_id=${nda.id}&token=${token}`;
    console.log('Generated download URL:', downloadUrl);

    // Update access count
    await supabaseClient
      .from('nda_access_tokens')
      .update({ 
        access_count: (tokenData.access_count || 0) + 1,
        accessed_at: new Date().toISOString()
      })
      .eq('id', tokenData.id);

    // Generate HTML response
    const html = `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>NDA Document Portal</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            line-height: 1.6;
            color: #333;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            min-height: 100vh;
            padding: 20px;
          }
          .container {
            max-width: 800px;
            margin: 0 auto;
            background: white;
            border-radius: 12px;
            box-shadow: 0 10px 30px rgba(0,0,0,0.2);
            overflow: hidden;
          }
          .header {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 30px;
            text-align: center;
          }
          .content {
            padding: 30px;
          }
          .download-section {
            background: #f8f9fa;
            padding: 25px;
            border-radius: 8px;
            margin: 25px 0;
            text-align: center;
          }
          .download-btn {
            display: inline-block;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 15px 30px;
            text-decoration: none;
            border-radius: 25px;
            font-weight: bold;
            font-size: 16px;
            box-shadow: 0 4px 15px rgba(102, 126, 234, 0.4);
            transition: transform 0.2s;
          }
          .download-btn:hover {
            transform: translateY(-2px);
          }
          .info-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 20px;
            margin: 25px 0;
          }
          .info-item {
            padding: 15px;
            background: #f8f9fa;
            border-radius: 8px;
            border-left: 4px solid #667eea;
          }
          .info-label {
            font-size: 12px;
            font-weight: 600;
            color: #666;
            text-transform: uppercase;
            margin-bottom: 5px;
          }
          .info-value {
            font-size: 16px;
            color: #333;
          }
          .security-note {
            background: #e3f2fd;
            border-left: 4px solid #2196f3;
            padding: 15px;
            margin: 25px 0;
            border-radius: 4px;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>📄 Non-Disclosure Agreement</h1>
            <p>Secure Document Portal</p>
          </div>
          
          <div class="content">
            <h2>Welcome, ${nda.client_name}</h2>
            <p>Your Non-Disclosure Agreement is ready for review and download.</p>
            
            <div class="info-grid">
              <div class="info-item">
                <div class="info-label">Client</div>
                <div class="info-value">${nda.client_company || nda.client_name}</div>
              </div>
              <div class="info-item">
                <div class="info-label">Prepared By</div>
                <div class="info-value">${nda.profiles?.full_name || 'Legal Team'}</div>
              </div>
              <div class="info-item">
                <div class="info-label">Company</div>
                <div class="info-value">${nda.profiles?.company_name || 'Our Organization'}</div>
              </div>
              <div class="info-item">
                <div class="info-label">Document Date</div>
                <div class="info-value">${new Date(nda.created_at).toLocaleDateString()}</div>
              </div>
            </div>
            
            <div class="download-section">
              <h3>📥 Download Your NDA</h3>
              <p style="margin: 15px 0;">Click the button below to download your NDA document:</p>
              <a href="${downloadUrl}" class="download-btn">
                📄 Download NDA Document
              </a>
            </div>
            
            <div class="security-note">
              <strong>🔒 Security Information:</strong>
              <ul style="margin: 10px 0 0 20px;">
                <li>This is a secure, time-limited access portal</li>
                <li>Your access token expires on: ${new Date(tokenData.expires_at).toLocaleDateString()}</li>
                <li>This link is unique to you and should not be shared</li>
                <li>All access is logged for security purposes</li>
              </ul>
            </div>
            
            <p style="margin-top: 25px; padding-top: 25px; border-top: 1px solid #eee; color: #666; text-align: center;">
              If you have any questions about this document, please contact the sender directly.
            </p>
          </div>
        </div>
      </body>
      </html>
    `;

    console.log('Returning HTML response, content length:', html.length);
    return new Response(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
        'Cache-Control': 'no-cache',
      },
    });

  } catch (error) {
    console.error('Error in secure-customer-nda-portal:', error);
    return new Response('Internal server error', { 
      status: 500,
      headers: corsHeaders
    });
  }
});