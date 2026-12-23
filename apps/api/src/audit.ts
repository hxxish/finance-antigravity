import type { WorkspaceMode } from '@finance/engine';
import { generateId } from './auth';

export function buildAuditStatement(
  db: D1Database,
  params: {
    userId: string;
    workspaceMode: WorkspaceMode;
    entityType: string;
    entityId: string;
    action: 'create' | 'update' | 'delete' | 'restore' | 'reconcile';
    previous?: unknown;
    next?: unknown;
    reason?: string;
  }
): D1PreparedStatement {
  return db
    .prepare(
      `INSERT INTO audit_logs (id, user_id, workspace_mode, entity_type, entity_id, action, previous_json, next_json, reason)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      generateId(),
      params.userId,
      params.workspaceMode,
      params.entityType,
      params.entityId,
      params.action,
      params.previous !== undefined ? JSON.stringify(params.previous) : null,
      params.next !== undefined ? JSON.stringify(params.next) : null,
      params.reason ?? null
    );
}
