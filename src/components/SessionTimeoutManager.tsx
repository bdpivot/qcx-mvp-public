import { useState, useEffect, useRef } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { Clock, RefreshCw } from 'lucide-react';
import { auditLogger } from '@/lib/auditLogger';

const SESSION_TIMEOUT_WARNING = 5 * 60 * 1000; // 5 minutes before expiry
const SESSION_CHECK_INTERVAL = 30 * 1000; // Check every 30 seconds
const SESSION_REFRESH_THRESHOLD = 10 * 60 * 1000; // Refresh if less than 10 minutes left

export function SessionTimeoutManager() {
  const { user, session } = useAuth();
  const [showWarning, setShowWarning] = useState(false);
  const [timeLeft, setTimeLeft] = useState<number>(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const warningShown = useRef(false);
  const intervalRef = useRef<NodeJS.Timeout>();

  useEffect(() => {
    if (!session || !user) return;

    const checkSession = () => {
      const expiresAt = session.expires_at;
      if (!expiresAt) return;

      const now = Date.now() / 1000;
      const timeUntilExpiry = (expiresAt - now) * 1000;
      setTimeLeft(timeUntilExpiry);

      // Auto-refresh if we're getting close to expiry
      if (timeUntilExpiry <= SESSION_REFRESH_THRESHOLD && timeUntilExpiry > SESSION_TIMEOUT_WARNING) {
        handleRefreshSession(true);
      }

      // Show warning if close to expiry
      if (timeUntilExpiry <= SESSION_TIMEOUT_WARNING && timeUntilExpiry > 0 && !warningShown.current) {
        setShowWarning(true);
        warningShown.current = true;
        
        auditLogger.logSecurityEvent('session_timeout_warning', {
          time_left_seconds: Math.floor(timeUntilExpiry / 1000)
        });
      }

      // Auto logout if expired
      if (timeUntilExpiry <= 0) {
        handleSessionExpired();
      }
    };

    checkSession();
    intervalRef.current = setInterval(checkSession, SESSION_CHECK_INTERVAL);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [session, user]);

  const handleRefreshSession = async (silent = false) => {
    if (isRefreshing) return;

    try {
      setIsRefreshing(true);
      const { data, error } = await supabase.auth.refreshSession();
      
      if (error) {
        throw error;
      }

      if (data.session) {
        warningShown.current = false;
        setShowWarning(false);
        
        if (!silent) {
          toast.success('Session refreshed successfully');
        }

        auditLogger.logSecurityEvent('session_refresh_success', {
          refreshed_at: new Date().toISOString()
        });
      }
    } catch (error) {
      console.error('Failed to refresh session:', error);
      if (!silent) {
        toast.error('Failed to refresh session');
      }
      
      auditLogger.logSecurityEvent('session_refresh_failed', {
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleSessionExpired = async () => {
    setShowWarning(false);
    
    auditLogger.logSecurityEvent('session_expired', {
      expired_at: new Date().toISOString()
    });

    toast.error('Your session has expired. Please sign in again.');
    
    // Clear any local storage/state
    localStorage.clear();
    
    // Navigate to login
    window.location.href = '/';
  };

  const handleExtendSession = () => {
    handleRefreshSession();
  };

  const handleLogout = async () => {
    setShowWarning(false);
    
    auditLogger.logAuthEvent('logout', {
      reason: 'user_initiated_from_timeout'
    });

    const { error } = await supabase.auth.signOut();
    if (error) {
      console.error('Logout error:', error);
    }
    
    toast.success('You have been logged out successfully');
  };

  const formatTimeLeft = (ms: number) => {
    const minutes = Math.floor(ms / 60000);
    const seconds = Math.floor((ms % 60000) / 1000);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  if (!user || !session) return null;

  return (
    <Dialog open={showWarning} onOpenChange={setShowWarning}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-warning" />
            Session Expiring Soon
          </DialogTitle>
          <DialogDescription>
            Your session will expire in {formatTimeLeft(timeLeft)}. Would you like to extend your session?
          </DialogDescription>
        </DialogHeader>
        
        <div className="flex flex-col items-center space-y-4 py-4">
          <div className="text-center">
            <div className="text-3xl font-bold text-warning">
              {formatTimeLeft(timeLeft)}
            </div>
            <p className="text-sm text-muted-foreground">Time remaining</p>
          </div>
          
          <div className="w-full bg-muted rounded-full h-2">
            <div 
              className="bg-warning h-2 rounded-full transition-all duration-1000"
              style={{ width: `${Math.max(0, Math.min(100, (timeLeft / SESSION_TIMEOUT_WARNING) * 100))}%` }}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleLogout} disabled={isRefreshing}>
            Sign Out
          </Button>
          <Button onClick={handleExtendSession} disabled={isRefreshing}>
            {isRefreshing ? (
              <>
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                Extending...
              </>
            ) : (
              'Extend Session'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}