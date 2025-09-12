-- Force Row Level Security on all sensitive tables
-- This ensures that ALL users (including superusers) must go through RLS policies

ALTER TABLE public.quotes FORCE ROW LEVEL SECURITY;
ALTER TABLE public.ndas FORCE ROW LEVEL SECURITY;  
ALTER TABLE public.profiles FORCE ROW LEVEL SECURITY;
ALTER TABLE public.security_audit_log FORCE ROW LEVEL SECURITY;
ALTER TABLE public.failed_login_attempts FORCE ROW LEVEL SECURITY;