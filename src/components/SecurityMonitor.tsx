/**
 * Security monitoring component for tracking user behavior and security events
 */

import { useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { auditLogger, logPageView } from '@/lib/auditLogger';
import { apiRateLimit } from '@/lib/rateLimit';

export function SecurityMonitor() {
  const { user, profile } = useAuth();

  useEffect(() => {
    // Log page views for authenticated users
    if (user && profile) {
      const pageName = window.location.pathname;
      logPageView(pageName);
    }

    // Monitor for suspicious activity patterns
    const monitorActivity = () => {
      // Check for rapid navigation (possible bot behavior)
      const navigationCount = sessionStorage.getItem('nav_count');
      const navCount = navigationCount ? parseInt(navigationCount) : 0;
      const newNavCount = navCount + 1;
      
      sessionStorage.setItem('nav_count', newNavCount.toString());
      sessionStorage.setItem('last_nav', Date.now().toString());

      // Flag suspicious navigation patterns
      if (newNavCount > 50) { // More than 50 page views in a session
        auditLogger.logSecurityEvent('suspicious_activity', {
          type: 'excessive_navigation',
          page_views: newNavCount,
          session_duration: Date.now() - parseInt(sessionStorage.getItem('session_start') || '0')
        });
      }
    };

    // Monitor for console manipulation attempts
    const originalLog = console.log;
    console.log = (...args) => {
      // Check if someone is trying to access sensitive data through console
      const message = args.join(' ');
      if (message.includes('supabase') || message.includes('token') || message.includes('password')) {
        auditLogger.logSecurityEvent('console_manipulation', {
          message: message.substring(0, 100), // Limit logged content
          timestamp: new Date().toISOString()
        });
      }
      originalLog.apply(console, args);
    };

    // Set session start time if not exists
    if (!sessionStorage.getItem('session_start')) {
      sessionStorage.setItem('session_start', Date.now().toString());
    }

    monitorActivity();

    // Monitor for unusual window focus/blur patterns (tab switching)
    let focusCount = 0;
    const handleFocus = () => {
      focusCount++;
      if (focusCount > 20) { // Many focus changes might indicate automation
        auditLogger.logSecurityEvent('suspicious_activity', {
          type: 'excessive_focus_changes',
          focus_count: focusCount
        });
      }
    };

    window.addEventListener('focus', handleFocus);
    
    // Cleanup
    return () => {
      window.removeEventListener('focus', handleFocus);
      console.log = originalLog; // Restore original console.log
    };
  }, [user, profile]);

  useEffect(() => {
    // Monitor API rate limiting on the client side
    const checkRateLimit = () => {
      const result = apiRateLimit.checkLimit('user_actions');
      if (!result.allowed) {
        auditLogger.logSecurityEvent('rate_limit_exceeded', {
          type: 'client_rate_limit',
          remaining: result.remaining,
          reset_time: result.resetTime
        });
      }
    };

    // Check rate limit periodically
    const interval = setInterval(checkRateLimit, 60000); // Every minute

    return () => clearInterval(interval);
  }, []);

  // Monitor for clipboard access (potential data exfiltration)
  useEffect(() => {
    const handleCopy = () => {
      // Only log if on sensitive pages
      const sensitivePaths = ['/admin', '/nda', '/quotes'];
      const currentPath = window.location.pathname;
      
      if (sensitivePaths.some(path => currentPath.includes(path))) {
        auditLogger.logSecurityEvent('clipboard_access', {
          page: currentPath,
          timestamp: new Date().toISOString()
        });
      }
    };

    document.addEventListener('copy', handleCopy);
    
    return () => document.removeEventListener('copy', handleCopy);
  }, []);

  // This component doesn't render anything - it's purely for monitoring
  return null;
}