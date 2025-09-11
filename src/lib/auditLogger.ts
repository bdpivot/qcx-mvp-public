/**
 * Enhanced audit logging for security events
 */

import { supabase } from '@/integrations/supabase/client';

export interface AuditEvent {
  event_type: string;
  resource_type?: string;
  resource_id?: string;
  details?: Record<string, any>;
  user_agent?: string;
  ip_address?: string;
}

class AuditLogger {
  /**
   * Log a security audit event
   */
  async logEvent(event: AuditEvent): Promise<void> {
    try {
      const enrichedEvent: AuditEvent = {
        ...event,
        user_agent: navigator.userAgent,
        ip_address: await this.getClientIP(),
        details: {
          timestamp: new Date().toISOString(),
          url: window.location.href,
          ...event.details
        }
      };

      const { error } = await supabase
        .from('security_audit_log')
        .insert([enrichedEvent]);

      if (error) {
        console.error('Failed to log audit event:', error);
      }
    } catch (error) {
      console.error('Audit logging error:', error);
    }
  }

  /**
   * Log authentication events
   */
  async logAuthEvent(eventType: 'login_attempt' | 'login_success' | 'login_failure' | 'logout', details?: Record<string, any>): Promise<void> {
    await this.logEvent({
      event_type: eventType,
      resource_type: 'auth',
      details
    });
  }

  /**
   * Log profile events
   */
  async logProfileEvent(eventType: 'profile_view' | 'profile_update' | 'role_change', userId?: string, details?: Record<string, any>): Promise<void> {
    await this.logEvent({
      event_type: eventType,
      resource_type: 'profile',
      resource_id: userId,
      details
    });
  }

  /**
   * Log quote events
   */
  async logQuoteEvent(eventType: 'quote_create' | 'quote_update' | 'quote_view' | 'quote_send', quoteId?: string, details?: Record<string, any>): Promise<void> {
    await this.logEvent({
      event_type: eventType,
      resource_type: 'quote',
      resource_id: quoteId,
      details
    });
  }

  /**
   * Log NDA events
   */
  async logNDAEvent(eventType: 'nda_create' | 'nda_update' | 'nda_view' | 'nda_send' | 'nda_sign', ndaId?: string, details?: Record<string, any>): Promise<void> {
    await this.logEvent({
      event_type: eventType,
      resource_type: 'nda',
      resource_id: ndaId,
      details
    });
  }

  /**
   * Log security events
   */
  async logSecurityEvent(eventType: string, details?: Record<string, any>): Promise<void> {
    await this.logEvent({
      event_type: eventType,
      resource_type: 'security',
      details
    });
  }

  /**
   * Attempt to get client IP (limited in browser environment)
   */
  private async getClientIP(): Promise<string | null> {
    try {
      // This is limited in browser - will show local IP or be blocked by CORS
      // In production, you'd typically get this from the server
      const response = await fetch('https://api.ipify.org?format=json', {
        method: 'GET',
        timeout: 3000
      } as any);
      
      if (response.ok) {
        const data = await response.json();
        // Validate IP format before returning
        const ip = data.ip;
        if (typeof ip === 'string' && this.isValidIP(ip)) {
          return ip;
        }
      }
    } catch {
      // Fail silently - IP is nice to have but not critical
    }
    return null;
  }

  /**
   * Validate IP address format
   */
  private isValidIP(ip: string): boolean {
    if (!ip || typeof ip !== 'string') return false;
    
    // IPv4 regex
    const ipv4Regex = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
    
    // IPv6 regex (simplified)
    const ipv6Regex = /^(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$|^::1$|^::$/;
    
    return ipv4Regex.test(ip) || ipv6Regex.test(ip);
  }
}

// Export singleton instance
export const auditLogger = new AuditLogger();

// Helper function to log page views
export const logPageView = (pageName: string) => {
  auditLogger.logEvent({
    event_type: 'page_view',
    resource_type: 'navigation',
    details: {
      page: pageName,
      referrer: document.referrer
    }
  });
};

// Helper function to log form submissions
export const logFormSubmission = (formName: string, success: boolean, details?: Record<string, any>) => {
  auditLogger.logEvent({
    event_type: success ? 'form_submit_success' : 'form_submit_failure',
    resource_type: 'form',
    details: {
      form_name: formName,
      ...details
    }
  });
};