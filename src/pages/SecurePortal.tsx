import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { DocumentViewer } from '@/components/DocumentViewer';
import { Loader2, Download, FileText, Calendar, User, Building, Eye } from 'lucide-react';
import { toast } from 'sonner';
import DOMPurify from 'dompurify';
import { DocumentPreview } from '@/components/DocumentPreview';

interface NDAData {
  id: string;
  client_company: string;
  content: string;
  status: string;
  esign_status: string;
  esign_url: string;
  signed_at: string;
  created_at: string;
  expires_at: string;
  legal_templates: {
    name: string;
  };
  profiles: {
    full_name: string;
    company_name: string;
  };
}

interface TokenData {
  id: string;
  nda_id: string;
  token: string;
  expires_at: string;
  access_count: number;
}

export default function SecurePortal() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const [loading, setLoading] = useState(true);
  const [nda, setNda] = useState<NDAData | null>(null);
  const [tokenData, setTokenData] = useState<TokenData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showDocumentViewer, setShowDocumentViewer] = useState(false);

  useEffect(() => {
    if (token) {
      fetchNDAByToken();
    } else {
      setError('No access token provided');
      setLoading(false);
    }
  }, [token]);

  const fetchNDAByToken = async () => {
    try {
      setLoading(true);
      setError(null);
      console.log('SecurePortal: Fetching NDA data for token:', token);

      // Call the nda-portal-data Edge Function directly via fetch
      const response = await fetch(`https://xckbpzgkkbjoutgvtpjr.supabase.co/functions/v1/nda-portal-data`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inhja2Jwemdra2Jqb3V0Z3Z0cGpyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTI2OTMwNzEsImV4cCI6MjA2ODI2OTA3MX0.SwcbshHgrFYulWOWA923DC1fyYX_gUiPrMintYW15Ac'
        },
        body: JSON.stringify({ token })
      });

      console.log('SecurePortal: Response status:', response.status);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('SecurePortal: Error response:', errorText);
        throw new Error(`Failed to load NDA: ${errorText}`);
      }

      const data = await response.json();
      console.log('SecurePortal: Response data:', data);

      if (data?.error) {
        throw new Error(data.error);
      }

      if (!data?.nda || !data?.token) {
        throw new Error("Invalid or expired access token");
      }

      setNda(data.nda);
      setTokenData(data.token);
      console.log('SecurePortal: Successfully loaded NDA data');
    } catch (error: any) {
      console.error('SecurePortal: Error fetching NDA:', error);
      setError(error.message || "Failed to load NDA details");
      toast.error(error.message || "Failed to load NDA details");
    } finally {
      setLoading(false);
    }
  };


  const handleDownloadPDF = async () => {
    if (!nda) return;

    try {
      if (nda.status !== 'signed' || nda.esign_status !== 'signed') {
        toast.error("The NDA must be signed before downloading the PDF.");
        return;
      }

      const downloadUrl = `https://xckbpzgkkbjoutgvtpjr.supabase.co/functions/v1/download-nda?nda_id=${nda.id}&token=${token}`;
      
      const response = await fetch(downloadUrl);
      if (!response.ok) {
        throw new Error('Failed to download document');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `NDA_${nda.client_company || 'Document'}_${new Date().toISOString().split('T')[0]}.pdf`;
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

  const handlePreviewPDF = async () => {
    if (!nda) return;

    try {
      const downloadUrl = `https://xckbpzgkkbjoutgvtpjr.supabase.co/functions/v1/download-nda?nda_id=${nda.id}&token=${token}&inline=true`;
      
      const response = await fetch(downloadUrl);
      if (!response.ok) {
        throw new Error('Failed to preview document');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      window.open(url, '_blank');

      toast.success('PDF preview opened in new tab');
    } catch (error) {
      console.error('Preview error:', error);
      toast.error('Failed to preview the PDF. Please try again.');
    }
  };

  const handleSignDocument = () => {
    if (nda?.esign_url) {
      window.open(nda.esign_url, '_blank', 'noopener,noreferrer');
    }
  };

  const getStatusColor = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'signed': return 'bg-green-100 text-green-800 border-green-200';
      case 'sent': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'draft': return 'bg-gray-100 text-gray-800 border-gray-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="flex items-center justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            <span className="ml-2 text-lg">Loading secure portal...</span>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error || !nda) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-red-600">Access Denied</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-gray-600">{error}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const isTokenExpiring = tokenData && new Date(tokenData.expires_at) < new Date(Date.now() + 24 * 60 * 60 * 1000);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-600 text-white rounded-full mb-4">
            <FileText className="w-8 h-8" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Non-Disclosure Agreement
          </h1>
          <p className="text-gray-600">Secure Document Portal</p>
        </div>

        {/* Success Banner */}
        {nda.status === 'signed' && (
          <Alert className="mb-6 border-green-200 bg-green-50">
            <AlertDescription className="text-green-800">
              ✅ This document has been successfully signed and is now legally binding.
            </AlertDescription>
          </Alert>
        )}

        {/* Token Expiring Warning */}
        {isTokenExpiring && (
          <Alert className="mb-6 border-yellow-200 bg-yellow-50">
            <AlertDescription className="text-yellow-800">
              ⚠️ This secure link will expire soon. Please complete any necessary actions.
            </AlertDescription>
          </Alert>
        )}

        {/* Action Buttons */}
        <div className="flex gap-4 justify-center mb-8">
          {nda.esign_url && (
            <Button onClick={() => setShowDocumentViewer(true)} className="flex items-center gap-2">
              <Eye className="w-4 h-4" />
              View Document
            </Button>
          )}
          {nda.status === 'signed' && (
            <>
              <Button onClick={handlePreviewPDF} className="flex items-center gap-2" variant="secondary">
                <Eye className="w-4 h-4" />
                Preview PDF
              </Button>
              <Button onClick={handleDownloadPDF} className="flex items-center gap-2" variant="outline">
                <Download className="w-4 h-4" />
                Download PDF
              </Button>
            </>
          )}
          {nda.esign_url && nda.status !== 'signed' && (
            <Button onClick={handleSignDocument} className="flex items-center gap-2">
              <FileText className="w-4 h-4" />
              Sign Document
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Document Information */}
          <div className="lg:col-span-1">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="w-5 h-5" />
                  Document Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-gray-500">Status</label>
                  <div className="mt-1">
                    <Badge className={getStatusColor(nda.status)}>
                      {nda.status}
                    </Badge>
                  </div>
                </div>

                <div>
                  <label className="text-sm font-medium text-gray-500 flex items-center gap-1">
                    <User className="w-4 h-4" />
                    Client
                  </label>
                  <p className="mt-1 font-medium">{nda.client_company || 'Authorized recipient'}</p>
                </div>

                {nda.client_company && (
                  <div>
                    <label className="text-sm font-medium text-gray-500 flex items-center gap-1">
                      <Building className="w-4 h-4" />
                      Company
                    </label>
                    <p className="mt-1">{nda.client_company}</p>
                  </div>
                )}

                <div>
                  <label className="text-sm font-medium text-gray-500">Prepared By</label>
                  <p className="mt-1">{nda.profiles?.full_name || 'Legal Team'}</p>
                  {nda.profiles?.company_name && (
                    <p className="text-sm text-gray-600">{nda.profiles.company_name}</p>
                  )}
                </div>

                <div>
                  <label className="text-sm font-medium text-gray-500 flex items-center gap-1">
                    <Calendar className="w-4 h-4" />
                    Document Date
                  </label>
                  <p className="mt-1">{new Date(nda.created_at).toLocaleDateString()}</p>
                </div>

                {tokenData && (
                  <div>
                    <label className="text-sm font-medium text-gray-500">Access Expires</label>
                    <p className="mt-1 text-sm">{new Date(tokenData.expires_at).toLocaleString()}</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Security Notice */}
            <Alert className="mt-4 border-blue-200 bg-blue-50">
              <AlertDescription className="text-blue-800">
                <strong>🔒 Security Notice:</strong>
                <ul className="mt-2 space-y-1 text-sm">
                  <li>• This is a secure, time-limited portal</li>
                  <li>• Your unique access link should not be shared</li>
                  <li>• All access is logged for security</li>
                </ul>
              </AlertDescription>
            </Alert>
          </div>

          {/* Document Content */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle>NDA Content</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="prose prose-sm max-w-none">
                  <div 
                    className="whitespace-pre-wrap text-sm leading-relaxed"
                    dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(nda.content) }}
                  />
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Footer */}
        <div className="text-center mt-8 p-4 text-sm text-gray-600 border-t">
          If you have any questions about this document, please contact the sender directly.
        </div>

        {/* Document Viewer Modal */}
        {nda.esign_url && (
          <DocumentViewer
            isOpen={showDocumentViewer}
            onClose={() => setShowDocumentViewer(false)}
            pdfUrl={nda.esign_url}
            title={`NDA Document`}
            ndaId={nda.id}
            token={token || undefined}
          />
        )}
      </div>
    </div>
  );
}