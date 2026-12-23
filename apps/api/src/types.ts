import type { WorkspaceMode } from '@finance/engine';

export interface Env {
  DB: D1Database;
  APP_ENV?: string;
  APP_ORIGIN?: string;
}

export interface AuthUser {
  id: string;
  username: string;
  email: string;
}

export interface AppVariables {
  user: AuthUser;
  workspaceMode: WorkspaceMode;
}
