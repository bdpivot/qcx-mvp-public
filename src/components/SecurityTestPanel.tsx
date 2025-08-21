/**
 * Security testing panel for administrators to test security measures
 * Only visible to admin users
 */

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useAuth } from '@/hooks/useAuth';
import { auditLogger } from '@/lib/auditLogger';
import { 
  detectSQLInjection, 
  sanitizeInput, 
  validateEmail, 
  validateUUID,
  validateRequestPayload
} from '@/lib/security';
import { apiRateLimit, authRateLimit, downloadRateLimit } from '@/lib/rateLimit';
import { Shield, AlertTriangle, CheckCircle, XCircle } from 'lucide-react';

export function SecurityTestPanel() {
  const { profile } = useAuth();
  const [testInput, setTestInput] = useState('');
  const [testResults, setTestResults] = useState<Array<{ test: string; result: boolean; details: string }>>([]);

  // Only show to admin users
  if (!profile || profile.role !== 'admin') {
    return null;
  }

  const runSecurityTests = async () => {
    const results: Array<{ test: string; result: boolean; details: string }> = [];

    // Test 1: SQL Injection Detection
    const sqlTestStrings = [
      "'; DROP TABLE users; --",
      "1' OR '1'='1",
      "admin'--",
      "normal text",
      "SELECT * FROM users WHERE id = 1"
    ];

    sqlTestStrings.forEach(testStr => {
      const isSqlInjection = detectSQLInjection(testStr);
      results.push({
        test: `SQL Injection Detection: "${testStr.substring(0, 20)}..."`,
        result: testStr === "normal text" ? !isSqlInjection : isSqlInjection,
        details: isSqlInjection ? 'Detected as potential SQL injection' : 'Clean input'
      });
    });

    // Test 2: Input Sanitization
    const xssTestString = '<script>alert("XSS")</script>Hello<img src="x" onerror="alert(1)">';
    const sanitized = sanitizeInput(xssTestString);
    results.push({
      test: 'XSS Prevention',
      result: !sanitized.includes('<script>') && !sanitized.includes('onerror'),
      details: `Sanitized: "${sanitized}"`
    });

    // Test 3: Email Validation
    const testEmails = [
      'valid@example.com',
      'invalid-email',
      'test@',
      '@domain.com',
      'user@domain.'
    ];

    testEmails.forEach(email => {
      const isValid = validateEmail(email);
      results.push({
        test: `Email Validation: "${email}"`,
        result: email === 'valid@example.com' ? isValid : !isValid,
        details: isValid ? 'Valid email format' : 'Invalid email format'
      });
    });

    // Test 4: UUID Validation
    const testUUIDs = [
      'f47ac10b-58cc-4372-a567-0e02b2c3d479', // valid
      'invalid-uuid',
      '12345',
      'f47ac10b-58cc-4372-a567-0e02b2c3d47g' // invalid character
    ];

    testUUIDs.forEach(uuid => {
      const isValid = validateUUID(uuid);
      results.push({
        test: `UUID Validation: "${uuid.substring(0, 20)}..."`,
        result: uuid === 'f47ac10b-58cc-4372-a567-0e02b2c3d479' ? isValid : !isValid,
        details: isValid ? 'Valid UUID format' : 'Invalid UUID format'
      });
    });

    // Test 5: Rate Limiting
    const rateLimitTests = [
      { limiter: apiRateLimit, name: 'API Rate Limit', key: 'test_api' },
      { limiter: authRateLimit, name: 'Auth Rate Limit', key: 'test_auth' },
      { limiter: downloadRateLimit, name: 'Download Rate Limit', key: 'test_download' }
    ];

    rateLimitTests.forEach(({ limiter, name, key }) => {
      const rateLimitResult = limiter.checkLimit(key);
      results.push({
        test: name,
        result: rateLimitResult.allowed,
        details: `Remaining: ${rateLimitResult.remaining}, Resets at: ${new Date(rateLimitResult.resetTime).toLocaleTimeString()}`
      });
    });

    // Test 6: Payload Validation
    const testPayloads = [
      { data: { name: 'John', email: 'john@example.com' }, required: ['name', 'email'] },
      { data: { name: 'John' }, required: ['name', 'email'] }, // missing email
      { data: null, required: ['name'] }, // null payload
      { data: { name: 'x'.repeat(60000) }, required: ['name'] } // oversized payload
    ];

    testPayloads.forEach((payload, index) => {
      const validation = validateRequestPayload(payload.data, payload.required);
      const shouldPass = index === 0; // Only first payload should pass
      results.push({
        test: `Payload Validation Test ${index + 1}`,
        result: shouldPass ? validation.isValid : !validation.isValid,
        details: validation.isValid ? 'Valid payload' : `Errors: ${validation.errors.join(', ')}`
      });
    });

    setTestResults(results);

    // Log security test run
    await auditLogger.logSecurityEvent('security_tests_run', {
      test_count: results.length,
      passed_tests: results.filter(r => r.result).length,
      failed_tests: results.filter(r => !r.result).length
    });
  };

  const testCustomInput = () => {
    if (!testInput.trim()) return;

    const results: Array<{ test: string; result: boolean; details: string }> = [];
    
    // Test the custom input
    const isSqlInjection = detectSQLInjection(testInput);
    const sanitized = sanitizeInput(testInput);
    const isEmail = validateEmail(testInput);
    const isUUID = validateUUID(testInput);

    results.push(
      {
        test: 'SQL Injection Check',
        result: !isSqlInjection,
        details: isSqlInjection ? 'Contains SQL injection patterns' : 'Safe input'
      },
      {
        test: 'XSS Sanitization',
        result: true,
        details: `Sanitized output: "${sanitized}"`
      },
      {
        test: 'Email Format',
        result: true,
        details: isEmail ? 'Valid email format' : 'Not an email or invalid format'
      },
      {
        test: 'UUID Format',
        result: true,
        details: isUUID ? 'Valid UUID format' : 'Not a UUID or invalid format'
      }
    );

    setTestResults(results);
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Security Testing Panel
          </CardTitle>
          <CardDescription>
            Test and validate security measures. Only visible to administrators.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Button onClick={runSecurityTests} className="w-full">
              Run Full Security Test Suite
            </Button>
            <p className="text-sm text-muted-foreground">
              Tests SQL injection detection, XSS prevention, rate limiting, and input validation.
            </p>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Test Custom Input:</label>
            <div className="flex gap-2">
              <Input
                value={testInput}
                onChange={(e) => setTestInput(e.target.value)}
                placeholder="Enter text to test (try SQL injection, XSS, emails, UUIDs...)"
              />
              <Button onClick={testCustomInput} variant="outline">
                Test
              </Button>
            </div>
          </div>

          {testResults.length > 0 && (
            <div className="space-y-2">
              <h3 className="font-semibold">Test Results:</h3>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {testResults.map((result, index) => (
                  <Alert key={index} className={result.result ? 'border-green-200' : 'border-red-200'}>
                    <div className="flex items-start gap-2">
                      {result.result ? (
                        <CheckCircle className="h-4 w-4 text-green-600 mt-0.5" />
                      ) : (
                        <XCircle className="h-4 w-4 text-red-600 mt-0.5" />
                      )}
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{result.test}</span>
                          <Badge variant={result.result ? 'default' : 'destructive'}>
                            {result.result ? 'PASS' : 'FAIL'}
                          </Badge>
                        </div>
                        <AlertDescription className="mt-1">
                          {result.details}
                        </AlertDescription>
                      </div>
                    </div>
                  </Alert>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Alert>
        <AlertTriangle className="h-4 w-4" />
        <AlertDescription>
          <strong>Security Note:</strong> This testing panel is only visible to administrators and logs all test activities. 
          In production, consider removing or further restricting access to this component.
        </AlertDescription>
      </Alert>
    </div>
  );
}