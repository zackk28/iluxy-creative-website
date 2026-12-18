-- ==============================================================================
-- PATCH KEAMANAN SUPABASE ILUXY CREATIVE (SEC-01, SEC-03, SEC-04, SEC-05)
-- Jalankan seluruh skrip ini di SQL Editor Supabase Dashboard.
-- ==============================================================================

-- 1. [SEC-01] LOCK search_path PADA HELPER is_admin() & CEGAH INSERT/UPDATE ROLE ADMIN
CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.users
        WHERE id = auth.uid() AND role = 'ADMIN'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth;

CREATE OR REPLACE FUNCTION prevent_role_escalation()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.role IS DISTINCT FROM OLD.role AND NOT public.is_admin() THEN
        RAISE EXCEPTION 'Akses Ditolak: Pengguna tidak berwenang memodifikasi hak akses role.';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth;

DROP TRIGGER IF EXISTS trg_prevent_role_escalation ON users;
CREATE TRIGGER trg_prevent_role_escalation
BEFORE UPDATE ON users
FOR EACH ROW EXECUTE FUNCTION prevent_role_escalation();

DROP POLICY IF EXISTS "User Self Insert" ON users;
CREATE POLICY "User Self Insert" ON users FOR INSERT
WITH CHECK (auth.uid() = id AND role = 'CLIENT');

-- 2. [SEC-04] PERBAIKAN RLS TABEL INVOICES
DROP POLICY IF EXISTS "Customer Insert Invoice" ON invoices;
CREATE POLICY "Customer Insert Invoice" ON invoices FOR INSERT
WITH CHECK (
    booking_id IN (
        SELECT b.id FROM bookings b
        JOIN customers c ON b.customer_id = c.id
        WHERE c.user_id = auth.uid()
    ) OR is_admin()
);

DROP POLICY IF EXISTS "Admin Manage Invoices" ON invoices;
CREATE POLICY "Admin Manage Invoices" ON invoices FOR ALL USING (is_admin());

-- 3. [SEC-03] PERBAIKAN RLS PROOFING_SELECTIONS & MASTER_DOWNLOADS
DROP POLICY IF EXISTS "Customer Proofing Access" ON proofing_selections;
DROP POLICY IF EXISTS "Owner Proofing Access" ON proofing_selections;
CREATE POLICY "Owner Proofing Access" ON proofing_selections FOR ALL
USING (
    gallery_id IN (
        SELECT g.id FROM galleries g
        JOIN bookings b ON g.booking_id = b.id
        JOIN customers c ON b.customer_id = c.id
        WHERE c.user_id = auth.uid()
    ) OR is_admin()
);

DROP POLICY IF EXISTS "Master Downloads Access" ON master_downloads;
DROP POLICY IF EXISTS "Owner Master Downloads Access" ON master_downloads;
CREATE POLICY "Owner Master Downloads Access" ON master_downloads FOR SELECT
USING (
    gallery_id IN (
        SELECT g.id FROM galleries g
        JOIN bookings b ON g.booking_id = b.id
        JOIN customers c ON b.customer_id = c.id
        JOIN invoices i ON i.booking_id = b.id
        WHERE c.user_id = auth.uid() AND i.status = 'PAID'
    ) OR is_admin()
);

-- 4. [SEC-05] POSTGRESQL EXCLUSION CONSTRAINT ANTI DOUBLE-BOOKING
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE bookings DROP CONSTRAINT IF EXISTS no_overlapping_bookings;
ALTER TABLE bookings
ADD CONSTRAINT no_overlapping_bookings
EXCLUDE USING gist (
    session_date WITH =,
    tsrange(('2000-01-01 ' || start_time)::timestamp, ('2000-01-01 ' || end_time)::timestamp) WITH &&
) WHERE (status NOT IN ('CANCELLED'));

CREATE OR REPLACE FUNCTION check_slot_availability(p_date DATE, p_start TIME, p_end TIME)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN NOT EXISTS (
        SELECT 1 FROM bookings
        WHERE session_date = p_date
          AND status NOT IN ('CANCELLED')
          AND (start_time, end_time) OVERLAPS (p_start, p_end)
    );
END;
$$ LANGUAGE plpgsql SET search_path = public;
