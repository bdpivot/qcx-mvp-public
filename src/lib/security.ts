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
  
  // Handle base64 data URLs separately (they're safe and can be very long)
  if (input.startsWith('data:image/')) {
    // Only remove dangerous patterns from data URLs, don't truncate
    return input
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      .replace(/on\w+\s*=/gi, '')
      .replace(/javascript:/gi, '')
      .replace(/vbscript:/gi, '')
      .trim();
  }
  
  // For regular text input, apply full sanitization including length limit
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

// Enhanced password validation with complexity requirements
export function validatePasswordComplexity(password: string): { isValid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  if (!password || typeof password !== 'string') {
    errors.push('Password is required');
    return { isValid: false, errors };
  }
  
  // Check minimum length (8 characters)
  if (password.length < 8) {
    errors.push('Password must be at least 8 characters long');
  }
  
  // Check for at least one lowercase letter
  if (!/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  }
  
  // Check for at least one uppercase letter
  if (!/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }
  
  // Check for at least one digit
  if (!/[0-9]/.test(password)) {
    errors.push('Password must contain at least one number');
  }
  
  // Check for at least one special character
  if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
    errors.push('Password must contain at least one special character (!@#$%^&*(),.?":{}|<>)');
  }
  
  // Check for common weak patterns
  const weakPatterns = [
    /(.)\1{2,}/, // Repeated characters (3 or more)
    /123|abc|qwe|asd/i, // Sequential patterns
    /password|admin|user|login/i // Common weak words
  ];
  
  if (weakPatterns.some(pattern => pattern.test(password))) {
    errors.push('Password contains weak patterns (avoid repeated characters, sequences, or common words)');
  }
  
  return {
    isValid: errors.length === 0,
    errors
  };
}

// Rate limiting for authentication attempts
const authAttempts = new Map<string, { count: number; lastAttempt: number }>();

export function checkAuthRateLimit(identifier: string, maxAttempts: number = 5, windowMs: number = 15 * 60 * 1000): boolean {
  const now = Date.now();
  const attempts = authAttempts.get(identifier);
  
  if (!attempts) {
    authAttempts.set(identifier, { count: 1, lastAttempt: now });
    return true;
  }
  
  // Reset if window has passed
  if (now - attempts.lastAttempt > windowMs) {
    authAttempts.set(identifier, { count: 1, lastAttempt: now });
    return true;
  }
  
  // Check if exceeded
  if (attempts.count >= maxAttempts) {
    return false;
  }
  
  // Increment attempts
  attempts.count++;
  attempts.lastAttempt = now;
  authAttempts.set(identifier, attempts);
  
  return true;
}

// Clear rate limit on successful authentication
export function clearAuthRateLimit(identifier: string): void {
  authAttempts.delete(identifier);
}

// Get remaining attempts for rate limiting
export function getRemainingAuthAttempts(identifier: string, maxAttempts: number = 5): number {
  const attempts = authAttempts.get(identifier);
  if (!attempts) return maxAttempts;
  
  return Math.max(0, maxAttempts - attempts.count);
}