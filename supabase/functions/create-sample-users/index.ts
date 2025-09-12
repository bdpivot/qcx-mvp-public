import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.53.1";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface SampleUser {
  email: string;
  password: string;
  fullName: string;
  role: string;
  companyName: string;
}

const sampleUsers: SampleUser[] = [
  {
    email: "admin@company.com",
    password: "SecurePass123!",
    fullName: "Admin User",
    role: "admin",
    companyName: "Tech Solutions Inc"
  },
  {
    email: "manager@company.com", 
    password: "SecurePass123!",
    fullName: "Manager User",
    role: "manager",
    companyName: "Tech Solutions Inc"
  },
  {
    email: "rep@company.com",
    password: "SecurePass123!",
    fullName: "Sales Rep",
    role: "rep", 
    companyName: "Tech Solutions Inc"
  },
  {
    email: "customer@client.com",
    password: "SecurePass123!",
    fullName: "Customer User",
    role: "customer",
    companyName: "Client Corp"
  }
];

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

    const supabaseClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });

    const results = [];
    
    for (const user of sampleUsers) {
      try {
        const { data: authUser, error: authError } = await supabaseClient.auth.admin.createUser({
          email: user.email,
          password: user.password,
          email_confirm: true
        });

        if (authError) {
          results.push({ email: user.email, success: false, error: authError.message });
          continue;
        }

        const { error: profileError } = await supabaseClient
          .from('profiles')
          .update({
            role: user.role,
            company_name: user.companyName,
            full_name: user.fullName
          })
          .eq('id', authUser.user?.id);

        if (profileError) {
          results.push({ email: user.email, success: false, error: profileError.message });
        } else {
          results.push({ email: user.email, success: true, userId: authUser.user?.id });
        }
        
      } catch (error) {
        results.push({ email: user.email, success: false, error: error.message });
      }
    }

    return new Response(JSON.stringify({ results }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });

  } catch (error) {
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });
  }
});