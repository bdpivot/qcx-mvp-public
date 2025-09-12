import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.53.1";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface SecurityCheckResult {
  status: 'healthy' | 'warning' | 'critical';
  checks: SecurityCheck[];
  summary: {
    total: number;
    passed: number;
    warnings: number;
    failures: number;
  };
  timestamp: string;
}

interface SecurityCheck {
  name: string;
  status: 'pass' | 'warning' | 'fail';
  message: string;
  details?: any;
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log('Starting security check...');
    
    // Create Supabase client with service role for admin operations
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const checks: SecurityCheck[] = [];

    // 1. Check for recent failed login attempts
    try {
      const { data: failedLogins, error } = await supabaseClient
        .from('failed_login_attempts')
        .select('*')
        .gte('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()) // Last 24 hours
        .order('created_at', { ascending: false });

      if (error) {
        checks.push({
          name: 'Failed Login Monitoring',
          status: 'fail',
          message: 'Unable to check failed login attempts',
          details: error.message
        });
      } else {
        const recentFailures = failedLogins?.length || 0;
        const lockedAccounts = failedLogins?.filter(attempt => attempt.locked_until && new Date(attempt.locked_until) > new Date()).length || 0;
        
        if (recentFailures > 50) {
          checks.push({
            name: 'Failed Login Monitoring',
            status: 'warning',
            message: `High number of failed login attempts detected: ${recentFailures} in last 24 hours`,
            details: { recentFailures, lockedAccounts }
          });
        } else {
          checks.push({
            name: 'Failed Login Monitoring',
            status: 'pass',
            message: `Login security normal: ${recentFailures} failed attempts, ${lockedAccounts} locked accounts`,
            details: { recentFailures, lockedAccounts }
          });
        }
      }
    } catch (error) {
      checks.push({
        name: 'Failed Login Monitoring',
        status: 'fail',
        message: 'Security check failed',
        details: error.message
      });
    }

    // 2. Check for recent security audit events
    try {
      const { data: auditLogs, error } = await supabaseClient
        .from('security_audit_log')
        .select('event_type, created_at')
        .gte('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())
        .order('created_at', { ascending: false })
        .limit(100);

      if (error) {
        checks.push({
          name: 'Audit Log Monitoring',
          status: 'warning',
          message: 'Unable to check audit logs',
          details: error.message
        });
      } else {
        const suspiciousEvents = auditLogs?.filter(log => 
          log.event_type.includes('failed') || 
          log.event_type.includes('unauthorized') ||
          log.event_type.includes('breach')
        ).length || 0;

        checks.push({
          name: 'Audit Log Monitoring',
          status: suspiciousEvents > 10 ? 'warning' : 'pass',
          message: suspiciousEvents > 10 
            ? `Suspicious activity detected: ${suspiciousEvents} security events in last 24 hours`
            : `Security audit normal: ${auditLogs?.length || 0} events logged`,
          details: { totalEvents: auditLogs?.length || 0, suspiciousEvents }
        });
      }
    } catch (error) {
      checks.push({
        name: 'Audit Log Monitoring',
        status: 'fail',
        message: 'Audit log check failed',
        details: error.message
      });
    }

    // 3. Check user role distribution
    try {
      const { data: profiles, error } = await supabaseClient
        .from('profiles')
        .select('role');

      if (error) {
        checks.push({
          name: 'User Role Security',
          status: 'warning',
          message: 'Unable to check user roles',
          details: error.message
        });
      } else {
        const roleCounts = profiles?.reduce((acc: any, profile) => {
          acc[profile.role] = (acc[profile.role] || 0) + 1;
          return acc;
        }, {}) || {};

        const adminCount = roleCounts.admin || 0;
        const totalUsers = profiles?.length || 0;

        // Check if admin ratio is reasonable (not more than 20% of users)
        const adminRatio = totalUsers > 0 ? (adminCount / totalUsers) * 100 : 0;

        if (adminRatio > 20 && totalUsers > 5) {
          checks.push({
            name: 'User Role Security',
            status: 'warning',
            message: `High admin ratio detected: ${adminCount}/${totalUsers} users (${adminRatio.toFixed(1)}%) are admins`,
            details: roleCounts
          });
        } else {
          checks.push({
            name: 'User Role Security',
            status: 'pass',
            message: `User role distribution normal: ${adminCount} admins out of ${totalUsers} total users`,
            details: roleCounts
          });
        }
      }
    } catch (error) {
      checks.push({
        name: 'User Role Security',
        status: 'fail',
        message: 'User role check failed',
        details: error.message
      });
    }

    // 4. Check for recent high-value quote activity
    try {
      const { data: quotes, error } = await supabaseClient
        .from('quotes')
        .select('total_amount, created_at, approval_required, approval_status')
        .gte('created_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()) // Last 7 days
        .gte('total_amount', 10000); // High-value quotes

      if (error) {
        checks.push({
          name: 'High-Value Transaction Monitoring',
          status: 'warning',
          message: 'Unable to check high-value quotes',
          details: error.message
        });
      } else {
        const highValueQuotes = quotes?.length || 0;
        const pendingApprovals = quotes?.filter(q => q.approval_required && q.approval_status === 'pending').length || 0;

        checks.push({
          name: 'High-Value Transaction Monitoring',
          status: pendingApprovals > 5 ? 'warning' : 'pass',
          message: pendingApprovals > 5
            ? `High number of pending high-value approvals: ${pendingApprovals} quotes pending`
            : `High-value transactions normal: ${highValueQuotes} quotes, ${pendingApprovals} pending approval`,
          details: { highValueQuotes, pendingApprovals }
        });
      }
    } catch (error) {
      checks.push({
        name: 'High-Value Transaction Monitoring',
        status: 'fail',
        message: 'High-value transaction check failed',
        details: error.message
      });
    }

    // 5. Check database connection and basic functionality
    try {
      const { data, error } = await supabaseClient
        .from('profiles')
        .select('count', { count: 'exact', head: true });

      if (error) {
        checks.push({
          name: 'Database Connectivity',
          status: 'fail',
          message: 'Database connection failed',
          details: error.message
        });
      } else {
        checks.push({
          name: 'Database Connectivity',
          status: 'pass',
          message: 'Database connection healthy',
          details: { userCount: data }
        });
      }
    } catch (error) {
      checks.push({
        name: 'Database Connectivity',
        status: 'fail',
        message: 'Database connectivity check failed',
        details: error.message
      });
    }

    // Calculate summary
    const summary = {
      total: checks.length,
      passed: checks.filter(c => c.status === 'pass').length,
      warnings: checks.filter(c => c.status === 'warning').length,
      failures: checks.filter(c => c.status === 'fail').length
    };

    // Determine overall status
    let overallStatus: 'healthy' | 'warning' | 'critical' = 'healthy';
    if (summary.failures > 0) {
      overallStatus = 'critical';
    } else if (summary.warnings > 0) {
      overallStatus = 'warning';
    }

    const result: SecurityCheckResult = {
      status: overallStatus,
      checks,
      summary,
      timestamp: new Date().toISOString()
    };

    console.log('Security check completed:', result.summary);

    // Log the security check
    await supabaseClient
      .from('security_audit_log')
      .insert({
        event_type: 'security_check_completed',
        resource_type: 'system',
        details: {
          status: overallStatus,
          summary: summary,
          timestamp: result.timestamp
        }
      });

    return new Response(
      JSON.stringify(result),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );

  } catch (error) {
    console.error('Error in security-check function:', error);
    
    // Log the error
    try {
      const supabaseClient = createClient(
        Deno.env.get('SUPABASE_URL') ?? '',
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
      );
      
      await supabaseClient
        .from('security_audit_log')
        .insert({
          event_type: 'security_check_failed',
          resource_type: 'system',
          details: {
            error: error.message,
            timestamp: new Date().toISOString()
          }
        });
    } catch (logError) {
      console.error('Failed to log security check error:', logError);
    }

    return new Response(
      JSON.stringify({
        status: 'critical',
        error: 'Security check failed',
        details: error.message,
        timestamp: new Date().toISOString()
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});