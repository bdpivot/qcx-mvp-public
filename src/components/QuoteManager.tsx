import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { formatCurrency, formatNumber } from '@/lib/formatters';
import { 
  Search, 
  Edit, 
  Eye, 
  Copy, 
  Download, 
  Calculator,
  Calendar,
  DollarSign,
  Users
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';

interface Quote {
  id: string;
  quote_number: string;
  company_name_masked: string;
  contact_name_masked: string;
  total_amount: number;
  status: string;
  created_at: string;
  quote_data: any;
  rep_id: string;
  approval_required: boolean;
  approval_status: string;
  esign_status: string;
}

export function QuoteManager() {
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [filteredQuotes, setFilteredQuotes] = useState<Quote[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();
  const { profile } = useAuth();

  useEffect(() => {
    fetchQuotes();
  }, []);

  useEffect(() => {
    filterQuotes();
  }, [quotes, searchTerm, statusFilter]);

  const fetchQuotes = async () => {
    try {
      const { data, error } = await supabase.rpc('get_quotes_list');

      if (error) throw error;
      setQuotes(data || []);
    } catch (error) {
      console.error('Error fetching quotes:', error);
      toast({
        title: "Error",
        description: "Failed to fetch quotes",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const filterQuotes = () => {
    let filtered = quotes;

    if (searchTerm) {
      filtered = filtered.filter(quote => 
        quote.company_name_masked.toLowerCase().includes(searchTerm.toLowerCase()) ||
        quote.contact_name_masked.toLowerCase().includes(searchTerm.toLowerCase()) ||
        quote.quote_number.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (statusFilter !== 'all') {
      filtered = filtered.filter(quote => quote.status === statusFilter);
    }

    setFilteredQuotes(filtered);
  };

  const duplicateQuote = async (quote: Quote) => {
    try {
      const newQuoteData = {
        ...quote,
        quote_number: `${quote.quote_number}-COPY-${Date.now()}`,
        status: 'draft',
        id: undefined,
        created_at: undefined,
        rep_id: profile?.id || null,
      } as any;

      const { data, error } = await supabase
        .from('quotes')
        .insert(newQuoteData)
        .select()
        .single();

      if (error) throw error;

      toast({
        title: "Success",
        description: "Quote duplicated successfully"
      });

      fetchQuotes();
    } catch (error) {
      console.error('Error duplicating quote:', error);
      toast({
        title: "Error",
        description: "Failed to duplicate quote",
        variant: "destructive"
      });
    }
  };

  const openWhatIfScenarios = (quote: Quote) => {
    // Store quote data in sessionStorage for What-If Scenarios
    sessionStorage.setItem('whatIfQuoteData', JSON.stringify(quote));
    // Use window.open to navigate to avoid the spinner issue
    window.open('/admin/pricing?tab=scenarios', '_blank', 'noopener,noreferrer');
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'draft': return 'bg-gray-100 text-gray-800';
      case 'sent': return 'bg-blue-100 text-blue-800';
      case 'viewed': return 'bg-yellow-100 text-yellow-800';
      case 'signed': return 'bg-green-100 text-green-800';
      case 'rejected': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getQuoteType = (quoteData: any) => {
    if (quoteData?.type === 'managed_services') {
      return 'Managed Services';
    }
    return 'Standard Quote';
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center">Loading quotes...</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <DollarSign className="w-5 h-5" />
            Quote Management
          </CardTitle>
          <CardDescription>
            View, edit, and manage all your quotes in one place
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
                <Input
                  placeholder="Search quotes by company, contact, or quote number..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <div className="w-full sm:w-48">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full p-2 border rounded-md"
              >
                <option value="all">All Statuses</option>
                <option value="draft">Draft</option>
                <option value="sent">Sent</option>
                <option value="viewed">Viewed</option>
                <option value="signed">Signed</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card className="p-4">
              <div className="text-2xl font-bold">{formatNumber(quotes.length)}</div>
              <div className="text-sm text-muted-foreground">Total Quotes</div>
            </Card>
            <Card className="p-4">
              <div className="text-2xl font-bold text-green-600">
                {formatCurrency(quotes.reduce((sum, q) => sum + q.total_amount, 0))}
              </div>
              <div className="text-sm text-muted-foreground">Total Value</div>
            </Card>
            <Card className="p-4">
              <div className="text-2xl font-bold text-blue-600">
                {quotes.filter(q => q.status === 'sent').length}
              </div>
              <div className="text-sm text-muted-foreground">Pending</div>
            </Card>
            <Card className="p-4">
              <div className="text-2xl font-bold text-green-600">
                {quotes.filter(q => q.status === 'signed').length}
              </div>
              <div className="text-sm text-muted-foreground">Signed</div>
            </Card>
          </div>

          {/* Quotes Table */}
          <div className="border rounded-lg overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Quote #</TableHead>
                  <TableHead>Company</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="text-center">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredQuotes.map((quote) => (
                  <TableRow key={quote.id}>
                    <TableCell className="font-medium">
                      {quote.quote_number}
                    </TableCell>
                    <TableCell>{quote.company_name_masked}</TableCell>
                    <TableCell>
                      <div>
                        <div className="font-medium">{quote.contact_name_masked}</div>
                        <div className="text-sm text-muted-foreground">
                          Protected
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {getQuoteType(quote.quote_data)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {formatCurrency(quote.total_amount)}
                    </TableCell>
                    <TableCell>
                      <Badge className={getStatusColor(quote.status)}>
                        {quote.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1 text-sm text-muted-foreground">
                        <Calendar className="w-3 h-3" />
                        {new Date(quote.created_at).toLocaleDateString()}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openWhatIfScenarios(quote)}
                          title="What-If Scenarios"
                        >
                          <Calculator className="w-3 h-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => duplicateQuote(quote)}
                          title="Duplicate Quote"
                        >
                          <Copy className="w-3 h-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          title="Edit Quote"
                          onClick={() => {
                            // Store quote for editing
                            sessionStorage.setItem('editQuoteData', JSON.stringify(quote));
                            if (quote.quote_data?.type === 'managed_services') {
                              window.location.reload(); // Reload to pick up the edit data
                            } else {
                              window.open(`/quotes/edit/${quote.id}`, '_blank');
                            }
                          }}
                        >
                          <Edit className="w-3 h-3" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {filteredQuotes.length === 0 && (
            <div className="text-center py-12">
              <DollarSign className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-medium mb-2">No quotes found</h3>
              <p className="text-muted-foreground mb-4">
                {searchTerm || statusFilter !== 'all' 
                  ? 'Try adjusting your search or filter criteria'
                  : 'Create your first quote to get started'}
              </p>
              <Button asChild>
                <Link to="/quotes/new">Create New Quote</Link>
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}