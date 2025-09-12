import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.53.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function getClientIP(request: Request): string | null {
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

function isValidIP(ip: string): boolean {
  if (!ip || typeof ip !== 'string') return false;
  
  // IPv4 regex
  const ipv4Regex = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
  
  // IPv6 regex (simplified)
  const ipv6Regex = /^(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$|^::1$|^::$/;
  
  return ipv4Regex.test(ip) || ipv6Regex.test(ip);
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { token, nda_id } = await req.json().catch(() => ({ token: null }));

    if (!token || typeof token !== "string") {
      return new Response(JSON.stringify({ error: "Missing token" }), {
        status: 400,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !serviceRoleKey) {
      return new Response(JSON.stringify({ error: "Server not configured" }), {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // Validate token
    const nowIso = new Date().toISOString();
    const { data: tokenRow, error: tokenErr } = await supabase
      .from("nda_access_tokens")
      .select("id, token, expires_at, access_count, nda_id, created_at, updated_at")
      .eq("token", token)
      .gt("expires_at", nowIso)
      .maybeSingle();

    if (tokenErr) throw tokenErr;
    if (!tokenRow) {
      return new Response(JSON.stringify({ error: "Invalid or expired token" }), {
        status: 401,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    if (nda_id && nda_id !== tokenRow.nda_id) {
      return new Response(JSON.stringify({ error: "Token does not match NDA" }), {
        status: 403,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    // Update access tracking (best-effort)
    await supabase
      .from("nda_access_tokens")
      .update({ accessed_at: new Date().toISOString(), access_count: (tokenRow.access_count || 0) + 1 })
      .eq("id", tokenRow.id);

    // Fetch NDA details
    const { data: nda, error: ndaErr } = await supabase
      .from("ndas")
      .select(`
        id, client_company, content, status,
        esign_status, esign_url, signed_at, created_at, expires_at,
        legal_templates:legal_templates!template_id(name),
        profiles:profiles!rep_id(full_name, company_name)
      `)
      .eq("id", tokenRow.nda_id)
      .maybeSingle();

    if (ndaErr) throw ndaErr;
    if (!nda) {
      return new Response(JSON.stringify({ error: "NDA not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    // Log access in audit (best-effort)
    await supabase.from("security_audit_log").insert({
      event_type: "nda_portal_view",
      resource_type: "nda",
      resource_id: nda.id,
      details: { token_id: tokenRow.id, access_count: (tokenRow.access_count || 0) + 1 },
      user_agent: req.headers.get("user-agent") || null,
      ip_address: getClientIP(req),
    });

    // Redact potential emails in content for public portal
    const sanitizedContent = (nda.content || '').replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[redacted]');
    const safeNda = {
      id: nda.id,
      client_company: nda.client_company,
      content: sanitizedContent,
      status: nda.status,
      esign_status: nda.esign_status,
      esign_url: nda.esign_url,
      signed_at: nda.signed_at,
      created_at: nda.created_at,
      expires_at: nda.expires_at,
      legal_templates: nda.legal_templates,
      profiles: nda.profiles,
    };

    const responseBody = {
      nda: safeNda,
      token: {
        id: tokenRow.id,
        nda_id: tokenRow.nda_id,
        expires_at: tokenRow.expires_at,
        access_count: (tokenRow.access_count || 0) + 1,
      },
    };

    return new Response(JSON.stringify(responseBody), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (err) {
    console.error("nda-portal-data error", err);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }
});