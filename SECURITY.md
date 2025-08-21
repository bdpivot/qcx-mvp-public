# Security Policy

## Overview

This document outlines the security measures implemented in the QCX MVP application and provides guidelines for maintaining security standards.

## Security Architecture

### Authentication & Authorization
- **Supabase Auth Integration**: Secure authentication using Supabase's built-in auth system
- **Role-Based Access Control (RBAC)**: Three user roles with distinct permissions:
  - `admin`: Full system access
  - `rep`: Quote and NDA management for assigned clients
  - `customer`: Read-only access to assigned resources

### Row Level Security (RLS)
All database tables implement comprehensive RLS policies:
- Users can only access their own data or data they're authorized to view
- Admins have elevated permissions for management functions
- All policies use the `get_current_user_role()` function for consistent role checking

### Data Protection

#### Input Sanitization
- HTML content sanitization to prevent XSS attacks
- SQL injection detection and prevention
- File upload validation and sanitization
- Content length limits to prevent DoS attacks

#### Secure Token System
- NDA access tokens use cryptographically secure generation
- Time-limited tokens with configurable expiration
- Token usage tracking and audit logging
- Secure token validation in edge functions

### Edge Function Security

#### Rate Limiting
- IP-based rate limiting on all public endpoints
- Different limits for different operation types:
  - Authentication: 5 attempts per 15 minutes
  - Downloads: 10 requests per 5 minutes
  - Email sending: 2 emails per minute
  - General API: 60 requests per minute

#### Input Validation
- Strict payload validation with size limits (50KB max)
- UUID format validation
- Email format validation
- Required field checking

#### CORS Policy
```javascript
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
```

### Frontend Security

#### Content Security Policy (CSP)
Implemented comprehensive CSP headers:
```html
<meta http-equiv="Content-Security-Policy" 
      content="default-src 'self'; 
               script-src 'self' 'unsafe-inline' 'unsafe-eval' https://esm.sh https://cdn.jsdelivr.net; 
               style-src 'self' 'unsafe-inline'; 
               img-src 'self' data: https:; 
               font-src 'self' data:; 
               connect-src 'self' https://*.supabase.co https://api.ipify.org wss://*.supabase.co; 
               frame-src 'self'; 
               object-src 'none'; 
               base-uri 'self';" />
```

#### Additional Security Headers
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`

#### Client-Side Security
- Rate limiting for user actions
- Secure external link handling (rel="noopener noreferrer")
- Input validation on all forms
- Audit logging for security events

### Audit Logging

#### Comprehensive Event Tracking
- Authentication events (login, logout, failures)
- Profile management (updates, role changes)
- Quote operations (create, update, send)
- NDA operations (create, send, access)
- Security events (rate limiting, suspicious activity)

#### Audit Log Schema
```sql
CREATE TABLE security_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type text NOT NULL,
  resource_type text,
  resource_id text,
  user_id uuid,
  details jsonb,
  user_agent text,
  ip_address inet,
  created_at timestamp with time zone DEFAULT now()
);
```

## Security Best Practices

### Development Guidelines

1. **Never Use Raw SQL**: Always use Supabase client methods, never execute raw SQL
2. **Validate All Inputs**: Use security utility functions for all user inputs
3. **Implement Rate Limiting**: Add rate limiting to all public endpoints
4. **Log Security Events**: Use audit logging for all sensitive operations
5. **Follow CSP**: Ensure all external resources are whitelisted in CSP

### Code Review Checklist

- [ ] All user inputs are sanitized
- [ ] RLS policies are properly implemented
- [ ] Rate limiting is configured
- [ ] Audit logging is in place
- [ ] Error messages don't leak sensitive information
- [ ] External links use proper security attributes

### Monitoring & Alerting

#### Security Metrics to Monitor
- Failed authentication attempts
- Rate limit violations
- Unusual access patterns
- Token usage anomalies
- SQL injection attempts

#### Alert Thresholds
- More than 10 failed logins per IP per hour
- Rate limit exceeded 5+ times from same IP
- SQL injection patterns detected
- Large payload submissions (>50KB)

## Incident Response

### Security Incident Types
1. **Data Breach**: Unauthorized access to sensitive data
2. **Authentication Bypass**: Successful bypass of authentication
3. **Injection Attacks**: SQL injection or XSS attempts
4. **DoS Attacks**: Excessive requests or resource exhaustion

### Response Procedures
1. **Immediate**: Identify and isolate the threat
2. **Assessment**: Determine scope and impact
3. **Containment**: Implement temporary security measures
4. **Investigation**: Analyze logs and identify root cause
5. **Recovery**: Restore normal operations securely
6. **Documentation**: Record incident details and lessons learned

## Security Testing

### Automated Testing
- Input validation testing
- XSS prevention testing  
- CSRF protection verification
- Rate limiting validation

### Manual Testing
- Authentication flow testing
- Authorization boundary testing
- Session management verification
- Error handling validation

## Contact

For security issues or questions:
- **Internal**: Contact the development team
- **External**: Use responsible disclosure practices

## Compliance

This security implementation follows industry best practices including:
- OWASP Top 10 protection
- SOC 2 Type II controls
- GDPR data protection principles
- ISO 27001 security standards

## Version History

- **v1.0**: Initial security implementation
- **v1.1**: Enhanced rate limiting and CSP
- **v1.2**: Comprehensive audit logging

---

**Note**: This document should be reviewed and updated regularly as the application evolves and new security requirements emerge.