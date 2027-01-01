ALTER TABLE omr_scans
  ADD COLUMN IF NOT EXISTS local_archive_ref text,
  ADD COLUMN IF NOT EXISTS scan_idempotency_key uuid,
  ADD COLUMN IF NOT EXISTS rejection_reason text;

CREATE UNIQUE INDEX IF NOT EXISTS omr_scans_idempotency_key
  ON omr_scans(scan_idempotency_key)
  WHERE scan_idempotency_key IS NOT NULL;

COMMENT ON COLUMN omr_scans.r2_webp_path IS 'Neon Object Storage key for OMR evidence';
COMMENT ON COLUMN omr_scans.local_archive_ref IS 'Permanent branch-PC grayscale WebP archive reference';
