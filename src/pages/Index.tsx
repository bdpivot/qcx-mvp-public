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

  // Show enhanced welcome screen for unauthenticated users
  if (!profile) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-accent/10 to-primary/5 relative overflow-hidden">
        {/* Background decorative elements */}
        <div className="absolute inset-0 bg-gradient-to-r from-primary/5 to-transparent"></div>
        <div className="absolute top-1/4 -right-12 h-48 w-48 bg-gradient-to-br from-primary/10 to-primary-glow/5 rounded-full blur-3xl"></div>
        <div className="absolute bottom-1/4 -left-12 h-32 w-32 bg-gradient-to-br from-accent/20 to-primary/10 rounded-full blur-2xl"></div>
        
        <div className="relative flex items-center justify-center min-h-screen p-6">
          <div className="max-w-4xl mx-auto grid lg:grid-cols-2 gap-12 items-center">
            {/* Left Side - Branding & Features */}
            <div className="text-center lg:text-left">
              <div className="inline-flex items-center gap-3 mb-6">
                <div className="h-16 w-16 bg-gradient-to-r from-primary to-primary-glow rounded-2xl flex items-center justify-center shadow-lg">
                  <Calculator className="h-8 w-8 text-primary-foreground" />
                </div>
                <div>
                  <h1 className="text-4xl font-bold bg-gradient-to-r from-foreground to-muted-foreground bg-clip-text text-transparent">
                    QCX Business Portal
                  </h1>
                  <p className="text-muted-foreground text-lg">
                    Professional Management Platform
                  </p>
                </div>
              </div>
              
              <div className="space-y-6 mb-8">
                <div className="flex items-start gap-4">
                  <div className="h-12 w-12 bg-gradient-to-r from-success to-success/80 rounded-xl flex items-center justify-center">
                    <Calculator className="h-6 w-6 text-success-foreground" />
                  </div>
                  <div className="text-left">
                    <h3 className="font-semibold text-lg mb-2">Smart Quote Generation</h3>
                    <p className="text-muted-foreground">Create professional quotes with automated calculations and custom branding</p>
                  </div>
                </div>
                
                <div className="flex items-start gap-4">
                  <div className="h-12 w-12 bg-gradient-to-r from-info to-info/80 rounded-xl flex items-center justify-center">
                    <Shield className="h-6 w-6 text-info-foreground" />
                  </div>
                  <div className="text-left">
                    <h3 className="font-semibold text-lg mb-2">Legal Document Management</h3>
                    <p className="text-muted-foreground">Streamlined NDA process with e-signature integration</p>
                  </div>
                </div>
                
                <div className="flex items-start gap-4">
                  <div className="h-12 w-12 bg-gradient-to-r from-warning to-warning/80 rounded-xl flex items-center justify-center">
                    <Settings className="h-6 w-6 text-warning-foreground" />
                  </div>
                  <div className="text-left">
                    <h3 className="font-semibold text-lg mb-2">Managed Services Tools</h3>
                    <p className="text-muted-foreground">Configure and price managed service packages with ease</p>
                  </div>
                </div>
              </div>
              
              <div className="flex flex-col sm:flex-row gap-3 justify-center lg:justify-start">
                <Button size="lg" className="h-12 px-8 bg-gradient-to-r from-primary to-primary-glow hover:from-primary-glow hover:to-primary shadow-lg hover:shadow-xl transition-all duration-200">
                  Get Started Today
                </Button>
                <Button variant="outline" size="lg" className="h-12 px-8 border-primary/20 hover:bg-primary/5">
                  Learn More
                </Button>
              </div>
            </div>
            
            {/* Right Side - Login Prompt */}
            <div className="lg:max-w-md">
              <Card className="border-0 shadow-2xl bg-card/80 backdrop-blur-sm">
                <CardHeader className="text-center pb-6">
                  <CardTitle className="text-2xl font-semibold">Welcome Back</CardTitle>
                  <CardDescription className="text-base">
                    Sign in to access your business dashboard and tools
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="text-center p-4 rounded-lg bg-muted/50">
                      <div className="text-2xl font-bold text-primary">24/7</div>
                      <div className="text-xs text-muted-foreground">Platform Access</div>
                    </div>
                    <div className="text-center p-4 rounded-lg bg-muted/50">
                      <div className="text-2xl font-bold text-primary">∞</div>
                      <div className="text-xs text-muted-foreground">Quote Generation</div>
                    </div>
                  </div>
                  
                  <div className="text-center text-sm text-muted-foreground">
                    Ready to streamline your business operations?
                  </div>
                  
                  <Button className="w-full h-12 bg-gradient-to-r from-primary to-primary-glow hover:from-primary-glow hover:to-primary shadow-lg hover:shadow-xl transition-all duration-200">
                    Sign In to Continue
                  </Button>
                  
                  <div className="text-center">
                    <Button variant="link" className="text-sm text-primary hover:text-primary-glow">
                      New to QCX? Create an account →
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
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
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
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
                  Service Builder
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
                    <Link to="/quotes">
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
                        Service Builder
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

            {(isRep || isAdmin) && (
              <Card className="border-2 hover:border-primary/20 transition-colors">
                <CardHeader>
                  <div className="h-12 w-12 bg-gradient-to-r from-primary to-primary-glow rounded-lg flex items-center justify-center mb-4">
                    <Calculator className="h-6 w-6 text-primary-foreground" />
                  </div>
                  <CardTitle>Quick Templates</CardTitle>
                  <CardDescription>
                    Pre-configured quote templates for faster proposals
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <Button asChild variant="outline" className="w-full justify-start">
                      <Link to="/admin/quote-templates">
                        <Calculator className="h-4 w-4 mr-2" />
                        Quote Templates
                      </Link>
                    </Button>
                    <Button asChild variant="ghost" className="w-full justify-start">
                      <Link to="/quotes">
                        <Plus className="h-4 w-4 mr-2" />
                        Create from Template
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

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