export interface WorkerBindings {
  DB: D1Database
  APP_ENV: string
  CORS_ORIGIN: string
  PROVISION_SECRET?: string
  PUBLIC_DEMO_WORKSPACE_ID?: string
}

export interface AppVariables {
  requestId: string
  workspaceId?: string
}
