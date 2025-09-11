/**
 * Security monitoring component for tracking user behavior and security events
 */

import { useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { auditLogger, logPageView } from '@/lib/auditLogger';
import { apiRateLimit } from '@/lib/rateLimit';
import { detectSQLInjection } from '@/lib/security';

export function SecurityMonitor() {
  const { user, profile } = useAuth();
  const [securityMetrics, setSecurityMetrics] = useState({
    navigationCount: 0,
    consoleAttempts: 0,
    windowFocusCount: 0,
    formInputAttempts: 0,
    suspiciousInputDetected: false
  });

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
      
      setSecurityMetrics(prev => ({ ...prev, navigationCount: newNavCount }));

      // Flag suspicious navigation patterns
      if (newNavCount > 50) { // More than 50 page views in a session
        auditLogger.logSecurityEvent('suspicious_activity', {
          type: 'excessive_navigation',
          page_views: newNavCount,
          session_duration: Date.now() - parseInt(sessionStorage.getItem('session_start') || '0'),
          user_id: user?.id
        });
      }
    };

    // Monitor for console manipulation attempts
    const originalLog = console.log;
    console.log = (...args) => {
      // Check if someone is trying to access sensitive data through console
      const message = args.join(' ');
      if (message.includes('supabase') || message.includes('token') || message.includes('password')) {
        setSecurityMetrics(prev => ({ ...prev, consoleAttempts: prev.consoleAttempts + 1 }));
        auditLogger.logSecurityEvent('console_manipulation', {
          message: message.substring(0, 100), // Limit logged content
          timestamp: new Date().toISOString(),
          user_id: user?.id
        });
      }
      originalLog.apply(console, args);
    };

    // Monitor form inputs for SQL injection attempts
    const handleInput = (event: Event) => {
      const target = event.target as HTMLInputElement;
      if (target && target.value) {
        const input = target.value;
        
        // Check for SQL injection patterns
        if (detectSQLInjection(input)) {
          setSecurityMetrics(prev => ({ 
            ...prev, 
            suspiciousInputDetected: true,
            formInputAttempts: prev.formInputAttempts + 1
          }));
          
          auditLogger.logSecurityEvent('sql_injection_attempt', {
            input_field: target.name || target.id || 'unknown',
            input_value: input.substring(0, 100), // Only log first 100 chars
            page: window.location.pathname,
            user_agent: navigator.userAgent,
            user_id: user?.id
          });
        }

        // Check for XSS attempts
        if (input.includes('<script') || input.includes('javascript:') || input.includes('onerror=')) {
          auditLogger.logSecurityEvent('xss_attempt', {
            input_field: target.name || target.id || 'unknown',
            input_value: input.substring(0, 100),
            page: window.location.pathname,
            user_agent: navigator.userAgent,
            user_id: user?.id
          });
        }
      }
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
      setSecurityMetrics(prev => ({ ...prev, windowFocusCount: focusCount }));
      
      if (focusCount > 20) { // Many focus changes might indicate automation
        auditLogger.logSecurityEvent('suspicious_activity', {
          type: 'excessive_focus_changes',
          focus_count: focusCount,
          user_id: user?.id
        });
      }
    };

    // Monitor for dev tools usage
    let devToolsOpen = false;
    const detectDevTools = () => {
      const widthThreshold = window.outerWidth - window.innerWidth > 160;
      const heightThreshold = window.outerHeight - window.innerHeight > 160;
      
      if ((widthThreshold || heightThreshold) && !devToolsOpen) {
        devToolsOpen = true;
        auditLogger.logSecurityEvent('dev_tools_opened', {
          user_agent: navigator.userAgent,
          user_id: user?.id,
          page: window.location.pathname,
          timestamp: new Date().toISOString()
        });
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('input', handleInput);
    
    const devToolsCheck = setInterval(detectDevTools, 2000);
    
    // Cleanup
    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('input', handleInput);
      clearInterval(devToolsCheck);
      console.log = originalLog; // Restore original console.log
    };
  }, [user, profile]);

  useEffect(() => {
    // Monitor API rate limiting on the client side with enhanced tracking
    const checkRateLimit = () => {
      const limits = [
        { key: 'user_actions', description: 'User actions' },
        { key: 'api_calls', description: 'API calls' },
        { key: 'form_submissions', description: 'Form submissions' }
      ];

      limits.forEach(({ key, description }) => {
        const result = apiRateLimit.checkLimit(key);
        if (!result.allowed) {
          auditLogger.logSecurityEvent('rate_limit_exceeded', {
            type: 'client_rate_limit',
            limit_type: key,
            description,
            remaining: result.remaining,
            reset_time: result.resetTime,
            user_id: user?.id
          });
        }
      });
    };

    // Check rate limit periodically
    const interval = setInterval(checkRateLimit, 60000); // Every minute

    return () => clearInterval(interval);
  }, [user]);

  // Monitor for clipboard access (potential data exfiltration)
  useEffect(() => {
    const handleCopy = () => {
      // Only log if on sensitive pages
      const sensitivePaths = ['/admin', '/nda', '/quotes', '/settings'];
      const currentPath = window.location.pathname;
      
      if (sensitivePaths.some(path => currentPath.includes(path))) {
        auditLogger.logSecurityEvent('clipboard_access', {
          page: currentPath,
          timestamp: new Date().toISOString(),
          user_id: user?.id,
          user_agent: navigator.userAgent
        });
      }
    };

    const handlePaste = () => {
      const sensitivePaths = ['/admin', '/nda', '/quotes', '/settings'];
      const currentPath = window.location.pathname;
      
      if (sensitivePaths.some(path => currentPath.includes(path))) {
        auditLogger.logSecurityEvent('clipboard_paste', {
          page: currentPath,
          timestamp: new Date().toISOString(),
          user_id: user?.id,
          user_agent: navigator.userAgent
        });
      }
    };

    document.addEventListener('copy', handleCopy);
    document.addEventListener('paste', handlePaste);
    
    return () => {
      document.removeEventListener('copy', handleCopy);
      document.removeEventListener('paste', handlePaste);
    };
  }, [user]);

  // This component doesn't render anything - it's purely for monitoring
  return null;
}