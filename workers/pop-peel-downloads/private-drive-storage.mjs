// Isolated, read-only Drive storage adapter; not mounted in production.
// Authorization is the caller's responsibility. Call only after existing buyer entitlement
// resolution and a server-side lookup of verified immutable storage metadata.
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const DRIVE_BASE = "https://www.googleapis.com/drive/v3/files/";
const SCOPE = "https://www.googleapis.com/auth/drive.readonly";
const MAX_BYTES = 20 * 1024 * 1024;
const GOOGLE_ID = /^[A-Za-z0-9_-]{6,200}$/;
const SHA256 = /^[a-f0-9]{64}$/;
const MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "application/pdf"]);
const enc = new TextEncoder();
const dec = new TextDecoder();

export class PrivateDriveUnavailable extends Error {
  constructor() {
    super("Private storage unavailable");
    this.name = "PrivateDriveUnavailable";
  }
}
const unavailable = () => new PrivateDriveUnavailable();
const safeId = value => typeof value === "string" && GOOGLE_ID.test(value);
const b64url = bytes => {
  let binary = "";
  for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
};
const jsonPart = value => b64url(enc.encode(JSON.stringify(value)));

function keyBytes(pem) {
  if (typeof pem !== "string" || !/^-----BEGIN PRIVATE KEY-----[\s\S]+-----END PRIVATE KEY-----\s*$/.test(pem)) throw unavailable();
  const encoded = pem.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g, "");
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) throw unavailable();
  return Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
}

function validateRecord(record, folders) {
  if (!record || typeof record !== "object" ||
      !safeId(record.driveFileId) || !safeId(record.folderId) || !folders.has(record.folderId) ||
      !safeId(record.revisionId) ||
      typeof record.key !== "string" || record.key.length > 1024 ||
      !/^[a-zA-Z0-9][a-zA-Z0-9_./-]+$/.test(record.key) || record.key.includes("..") ||
      !Number.isSafeInteger(record.bytes) || record.bytes < 8 || record.bytes > MAX_BYTES ||
      !MIME_TYPES.has(record.mime) || typeof record.sha256 !== "string" || !SHA256.test(record.sha256)) {
    throw unavailable();
  }
  return {key:record.key, driveFileId:record.driveFileId, folderId:record.folderId,
    revisionId:record.revisionId, bytes:record.bytes, mime:record.mime, sha256:record.sha256};
}

async function boundedBody(response, max, exact) {
  if (!response.ok || response.redirected || !response.body) {
    await response.body?.cancel();
    throw unavailable();
  }
  const length = response.headers.get("Content-Length");
  if (length !== null && (!/^\d+$/.test(length) || Number(length) > max || (exact !== undefined && Number(length) !== exact))) {
    await response.body.cancel();
    throw unavailable();
  }
  const out = new Uint8Array(max);
  const reader = response.body.getReader();
  let received = 0;
  try {
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      if (received + value.byteLength > max) {
        await reader.cancel();
        throw unavailable();
      }
      out.set(value, received);
      received += value.byteLength;
    }
  } finally { reader.releaseLock(); }
  if (exact !== undefined && received !== exact) throw unavailable();
  return out.subarray(0, received);
}
async function readJson(response) {
  return JSON.parse(dec.decode(await boundedBody(response, 32768)));
}

function matchesMagic(bytes, mime) {
  const starts = sequence => sequence.every((byte, index) => bytes[index] === byte);
  if (mime === "image/png") return bytes.length >= 33 && starts([137,80,78,71,13,10,26,10]);
  if (mime === "image/jpeg") return starts([255,216]) && bytes.at(-2) === 255 && bytes.at(-1) === 217;
  if (mime === "image/webp") return bytes.length >= 12 && starts([82,73,70,70]) && [87,69,66,80].every((v,i) => bytes[8+i] === v);
  if (mime === "application/pdf") return starts([37,80,68,70,45]);
  return false;
}
async function sha256(bytes, cryptoImpl) {
  return Array.from(new Uint8Array(await cryptoImpl.subtle.digest("SHA-256", bytes)), b => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Returns a storage-integrity reader, NOT an authentication/authorization handler.
 * Never construct its record directly from HTTP input. See PRIVATE-DRIVE-READ.md.
 * A dedicated reader can access only the explicitly allowed private delivery folders,
 * in addition to the service account's Google ACL. The runtime receives no write grant.
 */
export function createPrivateDriveReader({
  serviceAccountEmail, privateKeyPem, allowedFolderIds,
  fetchImpl = fetch, cryptoImpl = crypto, now = Date.now,
}) {
  if (typeof serviceAccountEmail !== "string" || !/^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.iam\.gserviceaccount\.com$/.test(serviceAccountEmail) ||
      !Array.isArray(allowedFolderIds) || allowedFolderIds.length === 0 || !allowedFolderIds.every(safeId)) {
    throw unavailable();
  }
  const folders = new Set(allowedFolderIds);
  let signingKey, cachedToken, pendingToken;
  const request = (url, init) => fetchImpl(url, {...init, redirect: "error", signal: AbortSignal.timeout(15000)});

  async function mintToken() {
    const issued = Math.floor(now() / 1000);
    const unsigned = jsonPart({alg:"RS256",typ:"JWT"}) + "." +
      jsonPart({iss:serviceAccountEmail,scope:SCOPE,aud:TOKEN_URL,iat:issued,exp:issued+300});
    signingKey ||= await cryptoImpl.subtle.importKey("pkcs8", keyBytes(privateKeyPem),
      {name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"}, false, ["sign"]);
    const signature = await cryptoImpl.subtle.sign("RSASSA-PKCS1-v1_5", signingKey, enc.encode(unsigned));
    const response = await request(TOKEN_URL, {method:"POST",
      headers:{"Content-Type":"application/x-www-form-urlencoded"},
      body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion:unsigned + "." + b64url(signature)})});
    const payload = await readJson(response);
    if (typeof payload.access_token !== "string" || !/^[A-Za-z0-9._~+/-]+=*$/.test(payload.access_token) ||
        payload.access_token.length > 8192 || String(payload.token_type).toLowerCase() !== "bearer" ||
        !Number.isSafeInteger(payload.expires_in) || payload.expires_in < 60 || payload.expires_in > 3600) throw unavailable();
    cachedToken = {value:payload.access_token, expires:now() + (payload.expires_in-45)*1000};
    return cachedToken.value;
  }
  async function token() {
    if (cachedToken && now() < cachedToken.expires) return cachedToken.value;
    if (!pendingToken) pendingToken = mintToken().finally(() => { pendingToken = undefined; });
    return pendingToken;
  }

  return async function readVerifiedDriveAsset(verifiedRecord) {
    try {
      const record = validateRecord(verifiedRecord, folders);
      const access = await token();
      const headers = {Authorization:"Bearer " + access, "Cache-Control":"no-store"};
      // No caller-selected host, redirects, query strings, Drive URLs, or OAuth tokens.
      const endpoint = DRIVE_BASE + encodeURIComponent(record.driveFileId);
      const fields = "id,mimeType,size,parents,trashed,headRevisionId,capabilities(canDownload)";
      const metadata = await readJson(await request(endpoint + "?" +
        new URLSearchParams({fields,supportsAllDrives:"true"}), {method:"GET",headers}));
      if (metadata.id !== record.driveFileId || metadata.trashed !== false ||
          metadata.headRevisionId !== record.revisionId || metadata.mimeType !== record.mime ||
          typeof metadata.size !== "string" || !/^\d+$/.test(metadata.size) || Number(metadata.size) !== record.bytes ||
          !Array.isArray(metadata.parents) || metadata.parents.length !== 1 || metadata.parents[0] !== record.folderId ||
          metadata.capabilities?.canDownload !== true) throw unavailable();
      // Each mapped file is a separate immutable blob with a pinned head revision.
      // Refuse changed content; recover older data via an owner-verified archived blob.
      const response = await request(endpoint + "?alt=media&supportsAllDrives=true", {method:"GET",headers});
      if (response.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== record.mime) {
        await response.body?.cancel(); throw unavailable();
      }
      const bytes = await boundedBody(response, record.bytes, record.bytes);
      if (!matchesMagic(bytes, record.mime) || await sha256(bytes, cryptoImpl) !== record.sha256) throw unavailable();
      return bytes;
    } catch { throw unavailable(); } // Never expose upstream payloads, secret/IDs or auth diagnostics to clients.
  };
}
