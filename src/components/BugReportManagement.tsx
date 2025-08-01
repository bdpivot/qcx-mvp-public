import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Bug, Lightbulb, Calendar, User, AlertCircle, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { format } from 'date-fns';

interface BugReport {
  id: string;
  title: string;
  description: string;
  type: 'bug' | 'enhancement';
  priority: 'low' | 'medium' | 'high' | 'critical';
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  reported_by: string;
  assigned_to?: string;
  resolution_notes?: string;
  created_at: string;
  updated_at: string;
  reporter_profile?: {
    full_name: string;
    email: string;
  };
}

export function BugReportManagement() {
  const [reports, setReports] = useState<BugReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedReport, setSelectedReport] = useState<BugReport | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [newStatus, setNewStatus] = useState<string>('');
  const { toast } = useToast();
  const { user, isAdmin } = useAuth();

  useEffect(() => {
    if (user) {
      fetchReports();
    }
  }, [user]);

  const fetchReports = async () => {
    try {
      const { data, error } = await supabase
        .from('bug_reports')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Fetch reporter profiles separately
      const reporterIds = [...new Set(data?.map(report => report.reported_by) || [])];
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, full_name, email')
        .in('id', reporterIds);

      const profileMap = new Map(profiles?.map(p => [p.id, p]) || []);
      
      const formattedReports = data?.map(report => ({
        ...report,
        reporter_profile: profileMap.get(report.reported_by)
      })) || [];
      
      setReports(formattedReports as BugReport[]);
    } catch (error) {
      console.error('Error fetching reports:', error);
      toast({
        title: "Error loading reports",
        description: "Unable to load bug reports. Please try again.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const updateReport = async (reportId: string, status: string, notes?: string) => {
    try {
      const updateData: any = { status };
      if (notes) {
        updateData.resolution_notes = notes;
      }

      const { error } = await supabase
        .from('bug_reports')
        .update(updateData)
        .eq('id', reportId);

      if (error) throw error;

      toast({
        title: "Report updated",
        description: "The report has been updated successfully."
      });

      fetchReports();
      setSelectedReport(null);
      setResolutionNotes('');
      setNewStatus('');
    } catch (error) {
      console.error('Error updating report:', error);
      toast({
        title: "Error updating report",
        description: "Unable to update the report. Please try again.",
        variant: "destructive"
      });
    }
  };

  const getPriorityBadgeVariant = (priority: string) => {
    switch (priority) {
      case 'critical': return 'destructive';
      case 'high': return 'destructive';
      case 'medium': return 'default';
      case 'low': return 'secondary';
      default: return 'secondary';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'open': return <AlertCircle className="h-4 w-4" />;
      case 'in_progress': return <Clock className="h-4 w-4" />;
      case 'resolved': return <CheckCircle2 className="h-4 w-4" />;
      case 'closed': return <XCircle className="h-4 w-4" />;
      default: return <AlertCircle className="h-4 w-4" />;
    }
  };

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case 'open': return 'destructive';
      case 'in_progress': return 'default';
      case 'resolved': return 'default';
      case 'closed': return 'secondary';
      default: return 'secondary';
    }
  };

  if (loading) {
    return <div className="flex justify-center p-8">Loading reports...</div>;
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Bug Reports & Feature Requests</CardTitle>
          <CardDescription>
            {isAdmin ? 'Manage all bug reports and feature requests' : 'View your submitted reports'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Type</TableHead>
                <TableHead>Title</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Reporter</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {reports.map((report) => (
                <TableRow key={report.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {report.type === 'bug' ? (
                        <Bug className="h-4 w-4 text-red-500" />
                      ) : (
                        <Lightbulb className="h-4 w-4 text-yellow-500" />
                      )}
                      <span className="capitalize">{report.type}</span>
                    </div>
                  </TableCell>
                  <TableCell className="font-medium">{report.title}</TableCell>
                  <TableCell>
                    <Badge variant={getPriorityBadgeVariant(report.priority)}>
                      {report.priority}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {getStatusIcon(report.status)}
                      <Badge variant={getStatusBadgeVariant(report.status)}>
                        {report.status.replace('_', ' ')}
                      </Badge>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <User className="h-4 w-4" />
                      <span>{report.reporter_profile?.full_name || report.reporter_profile?.email || 'Unknown'}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4" />
                      <span>{format(new Date(report.created_at), 'MMM dd, yyyy')}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Dialog>
                      <DialogTrigger asChild>
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => {
                            setSelectedReport(report);
                            setNewStatus(report.status);
                            setResolutionNotes(report.resolution_notes || '');
                          }}
                        >
                          View Details
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-2xl">
                        <DialogHeader>
                          <DialogTitle className="flex items-center gap-2">
                            {report.type === 'bug' ? (
                              <Bug className="h-5 w-5 text-red-500" />
                            ) : (
                              <Lightbulb className="h-5 w-5 text-yellow-500" />
                            )}
                            {report.title}
                          </DialogTitle>
                          <DialogDescription>
                            {report.type === 'bug' ? 'Bug Report' : 'Feature Enhancement'} - 
                            Priority: {report.priority} - 
                            Status: {report.status.replace('_', ' ')}
                          </DialogDescription>
                        </DialogHeader>
                        
                        <div className="space-y-4">
                          <div>
                            <h4 className="font-medium mb-2">Description</h4>
                            <p className="text-sm text-muted-foreground bg-muted p-3 rounded">
                              {report.description}
                            </p>
                          </div>

                          <div className="grid grid-cols-2 gap-4 text-sm">
                            <div>
                              <span className="font-medium">Reported by:</span> {report.reporter_profile?.full_name || report.reporter_profile?.email}
                            </div>
                            <div>
                              <span className="font-medium">Created:</span> {format(new Date(report.created_at), 'MMM dd, yyyy HH:mm')}
                            </div>
                          </div>

                          {report.resolution_notes && (
                            <div>
                              <h4 className="font-medium mb-2">Resolution Notes</h4>
                              <p className="text-sm text-muted-foreground bg-muted p-3 rounded">
                                {report.resolution_notes}
                              </p>
                            </div>
                          )}

                          {isAdmin && (
                            <div className="space-y-4 border-t pt-4">
                              <div>
                                <label className="text-sm font-medium">Update Status</label>
                                <Select value={newStatus} onValueChange={setNewStatus}>
                                  <SelectTrigger className="w-full">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="open">Open</SelectItem>
                                    <SelectItem value="in_progress">In Progress</SelectItem>
                                    <SelectItem value="resolved">Resolved</SelectItem>
                                    <SelectItem value="closed">Closed</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>

                              <div>
                                <label className="text-sm font-medium">Resolution Notes</label>
                                <Textarea
                                  value={resolutionNotes}
                                  onChange={(e) => setResolutionNotes(e.target.value)}
                                  placeholder="Add notes about the resolution..."
                                  className="mt-1"
                                />
                              </div>

                              <Button 
                                onClick={() => updateReport(report.id, newStatus, resolutionNotes)}
                                className="w-full"
                              >
                                Update Report
                              </Button>
                            </div>
                          )}
                        </div>
                      </DialogContent>
                    </Dialog>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {reports.length === 0 && (
            <div className="text-center py-8 text-muted-foreground">
              No reports found.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}