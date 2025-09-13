import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const url = new URL(req.url)
    const ndaId = url.searchParams.get('nda_id')
    const token = url.searchParams.get('token')
    const format = url.searchParams.get('format') || 'html' // 'html' or 'pdf'

    if (!ndaId) {
      return new Response(
        JSON.stringify({ error: 'NDA ID is required' }), 
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    let ndaData

    if (token) {
      // Token-based access for external users
      const { data: tokenData, error: tokenError } = await supabase
        .from('nda_access_tokens')
        .select('*')
        .eq('token', token)
        .eq('nda_id', ndaId)
        .gt('expires_at', new Date().toISOString())
        .maybeSingle()

      if (tokenError || !tokenData) {
        return new Response(
          JSON.stringify({ error: 'Invalid or expired token' }), 
          { 
            status: 401, 
            headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
          }
        )
      }

      // Update access tracking
      await supabase
        .from('nda_access_tokens')
        .update({ 
          access_count: (tokenData.access_count || 0) + 1,
          accessed_at: new Date().toISOString()
        })
        .eq('id', tokenData.id)

      // Get NDA data
      const { data, error } = await supabase
        .from('ndas')
        .select(`
          *,
          legal_templates!template_id(name),
          profiles!rep_id(full_name, company_name)
        `)
        .eq('id', ndaId)
        .maybeSingle()

      if (error || !data) {
        return new Response(
          JSON.stringify({ error: 'NDA not found' }), 
          { 
            status: 404, 
            headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
          }
        )
      }

      ndaData = data
    } else {
      // Authenticated access for internal users
      const authHeader = req.headers.get('Authorization')
      if (!authHeader) {
        return new Response(
          JSON.stringify({ error: 'Authorization required' }), 
          { 
            status: 401, 
            headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
          }
        )
      }

      // Verify the session token
      const { data: user, error: userError } = await supabase.auth.getUser(
        authHeader.replace('Bearer ', '')
      )

      if (userError || !user.user) {
        return new Response(
          JSON.stringify({ error: 'Invalid authorization' }), 
          { 
            status: 401, 
            headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
          }
        )
      }

      // Get NDA data with RLS in effect
      const { data, error } = await supabase
        .from('ndas')
        .select(`
          *,
          legal_templates!template_id(name),
          profiles!rep_id(full_name, company_name)
        `)
        .eq('id', ndaId)
        .maybeSingle()

      if (error || !data) {
        return new Response(
          JSON.stringify({ error: 'NDA not found or access denied' }), 
          { 
            status: 404, 
            headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
          }
        )
      }

      ndaData = data
    }

    // Generate HTML content for the NDA
    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>NDA - ${ndaData.client_company || ndaData.client_name}</title>
        <style>
          @page {
            margin: 0.75in;
            size: letter;
          }
          body {
            font-family: 'Times New Roman', serif;
            font-size: 12pt;
            line-height: 1.4;
            margin: 0;
            color: #000;
            background: white;
          }
          .header {
            text-align: center;
            margin-bottom: 20px;
          }
          .title {
            font-size: 14pt;
            font-weight: bold;
            margin-bottom: 15px;
          }
          .opening {
            text-align: justify;
            margin-bottom: 15px;
          }
          .section-title {
            font-weight: bold;
            margin: 15px 0 10px 0;
            font-size: 12pt;
          }
          .whereas {
            margin-left: 20px;
            text-align: justify;
            margin-bottom: 8px;
          }
          .numbered-item {
            margin-bottom: 12px;
            text-align: justify;
          }
          .signature-section {
            margin-top: 30px;
            page-break-inside: avoid;
          }
          .signature-block {
            margin: 25px 0;
            page-break-inside: avoid;
          }
          .signature-line {
            border-bottom: 1px solid #000;
            width: 250px;
            margin: 15px 0 3px 0;
            display: inline-block;
          }
          .company-name {
            font-weight: bold;
            margin-bottom: 10px;
          }
          .witness-line {
            text-align: center;
            margin: 20px 0;
            font-weight: bold;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="title">CONFIDENTIALITY AGREEMENT</div>
        </div>
        
        <div class="opening">
          This Confidentiality Agreement is entered into as of the ${new Date(ndaData.created_at).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' })}, by and between ${ndaData.client_company || ndaData.client_name} ("Client"), on the one hand, and ${ndaData.profiles?.company_name || 'IT Services Company'} ("Company"), on the other.
        </div>

        <div class="section-title">BACKGROUND</div>
        <div class="whereas">WHEREAS, Company and Client have entered into an agreement through which Company will be given certain technology documentation and information.</div>
        <div class="whereas">WHEREAS, Company will receive certain documentation and information that are likely to include confidential and proprietary information of Client; and</div>
        <div class="whereas">WHEREAS, Client wishes to maintain the confidentiality of such information;</div>
        <div class="whereas">NOW, THEREFORE, in consideration of the foregoing premises, the mutual covenants and agreements hereinafter set forth and other good and valuable consideration, the receipt and sufficiency of which are hereby acknowledged, the parties hereto covenant and agree as follows:</div>

        <div class="section-title">AGREEMENTS</div>
        <div class="numbered-item">1. Client agrees to provide Company access to certain of its confidential and proprietary information in order to enable Company to provide business proposals to Client.</div>
        
        <div class="numbered-item">2. Company understands and agrees that the "Confidential Information" (as that term is defined herein) that becomes available to them is the sole property of Client and constitutes proprietary information and/or trade secrets of Client.</div>
        
        <div class="numbered-item">3. For the purposes of this Agreement, "Confidential Information" of Client shall include, but is not limited to business and/or strategic plans; cost and pricing information and/or policies; technology projects; customer information; technology information and documentation. Confidential Information shall not include information that is generally known to the public or information that is in the public domain through no act of Company.</div>
        
        <div class="numbered-item">4. Company understands and agrees that any Confidential Information of Client to which it has access will be used solely for the purpose of providing business proposals to Client. Company further understands and agrees that it will keep such Confidential Information confidential and will not possess, use or disclose any such Confidential Information other than for the legitimate business purpose of both Client and Company as described in this Paragraph 4. Company agrees to inform each and every employee or contractor of Company who comes in contact with any Confidential Information of Client of the obligations under this Agreement and agrees that it will be liable for any disclosure by any of its employees or contractors of such Confidential Information.</div>
        
        <div class="numbered-item">5. Company acknowledges and agrees that a breach of this Agreement would cause irreparable harm to Client and that Client's remedy at law for such breach would be inadequate and that, in addition to such other remedies as may be available to it at law or in equity, Client will be entitled to injunctive relief to enforce its rights.</div>

        <div class="witness-line">IN WITNESS WHEREOF, the parties hereto have caused this Agreement to be executed as of the date below.</div>

        <div class="signature-section">
          <div class="signature-block">
            <div class="company-name">${ndaData.client_company || ndaData.client_name}</div>
            <div>By <span class="signature-line"></span></div>
            <div style="margin-left: 40px; margin-top: 5px;">_____________________,___________________</div>
            <div style="margin-left: 40px; margin-top: 3px;">Name and Title</div>
          </div>
          
          <div class="signature-block">
            <div class="company-name">${ndaData.profiles?.company_name || 'IT Services Company'}</div>
            <div>By <span class="signature-line"></span></div>
            <div style="margin-left: 40px; margin-top: 5px;">_____________________,___________________</div>
            <div style="margin-left: 40px; margin-top: 3px;">Name and Title</div>
          </div>
          
          <div style="margin-top: 25px;">
            Dated<span class="signature-line" style="width: 200px; margin-left: 10px;"></span>
          </div>
        </div>
      </body>
      </html>
    `

    // Check if PDF format is requested
    if (format === 'pdf') {
      try {
        console.log('Attempting PDF generation for NDA:', ndaId)
        
        // Call the generate-pdf-from-html function
        const pdfResponse = await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/generate-pdf-from-html`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`
          },
          body: JSON.stringify({
            html: htmlContent,
            options: {
              format: 'A4',
              printBackground: true,
              margin: {
                top: '0.75in',
                bottom: '0.75in', 
                left: '0.75in',
                right: '0.75in'
              }
            }
          })
        })

        if (!pdfResponse.ok) {
          throw new Error(`PDF service returned ${pdfResponse.status}: ${pdfResponse.statusText}`)
        }

        const pdfResult = await pdfResponse.json()
        console.log('PDF generation response:', { success: pdfResult.success, hasContent: !!pdfResult.pdf })
        
        if (!pdfResult.success) {
          throw new Error(pdfResult.error || 'PDF generation failed')
        }

        if (!pdfResult.pdf) {
          throw new Error('PDF content not returned from generation service')
        }

        console.log('Converting base64 to binary for download')
        // Convert base64 to Uint8Array
        const base64Data = pdfResult.pdf
        const binaryString = atob(base64Data)
        const bytes = new Uint8Array(binaryString.length)
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i)
        }

        console.log('PDF download ready, size:', bytes.length, 'bytes')
        return new Response(bytes, {
          headers: {
            ...corsHeaders,
            'Content-Type': 'application/pdf',
            'Content-Disposition': `attachment; filename="NDA_${ndaData.client_company || ndaData.client_name}.pdf"`
          }
        })

      } catch (pdfError) {
        console.error('PDF generation failed:', pdfError.message)
        console.error('Falling back to HTML download')
        
        // Fallback to HTML if PDF generation fails
        return new Response(htmlContent, {
          headers: {
            ...corsHeaders,
            'Content-Type': 'text/html',
            'Content-Disposition': `attachment; filename="NDA_${ndaData.client_company || ndaData.client_name}.html"`
          }
        })
      }
    }

    // Return HTML content (default)
    return new Response(htmlContent, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'text/html',
        'Content-Disposition': `attachment; filename="NDA_${ndaData.client_company || ndaData.client_name}.html"`
      }
    })

  } catch (error) {
    console.error('Error in download-nda function:', error)
    return new Response(
      JSON.stringify({ error: 'Internal server error' }), 
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )
  }
})