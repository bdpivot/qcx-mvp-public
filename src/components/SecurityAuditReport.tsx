import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { 
  Shield, 
  Eye, 
  Calendar,
  User,
  Database,
  AlertTriangle,
  CheckCircle,
  Download
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';

interface AuditLog {
  id: string;
  event_type: string;
  user_id: string | null;
  resource_type: string | null;
  resource_id: string | null;
  details: any;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
}

interface AuditStats {
  totalAccess: number;
  uniqueUsers: number;
  customerDataAccess: number;
  managerApprovals: number;
}

export function SecurityAuditReport() {
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [stats, setStats] = useState<AuditStats>({
    totalAccess: 0,
    uniqueUsers: 0,
    customerDataAccess: 0,
    managerApprovals: 0
  });
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const { profile } = useAuth();

  useEffect(() => {
    fetchAuditData();
  }, []);

  const fetchAuditData = async () => {
    try {
      // Fetch audit logs related to customer data access
      const { data: logs, error } = await supabase
        .from('security_audit_log')
        .select(`
          id,
          event_type,
          user_id,
          resource_type,
          resource_id,
          details,
          ip_address,
          user_agent,
          created_at
        `)
        .in('event_type', ['customer_data_access', 'manager_quote_access', 'anonymized_report_access'])
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) throw error;

      setAuditLogs((logs || []).map(log => ({
        ...log,
        ip_address: log.ip_address ? String(log.ip_address) : null
      })));

      // Calculate stats
      const customerDataAccess = logs?.filter(log => log.event_type === 'customer_data_access').length || 0;
      const managerApprovals = logs?.filter(log => log.event_type === 'manager_quote_access').length || 0;
      const uniqueUsers = new Set(logs?.map(log => log.user_id).filter(Boolean)).size;

      setStats({
        totalAccess: logs?.length || 0,
        uniqueUsers,
        customerDataAccess,
        managerApprovals
      });

    } catch (error) {
      console.error('Error fetching audit data:', error);
      toast({
        title: "Error",
        description: "Failed to fetch audit data",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const getEventIcon = (eventType: string) => {
    switch (eventType) {
      case 'customer_data_access': return <Eye className="w-4 h-4 text-blue-500" />;
      case 'manager_quote_access': return <Shield className="w-4 h-4 text-orange-500" />;
      case 'anonymized_report_access': return <Database className="w-4 h-4 text-green-500" />;
      default: return <AlertTriangle className="w-4 h-4 text-gray-500" />;
    }
  };

  const getEventDescription = (log: AuditLog) => {
    const details = log.details || {};
    switch (log.event_type) {
      case 'customer_data_access':
        return `Customer data accessed for quote ${details.quote_id} via ${details.access_method}`;
      case 'manager_quote_access':
        return `Manager accessed quote ${details.quote_id} for ${details.access_reason}`;
      case 'anonymized_report_access':
        return `Accessed anonymized customer data report`;
      default:
        return log.event_type;
    }
  };

  const exportAuditData = async () => {
    try {
      const { data, error } = await supabase
        .from('security_audit_log')
        .select('*')
        .in('event_type', ['customer_data_access', 'manager_quote_access', 'anonymized_report_access'])
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Create CSV content
      const csvContent = [
        ['Timestamp', 'Event Type', 'User ID', 'Resource Type', 'Resource ID', 'Details', 'IP Address', 'User Agent'],
        ...(data || []).map(log => [
          new Date(log.created_at).toISOString(),
          log.event_type,
          log.user_id || '',
          log.resource_type || '',
          log.resource_id || '',
          JSON.stringify(log.details || {}),
          log.ip_address || '',
          log.user_agent || ''
        ])
      ].map(row => row.map(cell => `"${cell}"`).join(',')).join('\n');

      // Download CSV file
      const blob = new Blob([csvContent], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `security_audit_${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);

      toast({
        title: "Success",
        description: "Audit data exported successfully"
      });
    } catch (error) {
      console.error('Error exporting audit data:', error);
      toast({
        title: "Error", 
        description: "Failed to export audit data",
        variant: "destructive"
      });
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center">Loading security audit report...</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Security Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-2xl font-bold text-blue-600">{stats.totalAccess}</p>
                <p className="text-sm text-muted-foreground">Total Access Events</p>
              </div>
              <Database className="w-8 h-8 text-blue-600" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-2xl font-bold text-orange-600">{stats.customerDataAccess}</p>
                <p className="text-sm text-muted-foreground">Customer Data Access</p>
              </div>
              <Eye className="w-8 h-8 text-orange-600" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-2xl font-bold text-green-600">{stats.managerApprovals}</p>
                <p className="text-sm text-muted-foreground">Manager Actions</p>
              </div>
              <Shield className="w-8 h-8 text-green-600" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-2xl font-bold text-purple-600">{stats.uniqueUsers}</p>
                <p className="text-sm text-muted-foreground">Unique Users</p>
              </div>
              <User className="w-8 h-8 text-purple-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Audit Log Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Shield className="w-5 h-5" />
                Customer Data Access Audit Log
              </CardTitle>
              <CardDescription>
                Detailed log of all customer data access events for security monitoring
              </CardDescription>
            </div>
            <Button onClick={exportAuditData} variant="outline" size="sm">
              <Download className="w-4 h-4 mr-2" />
              Export CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {auditLogs.length === 0 ? (
            <div className="text-center py-12">
              <CheckCircle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-medium mb-2">No audit events found</h3>
              <p className="text-muted-foreground">
                Customer data access events will appear here when they occur
              </p>
            </div>
          ) : (
            <div className="border rounded-lg overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Event</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Resource</TableHead>
                    <TableHead>User</TableHead>
                    <TableHead>IP Address</TableHead>
                    <TableHead>Timestamp</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {auditLogs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {getEventIcon(log.event_type)}
                          <Badge variant="outline" className="text-xs">
                            {log.event_type}
                          </Badge>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="max-w-xs truncate">
                          {getEventDescription(log)}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">
                          <div className="font-medium">{log.resource_type}</div>
                          <div className="text-muted-foreground text-xs truncate">
                            {log.resource_id}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm truncate">
                          {log.user_id || 'Anonymous'}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm text-muted-foreground">
                          {log.ip_address || 'N/A'}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1 text-sm text-muted-foreground">
                          <Calendar className="w-3 h-3" />
                          {new Date(log.created_at).toLocaleDateString()}
                          <div className="text-xs">
                            {new Date(log.created_at).toLocaleTimeString()}
                          </div>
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
    </div>
  );
}