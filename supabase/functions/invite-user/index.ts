import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.53.1";
import { Resend } from "npm:resend@2.0.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface InviteUserRequest {
  email: string;
  fullName: string;
  companyName?: string;
  role: string;
  temporaryPassword?: string;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const authHeader = req.headers.get("authorization");
    if (!authHeader) {
      throw new Error("No authorization header");
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser(token);
    
    if (userError || !user) {
      throw new Error("Invalid token");
    }

    // Check if user has permission to invite users
    const { data: profile } = await supabaseClient
      .from('profiles')
      .select('id, role')
      .eq('user_id', user.id)
      .single();

    if (!profile || profile.role !== 'admin') {
      throw new Error("Insufficient permissions");
    }

    const { email, fullName, companyName, role, temporaryPassword }: InviteUserRequest = await req.json();

    console.log(`Admin ${profile.id} inviting user: ${email} with role: ${role}`);

    // Generate temporary password if not provided
    const password = temporaryPassword || Math.random().toString(36).slice(-12);

    // Create the user in Auth
    const { data: newUser, error: createError } = await supabaseClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: fullName,
        company_name: companyName
      }
    });

    if (createError) {
      console.error("Error creating user:", createError);
      throw new Error(`Failed to create user: ${createError.message}`);
    }

    console.log(`User created successfully: ${newUser.user.id}`);

    // The profile should be created automatically by the trigger, but let's verify/create it
    const { data: existingProfile } = await supabaseClient
      .from('profiles')
      .select('id')
      .eq('user_id', newUser.user.id)
      .single();

    let profileId = existingProfile?.id;

    if (!profileId) {
      // Create profile manually if trigger failed
      const { data: newProfile, error: profileError } = await supabaseClient
        .from('profiles')
        .insert({
          user_id: newUser.user.id,
          email,
          full_name: fullName,
          company_name: companyName,
          role: role as any
        })
        .select('id')
        .single();

      if (profileError) {
        console.error("Error creating profile:", profileError);
        throw new Error(`Failed to create profile: ${profileError.message}`);
      }
      profileId = newProfile.id;
    }

    // Assign role to user
    const { data: roleData } = await supabaseClient
      .from('roles')
      .select('id')
      .eq('name', role)
      .single();

    if (roleData) {
      const { error: roleError } = await supabaseClient
        .from('user_roles')
        .insert({
          user_id: profileId,
          role_id: roleData.id,
          assigned_by: profile.id
        });

      if (roleError) {
        console.error("Error assigning role:", roleError);
      }
    }

    // Send invitation email using Resend
    const resend = new Resend(Deno.env.get("RESEND_API_KEY"));
    
    try {
      const emailResponse = await resend.emails.send({
        from: "IT Services Platform <onboarding@resend.dev>",
        to: [email],
        subject: "Welcome to IT Services Platform - Account Created",
        html: `
          <h1>Welcome to IT Services Platform!</h1>
          <p>Hello ${fullName},</p>
          <p>Your account has been created with the following credentials:</p>
          <div style="background: #f5f5f5; padding: 15px; margin: 20px 0; border-radius: 5px;">
            <strong>Email:</strong> ${email}<br>
            <strong>Temporary Password:</strong> ${password}<br>
            <strong>Role:</strong> ${role}
          </div>
          <p><strong>Important:</strong> Please change your password after your first login for security.</p>
          <p><a href="${Deno.env.get("SUPABASE_URL")?.replace('https://', 'https://').replace('.supabase.co', '.lovable.app')}" style="background: #007bff; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">Login Now</a></p>
          <p>Best regards,<br>IT Services Platform Team</p>
        `,
      });

      console.log("Invitation email sent:", emailResponse);
    } catch (emailError) {
      console.error("Failed to send invitation email:", emailError);
      // Don't fail the whole process if email fails
    }

    // Log the invitation
    const { error: logError } = await supabaseClient
      .from('security_audit_log')
      .insert({
        user_id: profile.id,
        event_type: 'user_invitation_sent',
        resource_type: 'users',
        resource_id: newUser.user.id,
        details: {
          invited_email: email,
          invited_role: role,
          invited_by: profile.id
        }
      });

    if (logError) {
      console.error("Failed to log invitation:", logError);
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        userId: newUser.user.id,
        temporaryPassword: password,
        message: "User invited successfully" 
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );

  } catch (error: any) {
    console.error("Error in invite-user function:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);