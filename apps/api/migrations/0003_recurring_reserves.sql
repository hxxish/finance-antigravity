ALTER TABLE reserves ADD COLUMN is_recurring INTEGER NOT NULL DEFAULT 0;
ALTER TABLE reserves ADD COLUMN recurrence_frequency TEXT CHECK (recurrence_frequency IN ('weekly', 'monthly', 'yearly'));
ALTER TABLE reserves ADD COLUMN next_due_at TEXT;
ALTER TABLE reserves ADD COLUMN show_on_calendar INTEGER NOT NULL DEFAULT 0;
