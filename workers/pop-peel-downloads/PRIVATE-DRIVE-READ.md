# Private Drive reader — unconnected draft

This module is **not imported by the production Worker**, changes no purchase policy,
adds no new build/runtime dependencies, and grants no Google permissions. Do not
merge or enable it as a replacement for R2 until the gates below pass.

## Credentials and cost

The Google Drive API Standard Tier has published usage limits and is available
without a Google Cloud Billing account or credit card. See
[Google's pricing and tiers](https://developers.google.com/workspace/guides/quota-pricing).
Do not enroll in a billed tier or upgrade the Workers plan. Check current usage
limits and existing account quota before promoting any real traffic. Existing
Drive storage capacity still applies.

1. Verify the owner-controlled Google Cloud project (no existing project or usable
   server-side Drive credentials were confirmed during the January 2027 audit).
   Enable only the Google Drive API in an authorized Standard Tier project.
2. Use a dedicated service account confined to Pop & Peel delivery. Follow
   [Google's service-account credentials documentation](https://developers.google.com/workspace/guides/create-credentials).
   Do not enable domain-wide delegation, impersonation, public sharing, or grant
   general Drive editor/owner privileges. Only grant Viewer access to the specific
   private delivery folders containing verified product bytes. Do not share a
   whole personal Drive, cross-brand folder, or customer workspace.
3. Store the account email and PKCS#8 private key as Worker-side secrets through
   the approved secret configuration process (never Git, frontend, URL, response,
   console log, or chat). Suggested names: `PP_DRIVE_SA_EMAIL` and
   `PP_DRIVE_SA_PRIVATE_KEY`; use `PP_DRIVE_ALLOWED_FOLDER_IDS` as a server-side
   allowlist of exact private folders. See
   [Cloudflare Workers secrets](https://developers.cloudflare.com/workers/configuration/secrets/).
   Prefer a supported workload identity federation path over a long-lived key if
   we can configure it securely with no cost; this reader currently uses the
   service-account key flow, with a 5-minute signed JWT and memory-only access token.
   Only the immutable buyer storage reader receives Drive read-only scope.
4. Never reuse the broad interactive Google Drive account/token or Make's OAuth
   token as a server credential. The legacy `pop-peel-drive-import` Supabase
   function accepts bytes from Make and writes to R2; it is not a buyer read adapter.

No credential was created here, no owner/customer file accessed, no folder
permissions changed, no provider calls made by tests.

## Exact immutable mapping to verify first

Propose a private Neon registry keyed by the existing immutable logical storage
key. **This draft contains no migration or production data changes.** For each
authorized logical key, the registry must carry the exact file ID, direct parent
folder ID from the server allowlist, pinned head revision ID, expected byte
length, MIME type, SHA-256, and verified state/time. Compare bytes against the
already verified `public.pop_peel_r2_objects` ledger (or pinned historical
artwork metadata); never create a new "verified" row merely from a Drive filename,
share URL, MIME metadata, or a client's input.

Use a separate private immutable binary file for each historic product version.
The reader rejects changes in a mapped file's head revision, size, folder,
download permission, MIME or digest; it does not request older revisions of a
mutable file. If an old version must be recovered, the owner must recover that
exact authorized blob and verify its SHA and byte count before creating a new
mapping. No direct redirect or URL to Google is allowed.

Audit evidence (production aggregate only, January 2027): 1,199 published,
sale-enabled stickers; 1,199 have verified immutable storage-ledger SHA/size,
707 have direct Drive references and 492 lack them. A reference is not evidence
that the actual bytes match. The legacy vintage card artwork table has 76 Drive
identifiers but 72 pinned historical version rows must be matched separately.
Originals, cards, planner and game ledgers are not evidence of Drive copies.
No completeness or actual Drive read has been certified. Unmapped items stay
unavailable until their exact bytes are recoverable from an authorized source.

## Integration boundary (later, separately reviewed)

This is a storage-only reader. It cannot authenticate buyers and must never be
called on a browser-supplied object, arbitrary Drive file ID, or public request.
In a future integration, construct `createPrivateDriveReader` with the
server-only credential and explicit folder allowlist, and call its result only
after the existing server-side entitlement and immutable mapping lookup:

- `commerce-routes.mjs` `paidLibrary`: validate the existing 43-character
  bearer and asset identifier; `workers/pop-peel-commerce-staging/neon-adapter.mjs`
  calls `public.pp_authorize_paid_r2_asset(token, asset)`. Use the resulting
  logical key to look up trusted immutable verified metadata and the private
  Drive registry. Preserve existing 401/403/404 authorization behavior.
- Historical and shared cards: use the existing
  `pp_card_order_artwork_resolve` / `pp_card_share_artwork_resolve` pinned
  version receipt before selecting the mapped blob.
- The signed `/download` path in `worker.mjs` must retain its existing HMAC
  verification, expected audience and expiry before mapping the signed key.
- For `private-planner-file.mjs`, `private-game-asset.mjs`,
  `private-quest-rewards.mjs`, and `planner-owned-stickers.mjs`, keep each
  current RPC/entitlement check, immutable metadata/mime/format checks, and
  isolation policy. This reader currently supports only PNG, JPEG, WEBP and
  PDF blobs; HTML/ZIP/other formats and buyer-generated media are intentionally
  excluded and need their own reviewed format-appropriate integrity checks.
- The reader takes
  `{key,driveFileId,folderId,revisionId,bytes,mime,sha256}` only from the verified
  internal mapping/receipt, and returns verified bytes (not a Drive URL).
  Stream/bounds/format/digest checks happen before any response is sent.
  Existing route code must keep private no-store, nosniff, content disposition,
  CORS and other security headers, and never return provider errors or IDs.
- Missing or rejected mapping/read must fail closed (unavailable/503), except
  a separately verified private R2 fallback may serve the same pinned bytes
  when R2 access is restored and SHA/size/MIME can be confirmed. Never fall
  back to a public preview, unverified Drive copy, another tenant, or stale
  historical card. Do not weaken existing readiness requirements.
- Do not route writes (studio upload, card stage/customization, planner
  personal photo/sticker, import, deletion) through this module. They are
  distinct storage migrations and require separate least-privilege design.
  Keep all current binding and checkout flags unchanged until that work and
  owner-approved end-to-end gates are complete. In particular do not bypass
  `liveCheckoutReady`, `PP_DELIVERY_R2_READY` or mixed delivery readiness.
  Existing R2-bound modules remain dependent on R2.

## Test and release gates

Run `node --test workers/pop-peel-downloads/private-drive-storage.test.mjs`
from repo root. Tests use only synthetic bytes, a temporary generated RSA key,
and injected mock responses (no production credential, account, or network).
They cover token scope and signature, cache, folder and pinned-revision checks,
exact bytes/mime/digest, malformed keys, redirects, missing/excess/truncated
data, auth/rate-limit/provider errors and fail-closed credential configuration.

Before any import or activation:
1. Owner approves the exact private folder and an owner-controlled synthetic
   fixture. Verify real server-side credentials on that fixture, not a real customer's
   purchase. Verify the service account cannot access any unapproved folder.
   Confirm the reader's bounded in-memory verification fits the current free
   Worker resource limits for the maximum supported blob.
2. Populate the proposed mapping only after byte-for-byte checksum/size
   comparison against the current immutable ledger; report coverage, missing
   files, changed generations and unsupported types. Do not fabricate missing
   metadata, archive a customer file, or delete R2 files.
3. Prove existing purchase and receipt authorization in a controlled fixture:
   absent, invalid, incorrect entitlement and wrong tenant inputs must not
   make a Drive call; positive owner-approved entitlement returns only the
   exact bytes. Check provider 403, 404, 429, 5xx, wrong size/hash/MIME and
   revoked folder access all fail closed. Ensure no credentials, IDs, external
   links, or public caching appear in any response/telemetry.
4. Run existing buyer-library, checkout, card, game, planner and release QA
   suites; verify alerting and production readiness with no real charge or
   email. Keep the current live readiness gate until independently certified
   delivery coverage, credentials and owner-authorized fixture have passed.

## Prepared sticker-only entitlement integration (still not mounted)

The draft now includes `private-drive-paid-sticker.mjs` as an isolated disabled-by-default GET handler for the existing /commerce/asset path. It imports the actual `createNeonAdapter` and calls `pp_authorize_paid_r2_asset` **before** looking up any storage metadata or making any Drive call. The proposed `private-drive-sticker-source.DRAFT.sql` rechecks that same entitlement in the mapping RPC and returns only a mapped logical key joined to the existing verified ledger on SHA/size/MIME. It limits the worker role to execution, not direct registry reads. It is a review artifact, not an auto-applied migration; SQL has not been executed or certified on production. No database, Worker, checkout, or buyer page changes are part of this draft.

Run both synthetic suites:

`node --test workers/pop-peel-downloads/private-drive-storage.test.mjs workers/pop-peel-downloads/private-drive-paid-sticker.test.mjs`

The added fixture exercises the real existing authorization adapter plus the new storage reader through a mocked paid entitlement + mapping query and synthetic OAuth/Drive responses; unrelated owner, missing entitlement, wrong origin, invalid token, untrusted input, missing/invalid map, and provider failure paths fail closed with zero inappropriate upstream access. It is not a real Google/Neon entitlement or buyer delivery test. Five additional tests passed locally.

Google Cloud project and IAM service-account console pages were inaccessible before sign-in (HTTP 403) on retry. No GCP command-line tool is installed in the available environment, and no linked credential was verified. An authorized owner-controlled Google Cloud environment is required to complete credential setup, share only the designated private delivery folder as Viewer, and validate the real synthetic fixture. Do not send raw keys to chat, upload them to public Drive, or upgrade billing to resolve this access blocker. Do not enable or mount this handler before independent owner-approved fixture and release QA; this does not alter sale availability.
