export interface TenantContext {
  school_id: string;
  db_name: string;
}

declare module 'express-serve-static-core' {
  interface Request {
    tenant?: TenantContext;
  }
}
