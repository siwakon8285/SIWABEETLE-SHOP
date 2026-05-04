-- up
-- Add SECURITY DEFINER function to check admin role without triggering RLS recursively
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = auth.uid() AND role = 'admin'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Drop the broken recursively-triggering policy
DROP POLICY IF EXISTS "Admins can view all profiles" ON profiles;

-- Create the new safe policy using the function
CREATE POLICY "Admins can view all profiles"
ON profiles
FOR SELECT
USING (public.is_admin());

-- SQLx runs each migration file forward only and does not split `-- down` sections.
-- Rollback SQL is intentionally omitted to avoid recreating recursive RLS policies.
