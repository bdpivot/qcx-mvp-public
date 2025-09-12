import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.53.1";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface SecurityCheck {
  name: string;
  status: 'pass' | 'warning' | 'fail';
  message: string;
  details?: any;
}

interface SecurityCheckResult {
  status: 'healthy' | 'warning' | 'critical';
  checks: SecurityCheck[];
  summary: string;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    
    if (!supabaseUrl || !serviceRoleKey) {
      return new Response(JSON.stringify({ error: 'Server configuration missing' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json', ...corsHeaders }
      });
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });

    const checks: SecurityCheck[] = [];

    // 1. Database connectivity test
    try {
      const { error } = await supabase.from('profiles').select('count').limit(1);
      if (error) throw error;

      checks.push({
        name: 'Database Connectivity',
        status: 'pass',
        message: 'Database connection healthy'
      });
    } catch (error) {
      checks.push({
        name: 'Database Connectivity',
        status: 'fail',
        message: 'Database connection failed',
        details: { error: error.message }
      });
    }

    // 2. Check user role distribution
    try {
      const { data: profiles, error } = await supabase.from('profiles').select('role');
      if (error) throw error;

      const totalUsers = profiles?.length || 0;
      const adminUsers = profiles?.filter(p => p.role === 'admin').length || 0;
      const adminRatio = totalUsers > 0 ? adminUsers / totalUsers : 0;

      if (adminRatio > 0.5) {
        checks.push({
          name: 'User Role Security',
          status: 'fail',
          message: `Too many admin users: ${adminUsers}/${totalUsers}`,
          details: { admin_users: adminUsers, total_users: totalUsers }
        });
      } else {
        checks.push({
          name: 'User Role Security',
          status: 'pass',
          message: `Healthy admin ratio: ${adminUsers}/${totalUsers}`,
          details: { admin_users: adminUsers, total_users: totalUsers }
        });
      }
    } catch (error) {
      checks.push({
        name: 'User Role Security',
        status: 'warning',
        message: 'Could not check user roles',
        details: { error: error.message }
      });
    }

    // Determine overall status
    const failCount = checks.filter(c => c.status === 'fail').length;
    const warnCount = checks.filter(c => c.status === 'warning').length;
    
    let overallStatus: 'healthy' | 'warning' | 'critical';
    let summary: string;

    if (failCount > 0) {
      overallStatus = 'critical';
      summary = `${failCount} critical issues found`;
    } else if (warnCount > 0) {
      overallStatus = 'warning';
      summary = `${warnCount} warnings found`;
    } else {
      overallStatus = 'healthy';
      summary = 'All security checks passed';
    }

    const result: SecurityCheckResult = {
      status: overallStatus,
      checks,
      summary
    };

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });

  } catch (error) {
    return new Response(JSON.stringify({ 
      error: 'Security check failed',
      status: 'critical',
      summary: 'Security check encountered an error'
    }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });
  }
});