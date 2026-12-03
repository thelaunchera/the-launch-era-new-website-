const encoder = new TextEncoder();
const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");

export async function freebieDownloadUrl(project: string, publicId: string) {
  const secret = Deno.env.get("POP_PEEL_ACCESS_SECRET") || "";
  if (secret.length < 32) throw new Error("access_secret_missing");
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), {name:"HMAC",hash:"SHA-256"}, false, ["sign"]);
  const payload = base64url(encoder.encode(JSON.stringify({id:publicId,exp:Date.now()+600_000})));
  const signature = base64url(new Uint8Array(await crypto.subtle.sign("HMAC",key,encoder.encode(`freebie:${payload}`))));
  const url = new URL("/functions/v1/pop-peel-assets/freebie-download",project);
  url.searchParams.set("token",`${payload}.${signature}`);
  return url.href;
}
