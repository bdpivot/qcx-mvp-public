import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Download, ExternalLink, X, Shield, Printer } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface PDFViewerProps {
  isOpen: boolean;
  onClose: () => void;
  pdfUrl: string;
  title: string;
  ndaId?: string;
  token?: string;
}

export function PDFViewer({ isOpen, onClose, pdfUrl, title, ndaId, token }: PDFViewerProps) {
  const [loading, setLoading] = useState(true);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [showBrowserHelp, setShowBrowserHelp] = useState(false);

  // Detect browser type for better messaging
  const getBrowserInfo = () => {
    const userAgent = navigator.userAgent.toLowerCase();
    if (userAgent.includes('brave')) return 'Brave';
    if (userAgent.includes('firefox')) return 'Firefox';
    if (userAgent.includes('safari') && !userAgent.includes('chrome')) return 'Safari';
    if (userAgent.includes('chrome')) return 'Chrome';
    return 'your browser';
  };

  useEffect(() => {
    if (isOpen && ndaId) {
      loadPDF();
    }
    return () => {
      if (pdfBlobUrl) {
        URL.revokeObjectURL(pdfBlobUrl);
      }
    };
  }, [isOpen, ndaId, token]);

  const loadPDF = async () => {
    try {
      setLoading(true);
      setShowBrowserHelp(false);
      let fetchUrl;
      const headers: Record<string, string> = {};

      if (ndaId && token) {
        // Token-based access for secure portal
        fetchUrl = `https://xckbpzgkkbjoutgvtpjr.supabase.co/functions/v1/download-nda?nda_id=${ndaId}&token=${token}&inline=true`;
      } else if (ndaId) {
        // Authenticated access for internal app
        fetchUrl = `https://xckbpzgkkbjoutgvtpjr.supabase.co/functions/v1/download-nda?nda_id=${ndaId}&inline=true`;
        const session = await supabase.auth.getSession();
        if (session.data.session?.access_token) {
          headers['Authorization'] = `Bearer ${session.data.session.access_token}`;
        }
      } else {
        // Direct URL access
        setPdfBlobUrl(pdfUrl);
        setLoading(false);
        return;
      }

      const response = await fetch(fetchUrl, { headers });
      
      if (!response.ok) {
        throw new Error(`Failed to load PDF: ${response.status} ${response.statusText}`);
      }

      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      setPdfBlobUrl(blobUrl);
    } catch (error) {
      console.error('Error loading PDF:', error);
      setShowBrowserHelp(true);
      toast.error('Failed to load PDF. Please try downloading instead.');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async () => {
    try {
      let downloadUrl = pdfUrl;
      const headers: Record<string, string> = {};
      
      // If we have ndaId and token, use the secure download endpoint
      if (ndaId && token) {
        downloadUrl = `https://xckbpzgkkbjoutgvtpjr.supabase.co/functions/v1/download-nda?nda_id=${ndaId}&token=${token}`;
      } else if (ndaId) {
        // Use authenticated download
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
      link.download = `${title.replace(/[^a-z0-9]/gi, '_')}.pdf`;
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

  const handleLoadError = () => {
    setLoading(false);
    setShowBrowserHelp(true);
    toast.error('PDF viewer blocked by browser. Please use download or adjust browser settings.');
  };

  const openInNewTab = () => {
    if (pdfBlobUrl) {
      window.open(pdfBlobUrl, '_blank', 'noopener,noreferrer');
    } else if (ndaId && token) {
      window.open(`https://xckbpzgkkbjoutgvtpjr.supabase.co/functions/v1/download-nda?nda_id=${ndaId}&token=${token}&inline=true`, '_blank', 'noopener,noreferrer');
    } else if (ndaId) {
      // For authenticated access, we can't directly open in new tab without auth headers
      handleDownload();
    } else {
      window.open(pdfUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const handlePrint = () => {
    if (pdfBlobUrl) {
      // Create a new window with just the PDF for better printing
      const printWindow = window.open(pdfBlobUrl, '_blank', 'width=800,height=600');
      if (printWindow) {
        printWindow.onload = () => {
          printWindow.focus();
          printWindow.print();
        };
      }
    } else {
      // Fallback to current window print
      window.print();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-6xl h-[90vh] flex flex-col">
        <DialogHeader className="flex-shrink-0">
          <div className="flex items-center justify-between">
            <DialogTitle className="flex items-center gap-2">
              📄 {title}
            </DialogTitle>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleDownload}
                className="flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                Download
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={openInNewTab}
                className="flex items-center gap-2"
              >
                <ExternalLink className="w-4 h-4" />
                Open in New Tab
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handlePrint}
                className="flex items-center gap-2"
              >
                <Printer className="w-4 h-4" />
                Print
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
        
        {/* Browser Help Alert */}
        {showBrowserHelp && (
          <div className="mb-4">
            <Alert className="border-orange-200 bg-orange-50">
              <Shield className="h-4 w-4" />
              <AlertDescription className="space-y-3">
                <div>
                  <strong>PDF Viewer Blocked</strong> - {getBrowserInfo()} is blocking the PDF viewer for security.
                </div>
                <div className="space-y-2 text-sm">
                  <p><strong>Quick Solutions:</strong></p>
                  <ul className="list-disc ml-4 space-y-1">
                    <li>Click "Download" to save the PDF to your device</li>
                    <li>Click "Open in New Tab" to view in a separate window</li>
                    {getBrowserInfo() === 'Brave' && (
                      <li>In Brave: Click the Brave icon → Allow all → Reload page</li>
                    )}
                    {getBrowserInfo() === 'Firefox' && (
                      <li>In Firefox: Look for shield icon → Disable protection for this site</li>
                    )}
                  </ul>
                </div>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => setShowBrowserHelp(false)}
                  className="mt-2"
                >
                  Got it
                </Button>
              </AlertDescription>
            </Alert>
          </div>
        )}

        <div className="flex-1 relative bg-gray-100 rounded-lg overflow-hidden">
          {loading && (
            <div className="absolute inset-0 flex items-center justify-center bg-white bg-opacity-90 z-10">
              <div className="text-center">
                <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                <p className="text-sm text-gray-600">Loading PDF...</p>
              </div>
            </div>
          )}
          
          {showBrowserHelp ? (
            // Show fallback options when browser blocks PDF
            <div className="flex flex-col items-center justify-center h-full space-y-4 p-8">
              <Shield className="w-16 h-16 text-orange-500" />
              <h3 className="text-lg font-semibold">PDF Viewer Blocked</h3>
              <p className="text-center text-gray-600 max-w-md">
                Your browser is blocking the PDF viewer. Use the options below to access your document.
              </p>
              <div className="flex gap-3">
                <Button onClick={handleDownload} className="flex items-center gap-2">
                  <Download className="w-4 h-4" />
                  Download PDF
                </Button>
                <Button variant="outline" onClick={openInNewTab} className="flex items-center gap-2">
                  <ExternalLink className="w-4 h-4" />
                  Open in New Tab
                </Button>
              </div>
            </div>
          ) : pdfBlobUrl ? (
            <iframe
              src={`${pdfBlobUrl}#toolbar=1&navpanes=1&scrollbar=1&page=1&view=FitH`}
              className="w-full h-full border-0"
              title={title}
              onLoad={() => setLoading(false)}
              onError={handleLoadError}
              style={{ minHeight: '600px' }}
            />
          ) : !loading && (
            <div className="flex items-center justify-center h-full">
              <p className="text-gray-500">Failed to load PDF</p>
            </div>
          )}
          
          {!loading && !showBrowserHelp && pdfBlobUrl && (
            <div className="absolute bottom-4 right-4 bg-black bg-opacity-50 text-white text-xs px-2 py-1 rounded">
              PDF Viewer - Use browser controls to zoom and navigate
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}