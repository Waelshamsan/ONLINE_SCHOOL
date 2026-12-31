export interface TenantContext {
  school_id: string;
  db_name: string;
}

declare global {
  namespace Express {
    interface Request {
      tenant?: TenantContext;
    }
  }
}
