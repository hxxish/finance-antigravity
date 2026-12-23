-- Add account purpose/role and optional linked_account_id on reserves and savings_goals

ALTER TABLE accounts ADD COLUMN purpose TEXT;
ALTER TABLE reserves ADD COLUMN linked_account_id TEXT REFERENCES accounts(id) ON DELETE SET NULL;
ALTER TABLE savings_goals ADD COLUMN linked_account_id TEXT REFERENCES accounts(id) ON DELETE SET NULL;
