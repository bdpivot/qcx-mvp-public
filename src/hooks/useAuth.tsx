import { useState, useEffect, createContext, useContext } from "react";
import { supabase } from "@/integrations/supabase/client";
import { User, Session } from "@supabase/supabase-js";

interface Profile {
  id: string;
  user_id: string;
  email: string;
  full_name: string | null;
  role: 'admin' | 'rep' | 'customer';
  company_name: string | null;
  created_at: string;
  updated_at: string;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  isAdmin: boolean;
  isRep: boolean;
  isCustomer: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [initialized, setInitialized] = useState(false);

  const fetchProfile = async (userId: string) => {
    try {
      const { data: profileData, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();
      
      if (error) {
        console.error('Error fetching profile:', error);
        // If there's an auth error, clear the session
        if (error.code === 'PGRST116' || error.message?.includes('JWT')) {
          console.log('Auth error detected, clearing session');
          await supabase.auth.signOut();
          return;
        }
        return;
      }
      
      setProfile(profileData);
    } catch (error) {
      console.error('Error in fetchProfile:', error);
    }
  };

  useEffect(() => {
    let mounted = true;

    const initAuth = async () => {
      try {
        // First, check if we have any invalid tokens and clear them
        const storedSession = localStorage.getItem('supabase.auth.token');
        if (storedSession) {
          try {
            const parsedSession = JSON.parse(storedSession);
            // If token is expired, clear it immediately
            if (parsedSession.expires_at && parsedSession.expires_at * 1000 < Date.now()) {
              console.log('Clearing expired token');
              localStorage.removeItem('supabase.auth.token');
            }
          } catch (e) {
            console.log('Invalid stored session, clearing');
            localStorage.removeItem('supabase.auth.token');
          }
        }

        // Get initial session with timeout
        const sessionPromise = supabase.auth.getSession();
        const timeoutPromise = new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Session check timeout')), 5000)
        );
        
        const { data: { session: initialSession }, error: sessionError } = await Promise.race([
          sessionPromise,
          timeoutPromise
        ]) as any;
        
        if (!mounted) return;

        // Handle session errors
        if (sessionError) {
          console.error('Session error:', sessionError);
          setLoading(false);
          setInitialized(true);
          return;
        }

        if (initialSession) {
          // Validate the session by trying to fetch the profile
          setSession(initialSession);
          setUser(initialSession.user);
          try {
            await fetchProfile(initialSession.user.id);
          } catch (profileError) {
            console.error('Profile fetch failed during init:', profileError);
            // If profile fetch fails, clear the invalid session
            await supabase.auth.signOut();
            setSession(null);
            setUser(null);
            setProfile(null);
          }
        }
        
        setLoading(false);
        setInitialized(true);

        // Only set up listener after initial state is set
        const { data: { subscription } } = supabase.auth.onAuthStateChange(
          async (event, newSession) => {
            if (!mounted || !initialized) return;
            
            // Log all significant events for debugging
            console.log('Auth event:', event);
            
            // Handle all auth events, not just specific ones
            setSession(newSession);
            setUser(newSession?.user ?? null);
            
            if (newSession?.user && (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED')) {
              await fetchProfile(newSession.user.id);
            } else if (event === 'SIGNED_OUT' || !newSession?.user) {
              setProfile(null);
            }
          }
        );

        return () => {
          subscription.unsubscribe();
        };
      } catch (error) {
        console.error('Auth initialization error:', error);
        if (mounted) {
          setLoading(false);
          setInitialized(true);
          // Clear any invalid state
          setSession(null);
          setUser(null);
          setProfile(null);
        }
      }
    };

    initAuth();

    return () => {
      mounted = false;
    };
  }, []);

  const isAdmin = profile?.role === 'admin';
  const isRep = profile?.role === 'rep';
  const isCustomer = profile?.role === 'customer';

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        loading,
        isAdmin,
        isRep,
        isCustomer,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}