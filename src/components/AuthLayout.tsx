import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { Layout } from "./Layout";
import { validatePasswordComplexity, checkAuthRateLimit, clearAuthRateLimit, getRemainingAuthAttempts } from '@/lib/security';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface AuthLayoutProps {
  children: React.ReactNode;
}

export function AuthLayout({ children }: AuthLayoutProps) {
  const { user, loading, signOut } = useAuth();
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [creatingUsers, setCreatingUsers] = useState(false);
  const [passwordErrors, setPasswordErrors] = useState<string[]>([]);
  const [isLocked, setIsLocked] = useState(false);
  const [lockoutMessage, setLockoutMessage] = useState('');
  const { toast } = useToast();


  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);

    try {
      // Check client-side rate limiting
      if (!checkAuthRateLimit(email)) {
        const remaining = getRemainingAuthAttempts(email);
        setIsLocked(true);
        setLockoutMessage(`Too many failed attempts. Please wait 15 minutes before trying again.`);
        toast({
          title: "Account Locked",
          description: "Too many failed login attempts. Please try again later.",
          variant: "destructive",
        });
        setAuthLoading(false);
        return;
      }

      // Check server-side account lockout
      const { data: lockoutData } = await supabase.rpc('check_account_lockout', { 
        user_email: email 
      });
      
      if (lockoutData && typeof lockoutData === 'object' && 'is_locked' in lockoutData && lockoutData.is_locked) {
        setIsLocked(true);
        setLockoutMessage(lockoutData.message as string || 'Account is temporarily locked');
        toast({
          title: "Account Locked",
          description: lockoutData.message as string || 'Account is temporarily locked',
          variant: "destructive",
        });
        setAuthLoading(false);
        return;
      }

      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        // Record failed login attempt
        await supabase.rpc('record_failed_login', { 
          user_email: email 
        });
        
        let errorMessage = error.message;
        
        // Provide more user-friendly error messages
        if (error.message.includes('Invalid login credentials')) {
          errorMessage = 'Invalid email or password. Please check your credentials and try again.';
        } else if (error.message.includes('Email not confirmed')) {
          errorMessage = 'Please check your email and click the confirmation link before signing in.';
        } else if (error.message.includes('Too many requests')) {
          errorMessage = 'Too many login attempts. Please wait a moment before trying again.';
        }

        toast({
          title: "Sign In Failed",
          description: errorMessage,
          variant: "destructive",
        });
      } else {
        // Clear failed login attempts on successful login
        clearAuthRateLimit(email);
        await supabase.rpc('clear_failed_login_attempts', { 
          user_email: email 
        });
        
        setIsLocked(false);
        setLockoutMessage('');
        toast({
          title: "Welcome back!",
          description: "Successfully signed in to your account.",
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "An unexpected error occurred. Please try again.",
        variant: "destructive",
      });
    }

    setAuthLoading(false);
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);

    try {
      // Validate password complexity
      const passwordValidation = validatePasswordComplexity(password);
      if (!passwordValidation.isValid) {
        setPasswordErrors(passwordValidation.errors);
        toast({
          title: "Password Requirements Not Met",
          description: "Please review the password requirements below.",
          variant: "destructive",
        });
        setAuthLoading(false);
        return;
      }
      
      setPasswordErrors([]);

      const redirectUrl = `${window.location.origin}/`;

      const { data, error } = await supabase.auth.signUp({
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
        let errorMessage = error.message;
        
        // Provide more user-friendly error messages
        if (error.message.includes('already registered')) {
          errorMessage = 'An account with this email already exists. Try signing in instead.';
        } else if (error.message.includes('Password should be at least')) {
          errorMessage = 'Password must be at least 8 characters long with mixed case, numbers, and special characters.';
        } else if (error.message.includes('Invalid email')) {
          errorMessage = 'Please enter a valid email address.';
        }

        toast({
          title: "Sign Up Failed",
          description: errorMessage,
          variant: "destructive",
        });
      } else if (data.user && !data.user.email_confirmed_at) {
        toast({
          title: "Account Created!",
          description: "Please check your email and click the confirmation link to complete your registration.",
        });
        // Clear the form after successful signup
        setEmail("");
        setPassword("");
        setFullName("");
        setPasswordErrors([]);
        setIsSignUp(false);
      } else if (data.user && data.user.email_confirmed_at) {
        toast({
          title: "Welcome!",
          description: "Your account has been created and you're now signed in.",
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "An unexpected error occurred. Please try again.",
        variant: "destructive",
      });
    }

    setAuthLoading(false);
  };

  const handlePasswordChange = (value: string) => {
    setPassword(value);
    if (isSignUp && value) {
      const validation = validatePasswordComplexity(value);
      setPasswordErrors(validation.errors);
    } else {
      setPasswordErrors([]);
    }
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

  const handleSignOut = () => {
    signOut();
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
      <div className="min-h-screen bg-gradient-to-br from-background via-muted/30 to-accent/20 flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          {/* Header with Branding */}
          <div className="text-center mb-8">
            <div className="h-16 w-16 bg-gradient-to-r from-primary to-primary-glow rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
              <div className="text-2xl font-bold text-primary-foreground">Q</div>
            </div>
            <h1 className="text-3xl font-bold bg-gradient-to-r from-foreground to-muted-foreground bg-clip-text text-transparent">
              QCX Business Portal
            </h1>
            <p className="text-muted-foreground mt-2">
              Professional business management platform
            </p>
          </div>

          <Card className="border-0 shadow-2xl bg-card/80 backdrop-blur-sm">
            <CardHeader className="text-center pb-6">
              <div className="space-y-1">
                <CardTitle className="text-2xl font-semibold">
                  {isSignUp ? "Create Account" : "Welcome Back"}
                </CardTitle>
                <CardDescription className="text-base">
                  {isSignUp 
                    ? "Join QCX to access your business tools" 
                    : "Sign in to continue to your dashboard"}
                </CardDescription>
              </div>
            </CardHeader>
            
            <CardContent className="space-y-6">
              {isLocked && (
                <Alert variant="destructive">
                  <AlertDescription>{lockoutMessage}</AlertDescription>
                </Alert>
              )}
              
              <form onSubmit={isSignUp ? handleSignUp : handleSignIn} className="space-y-5">
                {isSignUp && (
                  <div className="space-y-2">
                    <Label htmlFor="fullName" className="text-sm font-medium">
                      Full Name
                    </Label>
                    <Input
                      id="fullName"
                      type="text"
                      placeholder="Enter your full name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      disabled={isLocked}
                      required
                      className="h-11"
                    />
                  </div>
                )}
                
                <div className="space-y-2">
                  <Label htmlFor="email" className="text-sm font-medium">
                    Email Address
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="Enter your email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={isLocked}
                    required
                    className="h-11"
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="password" className="text-sm font-medium">
                    Password
                  </Label>
                  <Input
                    id="password"
                    type="password"
                    placeholder={isSignUp ? "Create a strong password" : "Enter your password"}
                    value={password}
                    onChange={(e) => handlePasswordChange(e.target.value)}
                    disabled={isLocked}
                    required
                    className="h-11"
                  />
                  {isSignUp && passwordErrors.length > 0 && (
                    <div className="space-y-1 p-3 bg-destructive/10 rounded-md border border-destructive/20">
                      <p className="text-sm font-medium text-destructive">Password requirements:</p>
                      <ul className="text-xs space-y-1">
                        {passwordErrors.map((error, index) => (
                          <li key={index} className="text-destructive flex items-center gap-2">
                            <span className="h-1 w-1 bg-destructive rounded-full"></span>
                            {error}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {isSignUp && passwordErrors.length === 0 && password && (
                    <p className="text-xs text-green-600">
                      ✓ Password meets all requirements
                    </p>
                  )}
                </div>
                
                <Button 
                  type="submit" 
                  className="w-full h-11 bg-gradient-to-r from-primary to-primary-glow hover:from-primary-glow hover:to-primary shadow-lg hover:shadow-xl transition-all duration-200" 
                  disabled={authLoading || isLocked || (isSignUp && passwordErrors.length > 0)}
                >
                  {authLoading ? (
                    <div className="flex items-center gap-2">
                      <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent"></div>
                      Processing...
                    </div>
                  ) : (
                    isSignUp ? "Create Account" : "Sign In"
                  )}
                </Button>
              </form>
              
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-card px-2 text-muted-foreground">
                    {isSignUp ? "Already have an account?" : "New to QCX?"}
                  </span>
                </div>
              </div>
              
              <Button
                variant="ghost"
                onClick={() => {
                  setIsSignUp(!isSignUp);
                  setEmail("");
                  setPassword("");
                  setFullName("");
                  setPasswordErrors([]);
                }}
                disabled={isLocked}
                className="w-full h-11 text-primary hover:text-primary-glow hover:bg-primary/5"
              >
                {isSignUp 
                  ? "Sign in to existing account" 
                  : "Create a new account"}
              </Button>
              
              {process.env.NODE_ENV === 'development' && (
                <div className="pt-4 border-t">
                  <Button
                    variant="outline"
                    onClick={createSampleUsers}
                    disabled={creatingUsers}
                    className="w-full h-9 text-xs"
                  >
                    {creatingUsers ? "Creating..." : "Create Sample Users (Dev)"}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
          
          <p className="text-xs text-center text-muted-foreground mt-6">
            By continuing, you agree to our Terms of Service and Privacy Policy
          </p>
        </div>
      </div>
    );
  }

  return (
    <Layout>
      {children}
    </Layout>
  );
}