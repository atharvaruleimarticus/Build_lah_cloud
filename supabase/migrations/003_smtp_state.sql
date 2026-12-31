/* ========================================================================
   BUILD LAH Cloud — v208 · 003_smtp_state.sql
   SMTP migration for existing databases:
     - rename resend_message_id -> provider_message_id
     - add attempt tracking (attempt_count, last_attempt_at)
     - allow SENDING state for atomic claim
     - fix "Deny anonymous" RLS policy (previous policy allowed anon SELECT)
     - add durable rate-limit RPC used by api/supabase.mjs

   Safe to run more than once.
   ======================================================================== */

-- 1. Rename the old email-provider column (only if the old name still exists)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'registered_users'
      AND column_name = 'resend_message_id'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'registered_users'
      AND column_name = 'provider_message_id'
  ) THEN
    ALTER TABLE public.registered_users RENAME COLUMN resend_message_id TO provider_message_id;
  END IF;
END $$;

-- 2. Add the new columns
ALTER TABLE public.registered_users
  ADD COLUMN IF NOT EXISTS provider_message_id VARCHAR(255);
ALTER TABLE public.registered_users
  ALTER COLUMN provider_message_id TYPE VARCHAR(255);
ALTER TABLE public.registered_users
  ADD COLUMN IF NOT EXISTS attempt_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.registered_users
  ADD COLUMN IF NOT EXISTS last_attempt_at TIMESTAMP WITH TIME ZONE;

-- 3. Status check must include SENDING
ALTER TABLE public.registered_users
  DROP CONSTRAINT IF EXISTS registered_users_email_status_check;
ALTER TABLE public.registered_users
  ADD CONSTRAINT registered_users_email_status_check
  CHECK (email_status IN ('PENDING', 'SENDING', 'SENT', 'FAILED'));

COMMENT ON COLUMN public.registered_users.email_status IS 'PENDING, SENDING, SENT, or FAILED';
COMMENT ON COLUMN public.registered_users.provider_message_id IS 'SMTP message id returned when the email was accepted';
COMMENT ON COLUMN public.registered_users.attempt_count IS 'Number of SMTP send attempts (used for atomic claim/retry)';
COMMENT ON COLUMN public.registered_users.last_attempt_at IS 'When the latest send attempt started/ended';

-- 4. Fix RLS: the old policy named "Deny anonymous" actually allowed anon SELECT.
--    With it removed, RLS denies anonymous/authenticated access by default;
--    only the service_role key (server-side) can read or write.
DROP POLICY IF EXISTS "Deny anonymous" ON public.registered_users;

-- 5. Durable per-IP rate limiting (atomic per IP, works across instances)
CREATE INDEX IF NOT EXISTS idx_rate_limits_timestamp ON public.rate_limits(hit_timestamp);

CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_ip text,
  p_max_requests integer,
  p_window_seconds integer
)
RETURNS TABLE (allowed boolean, retry_after integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now timestamptz := now();
  v_window interval := make_interval(secs => GREATEST(1, p_window_seconds));
  v_count integer;
  v_oldest timestamptz;
  v_retry integer;
BEGIN
  -- Serialize requests for the same IP so concurrent calls cannot both pass.
  PERFORM pg_advisory_xact_lock(hashtext('rate_limit:' || p_ip));

  -- Housekeeping: drop entries older than one day.
  DELETE FROM public.rate_limits WHERE hit_timestamp < v_now - interval '1 day';

  SELECT count(*), min(hit_timestamp)
    INTO v_count, v_oldest
    FROM public.rate_limits
   WHERE ip_address = p_ip
     AND hit_timestamp >= v_now - v_window;

  IF v_count >= GREATEST(1, p_max_requests) THEN
    v_retry := GREATEST(
      1,
      CEIL(EXTRACT(EPOCH FROM ((v_oldest + v_window) - v_now)))
    )::integer;
    RETURN QUERY SELECT false, v_retry;
    RETURN;
  END IF;

  INSERT INTO public.rate_limits (ip_address, hit_timestamp)
  VALUES (p_ip, v_now);

  RETURN QUERY SELECT true, 0;
END;
$$;

-- Supabase default privileges also grant EXECUTE directly to anon and
-- authenticated on new public functions; REVOKE FROM PUBLIC alone does not
-- remove those direct grants. Revoke all three, then grant only service_role.
REVOKE ALL ON FUNCTION public.check_rate_limit(text, integer, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_rate_limit(text, integer, integer)
  TO service_role;
