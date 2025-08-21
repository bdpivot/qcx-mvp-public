import { useAuth } from "@/hooks/useAuth";
import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FileText, CheckCircle, Clock, DollarSign, ExternalLink, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { formatCurrency } from "@/lib/formatters";
import { useToast } from "@/hooks/use-toast";

interface Quote {
  id: string;
  quote_number: string;
  company_name: string;
  contact_name: string;
  contact_email: string;
  status: 'draft' | 'sent' | 'approved' | 'rejected';
  total_amount: number;
  expires_at: string | null;
  created_at: string;
  esign_status?: string;
  esign_url?: string;
}

interface Document {
  id: string;
  title: string;
  type: 'contract' | 'addendum' | 'nda';
  status: 'pending' | 'signed' | 'completed';
  signwell_url?: string;
  created_at: string;
  expires_at?: string;
}

export default function CustomerDashboard() {
  const { profile } = useAuth();
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  // Fetch customer quotes
  useEffect(() => {
    const fetchQuotes = async () => {
      if (!profile?.id) return;
      
      try {
        const { data, error } = await supabase
          .from('quotes')
          .select('*')
          .eq('customer_id', profile.id)
          .order('created_at', { ascending: false });

        if (error) {
          console.error('Error fetching quotes:', error);
          toast({
            title: "Error",
            description: "Failed to load quotes. Please refresh the page.",
            variant: "destructive"
          });
          return;
        }

        // Transform the data to match our Quote interface
        const transformedQuotes: Quote[] = (data || []).map(quote => ({
          id: quote.id,
          quote_number: quote.quote_number,
          company_name: quote.company_name,
          contact_name: quote.contact_name,
          contact_email: quote.contact_email,
          status: quote.status as 'draft' | 'sent' | 'approved' | 'rejected',
          total_amount: Number(quote.total_amount),
          expires_at: quote.expires_at,
          created_at: quote.created_at,
          esign_status: quote.esign_status || undefined,
          esign_url: quote.esign_url || undefined
        }));
        
        setQuotes(transformedQuotes);
      } catch (error) {
        console.error('Error:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchQuotes();
  }, [profile?.id, toast]);

  // Fetch documents from Signwell or database
  useEffect(() => {
    const fetchDocuments = async () => {
      // This would integrate with Signwell API to fetch documents
      // For now, we'll use mock data based on the existing quotes
      const mockDocuments: Document[] = quotes
        .filter(q => q.esign_url)
        .map(q => ({
          id: q.id,
          title: `${q.quote_number} - ${q.company_name}`,
          type: 'contract' as const,
          status: q.esign_status === 'completed' ? 'completed' : 'pending' as const,
          signwell_url: q.esign_url,
          created_at: q.created_at,
          expires_at: q.expires_at
        }));

      setDocuments(mockDocuments);
    };

    if (quotes.length > 0) {
      fetchDocuments();
    }
  }, [quotes]);

  const getQuoteStats = () => {
    const active = quotes.filter(q => q.status === 'sent' || q.status === 'draft').length;
    const approved = quotes.filter(q => q.status === 'approved').length;
    const pending = quotes.filter(q => q.status === 'sent').length;
    const totalValue = quotes
      .filter(q => q.status !== 'rejected')
      .reduce((sum, q) => sum + Number(q.total_amount), 0);

    return { active, approved, pending, totalValue };
  };

  const getDocumentStats = () => {
    const pendingSigning = documents.filter(d => d.status === 'pending').length;
    const completed = documents.filter(d => d.status === 'completed').length;
    
    return { pendingSigning, completed };
  };

  const handleViewQuote = (quote: Quote) => {
    // This would navigate to a quote detail page or open a modal
    toast({
      title: "Quote Details",
      description: `Opening quote ${quote.quote_number}...`,
    });
  };

  const handleSignDocument = (document: Document) => {
    if (document.signwell_url) {
      window.open(document.signwell_url, '_blank', 'noopener,noreferrer');
    } else {
      toast({
        title: "Document Not Available",
        description: "This document is not yet ready for signing.",
        variant: "destructive"
      });
    }
  };

  const stats = getQuoteStats();
  const docStats = getDocumentStats();

  if (loading) {
    return (
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
            <p className="mt-2 text-muted-foreground">Loading your dashboard...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-muted/20 to-success/5 p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-bold bg-gradient-to-r from-foreground to-muted-foreground bg-clip-text text-transparent">
            Customer Portal
          </h1>
          <p className="text-lg text-muted-foreground mt-1">Welcome, {profile?.full_name}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Quotes</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.active}</div>
            <p className="text-xs text-muted-foreground">Pending your review</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Approved</CardTitle>
            <CheckCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.approved}</div>
            <p className="text-xs text-muted-foreground">Successfully completed</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Documents to Sign</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{docStats.pendingSigning}</div>
            <p className="text-xs text-muted-foreground">Awaiting signature</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Value</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(stats.totalValue)}</div>
            <p className="text-xs text-muted-foreground">All active quotes</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Your Quotes</CardTitle>
            <CardDescription>Active quotes and their current status</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {quotes.length > 0 ? (
                quotes.slice(0, 5).map((quote) => (
                  <div key={quote.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-medium">{quote.quote_number}</p>
                        <Badge variant={
                          quote.status === 'approved' ? 'default' :
                          quote.status === 'sent' ? 'secondary' :
                          quote.status === 'draft' ? 'outline' : 'destructive'
                        }>
                          {quote.status}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">{quote.company_name}</p>
                      {quote.expires_at && (
                        <p className="text-xs text-muted-foreground">
                          Expires: {new Date(quote.expires_at).toLocaleDateString()}
                        </p>
                      )}
                    </div>
                    <div className="text-right space-y-2">
                      <p className="font-medium">{formatCurrency(Number(quote.total_amount))}</p>
                      <Button size="sm" onClick={() => handleViewQuote(quote)}>
                        Review Quote
                      </Button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-8">
                  <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">No quotes available</p>
                  <p className="text-sm text-muted-foreground">Contact your sales representative for new quotes</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Documents to Sign</CardTitle>
            <CardDescription>Contracts, addenda, and NDAs requiring your signature</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {documents.length > 0 ? (
                documents.map((document) => (
                  <div key={document.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-medium">{document.title}</p>
                        <Badge variant={
                          document.status === 'completed' ? 'default' :
                          document.status === 'signed' ? 'secondary' : 'outline'
                        }>
                          {document.status}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground capitalize">{document.type}</p>
                      {document.expires_at && (
                        <p className="text-xs text-muted-foreground">
                          Expires: {new Date(document.expires_at).toLocaleDateString()}
                        </p>
                      )}
                    </div>
                    <div className="text-right space-y-2">
                      {document.status === 'pending' && (
                        <Button size="sm" onClick={() => handleSignDocument(document)}>
                          <ExternalLink className="h-4 w-4 mr-2" />
                          Sign Document
                        </Button>
                      )}
                      {document.status === 'completed' && (
                        <Button size="sm" variant="outline" onClick={() => handleSignDocument(document)}>
                          <Download className="h-4 w-4 mr-2" />
                          Download
                        </Button>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-8">
                  <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">No documents available</p>
                  <p className="text-sm text-muted-foreground">Documents will appear here when ready for signature</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}