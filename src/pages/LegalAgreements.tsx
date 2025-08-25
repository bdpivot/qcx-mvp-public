import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { 
  FileSignature, 
  ArrowLeft, 
  Plus, 
  Eye, 
  ExternalLink, 
  Search,
  Download,
  Calculator,
  FileText
} from "lucide-react";

interface DocumentItem {
  id: string;
  type: 'nda' | 'quote';
  title: string;
  client_name: string;
  client_email: string;
  client_company?: string;
  status: string;
  esign_status?: string;
  created_at: string;
  signed_at?: string;
  expires_at?: string;
  total_amount?: number;
  quote_number?: string;
  template_name?: string;
}

export default function LegalAgreements() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  
  const [loading, setLoading] = useState(true);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState("all");

  useEffect(() => {
    fetchDocuments();
  }, []);

  const fetchDocuments = async () => {
    try {
      const [ndaResponse, quoteResponse] = await Promise.all([
        // Fetch NDAs
        supabase
          .from('ndas')
          .select(`
            *,
            legal_templates(name)
          `)
          .order('created_at', { ascending: false }),
        
        // Fetch signed quotes
        supabase
          .from('quotes')
          .select('*')
          .in('status', ['signed', 'sent'])
          .order('created_at', { ascending: false })
      ]);

      if (ndaResponse.error) throw ndaResponse.error;
      if (quoteResponse.error) throw quoteResponse.error;

      const ndaDocuments: DocumentItem[] = (ndaResponse.data || []).map(nda => ({
        id: nda.id,
        type: 'nda' as const,
        title: `NDA - ${nda.client_name}`,
        client_name: nda.client_name,
        client_email: nda.client_email,
        client_company: nda.client_company,
        status: nda.status,
        esign_status: nda.esign_status,
        created_at: nda.created_at,
        signed_at: nda.signed_at,
        expires_at: nda.expires_at,
        template_name: nda.legal_templates?.name
      }));

      const quoteDocuments: DocumentItem[] = (quoteResponse.data || []).map(quote => ({
        id: quote.id,
        type: 'quote' as const,
        title: `Quote ${quote.quote_number} - ${quote.company_name}`,
        client_name: quote.contact_name,
        client_email: quote.contact_email,
        client_company: quote.company_name,
        status: quote.status,
        esign_status: quote.esign_status,
        created_at: quote.created_at,
        total_amount: quote.total_amount,
        quote_number: quote.quote_number
      }));

      setDocuments([...ndaDocuments, ...quoteDocuments].sort((a, b) => 
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      ));
    } catch (error) {
      console.error('Error fetching documents:', error);
      toast({
        title: "Error",
        description: "Failed to load documents",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'signed': return 'bg-success text-success-foreground';
      case 'sent': return 'bg-info text-info-foreground';
      case 'expired': return 'bg-destructive text-destructive-foreground';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  const getESignStatusColor = (status: string) => {
    switch (status) {
      case 'signed': return 'bg-success text-success-foreground';
      case 'sent': return 'bg-info text-info-foreground';
      case 'failed': case 'expired': return 'bg-destructive text-destructive-foreground';
      default: return 'bg-warning text-warning-foreground';
    }
  };

  const filteredDocuments = documents.filter(doc => {
    const matchesSearch = 
      doc.client_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      doc.client_email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (doc.client_company && doc.client_company.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (doc.quote_number && doc.quote_number.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesTab = activeTab === 'all' || 
      (activeTab === 'ndas' && doc.type === 'nda') ||
      (activeTab === 'quotes' && doc.type === 'quote');

    return matchesSearch && matchesTab;
  });

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-muted">
      <header className="border-b bg-card/50 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button variant="ghost" size="sm" onClick={() => navigate(-1)}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back
              </Button>
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 bg-gradient-to-r from-primary to-primary-glow rounded-lg flex items-center justify-center">
                  <FileSignature className="h-4 w-4 text-primary-foreground" />
                </div>
                <div>
                  <h1 className="text-xl font-bold">Legal Agreements</h1>
                  <p className="text-sm text-muted-foreground">Manage NDAs, quotes, and contracts</p>
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" asChild>
                <Link to="/quotes/new">
                  <Calculator className="h-4 w-4 mr-2" />
                  New Quote
                </Link>
              </Button>
              <Button asChild>
                <Link to="/nda/new">
                  <Plus className="h-4 w-4 mr-2" />
                  New NDA
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8">
        <Card>
          <CardHeader>
            <div className="flex flex-col sm:flex-row justify-between gap-4">
              <div>
                <CardTitle>Legal Documents</CardTitle>
                <CardDescription>
                  All your NDAs, signed quotes, and contracts in one place
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Search className="h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search documents..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-64"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="all">All Documents ({documents.length})</TabsTrigger>
                <TabsTrigger value="ndas">
                  NDAs ({documents.filter(d => d.type === 'nda').length})
                </TabsTrigger>
                <TabsTrigger value="quotes">
                  Signed Quotes ({documents.filter(d => d.type === 'quote').length})
                </TabsTrigger>
              </TabsList>

              <TabsContent value="all" className="space-y-4">
                {filteredDocuments.length === 0 ? (
                  <div className="text-center py-12">
                    <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <h3 className="text-lg font-semibold mb-2">No Documents Found</h3>
                    <p className="text-muted-foreground mb-4">
                      {searchTerm ? "No documents match your search criteria" : "Create your first legal document to get started"}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {filteredDocuments.map((doc) => (
                      <Card key={`${doc.type}-${doc.id}`} className="hover:shadow-md transition-shadow">
                        <CardContent className="p-6">
                          <div className="flex items-center justify-between">
                            <div className="flex-1">
                              <div className="flex items-center gap-3 mb-2">
                                <div className="flex items-center gap-2">
                                  {doc.type === 'nda' ? (
                                    <FileSignature className="h-4 w-4 text-muted-foreground" />
                                  ) : (
                                    <Calculator className="h-4 w-4 text-muted-foreground" />
                                  )}
                                  <h3 className="font-semibold text-lg">{doc.title}</h3>
                                </div>
                                <Badge className={getStatusColor(doc.status)}>
                                  {doc.status}
                                </Badge>
                                {doc.esign_status && (
                                  <Badge className={getESignStatusColor(doc.esign_status)}>
                                    {doc.esign_status}
                                  </Badge>
                                )}
                              </div>
                              <div className="space-y-1 text-sm text-muted-foreground">
                                <p><span className="font-medium">Client:</span> {doc.client_name}</p>
                                <p><span className="font-medium">Email:</span> {doc.client_email}</p>
                                {doc.client_company && (
                                  <p><span className="font-medium">Company:</span> {doc.client_company}</p>
                                )}
                                {doc.total_amount && (
                                  <p><span className="font-medium">Amount:</span> ${doc.total_amount.toLocaleString()}</p>
                                )}
                                {doc.template_name && (
                                  <p><span className="font-medium">Template:</span> {doc.template_name}</p>
                                )}
                                <p><span className="font-medium">Created:</span> {new Date(doc.created_at).toLocaleDateString()}</p>
                                {doc.signed_at && (
                                  <p><span className="font-medium">Signed:</span> {new Date(doc.signed_at).toLocaleDateString()}</p>
                                )}
                                {doc.expires_at && (
                                  <p><span className="font-medium">Expires:</span> {new Date(doc.expires_at).toLocaleDateString()}</p>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Button variant="outline" size="sm" asChild>
                                <Link to={doc.type === 'nda' ? `/nda/${doc.id}` : `/quotes/edit/${doc.id}`}>
                                  <Eye className="h-4 w-4 mr-2" />
                                  View
                                </Link>
                              </Button>
                              {doc.status === 'signed' && doc.type === 'nda' && (
                                <Button variant="outline" size="sm" asChild>
                                  <a href={`/customer/nda/${doc.id}`} target="_blank" rel="noopener noreferrer">
                                    <ExternalLink className="h-4 w-4 mr-2" />
                                    Customer View
                                  </a>
                                </Button>
                              )}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="ndas" className="space-y-4">
                {filteredDocuments.filter(d => d.type === 'nda').map((doc) => (
                  <Card key={doc.id} className="hover:shadow-md transition-shadow">
                    <CardContent className="p-6">
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <div className="flex items-center gap-2">
                              <FileSignature className="h-4 w-4 text-muted-foreground" />
                              <h3 className="font-semibold text-lg">{doc.client_name}</h3>
                            </div>
                            <Badge className={getStatusColor(doc.status)}>
                              {doc.status}
                            </Badge>
                            {doc.esign_status && (
                              <Badge className={getESignStatusColor(doc.esign_status)}>
                                {doc.esign_status}
                              </Badge>
                            )}
                          </div>
                          <div className="space-y-1 text-sm text-muted-foreground">
                            <p><span className="font-medium">Email:</span> {doc.client_email}</p>
                            {doc.client_company && (
                              <p><span className="font-medium">Company:</span> {doc.client_company}</p>
                            )}
                            {doc.template_name && (
                              <p><span className="font-medium">Template:</span> {doc.template_name}</p>
                            )}
                            <p><span className="font-medium">Created:</span> {new Date(doc.created_at).toLocaleDateString()}</p>
                            {doc.expires_at && (
                              <p><span className="font-medium">Expires:</span> {new Date(doc.expires_at).toLocaleDateString()}</p>
                            )}
                            {doc.signed_at && (
                              <p><span className="font-medium">Signed:</span> {new Date(doc.signed_at).toLocaleDateString()}</p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button variant="outline" size="sm" asChild>
                            <Link to={`/nda/${doc.id}`}>
                              <Eye className="h-4 w-4 mr-2" />
                              View
                            </Link>
                          </Button>
                          {doc.status === 'signed' && (
                            <Button variant="outline" size="sm" asChild>
                              <a href={`/customer/nda/${doc.id}`} target="_blank" rel="noopener noreferrer">
                                <ExternalLink className="h-4 w-4 mr-2" />
                                Customer View
                              </a>
                            </Button>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </TabsContent>

              <TabsContent value="quotes" className="space-y-4">
                {filteredDocuments.filter(d => d.type === 'quote').map((doc) => (
                  <Card key={doc.id} className="hover:shadow-md transition-shadow">
                    <CardContent className="p-6">
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <div className="flex items-center gap-2">
                              <Calculator className="h-4 w-4 text-muted-foreground" />
                              <h3 className="font-semibold text-lg">Quote {doc.quote_number}</h3>
                            </div>
                            <Badge className={getStatusColor(doc.status)}>
                              {doc.status}
                            </Badge>
                            {doc.esign_status && (
                              <Badge className={getESignStatusColor(doc.esign_status)}>
                                {doc.esign_status}
                              </Badge>
                            )}
                          </div>
                          <div className="space-y-1 text-sm text-muted-foreground">
                            <p><span className="font-medium">Client:</span> {doc.client_name}</p>
                            <p><span className="font-medium">Email:</span> {doc.client_email}</p>
                            {doc.client_company && (
                              <p><span className="font-medium">Company:</span> {doc.client_company}</p>
                            )}
                            {doc.total_amount && (
                              <p><span className="font-medium">Amount:</span> ${doc.total_amount.toLocaleString()}</p>
                            )}
                            <p><span className="font-medium">Created:</span> {new Date(doc.created_at).toLocaleDateString()}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button variant="outline" size="sm" asChild>
                            <Link to={`/quotes/edit/${doc.id}`}>
                              <Eye className="h-4 w-4 mr-2" />
                              View
                            </Link>
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}