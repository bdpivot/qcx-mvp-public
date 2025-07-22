import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Calculator, FileText, Users, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useEffect } from "react";

const Index = () => {
  const { profile, loading } = useAuth();

  useEffect(() => {
    if (!loading && profile) {
      // Redirect authenticated users to their dashboard
      const dashboardUrl = `/dashboard/${profile.role}`;
      window.location.href = dashboardUrl;
    }
  }, [profile, loading]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  // Only show landing page to unauthenticated users
  if (profile) {
    return null; // Will redirect in useEffect
  }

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
              <h1 className="text-xl font-bold">QCX MVP</h1>
            </div>
            <Button asChild>
              <Link to="/quotes">Start Quoting</Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="max-w-7xl mx-auto px-6 py-12">
        <div className="text-center mb-16">
          <h1 className="text-5xl font-bold bg-gradient-to-r from-primary to-primary-glow bg-clip-text text-transparent mb-6">
            Professional Quote Management System
          </h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto mb-8">
            Streamline your business with comprehensive quote generation, template management, and customer portal solutions.
          </p>
          <Button asChild size="lg" className="text-lg px-8 py-6">
            <Link to="/quotes" className="flex items-center gap-2">
              Get Started <ArrowRight className="h-5 w-5" />
            </Link>
          </Button>
        </div>

        {/* Features Grid */}
        <div className="grid md:grid-cols-3 gap-8 mb-16">
          <Card className="border-2 hover:border-primary/20 transition-colors">
            <CardHeader>
              <div className="h-12 w-12 bg-gradient-to-r from-primary to-primary-glow rounded-lg flex items-center justify-center mb-4">
                <Calculator className="h-6 w-6 text-primary-foreground" />
              </div>
              <CardTitle>Quote Calculator</CardTitle>
              <CardDescription>
                Generate professional quotes with dynamic templates, real-time calculations, and PDF export
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li>• Pre-configured network packages</li>
                <li>• Dynamic pricing calculations</li>
                <li>• MSP and Microsoft product views</li>
                <li>• Automated PDF generation</li>
              </ul>
            </CardContent>
          </Card>

          <Card className="border-2 hover:border-primary/20 transition-colors">
            <CardHeader>
              <div className="h-12 w-12 bg-gradient-to-r from-primary to-primary-glow rounded-lg flex items-center justify-center mb-4">
                <FileText className="h-6 w-6 text-primary-foreground" />
              </div>
              <CardTitle>Template Management</CardTitle>
              <CardDescription>
                Create and manage reusable quote templates for common business scenarios
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li>• Quick 20-user network package</li>
                <li>• 50-user enterprise solution</li>
                <li>• Customizable product catalogs</li>
                <li>• Support cost optimization</li>
              </ul>
            </CardContent>
          </Card>

          <Card className="border-2 hover:border-primary/20 transition-colors">
            <CardHeader>
              <div className="h-12 w-12 bg-gradient-to-r from-primary to-primary-glow rounded-lg flex items-center justify-center mb-4">
                <Users className="h-6 w-6 text-primary-foreground" />
              </div>
              <CardTitle>Business Intelligence</CardTitle>
              <CardDescription>
                Advanced features for enterprise-level quote management and analytics
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li>• Light user percentage optimization</li>
                <li>• Multi-site management</li>
                <li>• Role-based access control</li>
                <li>• Comprehensive reporting</li>
              </ul>
            </CardContent>
          </Card>
        </div>

        {/* CTA Section */}
        <div className="bg-gradient-to-r from-primary/10 to-primary-glow/10 rounded-2xl p-8 text-center">
          <h2 className="text-3xl font-bold mb-4">Ready to streamline your quoting process?</h2>
          <p className="text-muted-foreground mb-6 max-w-2xl mx-auto">
            Join businesses using QCX MVP to create professional quotes, manage templates, 
            and close deals faster with our comprehensive business management system.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button asChild size="lg" className="text-lg px-8 py-6">
              <Link to="/quotes" className="flex items-center gap-2">
                Quote Calculator <ArrowRight className="h-5 w-5" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="text-lg px-8 py-6">
              <Link to="/managed-services" className="flex items-center gap-2">
                Managed Services Wizard <ArrowRight className="h-5 w-5" />
              </Link>
            </Button>
            <Button asChild variant="secondary" size="lg" className="text-lg px-8 py-6">
              <Link to="/settings" className="flex items-center gap-2">
                Branding & Settings <ArrowRight className="h-5 w-5" />
              </Link>
            </Button>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t mt-16">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-6 w-6 bg-gradient-to-r from-primary to-primary-glow rounded flex items-center justify-center">
                <Calculator className="h-3 w-3 text-primary-foreground" />
              </div>
              <span className="font-medium">QCX MVP</span>
            </div>
            <p className="text-sm text-muted-foreground">
              Professional quote management system
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Index;
