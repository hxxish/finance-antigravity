-- Link imported calculator trips to their source record for duplicate prevention.
ALTER TABLE trips ADD COLUMN source_external_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_trips_external_source
ON trips(user_id, workspace_mode, source_external_id)
WHERE source_external_id IS NOT NULL AND is_deleted = 0;
