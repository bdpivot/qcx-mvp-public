/**
 * Shared security validation utilities for Edge Functions
 */

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
}

export function validateRequestPayload(payload: any, requiredFields: string[] = []): ValidationResult {
  const errors: string[] = [];

  // Check if payload exists
  if (!payload || typeof payload !== 'object') {
    errors.push('Invalid payload format');
    return { isValid: false, errors };
  }

  // Check required fields
  for (const field of requiredFields) {
    if (payload[field] === undefined || payload[field] === null) {
      errors.push(`Missing required field: ${field}`);
    }
  }

  // Check payload size (prevent large payloads)
  try {
    const payloadSize = JSON.stringify(payload).length;
    if (payloadSize > 50000) { // 50KB limit
      errors.push('Payload too large');
    }
  } catch {
    errors.push('Invalid payload format');
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}

export function validateUUID(uuid: string): boolean {
  if (typeof uuid !== 'string') return false;
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(uuid);
}

export function validateEmail(email: string): boolean {
  if (typeof email !== 'string') return false;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email) && email.length <= 254;
}

export function sanitizeInput(input: string): string {
  if (typeof input !== 'string') return '';
  
  return input
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/vbscript:/gi, '')
    .replace(/data:text\/html/gi, '')
    .trim()
    .slice(0, 1000);
}

export function detectSQLInjection(input: string): boolean {
  if (typeof input !== 'string') return false;
  
  const sqlPatterns = [
    /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|EXECUTE)\b)/i,
    /(\b(UNION|HAVING|GROUP BY|ORDER BY)\b)/i,
    /(--|\/\*|\*\/|;|\||&)/,
    /(\b(OR|AND)\b.*=.*\b(OR|AND)\b)/i,
    /(\'\s*(OR|AND)\s*\'\s*=\s*\')/i
  ];

  return sqlPatterns.some(pattern => pattern.test(input));
}

export function validateContentLength(content: string, maxLength: number = 100000): boolean {
  return typeof content === 'string' && content.length <= maxLength;
}

export function sanitizeFilename(filename: string): string {
  if (typeof filename !== 'string') return 'document';
  
  return filename
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_{2,}/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 100) || 'document';
}

export function logSecurityEvent(supabase: any, eventType: string, details: any, req: Request) {
  // Best-effort logging - don't fail the request if logging fails
  try {
    supabase.from('security_audit_log').insert({
      event_type: eventType,
      resource_type: 'security',
      details,
      user_agent: req.headers.get('user-agent'),
      ip_address: req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown'
    }).then(() => {}).catch(() => {});
  } catch {
    // Fail silently
  }
}