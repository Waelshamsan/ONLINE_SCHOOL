export interface TenantContext {
  school_id: string;
  db_name: string;
  db_url: string;
}

declare global {
  namespace Express {
    interface Request { tenant?: TenantContext; }
  }
}
