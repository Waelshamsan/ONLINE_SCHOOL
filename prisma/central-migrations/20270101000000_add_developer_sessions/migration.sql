CREATE TABLE IF NOT EXISTS developer_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  developer_id uuid NOT NULL REFERENCES developers(id) ON DELETE CASCADE,
  refresh_token_hash varchar(255) NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  revoked_reason varchar(100),
  ip_address inet,
  user_agent text,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_developer_sessions_developer
  ON developer_sessions (developer_id);

CREATE INDEX IF NOT EXISTS idx_developer_sessions_revoked
  ON developer_sessions (revoked_at)
  WHERE revoked_at IS NULL;
