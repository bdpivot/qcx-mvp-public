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

interface NDAData {
  id: string;
  client_name: string;
  client_company: string;
  content: string;
  status: string;
  created_at: string;
  esign_url?: string;
  profiles?: {
    full_name: string;
    company_name: string;
  };
}

interface TokenData {
  id: string;
  token: string;
  expires_at: string;
  access_count: number;
  ndas: NDAData;
}

export default function SecurePortal() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const [loading, setLoading] = useState(true);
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
      console.log('Fetching NDA data for token:', token);
      
      const { data, error } = await supabase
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
            esign_url,
            profiles!rep_id(full_name, company_name)
          )
        `)
        .eq('token', token)
        .gt('expires_at', new Date().toISOString())
        .maybeSingle();

      console.log('Database query result:', { data, error });

      if (error) {
        console.error('Token validation error:', error);
        setError('Database error occurred');
        return;
      }

      if (!data) {
        console.log('No data found for token');
        setError('Invalid or expired access token');
        return;
      }

      setTokenData(data);
      
      // Update access count
      await supabase
        .from('nda_access_tokens')
        .update({ 
          access_count: (data.access_count || 0) + 1,
          accessed_at: new Date().toISOString()
        })
        .eq('id', data.id);

    } catch (err) {
      console.error('Error fetching NDA:', err);
      setError('Failed to load NDA data');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadPDF = async () => {
    if (!tokenData?.ndas) return;

    try {
      const downloadUrl = `https://xckbpzgkkbjoutgvtpjr.supabase.co/functions/v1/download-nda?nda_id=${tokenData.ndas.id}&token=${token}`;
      
      const response = await fetch(downloadUrl);
      if (!response.ok) {
        throw new Error('Failed to download document');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `NDA_${tokenData.ndas.client_name}_${new Date().toISOString().split('T')[0]}.pdf`;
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

  const handleSignDocument = () => {
    if (tokenData?.ndas?.esign_url) {
      window.open(tokenData.ndas.esign_url, '_blank');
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

  if (error || !tokenData) {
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

  const nda = tokenData.ndas;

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

        {/* Action Buttons */}
        <div className="flex gap-4 justify-center mb-8">
          {nda.esign_url && (
            <Button onClick={() => setShowDocumentViewer(true)} className="flex items-center gap-2">
              <Eye className="w-4 h-4" />
              View Document
            </Button>
          )}
          {nda.status === 'signed' && (
            <Button onClick={handleDownloadPDF} className="flex items-center gap-2" variant="outline">
              <Download className="w-4 h-4" />
              Download PDF
            </Button>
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
                  <p className="mt-1 font-medium">{nda.client_name}</p>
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

                <div>
                  <label className="text-sm font-medium text-gray-500">Access Expires</label>
                  <p className="mt-1 text-sm">{new Date(tokenData.expires_at).toLocaleString()}</p>
                </div>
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
                    dangerouslySetInnerHTML={{ __html: nda.content }}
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
            title={`NDA - ${nda.client_name}`}
            ndaId={nda.id}
            token={token || undefined}
          />
        )}
      </div>
    </div>
  );
}