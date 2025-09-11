import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface SecurityCheckRequest {
  type: 'password_check' | 'account_lockout_check' | 'rate_limit_check'
  email?: string
  password?: string
  ip_address?: string
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const { type, email, password, ip_address }: SecurityCheckRequest = await req.json()

    console.log(`Security check requested: ${type}`)

    switch (type) {
      case 'password_check': {
        if (!password) {
          return new Response(
            JSON.stringify({ error: 'Password is required' }), 
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          )
        }

        // Validate password complexity using database function
        const { data: isValid, error } = await supabaseClient.rpc('validate_password_complexity', {
          password
        })

        if (error) {
          console.error('Error validating password:', error)
          return new Response(
            JSON.stringify({ error: 'Password validation failed' }), 
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          )
        }

        return new Response(
          JSON.stringify({ is_valid: isValid }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }

      case 'account_lockout_check': {
        if (!email) {
          return new Response(
            JSON.stringify({ error: 'Email is required' }), 
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          )
        }

        // Check account lockout status
        const { data: lockoutData, error } = await supabaseClient.rpc('check_account_lockout', {
          user_email: email,
          user_ip: ip_address || null
        })

        if (error) {
          console.error('Error checking account lockout:', error)
          return new Response(
            JSON.stringify({ error: 'Lockout check failed' }), 
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          )
        }

        return new Response(
          JSON.stringify(lockoutData),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }

      case 'rate_limit_check': {
        if (!email) {
          return new Response(
            JSON.stringify({ error: 'Email is required' }), 
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          )
        }

        // Check current rate limit status
        const { data: attempts, error } = await supabaseClient
          .from('failed_login_attempts')
          .select('attempt_count, locked_until, created_at')
          .eq('email', email)
          .order('created_at', { ascending: false })
          .limit(1)
          .single()

        if (error && error.code !== 'PGRST116') { // PGRST116 is "no rows returned"
          console.error('Error checking rate limit:', error)
          return new Response(
            JSON.stringify({ error: 'Rate limit check failed' }), 
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          )
        }

        const maxAttempts = 5
        const currentAttempts = attempts?.attempt_count || 0
        const isLocked = attempts?.locked_until && new Date(attempts.locked_until) > new Date()

        return new Response(
          JSON.stringify({
            current_attempts: currentAttempts,
            max_attempts: maxAttempts,
            attempts_remaining: Math.max(0, maxAttempts - currentAttempts),
            is_locked: isLocked,
            locked_until: attempts?.locked_until || null
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }

      default: {
        return new Response(
          JSON.stringify({ error: 'Invalid security check type' }), 
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }
    }

  } catch (error) {
    console.error('Security check error:', error)
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})