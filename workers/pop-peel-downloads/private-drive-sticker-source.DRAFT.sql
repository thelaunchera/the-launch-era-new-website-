-- DRAFT ONLY. NOT a migration. Do not apply to production without owner-approved
-- private fixture, verified Google identity/folder and reviewed least privileges.
-- No values seeded or data modified by this draft; never run automatically.
BEGIN;

CREATE TABLE public.pp_private_drive_sticker_objects (
  logical_key text PRIMARY KEY CHECK (
    logical_key ~ '^(originals/catalog/[a-z0-9][a-z0-9_./-]{0,200}|originals/recovered-lab/[a-f0-9]{64})[.]png$'
    AND position('..' in logical_key) = 0
  ),
  drive_file_id text NOT NULL CHECK (drive_file_id ~ '^[A-Za-z0-9_-]{6,200}$'),
  drive_folder_id text NOT NULL CHECK (drive_folder_id ~ '^[A-Za-z0-9_-]{6,200}$'),
  drive_head_revision_id text NOT NULL CHECK (drive_head_revision_id ~ '^[A-Za-z0-9_-]{6,200}$'),
  sha256 text NOT NULL CHECK (sha256 ~ '^[a-f0-9]{64}$'),
  size_bytes bigint NOT NULL CHECK (size_bytes BETWEEN 33 AND 20971520),
  mime_type text NOT NULL CHECK (mime_type = 'image/png'),
  verified_at timestamptz NOT NULL,
  revoked_at timestamptz
);
-- No direct worker table access. Only approved owner process creates mappings
-- after verifying exact bytes against the existing immutable ledger.
ALTER TABLE public.pp_private_drive_sticker_objects ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.pp_private_drive_sticker_objects FROM PUBLIC, pp_worker;

CREATE FUNCTION public.pp_private_drive_sticker_source(
  p_token text, p_asset text, p_authorized_key text
) RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_key text;
  v_source jsonb;
BEGIN
  IF p_token IS NULL OR p_token !~ '^[A-Za-z0-9_-]{43}$' OR
     p_asset IS NULL OR p_asset !~ '^[a-z0-9][a-z0-9_-]{0,159}$' OR
     p_authorized_key IS NULL THEN
    RETURN NULL;
  END IF;
  -- No caller supplies a Drive ID or chooses a storage key independently.
  -- Reuse existing authorization in this same SQL transaction.
  v_key := public.pp_authorize_paid_r2_asset(p_token,p_asset);
  IF v_key IS NULL OR v_key <> p_authorized_key OR
     v_key !~ '^(originals/catalog/[a-z0-9][a-z0-9_./-]{0,200}|originals/recovered-lab/[a-f0-9]{64})[.]png$' OR
     position('..' in v_key) <> 0 THEN
    RETURN NULL;
  END IF;

  -- The Drive map cannot mint or replace the immutable integrity metadata.
  -- Both receipts must agree byte-for-byte; a duplicate or missing ledger
  -- row is not a valid mapping. Replacing the actual Drive blob is denied
  -- later by revision, folder and SHA checks in the storage adapter.
  SELECT pg_catalog.jsonb_build_object(
    'key', m.logical_key,
    'driveFileId', m.drive_file_id,
    'folderId', m.drive_folder_id,
    'revisionId', m.drive_head_revision_id,
    'bytes', l.source_bytes,
    'mime', l.mime_type,
    'sha256', l.sha256
  ) INTO STRICT v_source
  FROM public.pp_private_drive_sticker_objects AS m
  JOIN public.pop_peel_r2_objects AS l ON l.r2_key=m.logical_key
  WHERE m.logical_key=v_key AND m.revoked_at IS NULL AND m.verified_at IS NOT NULL
    AND l.bucket_id='pop-peel-originals' AND l.status='verified' AND l.verified_at IS NOT NULL
    AND l.sha256=m.sha256 AND l.source_bytes=m.size_bytes AND l.mime_type=m.mime_type;

  RETURN v_source;
EXCEPTION WHEN NO_DATA_FOUND OR TOO_MANY_ROWS THEN
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.pp_private_drive_sticker_source(text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_private_drive_sticker_source(text,text,text) TO pp_worker;

-- Before production review: check ownership (existing entitlement definer is
-- neondb_owner), role grants, transactional denial and owner fixture. Do not
-- grant any direct table reads/writes to browser/app user roles.
COMMIT;
