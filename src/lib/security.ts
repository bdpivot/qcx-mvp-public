/**
 * Security utilities for input sanitization and XSS prevention
 */

// HTML escape utility to prevent XSS attacks
export function escapeHtml(unsafe: string): string {
  if (typeof unsafe !== 'string') return '';
  
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;")
    .replace(/\//g, "&#x2F;");
}

// Sanitize text input by removing harmful characters
export function sanitizeInput(input: string): string {
  if (typeof input !== 'string') return '';
  
  // Remove script tags, on* event handlers, and other dangerous patterns
  return input
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/vbscript:/gi, '')
    .replace(/data:text\/html/gi, '')
    .trim()
    .slice(0, 1000); // Limit length to prevent excessive data
}

// Validate email format
export function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email) && email.length <= 254;
}

// Validate API key format (basic check)
export function validateApiKey(apiKey: string): boolean {
  if (!apiKey || typeof apiKey !== 'string') return false;
  
  // Basic validation: alphanumeric and common special chars, reasonable length
  const apiKeyRegex = /^[A-Za-z0-9\-_.+=]{8,128}$/;
  return apiKeyRegex.test(apiKey);
}

// Safe JSON parsing with error handling
export function safeJsonParse<T>(jsonString: string, fallback: T): T {
  try {
    if (!jsonString || typeof jsonString !== 'string') {
      return fallback;
    }
    
    const parsed = JSON.parse(jsonString);
    
    // Additional validation to ensure parsed data is an object
    if (typeof parsed === 'object' && parsed !== null) {
      return parsed;
    }
    
    return fallback;
  } catch (error) {
    console.warn('Failed to parse JSON, using fallback:', error);
    return fallback;
  }
}

// Validate numeric input
export function validateNumericInput(value: any, min: number = 0, max: number = 10000): number {
  const num = Number(value);
  
  if (isNaN(num) || !isFinite(num)) {
    return min;
  }
  
  return Math.max(min, Math.min(max, Math.floor(Math.abs(num))));
}

// Sanitize object properties recursively
export function sanitizeObject<T extends Record<string, any>>(obj: T): T {
  const sanitized = {} as T;
  
  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === 'string') {
      sanitized[key as keyof T] = sanitizeInput(value) as T[keyof T];
    } else if (typeof value === 'number') {
      sanitized[key as keyof T] = validateNumericInput(value) as T[keyof T];
    } else {
      sanitized[key as keyof T] = value;
    }
  }
  
  return sanitized;
}

// Enhanced input validation for edge functions
export function validateRequestPayload(payload: any, requiredFields: string[] = []): { isValid: boolean; errors: string[] } {
  const errors: string[] = [];

  // Check required fields
  for (const field of requiredFields) {
    if (!payload || payload[field] === undefined || payload[field] === null) {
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

// Validate UUID format
export function validateUUID(uuid: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(uuid);
}

// Sanitize filename for downloads
export function sanitizeFilename(filename: string): string {
  if (typeof filename !== 'string') return 'document';
  
  return filename
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_{2,}/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 100) || 'document';
}

// Validate content length
export function validateContentLength(content: string, maxLength: number = 100000): boolean {
  return typeof content === 'string' && content.length <= maxLength;
}

// Detect potential SQL injection patterns
export function detectSQLInjection(input: string): boolean {
  const sqlPatterns = [
    /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|EXECUTE)\b)/i,
    /(\b(UNION|HAVING|GROUP BY|ORDER BY)\b)/i,
    /(--|\/\*|\*\/|;|\||&)/,
    /(\b(OR|AND)\b.*=.*\b(OR|AND)\b)/i,
    /(\'\s*(OR|AND)\s*\'\s*=\s*\')/i
  ];

  return sqlPatterns.some(pattern => pattern.test(input));
}

// Enhanced phone number validation
export function validatePhoneNumber(phone: string): boolean {
  if (!phone || typeof phone !== 'string') return false;
  
  // Remove all non-numeric characters
  const cleaned = phone.replace(/\D/g, '');
  
  // Check for valid length (7-15 digits)
  return cleaned.length >= 7 && cleaned.length <= 15;
}

// Validate company name (no special characters that could be harmful)
export function validateCompanyName(name: string): boolean {
  if (!name || typeof name !== 'string') return false;
  
  // Allow letters, numbers, spaces, hyphens, apostrophes, periods, and common business symbols
  const validPattern = /^[a-zA-Z0-9\s\-'.,&()]+$/;
  return validPattern.test(name) && name.length >= 2 && name.length <= 100;
}