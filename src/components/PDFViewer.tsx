import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Download, ExternalLink, X } from 'lucide-react';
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
      toast.error('Failed to load PDF. Please try downloading instead.');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async () => {
    try {
      let downloadUrl = pdfUrl;
      
      // If we have ndaId and token, use the secure download endpoint
      if (ndaId && token) {
        downloadUrl = `https://xckbpzgkkbjoutgvtpjr.supabase.co/functions/v1/download-nda?nda_id=${ndaId}&token=${token}`;
      } else if (ndaId) {
        // Use authenticated download
        downloadUrl = `https://xckbpzgkkbjoutgvtpjr.supabase.co/functions/v1/download-nda?nda_id=${ndaId}`;
      }

      const response = await fetch(downloadUrl);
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
    toast.error('Failed to load PDF. Please try downloading instead.');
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
                onClick={() => window.open(pdfUrl, '_blank')}
                className="flex items-center gap-2"
              >
                <ExternalLink className="w-4 h-4" />
                Open in New Tab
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
        
        <div className="flex-1 relative bg-gray-100 rounded-lg overflow-hidden">
          {loading && (
            <div className="absolute inset-0 flex items-center justify-center bg-white bg-opacity-90 z-10">
              <div className="text-center">
                <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                <p className="text-sm text-gray-600">Loading PDF...</p>
              </div>
            </div>
          )}
          
          {pdfBlobUrl ? (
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
          
          {!loading && (
            <div className="absolute bottom-4 right-4 bg-black bg-opacity-50 text-white text-xs px-2 py-1 rounded">
              PDF Viewer - Use browser controls to zoom and navigate
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}