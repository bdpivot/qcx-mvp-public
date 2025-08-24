import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { FileText, Download, ExternalLink, CheckCircle, Eye } from "lucide-react";
import { DocumentPreview } from "@/components/DocumentPreview";

export default function CustomerNDAPortal() {
  const { token } = useParams<{ token: string }>();
  const { toast } = useToast();
  
  const [loading, setLoading] = useState(true);
  const [nda, setNda] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (token) {
      fetchNDAByToken();
    }
  }, [token]);

  const fetchNDAByToken = async () => {
    try {
      // For this demo, we'll use the token as the NDA ID
      // In production, you'd want to create a secure token system
      const { data, error } = await supabase
        .from('ndas')
        .select(`
          *,
          legal_templates(name),
          profiles!rep_id(full_name, company_name)
        `)
        .eq('id', token)
        .single();

      if (error) throw error;
      setNda(data);
    } catch (error) {
      console.error('Error fetching NDA:', error);
      setError('NDA not found or access denied');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadPDF = async () => {
    if (!nda || nda.status !== 'signed') {
      toast({
        title: "Download Not Available",
        description: "PDF download is only available for signed NDAs",
        variant: "destructive",
      });
      return;
    }

    try {
      // Get the current session token
      const { data: { session } } = await supabase.auth.getSession();
      
      // Call the download-nda edge function
      const downloadUrl = `https://xckbpzgkkbjoutgvtpjr.supabase.co/functions/v1/download-nda?nda_id=${nda.id}`;
      
      const response = await fetch(downloadUrl, {
        headers: {
          'Authorization': `Bearer ${session?.access_token || ''}`
        }
      });

      if (!response.ok) {
        throw new Error('Failed to download PDF');
      }

      // Get the PDF blob
      const pdfBlob = await response.blob();
      
      // Create download link
      const url = window.URL.createObjectURL(pdfBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `NDA-${nda.client_name}-${new Date().toLocaleDateString()}.pdf`;
      
      // Trigger download
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      // Clean up
      window.URL.revokeObjectURL(url);

      toast({
        title: "Download Started",
        description: "Your signed NDA PDF has been downloaded",
      });
    } catch (error) {
      console.error('Download error:', error);
      toast({
        title: "Download Failed",
        description: "Failed to download the signed NDA",
        variant: "destructive",
      });
    }
  };

  const handlePreviewPDF = async () => {
    if (!nda) return;

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const downloadUrl = `https://xckbpzgkkbjoutgvtpjr.supabase.co/functions/v1/download-nda?nda_id=${nda.id}&inline=true`;
      
      const response = await fetch(downloadUrl, {
        headers: {
          'Authorization': `Bearer ${session?.access_token || ''}`
        }
      });

      if (!response.ok) {
        throw new Error('Failed to preview document');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      window.open(url, '_blank');

      toast({
        title: "Preview Opened",
        description: "PDF preview opened in new tab",
      });
    } catch (error) {
      console.error('Preview error:', error);
      toast({
        title: "Preview Failed",
        description: "Failed to preview the PDF. Please try again.",
        variant: "destructive",
      });
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'signed': return 'bg-green-500';
      case 'sent': return 'bg-blue-500';
      case 'expired': return 'bg-red-500';
      default: return 'bg-gray-500';
    }
  };

  const getESignStatusColor = (status: string) => {
    switch (status) {
      case 'signed': return 'bg-green-500';
      case 'sent': return 'bg-blue-500';
      case 'failed': case 'expired': return 'bg-red-500';
      default: return 'bg-yellow-500';
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (error || !nda) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="p-12 text-center">
            <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold mb-2">Access Denied</h3>
            <p className="text-muted-foreground">
              {error || "The requested NDA could not be found or you don't have permission to access it."}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-muted">
      <header className="border-b bg-card/50 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 bg-gradient-to-r from-primary to-primary-glow rounded-lg flex items-center justify-center">
                <FileText className="h-4 w-4 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-xl font-bold">Non-Disclosure Agreement</h1>
                <p className="text-sm text-muted-foreground">
                  From {nda.profiles?.company_name || 'Company'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {nda.status === 'signed' && (
                <>
                  <Button onClick={handlePreviewPDF} variant="outline">
                    <Eye className="h-4 w-4 mr-2" />
                    Preview PDF
                  </Button>
                  <Button onClick={handleDownloadPDF}>
                    <Download className="h-4 w-4 mr-2" />
                    Download PDF
                  </Button>
                </>
              )}
              {nda.esign_url && nda.status !== 'signed' && (
                <Button asChild>
                  <a href={nda.esign_url} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-4 w-4 mr-2" />
                    Sign Document
                  </a>
                </Button>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8">
        {/* Status Banner */}
        {nda.status === 'signed' && (
          <Card className="mb-6 border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-950/30">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <CheckCircle className="h-5 w-5 text-green-600" />
                <div>
                  <h3 className="font-semibold text-green-800 dark:text-green-200">
                    NDA Successfully Signed
                  </h3>
                  <p className="text-sm text-green-700 dark:text-green-300">
                    This NDA was signed on {new Date(nda.signed_at).toLocaleDateString()}. 
                    You can download the final PDF document using the button above.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* NDA Information */}
          <div className="lg:col-span-1">
            <Card>
              <CardHeader>
                <CardTitle>Document Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Status</label>
                  <div className="flex items-center gap-2 mt-1">
                    <Badge className={`${getStatusColor(nda.status)} text-white`}>
                      {nda.status.charAt(0).toUpperCase() + nda.status.slice(1)}
                    </Badge>
                    {nda.esign_status && (
                      <Badge className={`${getESignStatusColor(nda.esign_status)} text-white`}>
                        {nda.esign_status.charAt(0).toUpperCase() + nda.esign_status.slice(1)}
                      </Badge>
                    )}
                  </div>
                </div>
                
                
                
                {nda.client_company && (
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Your Company</label>
                    <p className="mt-1">{nda.client_company}</p>
                  </div>
                )}
                
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Template</label>
                  <p className="mt-1">{nda.legal_templates?.name}</p>
                </div>
                
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Representative</label>
                  <p className="mt-1">{nda.profiles?.full_name}</p>
                </div>
                
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Created</label>
                  <p className="mt-1">{new Date(nda.created_at).toLocaleDateString()}</p>
                </div>
                
                {nda.expires_at && (
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Expires</label>
                    <p className="mt-1">{new Date(nda.expires_at).toLocaleDateString()}</p>
                  </div>
                )}
                
                {nda.signed_at && (
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Signed</label>
                    <p className="mt-1">{new Date(nda.signed_at).toLocaleDateString()}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* NDA Content */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle>Non-Disclosure Agreement</CardTitle>
                <CardDescription>
                  Please review the terms of this agreement carefully
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <DocumentPreview 
                  title="Non-Disclosure Agreement"
                  content={nda.content}
                  filename={`NDA-${nda.client_name}`}
                  type="nda"
                />
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}