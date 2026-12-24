-- Add useful other-income sources to every existing workspace without duplicating categories.
INSERT INTO categories (id, user_id, workspace_mode, name, kind, is_essential, estimated_monthly_laari, is_system)
SELECT lower(hex(randomblob(16))), c.user_id, c.workspace_mode, v.name, 'income', 0, 0, 1
FROM (SELECT DISTINCT user_id, workspace_mode FROM categories) c
CROSS JOIN (
  SELECT 'Bonus / Reward' AS name
  UNION ALL SELECT 'Interest / Profit'
  UNION ALL SELECT 'Sale of Personal Item'
  UNION ALL SELECT 'Other'
) v
WHERE NOT EXISTS (
  SELECT 1 FROM categories existing
  WHERE existing.user_id = c.user_id
    AND existing.workspace_mode = c.workspace_mode
    AND existing.name = v.name
    AND existing.kind = 'income'
);
