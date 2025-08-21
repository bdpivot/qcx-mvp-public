/**
 * Server-side rate limiting for Edge Functions
 */

interface RateLimitStore {
  [key: string]: {
    count: number;
    resetTime: number;
  };
}

// Simple in-memory store (resets when function cold starts)
const rateLimitStore: RateLimitStore = {};

interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
}

interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetTime: number;
}

export function rateLimit(identifier: string, config: RateLimitConfig): RateLimitResult {
  const now = Date.now();
  const key = identifier;
  
  // Clean up expired entries
  for (const storeKey in rateLimitStore) {
    if (rateLimitStore[storeKey].resetTime < now) {
      delete rateLimitStore[storeKey];
    }
  }
  
  // Get or create entry
  let entry = rateLimitStore[key];
  
  if (!entry || entry.resetTime < now) {
    entry = {
      count: 0,
      resetTime: now + config.windowMs
    };
    rateLimitStore[key] = entry;
  }
  
  // Check if request is allowed
  if (entry.count >= config.maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      resetTime: entry.resetTime
    };
  }
  
  // Increment counter
  entry.count++;
  
  return {
    allowed: true,
    remaining: config.maxRequests - entry.count,
    resetTime: entry.resetTime
  };
}

export function getClientIdentifier(req: Request): string {
  // Use IP address as identifier (with fallback)
  const ip = req.headers.get('x-forwarded-for') || 
            req.headers.get('x-real-ip') || 
            'unknown';
  
  return ip.split(',')[0].trim();
}

// Rate limit configurations for different operations
export const rateLimitConfigs = {
  auth: { windowMs: 15 * 60 * 1000, maxRequests: 5 }, // 5 requests per 15 minutes
  download: { windowMs: 5 * 60 * 1000, maxRequests: 10 }, // 10 requests per 5 minutes
  email: { windowMs: 60 * 1000, maxRequests: 2 }, // 2 emails per minute
  general: { windowMs: 60 * 1000, maxRequests: 60 } // 60 requests per minute
};