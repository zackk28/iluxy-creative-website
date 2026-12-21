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

DROP POLICY IF EXISTS "Customer Self Access" ON customers;
CREATE POLICY "Customer Self Access" ON customers FOR SELECT
USING (auth.uid() = user_id OR is_admin());

DROP POLICY IF EXISTS "Customer Self Insert" ON customers;
CREATE POLICY "Customer Self Insert" ON customers FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Trigger sinkronisasi otomatis auth.users -> public.users & public.customers
CREATE OR REPLACE FUNCTION handle_new_auth_user()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.email IS NOT NULL THEN
        INSERT INTO public.users (id, email, full_name, phone_number, role)
        VALUES (
            NEW.id,
            LOWER(NEW.email),
            COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''), split_part(NEW.email, '@', 1)),
            COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'phone_number'), ''), '-'),
            'CLIENT'
        )
        ON CONFLICT DO NOTHING;

        INSERT INTO public.customers (user_id, city)
        SELECT id, 'Padang'
        FROM public.users
        WHERE id = NEW.id
        ON CONFLICT (user_id) DO NOTHING;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION handle_new_auth_user();

-- Backfill akun auth.users yang belum punya baris di public.users & public.customers
INSERT INTO public.users (id, email, full_name, phone_number, role)
SELECT
    au.id,
    LOWER(au.email),
    COALESCE(NULLIF(TRIM(au.raw_user_meta_data->>'full_name'), ''), split_part(au.email, '@', 1)),
    COALESCE(NULLIF(TRIM(au.raw_user_meta_data->>'phone_number'), ''), '-'),
    'CLIENT'
FROM auth.users au
WHERE au.email IS NOT NULL
ON CONFLICT DO NOTHING;

INSERT INTO public.customers (user_id, city)
SELECT u.id, 'Padang'
FROM public.users u
WHERE u.role = 'CLIENT'
ON CONFLICT (user_id) DO NOTHING;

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
    tsrange(DATE '2000-01-01' + start_time, DATE '2000-01-01' + end_time) WITH &&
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

-- 5. [P0] KOLOM MASTER ZIP, RLS GALERI/MEDIA/MASTER DOWNLOADS & STORAGE POLICIES
ALTER TABLE galleries ADD COLUMN IF NOT EXISTS master_zip_path TEXT;

DROP POLICY IF EXISTS "Admin Manage Galleries" ON galleries;
CREATE POLICY "Admin Manage Galleries" ON galleries FOR ALL
USING (is_admin()) WITH CHECK (is_admin());

DROP POLICY IF EXISTS "Admin Manage Media Assets" ON media_assets;
CREATE POLICY "Admin Manage Media Assets" ON media_assets FOR ALL
USING (is_admin()) WITH CHECK (is_admin());

DROP POLICY IF EXISTS "Owner Insert Master Downloads" ON master_downloads;
CREATE POLICY "Owner Insert Master Downloads" ON master_downloads FOR INSERT
WITH CHECK (
    gallery_id IN (
        SELECT g.id FROM galleries g
        JOIN bookings b ON g.booking_id = b.id
        JOIN customers c ON b.customer_id = c.id
        JOIN invoices i ON i.booking_id = b.id
        WHERE c.user_id = auth.uid() AND i.status = 'PAID'
    ) OR is_admin()
);

DROP POLICY IF EXISTS "Owner Update Master Downloads" ON master_downloads;
CREATE POLICY "Owner Update Master Downloads" ON master_downloads FOR UPDATE
USING (
    gallery_id IN (
        SELECT g.id FROM galleries g
        JOIN bookings b ON g.booking_id = b.id
        JOIN customers c ON b.customer_id = c.id
        JOIN invoices i ON i.booking_id = b.id
        WHERE c.user_id = auth.uid() AND i.status = 'PAID'
    ) OR is_admin()
);

DROP POLICY IF EXISTS "Admin Manage Master Downloads" ON master_downloads;
CREATE POLICY "Admin Manage Master Downloads" ON master_downloads FOR ALL
USING (is_admin()) WITH CHECK (is_admin());

INSERT INTO storage.buckets (id, name, public) VALUES
('avatars', 'avatars', true),
('payment-proofs', 'payment-proofs', false),
('gallery-watermarked', 'gallery-watermarked', true),
('gallery-originals', 'gallery-originals', false),
('master-zips', 'master-zips', false)
ON CONFLICT (id) DO UPDATE SET public = EXCLUDED.public;

DROP POLICY IF EXISTS "Public Read Avatars" ON storage.objects;
CREATE POLICY "Public Read Avatars" ON storage.objects FOR SELECT
USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "Authenticated Upload Avatars" ON storage.objects;
CREATE POLICY "Authenticated Upload Avatars" ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'avatars' AND auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Authenticated Upload Proofs" ON storage.objects;
CREATE POLICY "Authenticated Upload Proofs" ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'payment-proofs' AND auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Admin Read Proofs" ON storage.objects;
CREATE POLICY "Admin Read Proofs" ON storage.objects FOR SELECT
USING (bucket_id = 'payment-proofs' AND public.is_admin());

DROP POLICY IF EXISTS "Admin Delete Proofs" ON storage.objects;
CREATE POLICY "Admin Delete Proofs" ON storage.objects FOR DELETE
USING (bucket_id = 'payment-proofs' AND public.is_admin());

DROP POLICY IF EXISTS "Public Read Watermarked Photos" ON storage.objects;
CREATE POLICY "Public Read Watermarked Photos" ON storage.objects FOR SELECT
USING (bucket_id = 'gallery-watermarked');

DROP POLICY IF EXISTS "Admin Upload Watermarked Photos" ON storage.objects;
CREATE POLICY "Admin Upload Watermarked Photos" ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'gallery-watermarked' AND public.is_admin());

DROP POLICY IF EXISTS "Admin Manage Watermarked Photos" ON storage.objects;
CREATE POLICY "Admin Manage Watermarked Photos" ON storage.objects FOR DELETE
USING (bucket_id = 'gallery-watermarked' AND public.is_admin());

DROP POLICY IF EXISTS "Admin Manage Original Photos" ON storage.objects;
CREATE POLICY "Admin Manage Original Photos" ON storage.objects FOR ALL
USING (bucket_id = 'gallery-originals' AND public.is_admin())
WITH CHECK (bucket_id = 'gallery-originals' AND public.is_admin());

DROP POLICY IF EXISTS "Admin Manage Master Zips" ON storage.objects;
CREATE POLICY "Admin Manage Master Zips" ON storage.objects FOR ALL
USING (bucket_id = 'master-zips' AND public.is_admin())
WITH CHECK (bucket_id = 'master-zips' AND public.is_admin());

DROP POLICY IF EXISTS "Paid Owner Read Master Zips" ON storage.objects;
CREATE POLICY "Paid Owner Read Master Zips" ON storage.objects FOR SELECT
USING (
    bucket_id = 'master-zips' AND (
        public.is_admin() OR EXISTS (
            SELECT 1 FROM public.galleries g
            JOIN public.bookings b ON g.booking_id = b.id
            JOIN public.customers c ON b.customer_id = c.id
            JOIN public.invoices i ON i.booking_id = b.id
            WHERE g.master_zip_path = storage.objects.name
              AND c.user_id = auth.uid()
              AND i.status = 'PAID'
        )
    )
);
