import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface SampleUser {
  email: string;
  password: string;
  full_name: string;
  role: 'admin' | 'rep' | 'customer';
  company_name: string;
}

const sampleUsers: SampleUser[] = [
  {
    email: 'admin@company.com',
    password: 'password123',
    full_name: 'System Administrator',
    role: 'admin',
    company_name: 'IT Services Company'
  },
  {
    email: 'rep@company.com',
    password: 'password123',
    full_name: 'Sales Representative',
    role: 'rep',
    company_name: 'IT Services Company'
  },
  {
    email: 'customer@client.com',
    password: 'password123',
    full_name: 'John Smith',
    role: 'customer',
    company_name: 'Client Corporation'
  }
];

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const results = [];

    for (const user of sampleUsers) {
      // Check if user already exists
      const { data: existingUser } = await supabaseClient.auth.admin.getUserByEmail(user.email);
      
      if (existingUser.user) {
        results.push({ email: user.email, status: 'already_exists' });
        continue;
      }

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
        results.push({ email: user.email, status: 'error', error: authError.message });
        continue;
      }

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
        results.push({ email: user.email, status: 'profile_error', error: profileError.message });
      } else {
        results.push({ email: user.email, status: 'created', role: user.role });
      }
    }

    return new Response(
      JSON.stringify({ results }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      },
    )
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      },
    )
  }
})