/**
 * Client-side rate limiting utility for enhanced security
 */

interface RateLimitConfig {
  windowMs: number; // Time window in milliseconds
  maxRequests: number; // Maximum requests per window
  keyPrefix?: string; // Optional prefix for storage keys
}

interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetTime: number;
}

class RateLimiter {
  private config: Required<RateLimitConfig>;

  constructor(config: RateLimitConfig) {
    this.config = {
      keyPrefix: 'rate_limit',
      ...config
    };
  }

  /**
   * Check if request is allowed under rate limit
   */
  checkLimit(identifier: string): RateLimitResult {
    const key = `${this.config.keyPrefix}_${identifier}`;
    const now = Date.now();
    const windowStart = now - this.config.windowMs;

    try {
      // Get existing data from localStorage
      const stored = localStorage.getItem(key);
      let requests: number[] = [];

      if (stored) {
        const parsed = JSON.parse(stored);
        // Filter out requests outside the current window
        requests = (parsed.requests || []).filter((timestamp: number) => timestamp > windowStart);
      }

      // Check if we're under the limit
      if (requests.length >= this.config.maxRequests) {
        return {
          allowed: false,
          remaining: 0,
          resetTime: Math.min(...requests) + this.config.windowMs
        };
      }

      // Add current request
      requests.push(now);

      // Store updated requests
      localStorage.setItem(key, JSON.stringify({
        requests,
        lastUpdated: now
      }));

      return {
        allowed: true,
        remaining: this.config.maxRequests - requests.length,
        resetTime: now + this.config.windowMs
      };

    } catch (error) {
      console.warn('Rate limiting storage error:', error);
      // Fail open - allow request if we can't track
      return {
        allowed: true,
        remaining: this.config.maxRequests,
        resetTime: now + this.config.windowMs
      };
    }
  }

  /**
   * Clean up old entries (call periodically)
   */
  cleanup(): void {
    try {
      const now = Date.now();
      const prefix = this.config.keyPrefix + '_';

      for (let i = localStorage.length - 1; i >= 0; i--) {
        const key = localStorage.key(i);
        if (key?.startsWith(prefix)) {
          const stored = localStorage.getItem(key);
          if (stored) {
            try {
              const parsed = JSON.parse(stored);
              const windowStart = now - this.config.windowMs * 2; // Keep extra window for safety
              
              if (parsed.lastUpdated < windowStart) {
                localStorage.removeItem(key);
              }
            } catch {
              localStorage.removeItem(key);
            }
          }
        }
      }
    } catch (error) {
      console.warn('Rate limit cleanup error:', error);
    }
  }
}

// Pre-configured rate limiters for different operations
export const authRateLimit = new RateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  maxRequests: 5, // 5 attempts per 15 minutes
  keyPrefix: 'auth_limit'
});

export const apiRateLimit = new RateLimiter({
  windowMs: 60 * 1000, // 1 minute  
  maxRequests: 60, // 60 requests per minute
  keyPrefix: 'api_limit'
});

export const downloadRateLimit = new RateLimiter({
  windowMs: 5 * 60 * 1000, // 5 minutes
  maxRequests: 10, // 10 downloads per 5 minutes
  keyPrefix: 'download_limit'
});

export { RateLimiter };

// Cleanup old entries on module load
setTimeout(() => {
  authRateLimit.cleanup();
  apiRateLimit.cleanup();
  downloadRateLimit.cleanup();
}, 1000);