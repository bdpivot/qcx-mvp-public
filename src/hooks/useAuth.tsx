import { useState, useEffect, createContext, useContext } from "react";
import { supabase } from "@/integrations/supabase/client";
import { User, Session } from "@supabase/supabase-js";

interface Profile {
  id: string;
  user_id: string;
  email: string;
  full_name: string | null;
  role: 'admin' | 'rep' | 'customer' | 'manager';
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
  isManager: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchProfile = async (userId: string) => {
    try {
      const { data: profileData, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();
      
      if (error) {
        console.error('Error fetching profile:', error);
        // If profile doesn't exist, try to create it
        if (error.code === 'PGRST116') {
          console.log('Profile not found, attempting to create...');
          return await createMissingProfile(userId);
        }
        return null;
      }
      
      // If no profile found, create one
      if (!profileData) {
        console.log('No profile found, creating...');
        return await createMissingProfile(userId);
      }
      
      return profileData;
    } catch (error) {
      console.error('Error in fetchProfile:', error);
      return null;
    }
  };

  const createMissingProfile = async (userId: string) => {
    try {
      // Get user data to create profile
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;

      const { data: newProfile, error } = await supabase
        .from('profiles')
        .insert({
          user_id: userId,
          email: user.email || '',
          full_name: user.user_metadata?.full_name || user.email || 'User',
          role: 'customer'
        })
        .select()
        .single();

      if (error) {
        console.error('Error creating profile:', error);
        return null;
      }

      console.log('Created new profile:', newProfile);
      return newProfile;
    } catch (error) {
      console.error('Error in createMissingProfile:', error);
      return null;
    }
  };

  const signOut = async () => {
    try {
      // Clear state immediately
      setUser(null);
      setSession(null);
      setProfile(null);
      
      // Clear all storage
      localStorage.clear();
      sessionStorage.clear();
      
      // Call Supabase signOut (but don't wait for it)
      supabase.auth.signOut().catch(console.error);
      
      // Force reload after a brief delay
      setTimeout(() => {
        window.location.replace('/');
      }, 100);
    } catch (error) {
      console.error('Sign out error:', error);
      // Force reload anyway
      window.location.replace('/');
    }
  };

  useEffect(() => {
    let mounted = true;

    const initializeAuth = async () => {
      try {
        console.log('Initializing auth...');
        
        // Get current session with better error handling
        const { data: { session }, error } = await supabase.auth.getSession();
        
        if (error) {
          console.error('Session fetch error:', error);
          if (mounted) {
            setLoading(false);
          }
          return;
        }

        if (!mounted) return;
        
        if (session?.user) {
          console.log('Found existing session for user:', session.user.email);
          setSession(session);
          setUser(session.user);
          
          // Fetch profile data
          try {
            const profileData = await fetchProfile(session.user.id);
            if (mounted && profileData) {
              console.log('Profile loaded:', profileData);
              setProfile(profileData);
            }
          } catch (profileError) {
            console.error('Profile fetch error:', profileError);
          }
        } else {
          console.log('No existing session found');
        }
        
        if (mounted) {
          setLoading(false);
        }
      } catch (error) {
        console.error('Auth initialization error:', error);
        if (mounted) {
          setLoading(false);
        }
      }
    };

    // Set up auth state listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (!mounted) return;
        
        console.log('Auth state changed:', event, session?.user?.email);
        
        if (session?.user) {
          setSession(session);
          setUser(session.user);
          
          // Defer profile fetch to avoid deadlock
          setTimeout(async () => {
            if (!mounted) return;
            try {
              const profileData = await fetchProfile(session.user.id);
              if (mounted && profileData) {
                setProfile(profileData);
              }
            } catch (error) {
              console.error('Profile fetch error in auth change:', error);
            }
          }, 0);
        } else {
          setSession(null);
          setUser(null);
          setProfile(null);
        }
        
        if (mounted) {
          setLoading(false);
        }
      }
    );

    // Then initialize auth state
    initializeAuth();

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const isAdmin = profile?.role === 'admin';
  const isRep = profile?.role === 'rep';
  const isCustomer = profile?.role === 'customer';
  const isManager = profile?.role === 'manager';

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
    isManager,
    signOut,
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