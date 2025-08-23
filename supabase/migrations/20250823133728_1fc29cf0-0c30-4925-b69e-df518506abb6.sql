-- Create profiles for existing users without them
INSERT INTO public.profiles (user_id, email, full_name, role)
SELECT 
  au.id, 
  au.email,
  COALESCE(au.raw_user_meta_data ->> 'full_name', 'User'),
  CASE 
    WHEN au.email LIKE '%admin%' THEN 'admin'::user_role
    WHEN au.email LIKE '%rep%' THEN 'rep'::user_role
    ELSE 'customer'::user_role
  END as role
FROM auth.users au
LEFT JOIN public.profiles p ON p.user_id = au.id
WHERE p.id IS NULL;