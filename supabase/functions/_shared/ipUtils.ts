/**
 * IP address utilities for Edge Functions
 */

export function extractSingleIP(request: Request): string | null {
  // Get IP from headers in order of preference
  const xForwardedFor = request.headers.get('x-forwarded-for');
  const xRealIp = request.headers.get('x-real-ip');
  
  // x-forwarded-for can contain multiple IPs separated by commas
  // Take the first one (original client IP)
  if (xForwardedFor) {
    const firstIP = xForwardedFor.split(',')[0].trim();
    if (isValidIP(firstIP)) {
      return firstIP;
    }
  }
  
  // Fallback to x-real-ip
  if (xRealIp && isValidIP(xRealIp)) {
    return xRealIp;
  }
  
  return null;
}

export function isValidIP(ip: string): boolean {
  if (!ip || typeof ip !== 'string') return false;
  
  // IPv4 regex
  const ipv4Regex = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
  
  // IPv6 regex (simplified)
  const ipv6Regex = /^(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$|^::1$|^::$/;
  
  return ipv4Regex.test(ip) || ipv6Regex.test(ip);
}

export function getClientIP(request: Request): string | null {
  const ip = extractSingleIP(request);
  
  // Return null for invalid IPs to avoid database constraint violations
  if (!ip || ip === 'unknown' || ip === '') {
    return null;
  }
  
  return ip;
}