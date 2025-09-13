import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DocumentViewer } from "@/components/DocumentViewer";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { FileSignature, ArrowLeft, Send, Download, ExternalLink, Eye } from "lucide-react";

export default function NDADetails() {
  const { id } = useParams<{ id: string }>();
  const { profile } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [showDocumentViewer, setShowDocumentViewer] = useState(false);
  const [nda, setNda] = useState<any>(null);

  useEffect(() => {
    if (id) {
      fetchNDA();
    }
  }, [id]);

  const fetchNDA = async () => {
    try {
      const { data, error } = await supabase
        .from('ndas')
        .select(`
          *,
          legal_templates!template_id(name),
          profiles!rep_id(full_name, company_name)
        `)
        .eq('id', id)
        .maybeSingle();

      if (error) throw error;
      setNda(data);
    } catch (error) {
      console.error('Error fetching NDA:', error);
      toast({
        title: "Error",
        description: "Failed to load NDA details",
        variant: "destructive",
      });
      navigate('/nda/list');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadPDF = async () => {
    if (!nda) {
      console.error('No NDA data available for download');
      return;
    }

    try {
      console.log('Starting PDF download for NDA:', nda.id);
      
      // Import client-side PDF generator
      const { generateNDAPDF, downloadPDFBlob, downloadHTMLFallback } = await import('@/lib/clientPdfGenerator');
      
      toast({
        title: "Generating PDF",
        description: "Creating your NDA document...",
      });
      
      // Load PDF format settings and company settings
      let formatConfig = null;
      let companySettings = null;
      
      try {
        // Load PDF format settings from localStorage
        const savedConfig = localStorage.getItem('pdfFormatConfig');
        if (savedConfig) {
          formatConfig = JSON.parse(savedConfig);
          console.log('Loaded PDF format config:', formatConfig);
        } else {
          console.log('No saved PDF format config found, using defaults');
        }
        
        // Load company settings for logo and colors
        const { data: companyData } = await supabase
          .from('company_settings')
          .select('*')
          .limit(1)
          .maybeSingle();
        
        if (companyData) {
          companySettings = companyData;
          
          // Keep hex colors as-is (no conversion needed)
          if (formatConfig && companySettings.primary_color) {
            formatConfig.primaryColor = companySettings.primary_color;
          }
          
          // Add company logo if available
          if (formatConfig && companySettings.company_logo_url) {
            formatConfig.logoUrl = companySettings.company_logo_url;
          }
        }
        
        console.log('Final format config to be used:', formatConfig);
        
      } catch (error) {
        console.warn('Could not load format/company settings:', error);
      }
      
      const result = await generateNDAPDF(nda, undefined, formatConfig);
      
      if (result.success && result.pdfBlob) {
        console.log('PDF generated successfully, downloading...');
        downloadPDFBlob(result.pdfBlob, `NDA_${nda.client_company || nda.client_name}`);
        toast({ 
          title: "Success", 
          description: "PDF downloaded successfully with current format settings" 
        });
      } else {
        // Fallback to HTML download with instructions
        console.warn('PDF generation failed, using HTML fallback:', result.error);
        downloadHTMLFallback(nda.content, `NDA_${nda.client_company || nda.client_name}`);
        toast({ 
          title: "HTML Download", 
          description: "PDF generation failed. Downloaded HTML file instead - use your browser's print function to save as PDF." 
        });
      }
    } catch (error) {
      console.error('Download error:', error);
      toast({ 
        title: "Error", 
        description: "Failed to generate document. Please try again.", 
        variant: "destructive" 
      });
    }
  };

  // Helper function to convert hex to HSL
  const hexToHsl = (hex: string) => {
    const r = parseInt(hex.slice(1, 3), 16) / 255;
    const g = parseInt(hex.slice(3, 5), 16) / 255;
    const b = parseInt(hex.slice(5, 7), 16) / 255;
    
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0, s = 0, l = (max + min) / 2;
    
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      
      switch (max) {
        case r: h = (g - b) / d + (g < b ? 6 : 0); break;
        case g: h = (b - r) / d + 2; break;
        case b: h = (r - g) / d + 4; break;
      }
      h /= 6;
    }
    
    return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
  };

  const handleSendNDA = async () => {
    if (!nda) return;
    
    setSending(true);
    try {
      const { data, error } = await supabase.functions.invoke('send-nda', {
        body: { ndaId: nda.id }
      });

      if (error) throw error;

      toast({
        title: "NDA Sent",
        description: "NDA has been sent to the client for signature",
      });

      // Refresh NDA data
      await fetchNDA();
    } catch (error: any) {
      console.error('Error sending NDA:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to send NDA",
        variant: "destructive",
      });
    } finally {
      setSending(false);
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

  if (!nda) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-semibold mb-2">NDA Not Found</h2>
          <Button onClick={() => navigate('/nda/list')}>Back to NDAs</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-muted">
      <header className="border-b bg-card/50 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button variant="ghost" size="sm" onClick={() => navigate('/nda/list')}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to NDAs
              </Button>
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 bg-gradient-to-r from-primary to-primary-glow rounded-lg flex items-center justify-center">
                  <FileSignature className="h-4 w-4 text-primary-foreground" />
                </div>
                <div>
                  <h1 className="text-xl font-bold">NDA Details</h1>
                  <p className="text-sm text-muted-foreground">{nda.client_name}</p>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {nda.status === 'draft' && (
                <Button onClick={handleSendNDA} disabled={sending}>
                  <Send className="h-4 w-4 mr-2" />
                  {sending ? "Sending..." : "Send for Signature"}
                </Button>
              )}
              {nda.status === 'sent' && (
                <Button onClick={handleSendNDA} disabled={sending} variant="outline">
                  <Send className="h-4 w-4 mr-2" />
                  {sending ? "Resending..." : "Resend NDA"}
                </Button>
              )}
              <Button variant="outline" onClick={() => setShowDocumentViewer(true)}>
                <Eye className="h-4 w-4 mr-2" />
                View Document
              </Button>
              <Button variant="outline" onClick={handleDownloadPDF}>
                <Download className="h-4 w-4 mr-2" />
                Download PDF
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* NDA Information */}
          <div className="lg:col-span-1">
            <Card>
              <CardHeader>
                <CardTitle>NDA Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Status</label>
                  <div className="flex items-center gap-2 mt-1">
                    <Badge className={`${getStatusColor(nda.status)} text-white`}>
                      {nda.status}
                    </Badge>
                    <Badge className={`${getESignStatusColor(nda.esign_status)} text-white`}>
                      {nda.esign_status}
                    </Badge>
                  </div>
                </div>
                
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Client Name</label>
                  <p className="mt-1">{nda.client_name}</p>
                </div>
                
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Client Email</label>
                  <p className="mt-1">{nda.client_email}</p>
                </div>
                
                {nda.client_company && (
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Client Company</label>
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
                <CardTitle>NDA Content</CardTitle>
                <CardDescription>
                  Preview of the Non-Disclosure Agreement
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="prose prose-sm max-w-none">
                  <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed">
                    {nda.content}
                  </pre>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>

      {/* Document Viewer Modal */}
      <DocumentViewer
        isOpen={showDocumentViewer}
        onClose={() => setShowDocumentViewer(false)}
        pdfUrl={nda.esign_url || ''}
        title={`NDA - ${nda.client_name}`}
        ndaId={nda.id}
      />
    </div>
  );
}