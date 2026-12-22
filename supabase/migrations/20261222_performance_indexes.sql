-- Performance indexes for hot path queries.
-- Safe to run repeatedly (IF NOT EXISTS). Apply manually in Supabase SQL editor
-- or via Supabase CLI; this repository does not auto-run migrations.

-- Client dashboard / booking history: bookings filtered by customer_id.
CREATE INDEX IF NOT EXISTS idx_bookings_customer ON bookings(customer_id);

-- Admin gallery unassigned list & analytics status filters.
CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(status);

-- Admin analytics joins bookings -> packages and package deletion checks.
CREATE INDEX IF NOT EXISTS idx_bookings_package ON bookings(package_id);

-- Payment verification list: payments filtered by invoice and ordered by created_at.
CREATE INDEX IF NOT EXISTS idx_payments_invoice ON payments(invoice_id);
CREATE INDEX IF NOT EXISTS idx_payments_created_at ON payments(created_at DESC);

-- Admin analytics filters on payment_status.
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(payment_status);

-- Crew assignments embedded per booking in verification & invoice views.
CREATE INDEX IF NOT EXISTS idx_crew_booking ON crew_assignments(booking_id);

-- Gallery media ordering.
CREATE INDEX IF NOT EXISTS idx_media_gallery_sort ON media_assets(gallery_id, sort_order);
