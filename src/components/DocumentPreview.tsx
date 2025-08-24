import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

interface DocumentPreviewProps {
  title: string;
  content: string;
  filename?: string;
  type?: 'nda' | 'quote' | 'document' | 'order_form';
  quoteData?: any; // For ORDER FORM integration
}

// Company Logo Component
function CompanyLogo() {
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [logoError, setLogoError] = useState(false);

  useEffect(() => {
    async function fetchLogo() {
      try {
        console.log('CompanyLogo: Fetching company logo...');
        const { data: companySettings, error } = await supabase
          .from('company_settings')
          .select('company_logo_url')
          .single();
        
        if (error) {
          console.error('CompanyLogo: Database error:', error);
          setLogoError(true);
          return;
        }
        
        if (companySettings?.company_logo_url) {
          const logoUrl = companySettings.company_logo_url;
          console.log('CompanyLogo: Raw logo URL length:', logoUrl.length);
          console.log('CompanyLogo: Logo URL starts with:', logoUrl.substring(0, 50));
          
          if (logoUrl.startsWith('data:image/')) {
            // Check if base64 string is complete
            const base64Part = logoUrl.split(',')[1];
            if (!base64Part || base64Part.length < 100) {
              console.error('CompanyLogo: Base64 data appears incomplete or corrupted');
              setLogoError(true);
              return;
            }
            console.log('CompanyLogo: Using base64 data URL');
            setLogoUrl(logoUrl);
          } else if (logoUrl.startsWith('http')) {
            console.log('CompanyLogo: Using external URL');
            setLogoUrl(logoUrl);
          } else {
            console.log('CompanyLogo: Using relative path');
            setLogoUrl(`/images/${logoUrl}`);
          }
        } else {
          console.log('CompanyLogo: No logo URL found in settings');
          setLogoError(true);
        }
      } catch (error) {
        console.error('CompanyLogo: Failed to fetch company logo:', error);
        setLogoError(true);
      }
    }

    fetchLogo();
  }, []);

  if (logoError || !logoUrl) {
    return (
      <div className="w-16 h-16 bg-gradient-to-br from-primary to-primary-glow rounded-lg flex items-center justify-center shadow-md">
        <div className="text-primary-foreground font-bold text-sm">
          <div className="text-center">
            <div className="text-xs">COOP</div>
            <div className="text-xs">SYS</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <img 
      src={logoUrl}
      alt="Company Logo"
      className="w-16 h-16 object-contain rounded-lg"
      onError={() => {
        console.error('Logo failed to load:', logoUrl);
        setLogoError(true);
      }}
    />
  );
}

export function DocumentPreview({ title, content, filename, type = 'document', quoteData }: DocumentPreviewProps) {
  // Clean content for display (same logic as PDF generation)
  const cleanContent = content
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<p[^>]*>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<h[1-6][^>]*>/gi, '\n\n')
    .replace(/<\/h[1-6]>/gi, '\n')
    .replace(/<div[^>]*>/gi, '\n')
    .replace(/<\/div>/gi, '')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    // Fix encoding issues - replace ï¿½ characters and similar UTF-8 issues
    .replace(/ï¿½/g, '')
    .replace(/â€™/g, "'")
    .replace(/â€œ/g, '"')
    .replace(/â€/g, '"')
    .replace(/â€¢/g, '•')
    .replace(/â€"/, '–')
    .replace(/â€"/, '—')
    // Remove any remaining control characters or encoding artifacts
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, '')
    .replace(/\uFFFD/g, '')
    .replace(/\n\s*\n/g, '\n\n')
    .trim();

  const paragraphs = cleanContent.split('\n\n').filter(p => p.trim());
  
  const getDocumentTypeLabel = () => {
    switch (type) {
      case 'order_form': return 'COOPERATIVE SYSTEMS';
      case 'nda': return 'CONFIDENTIAL DOCUMENT';
      case 'quote': return 'PRICE QUOTATION';
      default: return 'BUSINESS DOCUMENT';
    }
  };

  // Render ORDER FORM structure
  const renderOrderFormContent = () => {
    return (
      <div className="space-y-6 document-preview" style={{ fontFamily: 'Calibri, Arial, sans-serif', fontSize: '10pt' }}>
        {/* Header text */}
        <p className="text-xs leading-relaxed text-slate-600" style={{ fontFamily: 'Calibri, Arial, sans-serif', fontSize: '10pt' }}>
          This Order Form, the Managed Services Terms and Conditions, and any attachments, addendums and/or schedules thereto, are collectively defined as the "Agreement." All capitalized terms used herein and not defined shall have the meaning as ascribed in the Managed Services Terms and Conditions.
        </p>

        {/* PRODUCTS AND SERVICES */}
        <div className="space-y-4">
          <h2 className="font-bold text-sm uppercase tracking-wide text-slate-800" style={{ fontFamily: 'Calibri, Arial, sans-serif', fontSize: '10pt' }}>PRODUCTS AND SERVICES</h2>
          {quoteData && quoteData.items && quoteData.items.length > 0 ? (
            <div className="space-y-2">
              <p className="text-xs text-slate-600 mb-3" style={{ fontFamily: 'Calibri, Arial, sans-serif', fontSize: '10pt' }}>
                Pursuant to and in accordance with the terms of the Agreement, Client agrees to purchase, and Cooperative Systems agrees to provide, the Deliverables listed below.
              </p>
              <table className="w-full text-xs border-collapse border border-slate-300">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-300 px-2 py-1 text-left font-semibold" style={{ fontFamily: 'Calibri, Arial, sans-serif', fontSize: '10pt' }}>Product/Service</th>
                    <th className="border border-slate-300 px-2 py-1 text-left font-semibold" style={{ fontFamily: 'Calibri, Arial, sans-serif', fontSize: '10pt' }}>Quantity</th>
                    <th className="border border-slate-300 px-2 py-1 text-left font-semibold" style={{ fontFamily: 'Calibri, Arial, sans-serif', fontSize: '10pt' }}>Unit</th>
                  </tr>
                </thead>
                <tbody>
                  {quoteData.items.map((item: any, index: number) => (
                    <tr key={index} className={index % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                      <td className="border border-slate-300 px-2 py-1" style={{ fontFamily: 'Calibri, Arial, sans-serif', fontSize: '10pt' }}>{item.productName || item.name}</td>
                      <td className="border border-slate-300 px-2 py-1 text-center" style={{ fontFamily: 'Calibri, Arial, sans-serif', fontSize: '10pt' }}>{item.quantity}</td>
                      <td className="border border-slate-300 px-2 py-1" style={{ fontFamily: 'Calibri, Arial, sans-serif', fontSize: '10pt' }}>{item.unit || item.category}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="bg-slate-50 p-4 rounded">
              <p className="text-xs text-slate-600" style={{ fontFamily: 'Calibri, Arial, sans-serif', fontSize: '10pt' }}>Products and services will be listed here based on the quote details.</p>
            </div>
          )}
        </div>

        {/* TERM */}
        <div className="space-y-3">
          <h2 className="font-bold text-sm text-slate-800">2. TERM</h2>
          <p className="text-xs leading-relaxed text-slate-600">
            {(() => {
              const contractTerm = quoteData?.contractTerm || 36;
              switch (contractTerm) {
                case 12:
                  return "The Term of this Agreement is set forth in the Managed Services Terms and Conditions. This Agreement is effective beginning on the Effective Date as set forth above and shall continue in effect, unless sooner terminated under Section 2.2 of Managed Services Terms and Conditions, for an initial period of one (1) year from the Commencement Date (the 'Initial Term'). Upon expiration of the Initial Term, this Agreement shall automatically renew for additional successive one (1) year terms (each a 'Renewal Term') from the expiration date of the Initial Term or the prior Renewal Term on the terms and conditions set forth in this Agreement unless either Party notifies the other in writing in accordance with Section 14.5 of the Managed Services Terms and Conditions not less than thirty (30) calendar days prior to the expiration of the Initial Term or any Renewal Term of its intent to terminate this Agreement upon the expiration of the Term or any Renewal Term.";
                case 24:
                  return "The Term of this Agreement is set forth in the Managed Services Terms and Conditions. This Agreement is effective beginning on the Effective Date as set forth above and shall continue in effect, unless sooner terminated under Section 2.2 of Managed Services Terms and Conditions, for an initial period of two (2) years from the Commencement Date (the 'Initial Term'). Upon expiration of the Initial Term, this Agreement shall automatically renew for additional successive two (2) year terms (each a 'Renewal Term') from the expiration date of the Initial Term or the prior Renewal Term on the terms and conditions set forth in this Agreement unless either Party notifies the other in writing in accordance with Section 14.5 of the Managed Services Terms and Conditions not less than thirty (30) calendar days prior to the expiration of the Initial Term or any Renewal Term of its intent to terminate this Agreement upon the expiration of the Term or any Renewal Term.";
                case 36:
                  return "The Term of this Agreement is set forth in the Managed Services Terms and Conditions. This Agreement is effective beginning on the Effective Date as set forth above and shall continue in effect, unless sooner terminated under Section 2.2 of Managed Services Terms and Conditions, for an initial period of three (3) years from the Commencement Date (the 'Initial Term'). Upon expiration of the Initial Term, this Agreement shall automatically renew for additional successive three (3) year terms (each a 'Renewal Term') from the expiration date of the Initial Term or the prior Renewal Term on the terms and conditions set forth in this Agreement unless either Party notifies the other in writing in accordance with Section 14.5 of the Managed Services Terms and Conditions not less than thirty (30) calendar days prior to the expiration of the Initial Term or any Renewal Term of its intent to terminate this Agreement upon the expiration of the Term or any Renewal Term.";
                case 39:
                  return "A Trial Period will exist for the first 90 days of this Agreement. The \"Trial Period\" shall mean the initial ninety (90) day period commencing on the Commencement Date. Either party may terminate this Agreement at the end of the Trial Period by providing not less than thirty (30) days' prior written notice to the other party. Unless so terminated, upon expiration of the Trial Period, this Order Form shall automatically renew for an initial three (3) year term (the \"Initial Term\"). Upon expiration of the Initial Term, this Order Form shall automatically renew for successive three (3) year renewal terms (each, a \"Renewal Term\"), unless either party provides written notice of non-renewal at least thirty (30) days prior to the expiration of the then-current term. The Trial Period, Initial Term, and any Renewal Terms are collectively referred to as the \"Term.\" For the avoidance of doubt, the defined Term in this Order Form shall supersede and replace the term and renewal provisions set forth in Section 2.1 of the Managed Services Terms and Conditions, but the remainder of Section 2 (including Sections 2.2 through 2.4) shall remain in effect.";
                default:
                  return "The Term of this Agreement is set forth in the Managed Services Terms and Conditions. This Agreement is effective beginning on the Effective Date as set forth above and shall continue in effect, unless sooner terminated under Section 2.2 of Managed Services Terms and Conditions, for an initial period of three (3) years from the Commencement Date (the 'Initial Term'). Upon expiration of the Initial Term, this Agreement shall automatically renew for additional successive three (3) year terms (each a 'Renewal Term') from the expiration date of the Initial Term or the prior Renewal Term on the terms and conditions set forth in this Agreement unless either Party notifies the other in writing in accordance with Section 14.5 of the Managed Services Terms and Conditions not less than thirty (30) calendar days prior to the expiration of the Initial Term or any Renewal Term of its intent to terminate this Agreement upon the expiration of the Term or any Renewal Term.";
              }
            })()}
          </p>
        </div>

        {/* CLIENT INFORMATION */}
        <div className="space-y-3">
          <h2 className="font-bold text-sm text-slate-800">3. CLIENT INFORMATION</h2>
          <div className="space-y-2 text-xs text-slate-600">
            <p>Cooperative Systems shall send all notices under the Agreement to Client at:</p>
            <div className="bg-slate-50 p-3 rounded">
              {quoteData ? (
                <div>
                  <p>{quoteData.company_name || 'Client Company'}</p>
                  <p>Client Address</p>
                  <p>City, State ZIP</p>
                </div>
              ) : (
                <p>Client Contact Information</p>
              )}
            </div>
            <p className="mt-3">Cooperative Systems shall send all invoices under the Agreement to Client at:</p>
            <div className="bg-slate-50 p-3 rounded">
              {quoteData ? (
                <div>
                  <p>{quoteData.company_name || 'Client Company'}</p>
                  <p>Attn: Accounts Payable</p>
                  <p>Billing Address</p>
                  <p>City, State ZIP</p>
                </div>
              ) : (
                <p>Billing Information</p>
              )}
            </div>
          </div>
        </div>

        {/* ADDITIONAL TERMS */}
        <div className="space-y-3">
          <h2 className="font-bold text-sm text-slate-800">4. ADDITIONAL TERMS AND CONDITIONS</h2>
          <div className="space-y-4 text-xs text-slate-600 leading-relaxed">
            <div>
              <p className="mb-2">(a) To the extent Client has purchased Cooperative Systems' hosting platform and services "Managed Windows Virtual Private Server," Client agrees that:</p>
              <div className="ml-4 space-y-2">
                <p>(i) The provision of Managed Windows Virtual Private Server is subject to and contingent upon on Client's compliance with Cooperative Systems' Acceptable Use Policy (accessible at: https://coopsys.com/aup). <span className="bg-yellow-100 px-2 py-1 text-xs font-medium">[ESIG INITIAL HERE]</span></p>
                <p>(ii) Managed Windows Virtual Private Server will be provided pursuant to Cooperative Systems' Datacenter Hosting Service Level Agreement (accessible at: https://coopsys.com/datacenter-sla). <span className="bg-yellow-100 px-2 py-1 text-xs font-medium">[ESIG INITIAL HERE]</span></p>
              </div>
            </div>
            
            <p>(b) Cooperative Systems will provide Support for the Services as set forth in the Managed Services Terms and Conditions and in accordance with the fees and procedure described in the Support Response Guidelines (accessible at: https://coopsys.com/support-response-guidelines), which is hereby incorporated into this Agreement by reference. <span className="bg-yellow-100 px-2 py-1 text-xs font-medium">[ESIG INITIAL HERE]</span></p>
            
            <p>(d) Client shall make regular payments of Service Fees and other amounts due to Cooperative Systems under this Agreement by automatic debit entries to Client's bank account. Client hereby authorizes Cooperative Systems to initiate such automatic debit entries in accordance with the terms of this Agreement and instructions listed and attached hereto as "Attachment 1."</p>
            
            <p>(e) By executing this Order Form, Client and Cooperative Systems each agree to, and confirm their intent to be bound by the terms of the Agreement, the Managed Services Terms and Conditions, the Acceptable Use Policy (if applicable, as described above), the Service Level Agreement (if applicable, as described above), and the Support Response Guidelines. In the event of a conflict between the terms of this Order Form and the Managed Services Terms and Conditions, this Order Form shall govern.</p>
          </div>
        </div>

        {/* SIGNATURES */}
        <div className="border-t pt-6 mt-8">
          <h3 className="font-bold text-sm text-slate-800 mb-4">COOPERATIVE SYSTEMS MANAGED SERVICES AGREEMENT PAGE 2</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-xs">
            <div className="space-y-3">
              <p className="font-medium">Cooperative Systems, LLC</p>
              <div className="space-y-2">
                <p>Authorized Signature: <span className="bg-blue-100 px-2 py-1 font-medium">[ESIG FULL SIGNATURE HERE]</span></p>
                <p>Printed Name: <span className="border-b border-slate-300 inline-block w-48 h-4"></span></p>
                <p>Title: <span className="border-b border-slate-300 inline-block w-48 h-4"></span></p>
                <p>Date: <span className="bg-green-100 px-2 py-1 font-medium">[AUTO]</span></p>
              </div>
            </div>
            
            <div className="space-y-3">
              <p className="font-medium">Client</p>
              <div className="space-y-2">
                <p>Authorized Signature: <span className="bg-blue-100 px-2 py-1 font-medium">[ESIG FULL SIGNATURE HERE]</span></p>
                <p>Printed Name: <span className="bg-yellow-100 px-2 py-1 font-medium">[ESIG TYPE NAME]</span></p>
                <p>Title: <span className="bg-yellow-100 px-2 py-1 font-medium">[ESIG TYPE TITLE]</span></p>
                <p>Date: <span className="bg-green-100 px-2 py-1 font-medium">[AUTO]</span></p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const currentDate = new Date().toLocaleDateString('en-US', { 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric' 
  });

  return (
    <div className="w-full max-w-4xl mx-auto bg-white shadow-lg">
      {/* Professional Header */}
      <div className="bg-slate-50 p-6 border-b">
        <div className="flex justify-between items-start">
          <div className="flex items-center gap-4">
            {/* Company Logo */}
            <CompanyLogo />
            <div>
              <h1 className="text-xl font-bold text-slate-800" style={{ fontFamily: 'Calibri, Arial, sans-serif', fontSize: '20px' }}>{title}</h1>
              <p className="text-sm text-slate-600" style={{ fontFamily: 'Calibri, Arial, sans-serif', fontSize: '10pt' }}>Cooperative Systems, LLC</p>
            </div>
          </div>
          <div className="text-right text-slate-600">
            <div className="font-semibold text-sm" style={{ fontFamily: 'Calibri, Arial, sans-serif', fontSize: '10pt' }}>{getDocumentTypeLabel()}</div>
            <div className="text-xs" style={{ fontFamily: 'Calibri, Arial, sans-serif', fontSize: '10pt' }}>Generated: {currentDate}</div>
          </div>
        </div>
      </div>

      {/* Document Content */}
      <div className="p-8" style={{ fontFamily: 'Calibri, Arial, sans-serif', fontSize: '10pt' }}>
        {type === 'order_form' ? (
          renderOrderFormContent()
        ) : (
          <div className="prose prose-sm max-w-none">
            {paragraphs.map((paragraph, index) => {
              const isHeader = paragraph.length < 50 && 
                             paragraph === paragraph.toUpperCase() && 
                             !paragraph.includes('.');
              
              return (
                <div key={index} className={`${isHeader ? 'mb-4 mt-6' : 'mb-3'}`}>
                  {isHeader ? (
                    <h3 className="font-bold text-base text-slate-800 uppercase tracking-wide" style={{ fontFamily: 'Calibri, Arial, sans-serif', fontSize: '12pt' }}>
                      {paragraph}
                    </h3>
                  ) : (
                    <p className="text-sm text-slate-700 leading-relaxed" style={{ fontFamily: 'Calibri, Arial, sans-serif', fontSize: '10pt' }}>
                      {paragraph}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Professional Footer */}
      <div className="border-t bg-slate-50 p-4 text-xs text-slate-500">
        <div className="flex justify-between items-center">
          <div>
            {type === 'nda' && (
              <span className="font-semibold">CONFIDENTIAL - Not for distribution</span>
            )}
            {type !== 'nda' && (
              <span>Generated by Professional Document System</span>
            )}
          </div>
          <div>Page 1 of 1</div>
        </div>
      </div>
    </div>
  );
}