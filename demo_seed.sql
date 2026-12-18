-- ==============================================================================
-- ILUXY CREATIVE PADANG — MASTER DUMMY SEED DATA LENGKAP (12 TABEL + AUTH + STORAGE)
-- ==============================================================================
-- Petunjuk:
-- 1. Jalankan file ini di Supabase Dashboard -> SQL Editor (cukup 1x klik RUN).
-- 2. Script bersifat IDEMPOTENT (aman dijalankan berulang kali tanpa error duplikat).
-- 3. Akun Login Demo:
--    * Admin : admin@iluxycreative.com / Admin123!
--    * Klien : klien@iluxycreative.com / Klien123! (dan 7 akun pelanggan lainnya)
--    * PIN Galeri Demo:
--      - /galeri/wedding-siti-fajar   -> PIN: 123456 (Lunas 100%, siap kurasi & Master ZIP)
--      - /galeri/prewed-siti-padang   -> PIN: 654321 (Baru DP, uji blokir Master ZIP belum lunas)
--      - /galeri/wisuda-rahmah-unand  -> PIN: 112233 (Status kurasi terkunci PROOFING_SUBMITTED)
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ------------------------------------------------------------------------------
-- 1. STORAGE BUCKETS & POLICIES (IDEMPOTENT)
-- ------------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public) VALUES
('avatars', 'avatars', true),
('payment-proofs', 'payment-proofs', false),
('gallery-watermarked', 'gallery-watermarked', true),
('gallery-originals', 'gallery-originals', false),
('master-zips', 'master-zips', false)
ON CONFLICT (id) DO UPDATE SET public = EXCLUDED.public;

DROP POLICY IF EXISTS "Public Read Avatars" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated Upload Avatars" ON storage.objects;
DROP POLICY IF EXISTS "Public Read Watermarked Photos" ON storage.objects;
DROP POLICY IF EXISTS "Admin Upload Watermarked Photos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated Upload Proofs" ON storage.objects;
DROP POLICY IF EXISTS "Admin Read Proofs" ON storage.objects;

CREATE POLICY "Public Read Avatars" ON storage.objects FOR SELECT USING (bucket_id = 'avatars');
CREATE POLICY "Authenticated Upload Avatars" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'avatars');
CREATE POLICY "Public Read Watermarked Photos" ON storage.objects FOR SELECT USING (bucket_id = 'gallery-watermarked');
CREATE POLICY "Admin Upload Watermarked Photos" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'gallery-watermarked');
CREATE POLICY "Authenticated Upload Proofs" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'payment-proofs');
CREATE POLICY "Admin Read Proofs" ON storage.objects FOR SELECT USING (bucket_id = 'payment-proofs');

-- ------------------------------------------------------------------------------
-- 2. KATEGORI & 12 PAKET LAYANAN LENGKAP
-- ------------------------------------------------------------------------------
INSERT INTO package_categories (id, name, slug, description, display_order) VALUES
(1, 'Wedding & Akad', 'wedding-akad', 'Dokumentasi momen sakral akad nikah dan resepsi pernikahan penuh kehangatan', 1),
(2, 'Prewedding', 'prewedding', 'Konsep foto pasangan tematik di studio maupun outdoor Kota Padang dan sekitarnya', 2),
(3, 'Wisuda & Graduation', 'wisuda-graduation', 'Perayaan kelulusan personal maupun rombongan bersama keluarga', 3),
(4, 'Studio Portrait', 'studio-portrait', 'Foto personal, keluarga, beauty, dan commercial studio modern', 4),
(5, 'Maternity & Family', 'maternity-family', 'Abadikan kehangatan keluarga kecil, kehamilan, dan momen tumbuh kembang buah hati', 5),
(6, 'Corporate & Event', 'corporate-event', 'Dokumentasi seminar, gathering perusahaan, launching produk, dan event kampus', 6)
ON CONFLICT (id) DO UPDATE SET
    name = EXCLUDED.name,
    slug = EXCLUDED.slug,
    description = EXCLUDED.description,
    display_order = EXCLUDED.display_order;

SELECT setval(pg_get_serial_sequence('package_categories', 'id'), GREATEST(6, (SELECT COALESCE(MAX(id), 1) FROM package_categories)));

INSERT INTO packages (id, category_id, name, slug, price, dp_amount, duration_hours, max_photos_retouch, description, features, cover_image_url, is_active) VALUES
('11111111-1111-1111-1111-111111111101', 1, 'Wedding Royale Gold', 'wedding-royale-gold', 5000000, 1500000, 8, 50,
 'Liputan lengkap seharian penuh dari persiapan akad hingga resepsi malam dengan 2 fotografer & teaser video sinematik.',
 ARRAY['2 Photographers', '1 Videographer Teaser 1 Menit', '50 Foto Retouch Cetak Album', '2 Album Kolase 20x30 Kulit Mewah', 'Cetak Frame Kanvas 40x60', 'Semua File Master High-Res di Private Gallery'],
 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=800&q=80', true),

('11111111-1111-1111-1111-111111111102', 1, 'Wedding Intim Bronze', 'wedding-intim-bronze', 2500000, 750000, 4, 25,
 'Paket dokumentasi akad dan resepsi intim dengan estetika sinematik elegan khas Iluxy Creative.',
 ARRAY['1 Lead Photographer', '1 Assistant Crew', '25 Foto Retouch Cetak Album', 'Album Kolase 20x30 Box Eksklusif', 'Semua File Master High-Res di Private Gallery'],
 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=800&q=80', true),

('11111111-1111-1111-1111-111111111103', 1, 'Wedding Platinum Adat Minang', 'wedding-platinum-minang', 7500000, 2500000, 12, 80,
 'Liputan penuh prosesi Malam Bainai, Akad Nikah, dan Baralek Gadang lengkap dengan dokumentasi drone & same-day edit.',
 ARRAY['2 Photographers & 2 Videographers', 'Pilot Drone Area Padang', '80 Foto Retouch Editorial', '2 Album Kolase 25x35 + Box Kayu Ukir', 'Video Highlight 5 Menit 4K', 'Flashdisk & Master ZIP Private Gallery'],
 'https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&w=800&q=80', true),

('11111111-1111-1111-1111-111111111104', 2, 'Prewedding Sunset Padang', 'prewedding-sunset-padang', 1800000, 500000, 4, 20,
 'Sesi pemotretan prewedding romantis di alam terbuka Padang (Pantai Air Manis / Bukit Nobita / Pantai Padang).',
 ARRAY['1 Photographer & 1 Lighting Assistant', '2 Lokasi Outdoor Pilihan', '20 Foto Retouch Halus', 'Cetak 1 Frame Pembesar 30x40', 'Semua Master File di Private Gallery'],
 'https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=800&q=80', true),

('11111111-1111-1111-1111-111111111105', 2, 'Prewedding Studio Editorial', 'prewedding-studio-editorial', 1400000, 400000, 3, 18,
 'Pemotretan prewedding indoor berkonsep majalah fashion dengan tata cahaya studio profesional.',
 ARRAY['1 Photographer & Wardrobe Stylist', '3 Ganti Konsep Backdrop Studio', '18 Foto Retouch Premium', '1 Cetak Kanvas 40x60', 'Akses Galeri Privat Ber-PIN'],
 'https://images.unsplash.com/photo-1529636798458-92182e662485?auto=format&fit=crop&w=800&q=80', true),

('11111111-1111-1111-1111-111111111106', 2, 'Prewedding Cinematic Sumbar', 'prewedding-cinematic-sumbar', 3200000, 1000000, 8, 35,
 'Trip pemotretan seharian ke Lembah Harau, Jam Gadang Bukittinggi, atau Danau Singkarak lengkap dengan video teaser.',
 ARRAY['1 Lead Photographer & 1 Videographer', 'Video Prewedding Reel 60 Detik', '35 Foto Retouch Signature', '2 Frame Pembesar 30x40', 'Master ZIP Full-Res'],
 'https://images.unsplash.com/photo-1515934751635-c81c6bc9a2d8?auto=format&fit=crop&w=800&q=80', true),

('11111111-1111-1111-1111-111111111107', 3, 'Wisuda Studio Signature', 'wisuda-studio-signature', 650000, 200000, 2, 10,
 'Sesi foto kelulusan studio ber-AC bersama toga, orang tua, dan keluarga tercinta (UNAND, UNP, PNP).',
 ARRAY['1 Jam Sesi Studio AC Iluxy', 'Maksimal 6 Orang Dalam Frame', '10 Foto Retouch Cetak 4R', '1 Cetak Frame 10R Eksklusif', 'Master File Unlimited di Private Gallery'],
 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=800&q=80', true),

('11111111-1111-1111-1111-111111111108', 3, 'Wisuda Outdoor Kampus', 'wisuda-outdoor-kampus', 850000, 250000, 2, 15,
 'Dokumentasi momen wisuda langsung di area kampus bersama sahabat dan keluarga.',
 ARRAY['1 Photographer Profesional', '2 Jam Sesi Area Kampus Padang', '15 Foto Retouch Warna Hangat', 'Semua File Asli di Private Gallery'],
 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=800&q=80', true),

('11111111-1111-1111-1111-111111111109', 4, 'Studio Portrait Personal', 'studio-portrait-personal', 450000, 150000, 1, 8,
 'Sesi foto profil profesional, beauty portrait, maupun personal branding di studio Iluxy Creative.',
 ARRAY['1 Jam Sesi Studio', '2 Pilihan Warna Backdrop', '8 Foto Retouch Beauty Skin', 'Master File High-Res Download'],
 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80', true),

('11111111-1111-1111-1111-111111111110', 4, 'Couple & Bestie Studio', 'couple-bestie-studio', 550000, 200000, 1, 12,
 'Paket seru pemotretan studio untuk pasangan atau sahabat hingga 4 orang.',
 ARRAY['1 Jam Sesi Studio', 'Gratis Properti Kacamata & Bunga', '12 Foto Retouch Tone Hangat', 'Cetak 4 Lembar Strip Photobox'],
 'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=800&q=80', true),

('11111111-1111-1111-1111-111111111111', 5, 'Family & Maternity Warmth', 'family-maternity-warmth', 1200000, 400000, 2, 20,
 'Abadikan kebahagiaan keluarga besar maupun sesi kehamilan dengan pencahayaan lembut ramah anak.',
 ARRAY['2 Jam Sesi Studio Nyaman', 'Hingga 10 Anggota Keluarga', '20 Foto Retouch', '1 Cetak Kanvas 40x60', 'Semua File Master di Private Gallery'],
 'https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=800&q=80', true),

('11111111-1111-1111-1111-111111111112', 6, 'Corporate & Event Coverage', 'corporate-event-coverage', 2200000, 700000, 5, 40,
 'Liputan acara perusahaan, seminar nasional, peluncuran produk, dan rapat kerja di hotel Kota Padang.',
 ARRAY['1 Photographer & 1 Videographer', '5 Jam Liputan Penuh', '40 Foto Pilihan Siap Rilis Media', 'Video Aftermovie 2 Menit', 'Delivery Express H+2'],
 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=800&q=80', true)
ON CONFLICT (slug) DO UPDATE SET
    category_id = EXCLUDED.category_id,
    name = EXCLUDED.name,
    price = EXCLUDED.price,
    dp_amount = EXCLUDED.dp_amount,
    duration_hours = EXCLUDED.duration_hours,
    max_photos_retouch = EXCLUDED.max_photos_retouch,
    description = EXCLUDED.description,
    features = EXCLUDED.features,
    cover_image_url = EXCLUDED.cover_image_url,
    is_active = true;

-- ------------------------------------------------------------------------------
-- 3. DATA DUMMY LENGKAP: USERS, CUSTOMERS, BOOKINGS, INVOICES, PAYMENTS,
--    CREW, GALLERIES, MEDIA ASSETS, PROOFING SELECTIONS & MASTER DOWNLOADS
-- ------------------------------------------------------------------------------
DO $$
DECLARE
    -- User UUIDs
    u_admin UUID := 'a0000000-0000-0000-0000-000000000001';
    u_klien1 UUID := 'c0000000-0000-0000-0000-000000000001'; -- Demo Utama: klien@iluxycreative.com
    u_klien2 UUID := 'c0000000-0000-0000-0000-000000000002';
    u_klien3 UUID := 'c0000000-0000-0000-0000-000000000003';
    u_klien4 UUID := 'c0000000-0000-0000-0000-000000000004';
    u_klien5 UUID := 'c0000000-0000-0000-0000-000000000005';
    u_klien6 UUID := 'c0000000-0000-0000-0000-000000000006';
    u_klien7 UUID := 'c0000000-0000-0000-0000-000000000007';
    u_klien8 UUID := 'c0000000-0000-0000-0000-000000000008';

    -- Customer UUIDs
    c_1 UUID := 'd0000000-0000-0000-0000-000000000001';
    c_2 UUID := 'd0000000-0000-0000-0000-000000000002';
    c_3 UUID := 'd0000000-0000-0000-0000-000000000003';
    c_4 UUID := 'd0000000-0000-0000-0000-000000000004';
    c_5 UUID := 'd0000000-0000-0000-0000-000000000005';
    c_6 UUID := 'd0000000-0000-0000-0000-000000000006';
    c_7 UUID := 'd0000000-0000-0000-0000-000000000007';
    c_8 UUID := 'd0000000-0000-0000-0000-000000000008';

    -- Resolved Package IDs (aman meski ID paket sebelumnya di-generate acak)
    pkg_gold UUID;
    pkg_bronze UUID;
    pkg_platinum UUID;
    pkg_prewed_sunset UUID;
    pkg_prewed_studio UUID;
    pkg_prewed_sumbar UUID;
    pkg_wisuda_sig UUID;
    pkg_wisuda_out UUID;
    pkg_portrait UUID;
    pkg_couple UUID;
    pkg_family UUID;
    pkg_corp UUID;

    -- Booking UUIDs (18 transaksi lintas 6 bulan + masa depan)
    b_01 UUID := 'b0000000-0000-0000-0000-000000000001';
    b_02 UUID := 'b0000000-0000-0000-0000-000000000002';
    b_03 UUID := 'b0000000-0000-0000-0000-000000000003';
    b_04 UUID := 'b0000000-0000-0000-0000-000000000004';
    b_05 UUID := 'b0000000-0000-0000-0000-000000000005';
    b_06 UUID := 'b0000000-0000-0000-0000-000000000006';
    b_07 UUID := 'b0000000-0000-0000-0000-000000000007';
    b_08 UUID := 'b0000000-0000-0000-0000-000000000008';
    b_09 UUID := 'b0000000-0000-0000-0000-000000000009';
    b_10 UUID := 'b0000000-0000-0000-0000-000000000010';
    b_11 UUID := 'b0000000-0000-0000-0000-000000000011';
    b_12 UUID := 'b0000000-0000-0000-0000-000000000012';
    b_13 UUID := 'b0000000-0000-0000-0000-000000000013';
    b_14 UUID := 'b0000000-0000-0000-0000-000000000014';
    b_15 UUID := 'b0000000-0000-0000-0000-000000000015';
    b_16 UUID := 'b0000000-0000-0000-0000-000000000016';
    b_17 UUID := 'b0000000-0000-0000-0000-000000000017';
    b_18 UUID := 'b0000000-0000-0000-0000-000000000018';

    -- Invoice UUIDs
    inv_01 UUID := 'e0000000-0000-0000-0000-000000000001';
    inv_02 UUID := 'e0000000-0000-0000-0000-000000000002';
    inv_03 UUID := 'e0000000-0000-0000-0000-000000000003';
    inv_04 UUID := 'e0000000-0000-0000-0000-000000000004';
    inv_05 UUID := 'e0000000-0000-0000-0000-000000000005';
    inv_06 UUID := 'e0000000-0000-0000-0000-000000000006';
    inv_07 UUID := 'e0000000-0000-0000-0000-000000000007';
    inv_08 UUID := 'e0000000-0000-0000-0000-000000000008';
    inv_09 UUID := 'e0000000-0000-0000-0000-000000000009';
    inv_10 UUID := 'e0000000-0000-0000-0000-000000000010';
    inv_11 UUID := 'e0000000-0000-0000-0000-000000000011';
    inv_12 UUID := 'e0000000-0000-0000-0000-000000000012';
    inv_13 UUID := 'e0000000-0000-0000-0000-000000000013';
    inv_14 UUID := 'e0000000-0000-0000-0000-000000000014';
    inv_15 UUID := 'e0000000-0000-0000-0000-000000000015';
    inv_16 UUID := 'e0000000-0000-0000-0000-000000000016';
    inv_17 UUID := 'e0000000-0000-0000-0000-000000000017';
    inv_18 UUID := 'e0000000-0000-0000-0000-000000000018';

    -- Gallery UUIDs
    gal_1 UUID := 'f0000000-0000-0000-0000-000000000001';
    gal_2 UUID := 'f0000000-0000-0000-0000-000000000002';
    gal_3 UUID := 'f0000000-0000-0000-0000-000000000003';
    gal_4 UUID := 'f0000000-0000-0000-0000-000000000004';
    gal_5 UUID := 'f0000000-0000-0000-0000-000000000005';
    gal_6 UUID := 'f0000000-0000-0000-0000-000000000006';

    -- Media Asset UUIDs (sampel referensi proofing)
    m_101 UUID := '90000000-0000-0000-0000-000000000101';
    m_102 UUID := '90000000-0000-0000-0000-000000000102';
    m_103 UUID := '90000000-0000-0000-0000-000000000103';
    m_104 UUID := '90000000-0000-0000-0000-000000000104';
    m_105 UUID := '90000000-0000-0000-0000-000000000105';
    m_106 UUID := '90000000-0000-0000-0000-000000000106';
    m_107 UUID := '90000000-0000-0000-0000-000000000107';
    m_108 UUID := '90000000-0000-0000-0000-000000000108';
    m_109 UUID := '90000000-0000-0000-0000-000000000109';
    m_110 UUID := '90000000-0000-0000-0000-000000000110';
    m_201 UUID := '90000000-0000-0000-0000-000000000201';
    m_202 UUID := '90000000-0000-0000-0000-000000000202';
    m_203 UUID := '90000000-0000-0000-0000-000000000203';
    m_301 UUID := '90000000-0000-0000-0000-000000000301';
    m_302 UUID := '90000000-0000-0000-0000-000000000302';
    m_303 UUID := '90000000-0000-0000-0000-000000000303';
    m_304 UUID := '90000000-0000-0000-0000-000000000304';

    pw_admin TEXT := crypt('Admin123!', gen_salt('bf'));
    pw_client TEXT := crypt('Klien123!', gen_salt('bf'));
BEGIN
    -- Ambil ID paket aktual berdasarkan slug
    SELECT id INTO pkg_gold FROM packages WHERE slug = 'wedding-royale-gold' LIMIT 1;
    SELECT id INTO pkg_bronze FROM packages WHERE slug = 'wedding-intim-bronze' LIMIT 1;
    SELECT id INTO pkg_platinum FROM packages WHERE slug = 'wedding-platinum-minang' LIMIT 1;
    SELECT id INTO pkg_prewed_sunset FROM packages WHERE slug = 'prewedding-sunset-padang' LIMIT 1;
    SELECT id INTO pkg_prewed_studio FROM packages WHERE slug = 'prewedding-studio-editorial' LIMIT 1;
    SELECT id INTO pkg_prewed_sumbar FROM packages WHERE slug = 'prewedding-cinematic-sumbar' LIMIT 1;
    SELECT id INTO pkg_wisuda_sig FROM packages WHERE slug = 'wisuda-studio-signature' LIMIT 1;
    SELECT id INTO pkg_wisuda_out FROM packages WHERE slug = 'wisuda-outdoor-kampus' LIMIT 1;
    SELECT id INTO pkg_portrait FROM packages WHERE slug = 'studio-portrait-personal' LIMIT 1;
    SELECT id INTO pkg_couple FROM packages WHERE slug = 'couple-bestie-studio' LIMIT 1;
    SELECT id INTO pkg_family FROM packages WHERE slug = 'family-maternity-warmth' LIMIT 1;
    SELECT id INTO pkg_corp FROM packages WHERE slug = 'corporate-event-coverage' LIMIT 1;

    -- Bersihkan data dummy lama agar re-run selalu bersih tanpa konflik
    DELETE FROM master_downloads WHERE gallery_id IN (gal_1, gal_2, gal_3, gal_4, gal_5, gal_6);
    DELETE FROM proofing_selections WHERE gallery_id IN (gal_1, gal_2, gal_3, gal_4, gal_5, gal_6);
    DELETE FROM media_assets WHERE gallery_id IN (gal_1, gal_2, gal_3, gal_4, gal_5, gal_6);
    DELETE FROM galleries WHERE id IN (gal_1, gal_2, gal_3, gal_4, gal_5, gal_6)
       OR access_slug IN ('wedding-siti-fajar', 'prewed-siti-padang', 'wisuda-rahmah-unand', 'minang-nadia-rizky', 'portrait-intan-padang', 'corp-semen-padang');
    DELETE FROM payments WHERE invoice_id IN (inv_01,inv_02,inv_03,inv_04,inv_05,inv_06,inv_07,inv_08,inv_09,inv_10,inv_11,inv_12,inv_13,inv_14,inv_15,inv_16,inv_17,inv_18);
    DELETE FROM invoices WHERE id IN (inv_01,inv_02,inv_03,inv_04,inv_05,inv_06,inv_07,inv_08,inv_09,inv_10,inv_11,inv_12,inv_13,inv_14,inv_15,inv_16,inv_17,inv_18);
    DELETE FROM crew_assignments WHERE booking_id IN (b_01,b_02,b_03,b_04,b_05,b_06,b_07,b_08,b_09,b_10,b_11,b_12,b_13,b_14,b_15,b_16,b_17,b_18);
    DELETE FROM bookings WHERE id IN (b_01,b_02,b_03,b_04,b_05,b_06,b_07,b_08,b_09,b_10,b_11,b_12,b_13,b_14,b_15,b_16,b_17,b_18);
    DELETE FROM public.customers WHERE id IN (c_1,c_2,c_3,c_4,c_5,c_6,c_7,c_8);
    DELETE FROM public.users WHERE email IN (
        'admin@iluxycreative.com','klien@iluxycreative.com','nadia.putri@gmail.com',
        'rizky.pratama@gmail.com','intan.permata@gmail.com','bagas.saputra@gmail.com',
        'aura.khairunnisa@gmail.com','farhan.hidayat@gmail.com','melati.anggraini@gmail.com'
    );
    DELETE FROM auth.users WHERE email IN (
        'admin@iluxycreative.com','klien@iluxycreative.com','nadia.putri@gmail.com',
        'rizky.pratama@gmail.com','intan.permata@gmail.com','bagas.saputra@gmail.com',
        'aura.khairunnisa@gmail.com','farhan.hidayat@gmail.com','melati.anggraini@gmail.com'
    );

    -- --------------------------------------------------------------------------
    -- 3A. AUTH.USERS (1 ADMIN + 8 PELANGGAN)
    -- --------------------------------------------------------------------------
    INSERT INTO auth.users (
        instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
        confirmation_token, email_change, email_change_token_new, recovery_token
    ) VALUES
    ('00000000-0000-0000-0000-000000000000', u_admin, 'authenticated', 'authenticated', 'admin@iluxycreative.com', pw_admin, NOW(),
     '{"provider":"email","providers":["email"]}', '{"full_name":"Administrator Iluxy","role":"ADMIN","phone_number":"081234567890"}', NOW() - INTERVAL '180 days', NOW(), '', '', '', ''),
    ('00000000-0000-0000-0000-000000000000', u_klien1, 'authenticated', 'authenticated', 'klien@iluxycreative.com', pw_client, NOW(),
     '{"provider":"email","providers":["email"]}', '{"full_name":"Siti Rahmah","role":"CLIENT","phone_number":"081298765432"}', NOW() - INTERVAL '170 days', NOW(), '', '', '', ''),
    ('00000000-0000-0000-0000-000000000000', u_klien2, 'authenticated', 'authenticated', 'nadia.putri@gmail.com', pw_client, NOW(),
     '{"provider":"email","providers":["email"]}', '{"full_name":"Nadia Putri Andini","role":"CLIENT","phone_number":"081363112233"}', NOW() - INTERVAL '150 days', NOW(), '', '', '', ''),
    ('00000000-0000-0000-0000-000000000000', u_klien3, 'authenticated', 'authenticated', 'rizky.pratama@gmail.com', pw_client, NOW(),
     '{"provider":"email","providers":["email"]}', '{"full_name":"Rizky Pratama Putra","role":"CLIENT","phone_number":"082170445566"}', NOW() - INTERVAL '130 days', NOW(), '', '', '', ''),
    ('00000000-0000-0000-0000-000000000000', u_klien4, 'authenticated', 'authenticated', 'intan.permata@gmail.com', pw_client, NOW(),
     '{"provider":"email","providers":["email"]}', '{"full_name":"Intan Permata Sari","role":"CLIENT","phone_number":"085274889900"}', NOW() - INTERVAL '100 days', NOW(), '', '', '', ''),
    ('00000000-0000-0000-0000-000000000000', u_klien5, 'authenticated', 'authenticated', 'bagas.saputra@gmail.com', pw_client, NOW(),
     '{"provider":"email","providers":["email"]}', '{"full_name":"Bagas Aditya Saputra","role":"CLIENT","phone_number":"081267001122"}', NOW() - INTERVAL '75 days', NOW(), '', '', '', ''),
    ('00000000-0000-0000-0000-000000000000', u_klien6, 'authenticated', 'authenticated', 'aura.khairunnisa@gmail.com', pw_client, NOW(),
     '{"provider":"email","providers":["email"]}', '{"full_name":"Aura Khairunnisa","role":"CLIENT","phone_number":"085364332211"}', NOW() - INTERVAL '45 days', NOW(), '', '', '', ''),
    ('00000000-0000-0000-0000-000000000000', u_klien7, 'authenticated', 'authenticated', 'farhan.hidayat@gmail.com', pw_client, NOW(),
     '{"provider":"email","providers":["email"]}', '{"full_name":"Farhan Hidayatullah","role":"CLIENT","phone_number":"081994556677"}', NOW() - INTERVAL '20 days', NOW(), '', '', '', ''),
    ('00000000-0000-0000-0000-000000000000', u_klien8, 'authenticated', 'authenticated', 'melati.anggraini@gmail.com', pw_client, NOW(),
     '{"provider":"email","providers":["email"]}', '{"full_name":"Melati Anggraini","role":"CLIENT","phone_number":"081275123456"}', NOW() - INTERVAL '7 days', NOW(), '', '', '', '');

    -- --------------------------------------------------------------------------
    -- 3B. PUBLIC.USERS & PUBLIC.CUSTOMERS
    -- --------------------------------------------------------------------------
    INSERT INTO public.users (id, email, full_name, phone_number, avatar_url, role, created_at) VALUES
    (u_admin,  'admin@iluxycreative.com',    'Administrator Iluxy',    '081234567890', 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=256&q=80', 'ADMIN',  NOW() - INTERVAL '180 days'),
    (u_klien1, 'klien@iluxycreative.com',    'Siti Rahmah',            '081298765432', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=256&q=80', 'CLIENT', NOW() - INTERVAL '170 days'),
    (u_klien2, 'nadia.putri@gmail.com',      'Nadia Putri Andini',     '081363112233', 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=256&q=80', 'CLIENT', NOW() - INTERVAL '150 days'),
    (u_klien3, 'rizky.pratama@gmail.com',    'Rizky Pratama Putra',    '082170445566', 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=256&q=80', 'CLIENT', NOW() - INTERVAL '130 days'),
    (u_klien4, 'intan.permata@gmail.com',    'Intan Permata Sari',     '085274889900', 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=256&q=80', 'CLIENT', NOW() - INTERVAL '100 days'),
    (u_klien5, 'bagas.saputra@gmail.com',    'Bagas Aditya Saputra',   '081267001122', 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=256&q=80', 'CLIENT', NOW() - INTERVAL '75 days'),
    (u_klien6, 'aura.khairunnisa@gmail.com', 'Aura Khairunnisa',       '085364332211', 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=256&q=80', 'CLIENT', NOW() - INTERVAL '45 days'),
    (u_klien7, 'farhan.hidayat@gmail.com',   'Farhan Hidayatullah',    '081994556677', 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=256&q=80', 'CLIENT', NOW() - INTERVAL '20 days'),
    (u_klien8, 'melati.anggraini@gmail.com', 'Melati Anggraini',       '081275123456', 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=256&q=80', 'CLIENT', NOW() - INTERVAL '7 days');

    INSERT INTO public.customers (id, user_id, avatar_url, instagram_handle, address, city, notes, created_at) VALUES
    (c_1, u_klien1, 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=256&q=80', '@sitirahmah.id',  'Jl. Khatib Sulaiman No. 12, Padang Utara', 'Kota Padang',      'Klien VIP, suka tone warm & natural', NOW() - INTERVAL '170 days'),
    (c_2, u_klien2, 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=256&q=80', '@nadiaputri.a',   'Jl. Sudirman No. 88, Aur Birugo',          'Kota Bukittinggi', 'Wedding adat Minang lengkap',         NOW() - INTERVAL '150 days'),
    (c_3, u_klien3, 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=256&q=80', '@rizkypratama',   'Jl. Prof. Dr. Hamka No. 45, Tabing',       'Kota Padang',      'Alumni PNP, pesan corporate & wisuda', NOW() - INTERVAL '130 days'),
    (c_4, u_klien4, 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=256&q=80', '@intanpermata_',  'Jl. Gajah Mada No. 19, Nanggalo',          'Kota Padang',      'Beauty & portrait regular client',    NOW() - INTERVAL '100 days'),
    (c_5, u_klien5, 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=256&q=80', '@bagasaditya',    'Jl. Syekh Burhanuddin No. 5',              'Kota Pariaman',    'Prewedding sunset pantai',            NOW() - INTERVAL '75 days'),
    (c_6, u_klien6, 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=256&q=80', '@aurakhairun',    'Komp. Jati Adabiah Blok C4',               'Kota Padang',      'Wisuda UNAND Limau Manis',            NOW() - INTERVAL '45 days'),
    (c_7, u_klien7, 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=256&q=80', '@farhanhidayat',  'Jl. Diponegoro No. 27, Padang Barat',      'Kota Padang',      'Event perusahaan',                    NOW() - INTERVAL '20 days'),
    (c_8, u_klien8, 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=256&q=80', '@melatianggr',    'Jl. Pemuda No. 10, Kec. Padang Barat',     'Kota Padang',      'Maternity & keluarga',                NOW() - INTERVAL '7 days');

    -- --------------------------------------------------------------------------
    -- 3C. 18 BOOKINGS (TANGGAL UNIK AGAR BEBAS BENTROK + LINTAS 6 BULAN + H+1..H+21)
    -- --------------------------------------------------------------------------
    INSERT INTO bookings (id, booking_code, customer_id, package_id, session_date, start_time, end_time, location_type, venue_address, notes, status, cancellation_reason, created_at) VALUES
    -- 5 Bulan Lalu (-155 s/d -125 hari)
    (b_01, 'IX-202607-A101', c_2, pkg_bronze,        CURRENT_DATE - 155, '09:00', '13:00', 'OUTDOOR', 'Masjid Raya Sumatera Barat & Hotel Mercure Padang', 'Akad nikah pagi jam 09.00 WIB', 'COMPLETED', NULL, NOW() - INTERVAL '165 days'),
    (b_02, 'IX-202607-B102', c_4, pkg_portrait,      CURRENT_DATE - 142, '14:00', '15:00', 'STUDIO',  'Studio Iluxy Creative, Jl. Veteran No. 42B, Padang', 'Foto profil LinkedIn & beauty editorial', 'COMPLETED', NULL, NOW() - INTERVAL '148 days'),
    (b_03, 'IX-202608-C103', c_3, pkg_corp,          CURRENT_DATE - 125, '08:30', '13:30', 'OUTDOOR', 'Ballroom Pangeran Beach Hotel, Padang', 'Seminar IT Politeknik & Alumni Gathering', 'COMPLETED', NULL, NOW() - INTERVAL '132 days'),
    -- 4 Bulan Lalu (-115 s/d -95 hari)
    (b_04, 'IX-202608-D104', c_5, pkg_prewed_sunset, CURRENT_DATE - 110, '15:00', '19:00', 'OUTDOOR', 'Pantai Air Manis & Bukit Padang', 'Tema gaun putih & senja keemasan', 'COMPLETED', NULL, NOW() - INTERVAL '118 days'),
    (b_05, 'IX-202609-E105', c_1, pkg_gold,          CURRENT_DATE - 95,  '08:00', '16:00', 'OUTDOOR', 'UPI Convention Center & Masjid Al-Hakim Padang', 'Pernikahan Siti & Fajar (VIP Demo Lunas)', 'COMPLETED', NULL, NOW() - INTERVAL '105 days'),
    -- 3 Bulan Lalu (-82 s/d -65 hari)
    (b_06, 'IX-202609-F106', c_2, pkg_platinum,      CURRENT_DATE - 78,  '07:30', '19:30', 'OUTDOOR', 'Gedung Istana Bung Hatta Bukittinggi', 'Baralek Gadang Adat Minangkabau', 'COMPLETED', NULL, NOW() - INTERVAL '88 days'),
    (b_07, 'IX-202610-G107', c_6, pkg_wisuda_sig,    CURRENT_DATE - 64,  '10:00', '12:00', 'STUDIO',  'Studio Iluxy Creative, Jl. Veteran No. 42B, Padang', 'Wisuda UNAND bersama 5 anggota keluarga', 'COMPLETED', NULL, NOW() - INTERVAL '70 days'),
    -- 2 Bulan Lalu (-52 s/d -35 hari)
    (b_08, 'IX-202610-H108', c_1, pkg_wisuda_out,    CURRENT_DATE - 48,  '09:00', '11:00', 'OUTDOOR', 'Rektorat Universitas Andalas, Limau Manis Padang', 'Foto wisuda Siti Rahmah & sahabat', 'COMPLETED', NULL, NOW() - INTERVAL '55 days'),
    (b_09, 'IX-202611-J109', c_3, pkg_prewed_sumbar, CURRENT_DATE - 34,  '08:00', '16:00', 'OUTDOOR', 'Lembah Harau Payakumbuh & Danau Singkarak', 'Bawa 3 pasang busana adat & casual', 'COMPLETED', NULL, NOW() - INTERVAL '42 days'),
    -- 1 Bulan Lalu (-24 s/d -7 hari)
    (b_10, 'IX-202611-K110', c_7, pkg_corp,          CURRENT_DATE - 22,  '09:00', '14:00', 'OUTDOOR', 'Hotel Santika Premiere Padang', 'Raker Tahunan & Product Launching', 'COMPLETED', NULL, NOW() - INTERVAL '28 days'),
    (b_11, 'IX-202612-L111', c_4, pkg_prewed_studio, CURRENT_DATE - 12,  '13:00', '16:00', 'STUDIO',  'Studio Iluxy Creative, Jl. Veteran No. 42B, Padang', 'Konsep monochrome klasik', 'COMPLETED', NULL, NOW() - INTERVAL '18 days'),
    (b_12, 'IX-202612-M112', c_8, pkg_family,        CURRENT_DATE - 5,   '10:00', '12:00', 'STUDIO',  'Studio Iluxy Creative, Jl. Veteran No. 42B, Padang', 'Maternity 7 bulan dengan dress krem', 'IN_PROGRESS', NULL, NOW() - INTERVAL '10 days'),
    -- Jadwal Masa Depan (Untuk Demo Kalender, Upload DP, Verifikasi Admin & Uji H-3!)
    (b_13, 'IX-202612-N113', c_1, pkg_prewed_sunset, CURRENT_DATE + 1,   '15:00', '19:00', 'OUTDOOR', 'Pantai Taplau & Muaro Lasak Padang', 'Sesi H+1 (Uji tolak batal H-3 & baru DP)', 'CONFIRMED', NULL, NOW() - INTERVAL '6 days'),
    (b_14, 'IX-202612-P114', c_5, pkg_couple,        CURRENT_DATE + 4,   '14:00', '15:00', 'STUDIO',  'Studio Iluxy Creative, Jl. Veteran No. 42B, Padang', 'Menunggu verifikasi admin bukti DP', 'PENDING_DP', NULL, NOW() - INTERVAL '2 days'),
    (b_15, 'IX-202612-Q115', c_1, pkg_family,        CURRENT_DATE + 10,  '10:00', '12:00', 'STUDIO',  'Studio Iluxy Creative, Jl. Veteran No. 42B, Padang', 'Sesi H+10 (Uji pembatalan mandiri H-3 lolos)', 'PENDING_DP', NULL, NOW() - INTERVAL '1 day'),
    (b_16, 'IX-202612-R116', c_6, pkg_gold,          CURRENT_DATE + 14,  '08:00', '16:00', 'OUTDOOR', 'Gedung Bagindo Aziz Chan Padang', 'Resepsi siang, DP sudah terverifikasi', 'CONFIRMED', NULL, NOW() - INTERVAL '4 days'),
    (b_17, 'IX-202612-S117', c_7, pkg_bronze,        CURRENT_DATE + 21,  '09:00', '13:00', 'OUTDOOR', 'Hotel Truntum Padang', 'Sudah bayar DP menunggu verifikasi struk', 'PENDING_DP', NULL, NOW() - INTERVAL '12 hours'),
    (b_18, 'IX-202611-Z118', c_8, pkg_portrait,      CURRENT_DATE - 18,  '11:00', '12:00', 'STUDIO',  'Studio Iluxy Creative, Jl. Veteran No. 42B, Padang', 'Jadwal dibatalkan sesuai kebijakan H-3', 'CANCELLED', 'Reschedule acara keluarga ke bulan depan', NOW() - INTERVAL '25 days');

    -- --------------------------------------------------------------------------
    -- 3D. 18 INVOICES (SESUAI TIAP BOOKING)
    -- --------------------------------------------------------------------------
    INSERT INTO invoices (id, invoice_number, booking_id, total_amount, dp_amount, remaining_amount, status, due_date, created_at) VALUES
    (inv_01, 'INV-202607-A101', b_01, 2500000,  750000,  0,       'PAID',           NOW() - INTERVAL '164 days', NOW() - INTERVAL '165 days'),
    (inv_02, 'INV-202607-B102', b_02, 450000,   150000,  0,       'PAID',           NOW() - INTERVAL '147 days', NOW() - INTERVAL '148 days'),
    (inv_03, 'INV-202608-C103', b_03, 2200000,  700000,  0,       'PAID',           NOW() - INTERVAL '131 days', NOW() - INTERVAL '132 days'),
    (inv_04, 'INV-202608-D104', b_04, 1800000,  500000,  0,       'PAID',           NOW() - INTERVAL '117 days', NOW() - INTERVAL '118 days'),
    (inv_05, 'INV-202609-E105', b_05, 5000000,  1500000, 0,       'PAID',           NOW() - INTERVAL '104 days', NOW() - INTERVAL '105 days'),
    (inv_06, 'INV-202609-F106', b_06, 7500000,  2500000, 0,       'PAID',           NOW() - INTERVAL '87 days',  NOW() - INTERVAL '88 days'),
    (inv_07, 'INV-202610-G107', b_07, 650000,   200000,  0,       'PAID',           NOW() - INTERVAL '69 days',  NOW() - INTERVAL '70 days'),
    (inv_08, 'INV-202610-H108', b_08, 850000,   250000,  0,       'PAID',           NOW() - INTERVAL '54 days',  NOW() - INTERVAL '55 days'),
    (inv_09, 'INV-202611-J109', b_09, 3200000,  1000000, 0,       'PAID',           NOW() - INTERVAL '41 days',  NOW() - INTERVAL '42 days'),
    (inv_10, 'INV-202611-K110', b_10, 2200000,  700000,  0,       'PAID',           NOW() - INTERVAL '27 days',  NOW() - INTERVAL '28 days'),
    (inv_11, 'INV-202612-L111', b_11, 1400000,  400000,  0,       'PAID',           NOW() - INTERVAL '17 days',  NOW() - INTERVAL '18 days'),
    (inv_12, 'INV-202612-M112', b_12, 1200000,  400000,  800000,  'PARTIALLY_PAID', NOW() - INTERVAL '9 days',   NOW() - INTERVAL '10 days'),
    (inv_13, 'INV-202612-N113', b_13, 1800000,  500000,  1300000, 'PARTIALLY_PAID', NOW() - INTERVAL '5 days',   NOW() - INTERVAL '6 days'),
    (inv_14, 'INV-202612-P114', b_14, 550000,   200000,  350000,  'UNPAID',         NOW() + INTERVAL '1 day',    NOW() - INTERVAL '2 days'),
    (inv_15, 'INV-202612-Q115', b_15, 1200000,  400000,  800000,  'UNPAID',         NOW() + INTERVAL '1 day',    NOW() - INTERVAL '1 day'),
    (inv_16, 'INV-202612-R116', b_16, 5000000,  1500000, 3500000, 'PARTIALLY_PAID', NOW() - INTERVAL '3 days',   NOW() - INTERVAL '4 days'),
    (inv_17, 'INV-202612-S117', b_17, 2500000,  750000,  1750000, 'UNPAID',         NOW() + INTERVAL '18 hours', NOW() - INTERVAL '12 hours'),
    (inv_18, 'INV-202611-Z118', b_18, 450000,   150000,  300000,  'CANCELLED',      NOW() - INTERVAL '24 days',  NOW() - INTERVAL '25 days');

    -- --------------------------------------------------------------------------
    -- 3E. 21 PAYMENTS (VERIFIED + PENDING_VERIFICATION + REJECTED LINTAS 6 BULAN)
    -- --------------------------------------------------------------------------
    INSERT INTO payments (invoice_id, payment_type, amount, proof_image_url, payment_status, bank_name, sender_account_name, rejection_reason, verified_by, verified_at, created_at) VALUES
    -- Bulan ke-5 lalu
    (inv_01, 'DP',           750000,  'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=600&q=80', 'VERIFIED', 'Bank Nagari', 'Nadia Putri Andini', NULL, u_admin, NOW() - INTERVAL '164 days', NOW() - INTERVAL '164 days'),
    (inv_01, 'REMAINING',    1750000, 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=600&q=80', 'VERIFIED', 'BCA',         'Nadia Putri Andini', NULL, u_admin, NOW() - INTERVAL '154 days', NOW() - INTERVAL '154 days'),
    (inv_02, 'FULL_PAYMENT', 450000,  'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=600&q=80', 'VERIFIED', 'Bank Nagari', 'Intan Permata Sari', NULL, u_admin, NOW() - INTERVAL '145 days', NOW() - INTERVAL '145 days'),
    -- Bulan ke-4 lalu
    (inv_03, 'FULL_PAYMENT', 2200000, 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=600&q=80', 'VERIFIED', 'Mandiri',     'Rizky Pratama Putra', NULL, u_admin, NOW() - INTERVAL '128 days', NOW() - INTERVAL '128 days'),
    (inv_04, 'DP',           500000,  'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=600&q=80', 'VERIFIED', 'BRI',         'Bagas Aditya Saputra', NULL, u_admin, NOW() - INTERVAL '116 days', NOW() - INTERVAL '116 days'),
    (inv_04, 'REMAINING',    1300000, 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=600&q=80', 'VERIFIED', 'BRI',         'Bagas Aditya Saputra', NULL, u_admin, NOW() - INTERVAL '109 days', NOW() - INTERVAL '109 days'),
    -- Bulan ke-3 lalu
    (inv_05, 'DP',           1500000, 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=600&q=80', 'VERIFIED', 'Bank Nagari', 'Siti Rahmah', NULL, u_admin, NOW() - INTERVAL '103 days', NOW() - INTERVAL '103 days'),
    (inv_05, 'REMAINING',    3500000, 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=600&q=80', 'VERIFIED', 'BCA',         'Siti Rahmah', NULL, u_admin, NOW() - INTERVAL '92 days',  NOW() - INTERVAL '92 days'),
    (inv_06, 'DP',           2500000, 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=600&q=80', 'VERIFIED', 'BCA',         'Nadia Putri Andini', NULL, u_admin, NOW() - INTERVAL '85 days',  NOW() - INTERVAL '85 days'),
    (inv_06, 'REMAINING',    5000000, 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=600&q=80', 'VERIFIED', 'BCA',         'Nadia Putri Andini', NULL, u_admin, NOW() - INTERVAL '75 days',  NOW() - INTERVAL '75 days'),
    -- Bulan ke-2 lalu
    (inv_07, 'FULL_PAYMENT', 650000,  'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=600&q=80', 'VERIFIED', 'Bank Nagari', 'Aura Khairunnisa', NULL, u_admin, NOW() - INTERVAL '66 days', NOW() - INTERVAL '66 days'),
    (inv_08, 'FULL_PAYMENT', 850000,  'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=600&q=80', 'VERIFIED', 'Bank Nagari', 'Siti Rahmah', NULL, u_admin, NOW() - INTERVAL '50 days', NOW() - INTERVAL '50 days'),
    (inv_09, 'DP',           1000000, 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=600&q=80', 'VERIFIED', 'Mandiri',     'Rizky Pratama Putra', NULL, u_admin, NOW() - INTERVAL '40 days', NOW() - INTERVAL '40 days'),
    (inv_09, 'REMAINING',    2200000, 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=600&q=80', 'VERIFIED', 'Mandiri',     'Rizky Pratama Putra', NULL, u_admin, NOW() - INTERVAL '32 days', NOW() - INTERVAL '32 days'),
    -- Bulan berjalan / baru-baru ini
    (inv_10, 'FULL_PAYMENT', 2200000, 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=600&q=80', 'VERIFIED', 'BCA',         'Farhan Hidayatullah', NULL, u_admin, NOW() - INTERVAL '24 days', NOW() - INTERVAL '24 days'),
    (inv_11, 'FULL_PAYMENT', 1400000, 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=600&q=80', 'VERIFIED', 'Bank Nagari', 'Intan Permata Sari', NULL, u_admin, NOW() - INTERVAL '14 days', NOW() - INTERVAL '14 days'),
    (inv_12, 'DP',           400000,  'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=600&q=80', 'VERIFIED', 'Bank Nagari', 'Melati Anggraini', NULL, u_admin, NOW() - INTERVAL '8 days',  NOW() - INTERVAL '8 days'),
    (inv_13, 'DP',           500000,  'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=600&q=80', 'VERIFIED', 'BCA',         'Siti Rahmah', NULL, u_admin, NOW() - INTERVAL '5 days',  NOW() - INTERVAL '5 days'),
    (inv_16, 'DP',           1500000, 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=600&q=80', 'VERIFIED', 'Bank Nagari', 'Aura Khairunnisa', NULL, u_admin, NOW() - INTERVAL '3 days',  NOW() - INTERVAL '3 days'),
    -- Antrean Pending Verifikasi & Ditolak (Untuk Demo Admin Verifikasi!)
    (inv_14, 'DP',           200000,  'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=600&q=80', 'PENDING_VERIFICATION', 'BRI', 'Bagas Aditya Saputra', NULL, NULL, NULL, NOW() - INTERVAL '10 hours'),
    (inv_17, 'DP',           750000,  'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=600&q=80', 'PENDING_VERIFICATION', 'BCA', 'Farhan Hidayatullah', NULL, NULL, NULL, NOW() - INTERVAL '4 hours'),
    (inv_14, 'DP',           200000,  'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=600&q=80', 'REJECTED', 'BRI', 'Bagas Aditya Saputra', 'Foto struk terpotong dan nominal transfer tidak terlihat jelas.', u_admin, NOW() - INTERVAL '1 day', NOW() - INTERVAL '1 day');

    -- --------------------------------------------------------------------------
    -- 3F. 16 PENUGASAN KRU FOTOGRAFER
    -- --------------------------------------------------------------------------
    INSERT INTO crew_assignments (booking_id, crew_name, role_title, contact_number) VALUES
    (b_01, 'Fajar Pratama',     'Lead Photographer',  '081277001122'),
    (b_01, 'Rian Saputra',      'Lighting Assistant', '081377002233'),
    (b_03, 'Dimas Kurniawan',   'Lead Photographer',  '081266112233'),
    (b_04, 'Fajar Pratama',     'Lead Photographer',  '081277001122'),
    (b_05, 'Fajar Pratama',     'Lead Photographer',  '081277001122'),
    (b_05, 'Yogi Ramadhan',     'Second Photographer','085263004455'),
    (b_05, 'Taufik Hidayat',    'Videographer',       '081268990011'),
    (b_06, 'Fajar Pratama',     'Lead Photographer',  '081277001122'),
    (b_06, 'Taufik Hidayat',    'Videographer & Drone','081268990011'),
    (b_08, 'Yogi Ramadhan',     'Lead Photographer',  '085263004455'),
    (b_09, 'Fajar Pratama',     'Lead Photographer',  '081277001122'),
    (b_09, 'Taufik Hidayat',    'Videographer',       '081268990011'),
    (b_10, 'Dimas Kurniawan',   'Lead Photographer',  '081266112233'),
    (b_12, 'Yogi Ramadhan',     'Lead Photographer',  '085263004455'),
    (b_13, 'Fajar Pratama',     'Lead Photographer',  '081277001122'),
    (b_16, 'Fajar Pratama',     'Lead Photographer',  '081277001122');

    -- --------------------------------------------------------------------------
    -- 3G. 6 PRIVATE GALLERIES (TERMASUK 3 GALERI UTAMA DEMO SIDANG)
    -- --------------------------------------------------------------------------
    INSERT INTO galleries (id, booking_id, title, access_slug, access_pin_hash, max_selection_quota, status, published_at, expires_at) VALUES
    (gal_1, b_05, 'The Wedding of Siti & Fajar',        'wedding-siti-fajar',   '123456', 25, 'PUBLISHED',          NOW() - INTERVAL '30 days', NOW() + INTERVAL '60 days'),
    (gal_2, b_13, 'Prewedding Sunset Siti — Taplau',    'prewed-siti-padang',   '654321', 20, 'PUBLISHED',          NOW() - INTERVAL '2 days',  NOW() + INTERVAL '60 days'),
    (gal_3, b_08, 'Wisuda Siti Rahmah — UNAND Padang',  'wisuda-rahmah-unand',  '112233', 10, 'PROOFING_SUBMITTED', NOW() - INTERVAL '40 days', NOW() + INTERVAL '30 days'),
    (gal_4, b_06, 'Baralek Gadang Nadia & Rizky',       'minang-nadia-rizky',   '778899', 40, 'PUBLISHED',          NOW() - INTERVAL '60 days', NOW() + INTERVAL '45 days'),
    (gal_5, b_11, 'Studio Editorial Intan Permata',     'portrait-intan-padang','246810', 15, 'CLOSED',             NOW() - INTERVAL '8 days',  NOW() + INTERVAL '30 days'),
    (gal_6, b_10, 'Corporate Event Raker Padang',       'corp-semen-padang',    '135790', 30, 'DRAFT',              NULL,                       NOW() + INTERVAL '90 days');

    -- --------------------------------------------------------------------------
    -- 3H. 34 MEDIA ASSETS (FOTO GALERI BER-WATERMARK)
    -- --------------------------------------------------------------------------
    INSERT INTO media_assets (id, gallery_id, file_name, original_url, watermark_url, thumbnail_url, file_size_bytes, width, height, sort_order) VALUES
    -- Galeri 1: The Wedding of Siti & Fajar (12 Foto)
    (m_101, gal_1, 'SITI-FAJAR-001.jpg', 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=600&q=75', 4250120, 1200, 1600, 1),
    (m_102, gal_1, 'SITI-FAJAR-002.jpg', 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=600&q=75', 3890400, 1600, 1067, 2),
    (m_103, gal_1, 'SITI-FAJAR-003.jpg', 'https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&w=600&q=75', 4110200, 1200, 1500, 3),
    (m_104, gal_1, 'SITI-FAJAR-004.jpg', 'https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=600&q=75', 3750800, 1600, 1067, 4),
    (m_105, gal_1, 'SITI-FAJAR-005.jpg', 'https://images.unsplash.com/photo-1522673607200-164d1b6ce486?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1522673607200-164d1b6ce486?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1522673607200-164d1b6ce486?auto=format&fit=crop&w=600&q=75', 4520100, 1200, 1600, 5),
    (m_106, gal_1, 'SITI-FAJAR-006.jpg', 'https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?auto=format&fit=crop&w=600&q=75', 3920500, 1600, 1067, 6),
    (m_107, gal_1, 'SITI-FAJAR-007.jpg', 'https://images.unsplash.com/photo-1532712938310-34cb3982ef74?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1532712938310-34cb3982ef74?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1532712938310-34cb3982ef74?auto=format&fit=crop&w=600&q=75', 4180000, 1200, 1600, 7),
    (m_108, gal_1, 'SITI-FAJAR-008.jpg', 'https://images.unsplash.com/photo-1507504031003-b417219a0fde?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1507504031003-b417219a0fde?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1507504031003-b417219a0fde?auto=format&fit=crop&w=600&q=75', 3620100, 1600, 1067, 8),
    (m_109, gal_1, 'SITI-FAJAR-009.jpg', 'https://images.unsplash.com/photo-1515934751635-c81c6bc9a2d8?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1515934751635-c81c6bc9a2d8?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1515934751635-c81c6bc9a2d8?auto=format&fit=crop&w=600&q=75', 4410900, 1200, 1600, 9),
    (m_110, gal_1, 'SITI-FAJAR-010.jpg', 'https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=600&q=75', 3990300, 1600, 1067, 10),
    (gen_random_uuid(), gal_1, 'SITI-FAJAR-011.jpg', 'https://images.unsplash.com/photo-1529636798458-92182e662485?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1529636798458-92182e662485?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1529636798458-92182e662485?auto=format&fit=crop&w=600&q=75', 4020000, 1200, 1500, 11),
    (gen_random_uuid(), gal_1, 'SITI-FAJAR-012.jpg', 'https://images.unsplash.com/photo-1537633552985-df8429e8048b?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1537633552985-df8429e8048b?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1537633552985-df8429e8048b?auto=format&fit=crop&w=600&q=75', 4310000, 1600, 1067, 12),

    -- Galeri 2: Prewedding Sunset Siti (6 Foto)
    (m_201, gal_2, 'PREWED-TAPLAU-001.jpg', 'https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=600&q=75', 3600000, 1200, 1600, 1),
    (m_202, gal_2, 'PREWED-TAPLAU-002.jpg', 'https://images.unsplash.com/photo-1529636798458-92182e662485?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1529636798458-92182e662485?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1529636798458-92182e662485?auto=format&fit=crop&w=600&q=75', 3450000, 1600, 1067, 2),
    (m_203, gal_2, 'PREWED-TAPLAU-003.jpg', 'https://images.unsplash.com/photo-1515934751635-c81c6bc9a2d8?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1515934751635-c81c6bc9a2d8?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1515934751635-c81c6bc9a2d8?auto=format&fit=crop&w=600&q=75', 3850000, 1200, 1600, 3),
    (gen_random_uuid(), gal_2, 'PREWED-TAPLAU-004.jpg', 'https://images.unsplash.com/photo-1522673607200-164d1b6ce486?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1522673607200-164d1b6ce486?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1522673607200-164d1b6ce486?auto=format&fit=crop&w=600&q=75', 3710000, 1600, 1067, 4),
    (gen_random_uuid(), gal_2, 'PREWED-TAPLAU-005.jpg', 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=600&q=75', 3510000, 1200, 1600, 5),
    (gen_random_uuid(), gal_2, 'PREWED-TAPLAU-006.jpg', 'https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?auto=format&fit=crop&w=600&q=75', 3690000, 1600, 1067, 6),

    -- Galeri 3: Wisuda Siti Rahmah UNAND (6 Foto)
    (m_301, gal_3, 'WISUDA-UNAND-001.jpg', 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=600&q=75', 2900000, 1600, 1067, 1),
    (m_302, gal_3, 'WISUDA-UNAND-002.jpg', 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=600&q=75', 3100000, 1200, 1600, 2),
    (m_303, gal_3, 'WISUDA-UNAND-003.jpg', 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=600&q=75', 2840000, 1600, 1067, 3),
    (m_304, gal_3, 'WISUDA-UNAND-004.jpg', 'https://images.unsplash.com/photo-1517486808906-6ca8b3f04846?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1517486808906-6ca8b3f04846?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1517486808906-6ca8b3f04846?auto=format&fit=crop&w=600&q=75', 2980000, 1200, 1600, 4),
    (gen_random_uuid(), gal_3, 'WISUDA-UNAND-005.jpg', 'https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=600&q=75', 3010000, 1600, 1067, 5),
    (gen_random_uuid(), gal_3, 'WISUDA-UNAND-006.jpg', 'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=600&q=75', 2780000, 1200, 1600, 6),

    -- Galeri 4: Baralek Gadang Nadia & Rizky (6 Foto)
    (gen_random_uuid(), gal_4, 'MINANG-NADIA-001.jpg', 'https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=600&q=75', 4500000, 1600, 1067, 1),
    (gen_random_uuid(), gal_4, 'MINANG-NADIA-002.jpg', 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=600&q=75', 4200000, 1200, 1600, 2),
    (gen_random_uuid(), gal_4, 'MINANG-NADIA-003.jpg', 'https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&w=600&q=75', 4100000, 1200, 1500, 3),
    (gen_random_uuid(), gal_4, 'MINANG-NADIA-004.jpg', 'https://images.unsplash.com/photo-1507504031003-b417219a0fde?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1507504031003-b417219a0fde?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1507504031003-b417219a0fde?auto=format&fit=crop&w=600&q=75', 3980000, 1600, 1067, 4),
    (gen_random_uuid(), gal_4, 'MINANG-NADIA-005.jpg', 'https://images.unsplash.com/photo-1532712938310-34cb3982ef74?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1532712938310-34cb3982ef74?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1532712938310-34cb3982ef74?auto=format&fit=crop&w=600&q=75', 4350000, 1200, 1600, 5),
    (gen_random_uuid(), gal_4, 'MINANG-NADIA-006.jpg', 'https://images.unsplash.com/photo-1537633552985-df8429e8048b?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1537633552985-df8429e8048b?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1537633552985-df8429e8048b?auto=format&fit=crop&w=600&q=75', 4150000, 1600, 1067, 6),

    -- Galeri 5: Studio Editorial Intan Permata (4 Foto)
    (gen_random_uuid(), gal_5, 'INTAN-STUDIO-001.jpg', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=600&q=75', 2600000, 1200, 1600, 1),
    (gen_random_uuid(), gal_5, 'INTAN-STUDIO-002.jpg', 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=600&q=75', 2450000, 1200, 1600, 2),
    (gen_random_uuid(), gal_5, 'INTAN-STUDIO-003.jpg', 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=600&q=75', 2710000, 1200, 1600, 3),
    (gen_random_uuid(), gal_5, 'INTAN-STUDIO-004.jpg', 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=1200&q=85', 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=600&q=75', 2520000, 1200, 1600, 4);

    -- --------------------------------------------------------------------------
    -- 3I. PROOFING SELECTIONS & CATATAN RETOUCH (11 ITEM)
    -- --------------------------------------------------------------------------
    INSERT INTO proofing_selections (gallery_id, media_asset_id, customer_notes) VALUES
    (gal_1, m_101, 'Cetak besar untuk cover album kolase 20x30 ya Kak'),
    (gal_1, m_102, 'Tolong cerahkan sedikit area background pelaminan'),
    (gal_1, m_104, 'Pertahankan tone hangat seperti preset ini'),
    (gal_1, m_105, 'Samarkan sedikit kerutan pada jas pengantin pria'),
    (gal_1, m_107, NULL),
    (gal_2, m_201, 'Hapus bayangan orang di ujung kiri pantai'),
    (gal_2, m_202, 'Tambahkan efek sunset warm golden hour'),
    (gal_3, m_301, 'Foto utama untuk frame 10R keluarga'),
    (gal_3, m_302, 'Rapikan sedikit bagian kerah toga sebelah kanan'),
    (gal_3, m_303, NULL),
    (gal_3, m_304, 'Tone cerah natural untuk cetak 4R');

    -- --------------------------------------------------------------------------
    -- 3J. MASTER DOWNLOADS (TOKEN AKTIF 48 JAM & TOKEN KEDALUWARSA)
    -- --------------------------------------------------------------------------
    INSERT INTO master_downloads (gallery_id, download_token, zip_file_url, expires_at, download_count, max_downloads, last_downloaded_at) VALUES
    (gal_1, 'ZIP-DEMO-SITI-FAJAR-2026', '/api/download/master/ZIP-DEMO-SITI-FAJAR-2026', NOW() + INTERVAL '48 hours', 1, 5, NOW() - INTERVAL '2 hours'),
    (gal_3, 'ZIP-DEMO-WISUDA-RAHMAD',   '/api/download/master/ZIP-DEMO-WISUDA-RAHMAD',   NOW() + INTERVAL '48 hours', 0, 5, NULL),
    (gal_4, 'ZIP-MINANG-NADIA-ACTIVE',  '/api/download/master/ZIP-MINANG-NADIA-ACTIVE',  NOW() + INTERVAL '36 hours', 2, 5, NOW() - INTERVAL '1 day'),
    (gal_5, 'ZIP-INTAN-EXPIRED-SAMPLE', '/api/download/master/ZIP-INTAN-EXPIRED-SAMPLE', NOW() - INTERVAL '12 hours', 3, 5, NOW() - INTERVAL '3 days');

END $$;
