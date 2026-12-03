const encoder = new TextEncoder();
const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");

type FreebieAsset = { public_id: string; title: string };

export async function freebieDownloads(project: string, assets: FreebieAsset[], secret: string) {
  if (secret.length < 32) throw new Error("freebie_signing_key_unavailable");
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), {name:"HMAC",hash:"SHA-256"}, false, ["sign"]);
  const expiresAt = Date.now()+600_000;
  return Promise.all(assets.map(async asset => {
    const payload = base64url(encoder.encode(JSON.stringify({id:asset.public_id,exp:expiresAt})));
    const signed = await crypto.subtle.sign("HMAC",key,encoder.encode(`freebie-r2:${payload}`));
    const url = new URL("/functions/v1/pop-peel-assets/freebie-download",project);
    url.searchParams.set("token",`${payload}.${base64url(new Uint8Array(signed))}`);
    return {id:asset.public_id,title:asset.title,url:url.href};
  }));
}
