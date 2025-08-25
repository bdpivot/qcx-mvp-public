import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Search, Shield, Download, Filter, Eye, AlertTriangle, Activity, Users } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';

interface AuditLog {
  id: string;
  user_id: string | null;
  event_type: string;
  resource_type: string | null;
  resource_id: string | null;
  details: any;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
}

interface SecurityStats {
  totalEvents: number;
  securityEvents: number;
  failedLogins: number;
  unauthorizedAccess: number;
}

export function SecurityAuditDashboard() {
  const { isAdmin, profile, loading: authLoading } = useAuth();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [stats, setStats] = useState<SecurityStats>({
    totalEvents: 0,
    securityEvents: 0,
    failedLogins: 0,
    unauthorizedAccess: 0
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [eventTypeFilter, setEventTypeFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<string>('7d');

  useEffect(() => {
    console.log('SecurityAuditDashboard useEffect triggered');
    console.log('AuthLoading:', authLoading, 'IsAdmin:', isAdmin, 'Profile:', profile);
    
    if (!authLoading && isAdmin) {
      fetchAuditLogs();
      fetchStats();
    } else if (!authLoading && !isAdmin) {
      console.log('User is not admin, access denied');
      setError('Access denied. Admin privileges required.');
    }
  }, [authLoading, isAdmin, eventTypeFilter, dateFilter]);

  const fetchAuditLogs = async () => {
    try {
      setLoading(true);
      
      let query = supabase
        .from('security_audit_log')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);

      // Apply filters
      if (eventTypeFilter !== 'all') {
        query = query.eq('event_type', eventTypeFilter);
      }

      // Date filter
      if (dateFilter !== 'all') {
        const days = parseInt(dateFilter.replace('d', ''));
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - days);
        query = query.gte('created_at', cutoffDate.toISOString());
      }

      const { data, error } = await query;

      if (error) throw error;
      setLogs((data || []) as AuditLog[]);
    } catch (error) {
      console.error('Error fetching audit logs:', error);
      toast.error('Failed to fetch audit logs');
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      // Get total events count
      const { count: totalCount } = await supabase
        .from('security_audit_log')
        .select('*', { count: 'exact', head: true });

      // Get security events count
      const { count: securityCount } = await supabase
        .from('security_audit_log')
        .select('*', { count: 'exact', head: true })
        .like('event_type', '%security%');

      // Get failed login count
      const { count: failedCount } = await supabase
        .from('security_audit_log')
        .select('*', { count: 'exact', head: true })
        .eq('event_type', 'login_failure');

      // Get unauthorized access count
      const { count: unauthorizedCount } = await supabase
        .from('security_audit_log')
        .select('*', { count: 'exact', head: true })
        .eq('event_type', 'unauthorized_access');

      setStats({
        totalEvents: totalCount || 0,
        securityEvents: securityCount || 0,
        failedLogins: failedCount || 0,
        unauthorizedAccess: unauthorizedCount || 0
      });
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  const exportLogs = async () => {
    try {
      const { data, error } = await supabase
        .from('security_audit_log')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      const csv = [
        'Timestamp,Event Type,User ID,Resource Type,Resource ID,IP Address,Details',
        ...(data || []).map(log => [
          log.created_at,
          log.event_type,
          log.user_id || '',
          log.resource_type || '',
          log.resource_id || '',
          log.ip_address || '',
          JSON.stringify(log.details || {})
        ].join(','))
      ].join('\n');

      const blob = new Blob([csv], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `security_audit_logs_${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);

      toast.success('Audit logs exported successfully');
    } catch (error) {
      console.error('Error exporting logs:', error);
      toast.error('Failed to export logs');
    }
  };

  const getEventIcon = (eventType: string) => {
    if (eventType.includes('security') || eventType.includes('unauthorized')) {
      return <AlertTriangle className="h-4 w-4 text-destructive" />;
    }
    if (eventType.includes('login')) {
      return <Users className="h-4 w-4 text-info" />;
    }
    return <Activity className="h-4 w-4 text-muted-foreground" />;
  };

  const getEventColor = (eventType: string) => {
    if (eventType.includes('security') || eventType.includes('unauthorized') || eventType.includes('failure')) {
      return 'destructive';
    }
    if (eventType.includes('success') || eventType.includes('login_success')) {
      return 'default';
    }
    return 'secondary';
  };

  const filteredLogs = logs.filter(log =>
    log.event_type.toLowerCase().includes(searchTerm.toLowerCase()) ||
    log.resource_type?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    log.user_id?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (!isAdmin) {
    return (
      <div className="p-6">
        <Card>
          <CardHeader>
            <CardTitle>Access Denied</CardTitle>
          </CardHeader>
          <CardContent>
            <p>You need admin privileges to access security audit logs.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Security Audit Dashboard</h1>
          <p className="text-muted-foreground">Monitor system security events and user activity</p>
        </div>
        <Button onClick={exportLogs} className="flex items-center gap-2">
          <Download className="h-4 w-4" />
          Export Logs
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Events</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalEvents}</div>
            <p className="text-xs text-muted-foreground">All logged events</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Security Events</CardTitle>
            <Shield className="h-4 w-4 text-warning" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-warning">{stats.securityEvents}</div>
            <p className="text-xs text-muted-foreground">Security-related events</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Failed Logins</CardTitle>
            <AlertTriangle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">{stats.failedLogins}</div>
            <p className="text-xs text-muted-foreground">Authentication failures</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Unauthorized Access</CardTitle>
            <Eye className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">{stats.unauthorizedAccess}</div>
            <p className="text-xs text-muted-foreground">Access violations</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle>Filters</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <Label htmlFor="search">Search Events</Label>
              <div className="relative">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  id="search"
                  placeholder="Search events..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-8"
                />
              </div>
            </div>

            <div>
              <Label>Event Type</Label>
              <Select value={eventTypeFilter} onValueChange={setEventTypeFilter}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Events</SelectItem>
                  <SelectItem value="login_attempt">Login Attempts</SelectItem>
                  <SelectItem value="login_failure">Failed Logins</SelectItem>
                  <SelectItem value="unauthorized_access">Unauthorized Access</SelectItem>
                  <SelectItem value="user_created">User Creation</SelectItem>
                  <SelectItem value="role_change">Role Changes</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>Time Period</Label>
              <Select value={dateFilter} onValueChange={setDateFilter}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1d">Last 24 Hours</SelectItem>
                  <SelectItem value="7d">Last 7 Days</SelectItem>
                  <SelectItem value="30d">Last 30 Days</SelectItem>
                  <SelectItem value="all">All Time</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-end">
              <Button onClick={fetchAuditLogs} variant="outline" className="w-full">
                <Filter className="h-4 w-4 mr-2" />
                Apply Filters
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Audit Logs Table */}
      <Card>
        <CardHeader>
          <CardTitle>Security Audit Logs ({filteredLogs.length})</CardTitle>
          <CardDescription>
            Detailed log of all security-related events and user activities
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Timestamp</TableHead>
                  <TableHead>Event</TableHead>
                  <TableHead>User</TableHead>
                  <TableHead>Resource</TableHead>
                  <TableHead>IP Address</TableHead>
                  <TableHead>Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredLogs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell>
                      {new Date(log.created_at).toLocaleString()}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {getEventIcon(log.event_type)}
                        <Badge variant={getEventColor(log.event_type) as any}>
                          {log.event_type}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell>{log.user_id || 'System'}</TableCell>
                    <TableCell>
                      {log.resource_type && (
                        <Badge variant="outline">
                          {log.resource_type}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="font-mono text-sm">
                      {log.ip_address || '-'}
                    </TableCell>
                    <TableCell>
                      {log.details && (
                        <details className="cursor-pointer">
                          <summary className="text-sm text-muted-foreground">View details</summary>
                          <pre className="text-xs mt-2 p-2 bg-muted rounded">
                            {JSON.stringify(log.details, null, 2)}
                          </pre>
                        </details>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}