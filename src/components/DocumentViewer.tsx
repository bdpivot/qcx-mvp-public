import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Download, ExternalLink, X, FileText, Printer } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface DocumentViewerProps {
  isOpen: boolean;
  onClose: () => void;
  pdfUrl: string;
  title: string;
  ndaId?: string;
  token?: string;
}

export function DocumentViewer({ isOpen, onClose, pdfUrl, title, ndaId, token }: DocumentViewerProps) {
  const [loading, setLoading] = useState(true);
  const [ndaData, setNdaData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && ndaId) {
      fetchNDAData();
    }
  }, [isOpen, ndaId, token]);

  const fetchNDAData = async () => {
    try {
      setLoading(true);
      setError(null);

      if (ndaId && token) {
        // Token-based access for secure portal
        const response = await fetch(`https://xckbpzgkkbjoutgvtpjr.supabase.co/rest/v1/nda_access_tokens?select=*,ndas(*)&token=eq.${token}&nda_id=eq.${ndaId}`, {
          headers: {
            'apikey': 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inhja2Jwemdra2Jqb3V0Z3Z0cGpyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTI2OTMwNzEsImV4cCI6MjA2ODI2OTA3MX0.SwcbshHgrFYulWOWA923DC1fyYX_gUiPrMintYW15Ac',
            'Accept': 'application/json'
          }
        });
        
        if (response.ok) {
          const data = await response.json();
          if (data.length > 0 && data[0].ndas) {
            setNdaData(data[0].ndas);
          } else {
            throw new Error('NDA not found');
          }
        } else {
          throw new Error('Failed to fetch NDA');
        }
      } else if (ndaId) {
        // Authenticated access for internal app
        const session = await supabase.auth.getSession();
        if (!session.data.session?.access_token) {
          throw new Error('Authentication required');
        }

        const { data, error } = await supabase
          .from('ndas')
          .select(`
            *,
            profiles!rep_id(full_name, company_name)
          `)
          .eq('id', ndaId)
          .maybeSingle();

        if (error) throw error;
        if (!data) throw new Error('NDA not found');
        
        setNdaData(data);
      }
    } catch (err) {
      console.error('Error fetching NDA:', err);
      setError(err instanceof Error ? err.message : 'Failed to load document');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadHTML = async () => {
    try {
      let downloadUrl;
      const headers: Record<string, string> = {};
      
      if (ndaId && token) {
        downloadUrl = `https://xckbpzgkkbjoutgvtpjr.supabase.co/functions/v1/download-nda?nda_id=${ndaId}&token=${token}`;
      } else if (ndaId) {
        downloadUrl = `https://xckbpzgkkbjoutgvtpjr.supabase.co/functions/v1/download-nda?nda_id=${ndaId}`;
        const session = await supabase.auth.getSession();
        if (session.data.session?.access_token) {
          headers['Authorization'] = `Bearer ${session.data.session.access_token}`;
        }
      }

      const response = await fetch(downloadUrl, { headers });
      if (!response.ok) {
        throw new Error('Failed to download document');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `NDA_${ndaData?.client_name || 'Document'}.html`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      toast.success('Document downloaded successfully');
    } catch (error) {
      console.error('Download error:', error);
      toast.error('Failed to download document');
    }
  };

  const handlePrint = () => {
    if (ndaData) {
      const printWindow = window.open('', '_blank');
      if (printWindow) {
        printWindow.document.write(`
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
              This Confidentiality Agreement is entered into as of the ${new Date(ndaData.created_at).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' })}, by and between ${ndaData.client_company || ndaData.client_name} ("${ndaData.client_name}"), on the one hand, and ${ndaData.profiles?.company_name || 'IT Services Company'} ("Company"), on the other.
            </div>

            <div class="section-title">BACKGROUND</div>
            <div class="whereas">WHEREAS, Company and ${ndaData.client_name} have entered into an agreement through which Company will be given certain technology documentation and information.</div>
            <div class="whereas">WHEREAS, Company will receive certain documentation and information that are likely to include confidential and proprietary information of ${ndaData.client_name}; and</div>
            <div class="whereas">WHEREAS, ${ndaData.client_name} wishes to maintain the confidentiality of such information;</div>
            <div class="whereas">NOW, THEREFORE, in consideration of the foregoing premises, the mutual covenants and agreements hereinafter set forth and other good and valuable consideration, the receipt and sufficiency of which are hereby acknowledged, the parties hereto covenant and agree as follows:</div>

            <div class="section-title">AGREEMENTS</div>
            <div class="numbered-item">1. ${ndaData.client_name} agrees to provide Company access to certain of its confidential and proprietary information in order to enable Company to provide business proposals to ${ndaData.client_name}.</div>
            
            <div class="numbered-item">2. Company understands and agrees that the "Confidential Information" (as that term is defined herein) that becomes available to them is the sole property of ${ndaData.client_name} and constitutes proprietary information and/or trade secrets of ${ndaData.client_name}.</div>
            
            <div class="numbered-item">3. For the purposes of this Agreement, "Confidential Information" of ${ndaData.client_name} shall include, but is not limited to business and/or strategic plans; cost and pricing information and/or policies; technology projects; customer information; technology information and documentation. Confidential Information shall not include information that is generally known to the public or information that is in the public domain through no act of Company.</div>
            
            <div class="numbered-item">4. Company understands and agrees that any Confidential Information of ${ndaData.client_name} to which it has access will be used solely for the purpose of providing business proposals to ${ndaData.client_name}. Company further understands and agrees that it will keep such Confidential Information confidential and will not possess, use or disclose any such Confidential Information other than for the legitimate business purpose of both ${ndaData.client_name} and Company as described in this Paragraph 4. Company agrees to inform each and every employee or contractor of Company who comes in contact with any Confidential Information of ${ndaData.client_name} of the obligations under this Agreement and agrees that it will be liable for any disclosure by any of its employees or contractors of such Confidential Information.</div>
            
            <div class="numbered-item">5. Company acknowledges and agrees that a breach of this Agreement would cause irreparable harm to ${ndaData.client_name} and that ${ndaData.client_name}'s remedy at law for such breach would be inadequate and that, in addition to such other remedies as may be available to it at law or in equity, ${ndaData.client_name} will be entitled to injunctive relief to enforce its rights.</div>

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
        `);
        printWindow.document.close();
        setTimeout(() => {
          printWindow.print();
        }, 250);
      }
    }
  };

  if (loading) {
    return (
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="max-w-4xl h-[80vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Loading Document...</DialogTitle>
          </DialogHeader>
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
              <p className="text-sm text-gray-600">Loading NDA content...</p>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  if (error || !ndaData) {
    return (
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Error Loading Document</DialogTitle>
          </DialogHeader>
          <div className="text-center py-4">
            <p className="text-red-600 mb-4">{error || 'Document not found'}</p>
            <Button onClick={onClose}>Close</Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-6xl h-[90vh] flex flex-col">
        <DialogHeader className="flex-shrink-0">
          <div className="flex items-center justify-between">
            <DialogTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5" />
              NDA - {ndaData.client_company || ndaData.client_name}
            </DialogTitle>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handlePrint}
                className="flex items-center gap-2"
              >
                <Printer className="w-4 h-4" />
                Print as PDF
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleDownloadHTML}
                className="flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                Download HTML
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={onClose}
                className="flex items-center gap-2"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </DialogHeader>
        
        <Alert className="border-blue-200 bg-blue-50 mb-4">
          <Printer className="h-4 w-4" />
          <AlertDescription>
            <strong>To save as PDF:</strong> Click "Print as PDF" button, or use the browser's print function (Ctrl+P) and select "Save as PDF" as the destination.
          </AlertDescription>
        </Alert>

        <div className="flex-1 overflow-y-auto bg-white border rounded-lg p-8" style={{ fontFamily: 'Times New Roman, serif', fontSize: '12pt', lineHeight: '1.4' }}>
          <div className="max-w-4xl mx-auto">
            {/* Header */}
            <div className="text-center mb-5">
              <h1 className="text-lg font-bold mb-4">CONFIDENTIALITY AGREEMENT</h1>
            </div>

            {/* Opening paragraph */}
            <div className="text-justify mb-4">
              This Confidentiality Agreement is entered into as of the {new Date(ndaData.created_at).toLocaleDateString('en-US', { 
                day: 'numeric', 
                month: 'long', 
                year: 'numeric' 
              })}, by and between {ndaData.client_company || ndaData.client_name} ("{ndaData.client_name}"), on the one hand, and {ndaData.profiles?.company_name || 'IT Services Company'} ("Company"), on the other.
            </div>

            {/* Background Section */}
            <div className="mb-4">
              <h3 className="font-bold mb-3">BACKGROUND</h3>
              <div className="ml-5 space-y-2 text-justify">
                <div>WHEREAS, Company and {ndaData.client_name} have entered into an agreement through which Company will be given certain technology documentation and information.</div>
                <div>WHEREAS, Company will receive certain documentation and information that are likely to include confidential and proprietary information of {ndaData.client_name}; and</div>
                <div>WHEREAS, {ndaData.client_name} wishes to maintain the confidentiality of such information;</div>
                <div>NOW, THEREFORE, in consideration of the foregoing premises, the mutual covenants and agreements hereinafter set forth and other good and valuable consideration, the receipt and sufficiency of which are hereby acknowledged, the parties hereto covenant and agree as follows:</div>
              </div>
            </div>

            {/* Agreements Section */}
            <div className="mb-6">
              <h3 className="font-bold mb-3">AGREEMENTS</h3>
              <div className="space-y-3 text-justify">
                <div>1. {ndaData.client_name} agrees to provide Company access to certain of its confidential and proprietary information in order to enable Company to provide business proposals to {ndaData.client_name}.</div>
                
                <div>2. Company understands and agrees that the "Confidential Information" (as that term is defined herein) that becomes available to them is the sole property of {ndaData.client_name} and constitutes proprietary information and/or trade secrets of {ndaData.client_name}.</div>
                
                <div>3. For the purposes of this Agreement, "Confidential Information" of {ndaData.client_name} shall include, but is not limited to business and/or strategic plans; cost and pricing information and/or policies; technology projects; customer information; technology information and documentation. Confidential Information shall not include information that is generally known to the public or information that is in the public domain through no act of Company.</div>
                
                <div>4. Company understands and agrees that any Confidential Information of {ndaData.client_name} to which it has access will be used solely for the purpose of providing business proposals to {ndaData.client_name}. Company further understands and agrees that it will keep such Confidential Information confidential and will not possess, use or disclose any such Confidential Information other than for the legitimate business purpose of both {ndaData.client_name} and Company as described in this Paragraph 4. Company agrees to inform each and every employee or contractor of Company who comes in contact with any Confidential Information of {ndaData.client_name} of the obligations under this Agreement and agrees that it will be liable for any disclosure by any of its employees or contractors of such Confidential Information.</div>
                
                <div>5. Company acknowledges and agrees that a breach of this Agreement would cause irreparable harm to {ndaData.client_name} and that {ndaData.client_name}'s remedy at law for such breach would be inadequate and that, in addition to such other remedies as may be available to it at law or in equity, {ndaData.client_name} will be entitled to injunctive relief to enforce its rights.</div>
              </div>
            </div>

            {/* Witness Line */}
            <div className="text-center font-bold my-5">
              IN WITNESS WHEREOF, the parties hereto have caused this Agreement to be executed as of the date below.
            </div>

            {/* Signature Section */}
            <div className="mt-8 space-y-6">
              <div>
                <div className="font-bold mb-3">{ndaData.client_company || ndaData.client_name}</div>
                <div className="flex items-center mb-2">
                  By <div className="border-b border-black w-64 mx-2"></div>
                </div>
                <div className="ml-10 text-sm">_____________________,___________________</div>
                <div className="ml-10 text-sm">Name and Title</div>
              </div>
              
              <div>
                <div className="font-bold mb-3">{ndaData.profiles?.company_name || 'IT Services Company'}</div>
                <div className="flex items-center mb-2">
                  By <div className="border-b border-black w-64 mx-2"></div>
                </div>
                <div className="ml-10 text-sm">_____________________,___________________</div>
                <div className="ml-10 text-sm">Name and Title</div>
              </div>
              
              <div className="flex items-center mt-6">
                Dated<div className="border-b border-black w-48 mx-2"></div>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}