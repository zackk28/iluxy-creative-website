-- Slot availability is global per date + time, not per package.
-- Apply manually in Supabase SQL Editor (or via Supabase CLI).
--
-- RLS on `bookings` only lets a customer read their own bookings, so the old
-- client query could not see other customers' reservations and showed every
-- slot as available. These SECURITY DEFINER functions expose only the occupied
-- time ranges (no customer/booking details) and enforce availability globally.
--
-- Safe to re-run.

CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE OR REPLACE FUNCTION public.get_booked_slots_for_date(p_date date)
RETURNS TABLE (start_time time, end_time time)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT b.start_time, b.end_time
  FROM public.bookings b
  WHERE b.session_date = p_date
    AND b.status <> 'CANCELLED'
  ORDER BY b.start_time;
$$;

CREATE OR REPLACE FUNCTION public.check_slot_availability(
  p_date date,
  p_start time,
  p_end time
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT CASE
    WHEN p_date IS NULL
      OR p_start IS NULL
      OR p_end IS NULL
      OR p_start >= p_end
    THEN false
    ELSE NOT EXISTS (
      SELECT 1
      FROM public.bookings b
      WHERE b.session_date = p_date
        AND b.status <> 'CANCELLED'
        AND b.start_time < p_end
        AND b.end_time > p_start
    )
  END;
$$;

REVOKE ALL ON FUNCTION public.get_booked_slots_for_date(date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_booked_slots_for_date(date) TO authenticated;

REVOKE ALL ON FUNCTION public.check_slot_availability(date, time, time) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_slot_availability(date, time, time) TO authenticated;

-- Guarantee database-level anti-double-booking across every package.
-- The constraint is per session_date + overlapping time range, never per package.
-- Wrapped in an exception handler so the functions above stay created even when
-- legacy overlapping rows prevent the constraint from being added.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'no_overlapping_bookings'
      AND conrelid = 'public.bookings'::regclass
  ) THEN
    RAISE NOTICE 'Constraint no_overlapping_bookings sudah ada, dilewati.';
  ELSE
    BEGIN
      ALTER TABLE public.bookings
      ADD CONSTRAINT no_overlapping_bookings
      EXCLUDE USING gist (
        session_date WITH =,
        tsrange(DATE '2000-01-01' + start_time, DATE '2000-01-01' + end_time) WITH &&
      ) WHERE (status NOT IN ('CANCELLED'));
    EXCEPTION
      WHEN others THEN
        RAISE WARNING
          'Constraint anti-bentrok gagal dibuat (%). Rapikan dulu data booking yang saling bentrok, lalu jalankan ulang bagian ini. Pesan: %',
          SQLSTATE, SQLERRM;
    END;
  END IF;
END;
$$;
