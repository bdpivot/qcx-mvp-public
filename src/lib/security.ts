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