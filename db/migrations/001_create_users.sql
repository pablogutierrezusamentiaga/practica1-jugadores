-- 001: tabla de usuarios (autenticación y roles)
CREATE TABLE users (
  id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT         NOT NULL,
  role          VARCHAR(10)  NOT NULL DEFAULT 'user',
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
  CONSTRAINT users_role_check  CHECK (role IN ('user', 'admin')),
  CONSTRAINT users_email_lower CHECK (email = lower(email))
);
