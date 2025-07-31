import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, FileText, Settings, BarChart3, Activity, TrendingUp, Shield, Database, Calculator, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";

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

      // Fetch recent quotes for activity
      const { data: recentQuotes } = await supabase
        .from('quotes')
        .select('id, quote_number, company_name, status, created_at')
        .order('created_at', { ascending: false })
        .limit(3);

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
          message: `Quote ${quote.quote_number} created for ${quote.company_name}`,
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
      case 'approved': return 'bg-green-500';
      case 'pending': return 'bg-yellow-500';
      case 'draft': return 'bg-blue-500';
      default: return 'bg-gray-500';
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
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Admin Dashboard</h1>
          <p className="text-muted-foreground">Welcome back, {profile?.full_name}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="destructive">Administrator</Badge>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Users</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {loading ? '...' : stats.totalUsers}
            </div>
            <p className="text-xs text-muted-foreground">Registered users</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">NDAs Created</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {loading ? '...' : stats.totalNDAs}
            </div>
            <p className="text-xs text-muted-foreground">Total agreements</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Quotes Generated</CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {loading ? '...' : stats.totalQuotes}
            </div>
            <p className="text-xs text-muted-foreground">Total quotes</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">System Status</CardTitle>
            <Database className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="flex items-center space-x-2">
              <div className="w-2 h-2 bg-green-500 rounded-full"></div>
              <span className="text-sm font-medium">Operational</span>
            </div>
            <p className="text-xs text-muted-foreground">All systems running</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
            <CardDescription>Common administrative tasks</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button asChild className="w-full justify-start">
              <Link to="/admin/users">
                <Users className="mr-2 h-4 w-4" />
                Manage Users
              </Link>
            </Button>
            <Button asChild variant="outline" className="w-full justify-start">
              <Link to="/admin/settings">
                <Settings className="mr-2 h-4 w-4" />
                Company Settings
              </Link>
            </Button>
            <Button asChild variant="outline" className="w-full justify-start">
              <Link to="/nda-list">
                <FileText className="mr-2 h-4 w-4" />
                View All NDAs
              </Link>
            </Button>
            <Button asChild variant="outline" className="w-full justify-start">
              <Link to="/quotes">
                <TrendingUp className="mr-2 h-4 w-4" />
                View All Quotes
              </Link>
            </Button>
            <Button asChild variant="outline" className="w-full justify-start">
              <Link to="/admin/pricing">
                <Calculator className="mr-2 h-4 w-4" />
                Price Management
              </Link>
            </Button>
            <Button asChild variant="outline" className="w-full justify-start">
              <Link to="/admin/workflow-guide">
                <BookOpen className="mr-2 h-4 w-4" />
                Workflow Guide
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-4 w-4" />
              Recent Activity
            </CardTitle>
            <CardDescription>Latest system activity</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-4">
                <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
              </div>
            ) : (
              <div className="space-y-4">
                {stats.recentActivity.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No recent activity</p>
                ) : (
                  stats.recentActivity.map((activity) => (
                    <div key={activity.id} className="flex items-center space-x-4">
                      <div className={`w-2 h-2 ${getStatusColor(activity.status)} rounded-full`}></div>
                      <div className="flex-1 text-sm">
                        <p className="font-medium flex items-center gap-1">
                          <span>{getActivityIcon(activity.type)}</span>
                          {activity.message}
                        </p>
                        <p className="text-muted-foreground">
                          Status: {activity.status}
                        </p>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {new Date(activity.timestamp).toLocaleDateString()}
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}