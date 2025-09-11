import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { formatCurrency } from '@/lib/formatters';
import { 
  Shield, 
  Eye, 
  CheckCircle, 
  XCircle, 
  Clock,
  DollarSign,
  Calendar,
  User
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';

interface Quote {
  id: string;
  quote_number: string;
  company_name: string;
  contact_name: string;
  contact_email: string;
  total_amount: number;
  status: string;
  created_at: string;
  approval_required: boolean;
  approval_status: string;
  approved_by: string | null;
  approved_at: string | null;
  approval_notes: string | null;
  quote_data: any;
}

export function ManagerDashboard() {
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [selectedQuote, setSelectedQuote] = useState<Quote | null>(null);
  const [isApprovalDialogOpen, setIsApprovalDialogOpen] = useState(false);
  const [approvalNotes, setApprovalNotes] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();
  const { profile } = useAuth();

  useEffect(() => {
    fetchPendingQuotes();
  }, []);

  const fetchPendingQuotes = async () => {
    try {
      // Use secure query with audit logging for manager access to customer data
      const { data, error } = await supabase
        .from('quotes')
        .select('*')
        .eq('approval_required', true)
        .order('created_at', { ascending: false });

      if (error) throw error;
      
      // Log access to customer data for security audit
      if (data && data.length > 0) {
        try {
          await supabase.rpc('log_customer_data_access', {
            quote_uuid: data[0].id,
            access_method: 'manager_dashboard_bulk_access'
          });
        } catch (auditError) {
          console.error('Error logging audit:', auditError);
        }
      }
      
      setQuotes(data || []);
    } catch (error) {
      console.error('Error fetching quotes:', error);
      toast({
        title: "Error",
        description: "Failed to fetch quotes requiring approval",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleApprovalAction = async (quoteId: string, action: 'approved' | 'rejected') => {
    try {
      // Log the approval action for security audit
      try {
        await supabase.rpc('log_customer_data_access', {
          quote_uuid: quoteId,
          access_method: `manager_approval_${action}`
        });
      } catch (auditError) {
        console.error('Error logging audit:', auditError);
      }
      
      const { error } = await supabase
        .from('quotes')
        .update({
          approval_status: action,
          approved_by: profile?.id,
          approved_at: new Date().toISOString(),
          approval_notes: approvalNotes
        })
        .eq('id', quoteId);

      if (error) throw error;

      toast({
        title: "Success",
        description: `Quote ${action} successfully`,
      });

      setIsApprovalDialogOpen(false);
      setApprovalNotes('');
      setSelectedQuote(null);
      fetchPendingQuotes();
    } catch (error) {
      console.error('Error updating quote approval:', error);
      toast({
        title: "Error",
        description: "Failed to update quote approval",
        variant: "destructive"
      });
    }
  };

  const openApprovalDialog = async (quote: Quote) => {
    // Log access to specific quote customer data
    try {
      await supabase.rpc('log_customer_data_access', {
        quote_uuid: quote.id,
        access_method: 'manager_approval_dialog'
      });
    } catch (error) {
      console.error('Error logging customer data access:', error);
    }
    
    setSelectedQuote(quote);
    setApprovalNotes('');
    setIsApprovalDialogOpen(true);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return 'bg-yellow-100 text-yellow-800';
      case 'approved': return 'bg-green-100 text-green-800';
      case 'rejected': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'pending': return <Clock className="w-4 h-4" />;
      case 'approved': return <CheckCircle className="w-4 h-4" />;
      case 'rejected': return <XCircle className="w-4 h-4" />;
      default: return <Clock className="w-4 h-4" />;
    }
  };

  const pendingQuotes = quotes.filter(q => q.approval_status === 'pending');
  const approvedQuotes = quotes.filter(q => q.approval_status === 'approved');
  const rejectedQuotes = quotes.filter(q => q.approval_status === 'rejected');

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center">Loading approval dashboard...</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-2xl font-bold text-yellow-600">{pendingQuotes.length}</p>
                <p className="text-sm text-muted-foreground">Pending Approval</p>
              </div>
              <Clock className="w-8 h-8 text-yellow-600" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-2xl font-bold text-green-600">{approvedQuotes.length}</p>
                <p className="text-sm text-muted-foreground">Approved</p>
              </div>
              <CheckCircle className="w-8 h-8 text-green-600" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-2xl font-bold text-red-600">{rejectedQuotes.length}</p>
                <p className="text-sm text-muted-foreground">Rejected</p>
              </div>
              <XCircle className="w-8 h-8 text-red-600" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-2xl font-bold text-blue-600">
                  {formatCurrency(pendingQuotes.reduce((sum, q) => sum + q.total_amount, 0))}
                </p>
                <p className="text-sm text-muted-foreground">Pending Value</p>
              </div>
              <DollarSign className="w-8 h-8 text-blue-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Quotes Requiring Approval */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="w-5 h-5" />
            Quotes Requiring Approval
          </CardTitle>
          <CardDescription>
            Review and approve or reject quotes above the approval threshold
          </CardDescription>
        </CardHeader>
        <CardContent>
          {quotes.length === 0 ? (
            <div className="text-center py-12">
              <Shield className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-medium mb-2">No quotes requiring approval</h3>
              <p className="text-muted-foreground">
                All quotes are below the approval threshold or have already been reviewed
              </p>
            </div>
          ) : (
            <div className="border rounded-lg overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Quote #</TableHead>
                    <TableHead>Company</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="text-center">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {quotes.map((quote) => (
                    <TableRow key={quote.id}>
                      <TableCell className="font-medium">
                        {quote.quote_number}
                      </TableCell>
                      <TableCell>{quote.company_name}</TableCell>
                      <TableCell>
                        <div>
                          <div className="font-medium">{quote.contact_name}</div>
                          <div className="text-sm text-muted-foreground">
                            {quote.contact_email}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {formatCurrency(quote.total_amount)}
                      </TableCell>
                      <TableCell>
                        <Badge className={getStatusColor(quote.approval_status)}>
                          <div className="flex items-center gap-1">
                            {getStatusIcon(quote.approval_status)}
                            {quote.approval_status}
                          </div>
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
                            onClick={() => {
                              // View quote details (could open in new tab or modal)
                              window.open(`/quotes/preview/${quote.id}`, '_blank');
                            }}
                            title="View Quote"
                          >
                            <Eye className="w-3 h-3" />
                          </Button>
                          {quote.approval_status === 'pending' && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => openApprovalDialog(quote)}
                              title="Approve/Reject"
                            >
                              <Shield className="w-3 h-3" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Approval Dialog */}
      <Dialog open={isApprovalDialogOpen} onOpenChange={setIsApprovalDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Review Quote: {selectedQuote?.quote_number}
            </DialogTitle>
            <DialogDescription>
              Review and approve or reject this quote. Your decision will be logged and the sales rep will be notified.
            </DialogDescription>
          </DialogHeader>
          
          {selectedQuote && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <Label className="font-medium">Company:</Label>
                  <p>{selectedQuote.company_name}</p>
                </div>
                <div>
                  <Label className="font-medium">Contact:</Label>
                  <p>{selectedQuote.contact_name}</p>
                </div>
                <div>
                  <Label className="font-medium">Amount:</Label>
                  <p className="font-bold text-lg">{formatCurrency(selectedQuote.total_amount)}</p>
                </div>
                <div>
                  <Label className="font-medium">Created:</Label>
                  <p>{new Date(selectedQuote.created_at).toLocaleDateString()}</p>
                </div>
              </div>

              <div>
                <Label htmlFor="approval-notes">Notes (Optional)</Label>
                <Textarea
                  id="approval-notes"
                  value={approvalNotes}
                  onChange={(e) => setApprovalNotes(e.target.value)}
                  placeholder="Add any notes about your decision..."
                  className="mt-1"
                  rows={3}
                />
              </div>
            </div>
          )}

          <DialogFooter className="flex gap-2">
            <Button variant="outline" onClick={() => setIsApprovalDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => selectedQuote && handleApprovalAction(selectedQuote.id, 'rejected')}
            >
              <XCircle className="w-4 h-4 mr-2" />
              Reject
            </Button>
            <Button
              onClick={() => selectedQuote && handleApprovalAction(selectedQuote.id, 'approved')}
            >
              <CheckCircle className="w-4 h-4 mr-2" />
              Approve
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}