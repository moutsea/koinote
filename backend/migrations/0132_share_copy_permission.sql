ALTER TABLE documents ADD COLUMN IF NOT EXISTS share_allow_copy boolean NOT NULL DEFAULT false;
