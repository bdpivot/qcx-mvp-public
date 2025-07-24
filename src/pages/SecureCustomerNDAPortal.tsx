import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { FileSignature, Download, ExternalLink, Clock, User, Building, CheckCircle2, AlertCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface NDAData {
  id: string;
  client_name: string;
  client_email: string;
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

export default function SecureCustomerNDAPortal() {
  const { token } = useParams<{ token: string }>();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [nda, setNda] = useState<NDAData | null>(null);
  const [tokenData, setTokenData] = useState<TokenData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (token) {
      fetchNDAByToken();
    }
  }, [token]);

  const fetchNDAByToken = async () => {
    try {
      setLoading(true);
      setError(null);

      // First, validate the token and get NDA ID
      const { data: tokenInfo, error: tokenError } = await supabase
        .from('nda_access_tokens')
        .select('*')
        .eq('token', token)
        .gt('expires_at', new Date().toISOString())
        .maybeSingle();

      if (tokenError) throw tokenError;
      
      if (!tokenInfo) {
        setError("Invalid or expired access token");
        return;
      }

      setTokenData(tokenInfo);

      // Update access tracking
      await supabase
        .from('nda_access_tokens')
        .update({ 
          accessed_at: new Date().toISOString(),
          access_count: tokenInfo.access_count + 1
        })
        .eq('id', tokenInfo.id);

      // Fetch NDA details
      const { data: ndaData, error: ndaError } = await supabase
        .from('ndas')
        .select(`
          *,
          legal_templates!template_id(name),
          profiles!rep_id(full_name, company_name)
        `)
        .eq('id', tokenInfo.nda_id)
        .maybeSingle();

      if (ndaError) throw ndaError;
      
      if (!ndaData) {
        setError("NDA not found");
        return;
      }

      setNda(ndaData);

      // Log access in security audit
      await supabase
        .from('security_audit_log')
        .insert({
          event_type: 'nda_access',
          resource_type: 'nda',
          resource_id: ndaData.id,
          details: {
            token_id: tokenInfo.id,
            access_count: tokenInfo.access_count + 1,
            client_email: ndaData.client_email
          }
        });

    } catch (error: any) {
      console.error('Error fetching NDA:', error);
      setError("Failed to load NDA details");
      toast({
        title: "Error",
        description: "Failed to load NDA details",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadPDF = async () => {
    if (!nda) return;

    try {
      if (nda.status !== 'signed' || nda.esign_status !== 'signed') {
        toast({
          title: "Document Not Ready",
          description: "The NDA must be signed before downloading the PDF.",
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Download Started",
        description: "The signed NDA PDF is being prepared for download.",
      });

      // Log download attempt
      await supabase
        .from('security_audit_log')
        .insert({
          event_type: 'nda_download',
          resource_type: 'nda',
          resource_id: nda.id,
          details: {
            token_id: tokenData?.id,
            client_email: nda.client_email
          }
        });

    } catch (error) {
      console.error('Error downloading PDF:', error);
      toast({
        title: "Download Error",
        description: "Failed to download the PDF. Please try again.",
        variant: "destructive",
      });
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'signed': return 'bg-green-100 text-green-800 border-green-200';
      case 'sent': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'draft': return 'bg-gray-100 text-gray-800 border-gray-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getESignStatusColor = (status: string) => {
    switch (status) {
      case 'signed': return 'bg-green-100 text-green-800 border-green-200';
      case 'pending': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'expired': return 'bg-red-100 text-red-800 border-red-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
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
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-red-600">
              <AlertCircle className="h-5 w-5" />
              Access Error
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground mb-4">
              {error || "Unable to access this NDA. The link may be invalid or expired."}
            </p>
            <Button onClick={() => navigate('/')}>
              Return to Home
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const isTokenExpiring = tokenData && new Date(tokenData.expires_at) < new Date(Date.now() + 24 * 60 * 60 * 1000);

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-muted">
      <header className="border-b bg-card/50 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 bg-gradient-to-r from-primary to-primary-glow rounded-lg flex items-center justify-center">
                <FileSignature className="h-4 w-4 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-xl font-bold">{nda.legal_templates?.name || 'Non-Disclosure Agreement'}</h1>
                <p className="text-sm text-muted-foreground">
                  {nda.profiles?.company_name || 'Company'} • Secure Portal
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {nda.status === 'signed' && (
                <Button onClick={handleDownloadPDF} variant="outline">
                  <Download className="h-4 w-4 mr-2" />
                  Download PDF
                </Button>
              )}
              {nda.esign_url && nda.status !== 'signed' && (
                <Button asChild>
                  <a href={nda.esign_url} target="_blank" rel="noopener noreferrer">
                    <FileSignature className="h-4 w-4 mr-2" />
                    Sign Document
                  </a>
                </Button>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8">
        {/* Alerts */}
        {nda.status === 'signed' && (
          <Alert className="mb-6 border-green-200 bg-green-50">
            <CheckCircle2 className="h-4 w-4 text-green-600" />
            <AlertDescription className="text-green-800">
              This NDA has been successfully signed and is now in effect.
            </AlertDescription>
          </Alert>
        )}

        {isTokenExpiring && (
          <Alert className="mb-6 border-yellow-200 bg-yellow-50">
            <Clock className="h-4 w-4 text-yellow-600" />
            <AlertDescription className="text-yellow-800">
              This secure link will expire soon. Please complete any necessary actions.
            </AlertDescription>
          </Alert>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Document Information */}
          <div className="lg:col-span-1">
            <Card>
              <CardHeader>
                <CardTitle>Document Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Status</label>
                  <div className="mt-1">
                    <Badge className={getStatusColor(nda.status)}>
                      {nda.status.charAt(0).toUpperCase() + nda.status.slice(1)}
                    </Badge>
                  </div>
                </div>

                <div>
                  <label className="text-sm font-medium text-muted-foreground">E-Signature Status</label>
                  <div className="mt-1">
                    <Badge className={getESignStatusColor(nda.esign_status)}>
                      {nda.esign_status.charAt(0).toUpperCase() + nda.esign_status.slice(1)}
                    </Badge>
                  </div>
                </div>

                <Separator />

                <div>
                  <label className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                    <User className="h-4 w-4" />
                    Client Information
                  </label>
                  <div className="mt-2 space-y-1">
                    <p className="text-sm font-medium">{nda.client_name}</p>
                    <p className="text-sm text-muted-foreground">{nda.client_email}</p>
                    {nda.client_company && (
                      <p className="text-sm text-muted-foreground">{nda.client_company}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                    <Building className="h-4 w-4" />
                    Template
                  </label>
                  <p className="text-sm mt-1">{nda.legal_templates?.name}</p>
                </div>

                <div>
                  <label className="text-sm font-medium text-muted-foreground">Representative</label>
                  <p className="text-sm mt-1">{nda.profiles?.full_name}</p>
                </div>

                <Separator />

                <div>
                  <label className="text-sm font-medium text-muted-foreground">Created</label>
                  <p className="text-sm mt-1">{new Date(nda.created_at).toLocaleDateString()}</p>
                </div>

                {nda.expires_at && (
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Expires</label>
                    <p className="text-sm mt-1">{new Date(nda.expires_at).toLocaleDateString()}</p>
                  </div>
                )}

                {nda.signed_at && (
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Signed</label>
                    <p className="text-sm mt-1">{new Date(nda.signed_at).toLocaleDateString()}</p>
                  </div>
                )}

                {tokenData && (
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Link Expires</label>
                    <p className="text-sm mt-1">{new Date(tokenData.expires_at).toLocaleDateString()}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Document Content */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle>NDA Content</CardTitle>
                <CardDescription>
                  Review the complete Non-Disclosure Agreement below
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="prose prose-sm max-w-none">
                  <div className="whitespace-pre-wrap text-sm leading-relaxed">
                    {nda.content}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}