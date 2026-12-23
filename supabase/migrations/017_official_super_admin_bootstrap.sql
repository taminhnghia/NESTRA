-- NESTRA Migration 017: Official Primary Super Admin Bootstrap (Idempotent & Safe)
-- Target primary super_admin email: taminhnghia.com@gmail.com
--
-- SECURITY POLICY:
--   1. Only promotes the account if it ALREADY exists in auth.users WITH a verified email
--      (email_confirmed_at IS NOT NULL). Never creates passwords or bypasses auth.
--   2. Never escalates privileges from client-side code or user-editable metadata.
--   3. Safe to run multiple times (idempotent UPDATE / guarded INSERT).
--
-- HOW TO ACTIVATE ON SUPABASE OFFICIAL:
--   1. Open https://nestra.asia and sign in / sign up ONCE with verified
--      taminhnghia.com@gmail.com (Google OAuth PKCE or verified Email/Password).
--   2. Run this file in Supabase SQL Editor.
--   3. Sign out and sign back in on https://nestra.asia.

DO $$
DECLARE
  v_user_id UUID;
BEGIN
  SELECT id INTO v_user_id
  FROM auth.users
  WHERE lower(email) = 'taminhnghia.com@gmail.com'
    AND email_confirmed_at IS NOT NULL
  LIMIT 1;

  IF v_user_id IS NULL THEN
    RAISE NOTICE 'NESTRA Bootstrap: Verified auth user taminhnghia.com@gmail.com not found yet. Sign in with verified email first, then re-run this script.';
    RETURN;
  END IF;

  INSERT INTO public.profiles (
    id,
    email,
    full_name,
    platform_role,
    requested_role,
    role_approved,
    is_verified
  )
  VALUES (
    v_user_id,
    'taminhnghia.com@gmail.com',
    'NESTRA Super Admin',
    'super_admin',
    'super_admin',
    true,
    true
  )
  ON CONFLICT (id) DO UPDATE
  SET
    platform_role = 'super_admin',
    requested_role = 'super_admin',
    role_approved = true,
    is_verified = true,
    updated_at = timezone('utc', now());

  IF NOT EXISTS (
    SELECT 1
    FROM public.access_grants
    WHERE user_id = v_user_id
      AND scope_type = 'PLATFORM'
      AND scope_id = 'GLOBAL'
      AND permission_key = 'admin:super'
      AND revoked_at IS NULL
  ) THEN
    INSERT INTO public.access_grants (
      user_id,
      scope_type,
      scope_id,
      permission_key,
      granted_by
    )
    VALUES (
      v_user_id,
      'PLATFORM',
      'GLOBAL',
      'admin:super',
      v_user_id
    );
  END IF;

  RAISE NOTICE 'NESTRA Bootstrap: taminhnghia.com@gmail.com (%) is now super_admin.', v_user_id;
END $$;
