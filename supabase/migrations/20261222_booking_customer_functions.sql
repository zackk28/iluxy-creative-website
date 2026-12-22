-- Self-service booking cancellation & reschedule for authenticated customers.
-- Apply manually in Supabase SQL Editor (or Supabase CLI). This repository does
-- not auto-run migrations.
--
-- Why RPC instead of a broad RLS UPDATE policy?
-- The current RLS on `bookings` only allows admins to UPDATE directly. Adding a
-- blanket "customer can update own booking" policy would also let a client
-- tamper with status, package, date, or price-related fields through PostgREST.
-- These SECURITY DEFINER functions keep direct UPDATE blocked by RLS while
-- enforcing ownership, H-3 policy, and valid status transitions atomically.

CREATE OR REPLACE FUNCTION public.cancel_own_booking(
  p_booking_id uuid,
  p_reason text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role public.user_role;
  v_booking public.bookings%ROWTYPE;
  v_today date := (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Jakarta')::date;
  v_diff integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;

  SELECT u.role INTO v_role
  FROM public.users u
  WHERE u.id = v_uid;

  v_role := COALESCE(v_role, 'CLIENT'::public.user_role);

  SELECT * INTO v_booking
  FROM public.bookings
  WHERE id = p_booking_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'BOOKING_NOT_FOUND';
  END IF;

  IF v_role <> 'ADMIN' THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.customers c
      WHERE c.id = v_booking.customer_id
        AND c.user_id = v_uid
    ) THEN
      RAISE EXCEPTION 'FORBIDDEN';
    END IF;
  END IF;

  IF v_booking.status = 'CANCELLED' THEN
    RAISE EXCEPTION 'ALREADY_CANCELLED';
  END IF;

  IF v_booking.status = 'COMPLETED' THEN
    RAISE EXCEPTION 'ALREADY_COMPLETED';
  END IF;

  IF v_role <> 'ADMIN' THEN
    v_diff := v_booking.session_date - v_today;
    IF v_diff < 3 THEN
      RAISE EXCEPTION 'H3_POLICY:%', v_diff;
    END IF;
  END IF;

  UPDATE public.bookings
  SET status = 'CANCELLED',
      cancellation_reason = COALESCE(
        NULLIF(btrim(p_reason), ''),
        'Dibatalkan oleh klien via sistem.'
      ),
      updated_at = CURRENT_TIMESTAMP
  WHERE id = p_booking_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.reschedule_own_booking(
  p_booking_id uuid,
  p_new_date date,
  p_new_start time,
  p_new_end time
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role public.user_role;
  v_booking public.bookings%ROWTYPE;
  v_today date := (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Jakarta')::date;
  v_diff integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;

  IF p_new_date IS NULL OR p_new_start IS NULL OR p_new_end IS NULL THEN
    RAISE EXCEPTION 'INVALID_SCHEDULE';
  END IF;

  IF p_new_start >= p_new_end THEN
    RAISE EXCEPTION 'INVALID_TIME_RANGE';
  END IF;

  SELECT u.role INTO v_role
  FROM public.users u
  WHERE u.id = v_uid;

  v_role := COALESCE(v_role, 'CLIENT'::public.user_role);

  SELECT * INTO v_booking
  FROM public.bookings
  WHERE id = p_booking_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'BOOKING_NOT_FOUND';
  END IF;

  IF v_role <> 'ADMIN' THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.customers c
      WHERE c.id = v_booking.customer_id
        AND c.user_id = v_uid
    ) THEN
      RAISE EXCEPTION 'FORBIDDEN';
    END IF;
  END IF;

  IF v_booking.status IN ('CANCELLED', 'COMPLETED') THEN
    RAISE EXCEPTION 'ALREADY_FINAL';
  END IF;

  IF v_role <> 'ADMIN' THEN
    v_diff := v_booking.session_date - v_today;
    IF v_diff < 3 THEN
      RAISE EXCEPTION 'H3_CURRENT:%', v_diff;
    END IF;

    IF p_new_date - v_today < 1 THEN
      RAISE EXCEPTION 'NEW_DATE_TOO_SOON';
    END IF;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.bookings b
    WHERE b.session_date = p_new_date
      AND b.id <> p_booking_id
      AND b.status <> 'CANCELLED'
      AND b.start_time < p_new_end
      AND b.end_time > p_new_start
  ) THEN
    RAISE EXCEPTION 'SLOT_CONFLICT';
  END IF;

  UPDATE public.bookings
  SET session_date = p_new_date,
      start_time = p_new_start,
      end_time = p_new_end,
      updated_at = CURRENT_TIMESTAMP
  WHERE id = p_booking_id;
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_own_booking(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cancel_own_booking(uuid, text) TO authenticated;

REVOKE ALL ON FUNCTION public.reschedule_own_booking(uuid, date, time, time) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reschedule_own_booking(uuid, date, time, time) TO authenticated;
