import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Calculator, FileText, Shield, Settings, BarChart3, Calendar, Plus, FileSignature } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useEffect } from "react";

const Index = () => {
  const { profile, loading, isRep, isAdmin } = useAuth();
  const navigate = useNavigate();

  // Auto-redirect to role-based dashboard only if they specifically went to /dashboard
  useEffect(() => {
    if (profile && window.location.pathname === '/dashboard') {
      const dashboardPath = `/dashboard/${profile.role}`;
      navigate(dashboardPath, { replace: true });
    }
  }, [profile, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  // Show login screen for unauthenticated users
  if (!profile) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background to-muted flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="h-12 w-12 bg-gradient-to-r from-primary to-primary-glow rounded-lg flex items-center justify-center mx-auto mb-4">
              <Calculator className="h-6 w-6 text-primary-foreground" />
            </div>
            <CardTitle className="text-2xl">QCX Business Portal</CardTitle>
            <CardDescription>
              Access your business management tools
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-center text-muted-foreground">
              Please sign in to access your dashboard and business tools.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Main dashboard for authenticated users
  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-muted">
      {/* Header */}
      <header className="border-b bg-card/50 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 bg-gradient-to-r from-primary to-primary-glow rounded-lg flex items-center justify-center">
                <Calculator className="h-4 w-4 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-xl font-bold">QCX Business Portal</h1>
                <p className="text-sm text-muted-foreground">Welcome back, {profile.full_name}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" asChild>
                <Link to={`/dashboard/${profile.role}`}>Dashboard</Link>
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        {/* Quick Actions for Reps */}
        {(isRep || isAdmin) && (
          <section className="mb-8">
            <h2 className="text-2xl font-bold mb-4">Quick Actions</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <Button asChild className="h-20 flex-col gap-2">
                <Link to="/quotes">
                  <Calculator className="h-6 w-6" />
                  New Quote
                </Link>
              </Button>
              <Button asChild variant="outline" className="h-20 flex-col gap-2">
                <Link to="/nda/new">
                  <FileSignature className="h-6 w-6" />
                  Send NDA
                </Link>
              </Button>
              <Button asChild variant="outline" className="h-20 flex-col gap-2">
                <Link to="/managed-services">
                  <Settings className="h-6 w-6" />
                  Service Wizard
                </Link>
              </Button>
              <Button asChild variant="outline" className="h-20 flex-col gap-2">
                <Link to="/calendar">
                  <Calendar className="h-6 w-6" />
                  Schedule Meeting
                </Link>
              </Button>
            </div>
          </section>
        )}

        {/* Core Business Tools */}
        <section className="mb-8">
          <h2 className="text-2xl font-bold mb-4">Business Tools</h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            <Card className="border-2 hover:border-primary/20 transition-colors">
              <CardHeader>
                <div className="h-12 w-12 bg-gradient-to-r from-primary to-primary-glow rounded-lg flex items-center justify-center mb-4">
                  <Calculator className="h-6 w-6 text-primary-foreground" />
                </div>
                <CardTitle>Quote Management</CardTitle>
                <CardDescription>
                  Create, manage, and track professional quotes
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <Button asChild variant="outline" className="w-full justify-start">
                    <Link to="/quotes">
                      <Plus className="h-4 w-4 mr-2" />
                      Create New Quote
                    </Link>
                  </Button>
                  <Button asChild variant="ghost" className="w-full justify-start">
                    <Link to={`/dashboard/${profile.role}`}>
                      <FileText className="h-4 w-4 mr-2" />
                      View All Quotes
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>

            {(isRep || isAdmin) && (
              <Card className="border-2 hover:border-primary/20 transition-colors">
                <CardHeader>
                  <div className="h-12 w-12 bg-gradient-to-r from-primary to-primary-glow rounded-lg flex items-center justify-center mb-4">
                    <Shield className="h-6 w-6 text-primary-foreground" />
                  </div>
                  <CardTitle>Legal Documents</CardTitle>
                  <CardDescription>
                    NDAs and legal templates for discovery process
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <Button asChild variant="outline" className="w-full justify-start">
                      <Link to="/nda/new">
                        <Plus className="h-4 w-4 mr-2" />
                        Send NDA
                      </Link>
                    </Button>
                    <Button asChild variant="ghost" className="w-full justify-start">
                      <Link to="/nda">
                        <FileText className="h-4 w-4 mr-2" />
                        View NDAs
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            <Card className="border-2 hover:border-primary/20 transition-colors">
              <CardHeader>
                <div className="h-12 w-12 bg-gradient-to-r from-primary to-primary-glow rounded-lg flex items-center justify-center mb-4">
                  <Settings className="h-6 w-6 text-primary-foreground" />
                </div>
                <CardTitle>Service Configuration</CardTitle>
                <CardDescription>
                  Managed services and solution templates
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <Button asChild variant="outline" className="w-full justify-start">
                    <Link to="/managed-services">
                      <Plus className="h-4 w-4 mr-2" />
                      Service Wizard
                    </Link>
                  </Button>
                  <Button asChild variant="ghost" className="w-full justify-start">
                    <Link to="/settings">
                      <Settings className="h-4 w-4 mr-2" />
                      Branding Settings
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>

            {isAdmin && (
              <Card className="border-2 hover:border-primary/20 transition-colors">
                <CardHeader>
                  <div className="h-12 w-12 bg-gradient-to-r from-primary to-primary-glow rounded-lg flex items-center justify-center mb-4">
                    <FileText className="h-6 w-6 text-primary-foreground" />
                  </div>
                  <CardTitle>Template Management</CardTitle>
                  <CardDescription>
                    Manage legal templates and document automation
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <Button asChild variant="outline" className="w-full justify-start">
                      <Link to="/admin/templates">
                        <Plus className="h-4 w-4 mr-2" />
                        Manage Templates
                      </Link>
                    </Button>
                    <Button asChild variant="ghost" className="w-full justify-start">
                      <Link to="/admin">
                        <Settings className="h-4 w-4 mr-2" />
                        Admin Panel
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </section>

        {/* Recent Activity Preview */}
        <section>
          <h2 className="text-2xl font-bold mb-4">Recent Activity</h2>
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-muted-foreground">
                    View your recent quotes, NDAs, and business activities
                  </p>
                </div>
                <Button asChild variant="outline">
                  <Link to={`/dashboard/${profile.role}`}>
                    <BarChart3 className="h-4 w-4 mr-2" />
                    View Dashboard
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  );
};

export default Index;