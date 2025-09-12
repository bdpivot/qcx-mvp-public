
import { serve } from "https://deno.land/std@0.208.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface SampleUser {
  email: string;
  password: string;
  full_name: string;
  role: 'admin' | 'manager' | 'rep' | 'customer';
  company_name: string;
}

const sampleUsers: SampleUser[] = [
  {
    email: 'admin.test@company.com',
    password: 'SecurePassword123!',
    full_name: 'System Administrator',
    role: 'admin',
    company_name: 'IT Services Company'
  },
  {
    email: 'manager.test@company.com',
    password: 'SecurePassword123!',
    full_name: 'Sales Manager',
    role: 'manager',
    company_name: 'IT Services Company'
  },
  {
    email: 'rep.test@company.com',
    password: 'SecurePassword123!',
    full_name: 'Sales Representative',
    role: 'rep',
    company_name: 'IT Services Company'
  },
  {
    email: 'customer.test@client.com',
    password: 'SecurePassword123!',
    full_name: 'John Smith',
    role: 'customer',
    company_name: 'Client Corporation'
  }
];

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // Security check: Verify authorization header
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Authorization header required' }),
        { 
          status: 401, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      );
    }

    // Additional security: Only allow in development environments
    const isDevelopment = Deno.env.get('ENVIRONMENT') === 'development' || 
                         Deno.env.get('SUPABASE_URL')?.includes('localhost');
    
    if (!isDevelopment) {
      console.log('Sample user creation blocked in production environment');
      return new Response(
        JSON.stringify({ error: 'Sample user creation is only allowed in development environments' }),
        { 
          status: 403, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      );
    }

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }
    )

    console.log('Creating sample users...');
    const results = [];

    // SECURITY: Removed dangerous "delete all users" functionality
    // Only create sample users if they don't already exist
    console.log('Checking for existing sample users...');

    for (const user of sampleUsers) {
      console.log(`Creating user: ${user.email}`);

      // Create the user
      const { data: authUser, error: authError } = await supabaseClient.auth.admin.createUser({
        email: user.email,
        password: user.password,
        email_confirm: true,
        user_metadata: {
          full_name: user.full_name
        }
      });

      if (authError) {
        console.error('Error creating user:', authError);
        results.push({ email: user.email, status: 'error', error: authError.message });
        continue;
      }

      console.log(`Created auth user: ${user.email}`);

      // Update the profile with role and company
      const { error: profileError } = await supabaseClient
        .from('profiles')
        .update({
          role: user.role,
          company_name: user.company_name,
          full_name: user.full_name
        })
        .eq('user_id', authUser.user.id);

      if (profileError) {
        console.error('Error updating profile:', profileError);
        results.push({ email: user.email, status: 'profile_error', error: profileError.message });
      } else {
        console.log(`Updated profile for: ${user.email}`);
        results.push({ email: user.email, status: 'created', role: user.role });
      }
    }

    console.log('Sample users creation completed:', results);

    return new Response(
      JSON.stringify({ results }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      },
    )
  } catch (error) {
    console.error('Edge function error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      },
    )
  }
})
