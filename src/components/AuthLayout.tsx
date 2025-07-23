import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";

interface AuthLayoutProps {
  children: React.ReactNode;
}

export function AuthLayout({ children }: AuthLayoutProps) {
  const { user, loading } = useAuth();
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [creatingUsers, setCreatingUsers] = useState(false);
  const { toast } = useToast();


  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }

    setAuthLoading(false);
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);

    const redirectUrl = `${window.location.origin}/`;

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectUrl,
        data: {
          full_name: fullName,
        },
      },
    });

    if (error) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } else {
      toast({
        title: "Success",
        description: "Check your email for confirmation link!",
      });
    }

    setAuthLoading(false);
  };

  const createSampleUsers = async () => {
    setCreatingUsers(true);
    try {
      const { data, error } = await supabase.functions.invoke('create-sample-users', {
        body: {}
      });

      if (error) {
        toast({
          title: "Error creating sample users",
          description: error.message,
          variant: "destructive",
        });
      } else {
        toast({
          title: "Sample users created!",
          description: "You can now log in with the sample accounts.",
        });
      }
    } catch (err) {
      toast({
        title: "Error",
        description: "Failed to create sample users",
        variant: "destructive",
      });
    }
    setCreatingUsers(false);
  };

  const handleSignOut = async () => {
    try {
      const { error } = await supabase.auth.signOut();
      
      // Force clear local state regardless of server response
      localStorage.removeItem('supabase.auth.token');
      sessionStorage.clear();
      
      if (error) {
        // Even if server sign out fails, we've cleared local state
        console.log('Server sign out failed, but local state cleared:', error.message);
        
        // Force trigger a sign out event
        window.location.reload();
        
        toast({
          title: "Signed out",
          description: "You have been signed out successfully.",
        });
        return;
      }
      
      console.log('Sign out successful');
      toast({
        title: "Signed out",
        description: "You have been signed out successfully.",
      });
    } catch (error) {
      console.error('Sign out error:', error);
      
      // Force clear local state even on exception
      localStorage.removeItem('supabase.auth.token');
      sessionStorage.clear();
      window.location.reload();
      
      toast({
        title: "Signed out", 
        description: "You have been signed out successfully.",
      });
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>{isSignUp ? "Sign Up" : "Sign In"}</CardTitle>
            <CardDescription>
              {isSignUp 
                ? "Create your account to get started" 
                : "Sign in to your account"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={isSignUp ? handleSignUp : handleSignIn} className="space-y-4">
              {isSignUp && (
                <div>
                  <Label htmlFor="fullName">Full Name</Label>
                  <Input
                    id="fullName"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                  />
                </div>
              )}
              <div>
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" className="w-full" disabled={authLoading}>
                {authLoading ? "Loading..." : (isSignUp ? "Sign Up" : "Sign In")}
              </Button>
            </form>
            <div className="mt-4 text-center">
              <Button
                variant="link"
                onClick={() => setIsSignUp(!isSignUp)}
                className="text-sm"
              >
                {isSignUp 
                  ? "Already have an account? Sign in" 
                  : "Don't have an account? Sign up"}
              </Button>
            </div>
            
            {/* Create Sample Users Button */}
            <div className="mt-4">
              <Button 
                variant="outline" 
                onClick={createSampleUsers}
                disabled={creatingUsers}
                className="w-full"
              >
                {creatingUsers ? "Creating..." : "Create Sample Users"}
              </Button>
            </div>

            {/* Sample accounts info */}
            <div className="mt-4 p-4 bg-muted rounded-lg">
              <h4 className="font-medium mb-2">Sample Accounts:</h4>
              <div className="text-sm space-y-1">
                <p><strong>Admin:</strong> admin@company.com / password123</p>
                <p><strong>Rep:</strong> rep@company.com / password123</p>
                <p><strong>Customer:</strong> customer@client.com / password123</p>
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                Click "Create Sample Users" first, then use these credentials to log in.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <header className="border-b bg-background">
        <div className="flex items-center justify-between px-6 py-3">
          <h1 className="text-xl font-semibold">Quote Management System</h1>
          <Button variant="outline" onClick={handleSignOut}>
            Sign Out
          </Button>
        </div>
      </header>
      {children}
    </div>
  );
}