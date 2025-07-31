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
              @page {
                margin: 1in;
                size: letter;
              }
            </style>
          </head>
          <body>
            <div class="header">
              <h1>NON-DISCLOSURE AGREEMENT</h1>
              <p><strong>Client:</strong> ${ndaData.client_company || ndaData.client_name}</p>
              <p><strong>Date:</strong> ${new Date(ndaData.created_at).toLocaleDateString()}</p>
            </div>
            
            <div class="content">
              ${ndaData.content.replace(/\n/g, '<br>')}
            </div>
            
            <div class="signature-section">
              <h3>SIGNATURES</h3>
              
              <div class="signature-block">
                <p><strong>${ndaData.client_company || ndaData.client_name}</strong></p>
                <div class="signature-line"></div>
                <p>Signature</p>
                <br>
                <div class="signature-line"></div>
                <p>Print Name</p>
                <br>
                <div class="signature-line"></div>
                <p>Date</p>
              </div>
              
              <div class="signature-block">
                <p><strong>${ndaData.profiles?.company_name || 'IT Services Company'}</strong></p>
                <div class="signature-line"></div>
                <p>Signature</p>
                <br>
                <div class="signature-line"></div>
                <p>Print Name: ${ndaData.profiles?.full_name || 'Representative'}</p>
                <br>
                <div class="signature-line"></div>
                <p>Date</p>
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

        <div className="flex-1 overflow-y-auto bg-white border rounded-lg p-8" style={{ fontFamily: 'Times New Roman, serif' }}>
          <div className="max-w-4xl mx-auto">
            {/* Header */}
            <div className="text-center mb-8 border-b-2 border-gray-800 pb-6">
              <h1 className="text-2xl font-bold mb-4">NON-DISCLOSURE AGREEMENT</h1>
              <p><strong>Client:</strong> {ndaData.client_company || ndaData.client_name}</p>
              <p><strong>Date:</strong> {new Date(ndaData.created_at).toLocaleDateString()}</p>
            </div>

            {/* Content */}
            <div className="whitespace-pre-wrap leading-relaxed mb-12">
              {ndaData.content}
            </div>

            {/* Signature Section */}
            <div className="mt-16">
              <h3 className="text-lg font-bold mb-6">SIGNATURES</h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-4">
                  <p><strong>{ndaData.client_company || ndaData.client_name}</strong></p>
                  <div className="border-b border-gray-800 h-6 w-64"></div>
                  <p className="text-sm">Signature</p>
                  <div className="border-b border-gray-800 h-6 w-64"></div>
                  <p className="text-sm">Print Name</p>
                  <div className="border-b border-gray-800 h-6 w-64"></div>
                  <p className="text-sm">Date</p>
                </div>
                
                <div className="space-y-4">
                  <p><strong>{ndaData.profiles?.company_name || 'IT Services Company'}</strong></p>
                  <div className="border-b border-gray-800 h-6 w-64"></div>
                  <p className="text-sm">Signature</p>
                  <div className="border-b border-gray-800 h-6 w-64"></div>
                  <p className="text-sm">Print Name: {ndaData.profiles?.full_name || 'Representative'}</p>
                  <div className="border-b border-gray-800 h-6 w-64"></div>
                  <p className="text-sm">Date</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}