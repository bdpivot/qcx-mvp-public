import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, FileText, Settings, BarChart3, Activity, TrendingUp, Shield, Database, Calculator, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { SecurityThreatMonitor } from '@/components/SecurityThreatMonitor';

interface DashboardStats {
  totalUsers: number;
  totalNDAs: number;
  totalQuotes: number;
  recentActivity: Array<{
    id: string;
    type: string;
    message: string;
    timestamp: string;
    status: string;
  }>;
}

export default function AdminDashboard() {
  console.log('AdminDashboard: Component rendering...');
  const { profile, isAdmin } = useAuth();
  const [stats, setStats] = useState<DashboardStats>({
    totalUsers: 0,
    totalNDAs: 0,
    totalQuotes: 0,
    recentActivity: []
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isAdmin) {
      fetchDashboardData();
    }
  }, [isAdmin]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      
      // Fetch user count
      const { count: userCount } = await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true });

      // Fetch NDA count
      const { count: ndaCount } = await supabase
        .from('ndas')
        .select('*', { count: 'exact', head: true });

      // Fetch quotes count
      const { count: quoteCount } = await supabase
        .from('quotes')
        .select('*', { count: 'exact', head: true });

      // Fetch recent NDAs for activity
      const { data: recentNDAs } = await supabase
        .from('ndas')
        .select(`
          id,
          client_name,
          client_company,
          status,
          created_at,
          profiles!rep_id(full_name)
        `)
        .order('created_at', { ascending: false })
        .limit(5);

      // Fetch recent quotes for activity using anonymized data
      const { data: recentQuotes, error: quotesError } = await supabase
        .rpc('get_quotes_anonymized_report')
        .order('created_at', { ascending: false })
        .limit(3);
        
      if (quotesError) {
        console.warn('Could not fetch anonymized quotes, falling back to count only:', quotesError);
      }

      // Combine activity data
      const activity = [
        ...(recentNDAs || []).map(nda => ({
          id: nda.id,
          type: 'nda',
          message: `New NDA created for ${nda.client_company || nda.client_name}`,
          timestamp: nda.created_at,
          status: nda.status
        })),
        ...(recentQuotes || []).map(quote => ({
          id: quote.id,
          type: 'quote',
          message: `Quote ${quote.quote_number} created for ${quote.company_name_masked || 'Customer'}`,
          timestamp: quote.created_at,
          status: quote.status
        }))
      ].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
        .slice(0, 5);

      setStats({
        totalUsers: userCount || 0,
        totalNDAs: ndaCount || 0,
        totalQuotes: quoteCount || 0,
        recentActivity: activity
      });
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'nda': return '📄';
      case 'quote': return '💼';
      default: return '📋';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'signed':
      case 'approved': return 'bg-success';
      case 'pending': return 'bg-warning';
      case 'draft': return 'bg-info';
      default: return 'bg-muted';
    }
  };

  if (!isAdmin) {
    return (
      <div className="p-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Access Denied
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p>You need admin privileges to access the admin dashboard.</p>
            <div className="mt-2">
              <Badge variant="outline">Current Role: {profile?.role}</Badge>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-muted/20 to-accent/10 p-6 space-y-6">
      {/* Enhanced Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-bold bg-gradient-to-r from-foreground to-muted-foreground bg-clip-text text-transparent">
            Admin Dashboard
          </h1>
          <p className="text-lg text-muted-foreground mt-1">Welcome back, {profile?.full_name}</p>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive/20 px-4 py-2">
            <Shield className="h-4 w-4 mr-1" />
            Administrator
          </Badge>
        </div>
      </div>

      {/* Enhanced Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="bg-gradient-to-br from-card to-card/80 border-primary/20 shadow-lg hover:shadow-xl transition-all">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="text-sm font-medium">Total Users</CardTitle>
            <div className="h-10 w-10 bg-gradient-to-r from-primary to-primary-glow rounded-xl flex items-center justify-center">
              <Users className="h-5 w-5 text-primary-foreground" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-primary">
              {loading ? (
                <div className="h-8 w-16 bg-muted animate-pulse rounded"></div>
              ) : stats.totalUsers}
            </div>
            <p className="text-sm text-muted-foreground mt-1">Registered users</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-card to-card/80 border-success/20 shadow-lg hover:shadow-xl transition-all">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="text-sm font-medium">NDAs Created</CardTitle>
            <div className="h-10 w-10 bg-gradient-to-r from-success to-success/80 rounded-xl flex items-center justify-center">
              <FileText className="h-5 w-5 text-success-foreground" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-success">
              {loading ? (
                <div className="h-8 w-16 bg-muted animate-pulse rounded"></div>
              ) : stats.totalNDAs}
            </div>
            <p className="text-sm text-muted-foreground mt-1">Total agreements</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-card to-card/80 border-info/20 shadow-lg hover:shadow-xl transition-all">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="text-sm font-medium">Quotes Generated</CardTitle>
            <div className="h-10 w-10 bg-gradient-to-r from-info to-info/80 rounded-xl flex items-center justify-center">
              <BarChart3 className="h-5 w-5 text-info-foreground" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-info">
              {loading ? (
                <div className="h-8 w-16 bg-muted animate-pulse rounded"></div>
              ) : stats.totalQuotes}
            </div>
            <p className="text-sm text-muted-foreground mt-1">Total quotes</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-card to-card/80 border-success/20 shadow-lg hover:shadow-xl transition-all">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="text-sm font-medium">System Status</CardTitle>
            <div className="h-10 w-10 bg-gradient-to-r from-success to-success/80 rounded-xl flex items-center justify-center">
              <Database className="h-5 w-5 text-success-foreground" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-success rounded-full animate-pulse"></div>
              <span className="text-xl font-bold text-success">Operational</span>
            </div>
            <p className="text-sm text-muted-foreground mt-1">All systems running</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="bg-gradient-to-br from-card to-card/80 border-primary/20 shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <div className="h-2 w-2 bg-primary rounded-full"></div>
              Quick Actions
            </CardTitle>
            <CardDescription>Common administrative tasks</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button asChild className="w-full justify-start h-12 bg-gradient-to-r from-primary to-primary-glow hover:from-primary-glow hover:to-primary">
              <Link to="/admin/users">
                <Users className="mr-3 h-5 w-5" />
                Manage Users
              </Link>
            </Button>
            <Button asChild variant="outline" className="w-full justify-start h-12 border-success/20 hover:bg-success/5">
              <Link to="/admin/settings">
                <Settings className="mr-3 h-5 w-5" />
                Company Settings
              </Link>
            </Button>
            <Button asChild variant="outline" className="w-full justify-start h-12 border-accent/20 hover:bg-accent/5">
              <Link to="/admin/quote-templates">
                <FileText className="mr-3 h-5 w-5" />
                Quote Templates
              </Link>
            </Button>
            <Button asChild variant="outline" className="w-full justify-start h-12 border-info/20 hover:bg-info/5">
              <Link to="/nda/list">
                <FileText className="mr-3 h-5 w-5" />
                View All NDAs
              </Link>
            </Button>
            <Button asChild variant="outline" className="w-full justify-start h-12 border-warning/20 hover:bg-warning/5">
              <Link to="/quotes">
                <TrendingUp className="mr-3 h-5 w-5" />
                View All Quotes
              </Link>
            </Button>
            <Button asChild variant="outline" className="w-full justify-start h-12 border-muted/20 hover:bg-muted/5">
              <Link to="/admin/pricing" onClick={() => console.log('AdminDashboard: Navigating to /admin/pricing')}>
                <Calculator className="mr-3 h-5 w-5" />
                Price Management
              </Link>
            </Button>
            <Button asChild variant="outline" className="w-full justify-start h-12 border-muted/20 hover:bg-muted/5">
              <Link to="/admin/workflow-guide">
                <BookOpen className="mr-3 h-5 w-5" />
                Workflow Guide
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-card to-card/80 border-accent/20 shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-accent-foreground" />
              Recent Activity
            </CardTitle>
            <CardDescription>Latest system activity</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <div className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin"></div>
              </div>
            ) : (
              <div className="space-y-4 max-h-96 overflow-y-auto">
                {stats.recentActivity.length === 0 ? (
                  <div className="text-center py-8">
                    <Activity className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
                    <p className="text-muted-foreground font-medium">No recent activity</p>
                    <p className="text-sm text-muted-foreground">System activity will appear here</p>
                  </div>
                ) : (
                  stats.recentActivity.map((activity) => (
                    <div key={activity.id} className="flex items-start gap-3 p-3 bg-muted/30 rounded-lg border hover:bg-muted/50 transition-colors">
                      <div className={`w-3 h-3 ${getStatusColor(activity.status)} rounded-full mt-2 flex-shrink-0`}></div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-lg">{getActivityIcon(activity.type)}</span>
                          <p className="font-medium text-sm truncate">{activity.message}</p>
                        </div>
                        <div className="flex items-center justify-between">
                          <Badge variant="outline" className="text-xs capitalize">
                            {activity.status}
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            {new Date(activity.timestamp).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <SecurityThreatMonitor />
      </div>
    </div>
  );
}