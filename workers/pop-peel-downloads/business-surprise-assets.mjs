// Immutable campaign allowlist; no arbitrary R2 keys accepted.
// Inventory verified in Neon migration ledger 2026-11-30; live check required.
export const campaign = 'business-surprise-202612';
export const assets = Object.freeze([
  {
    "id": "avatar-founder-laptop",
    "key": "originals/catalog/avatar-founder-laptop.png",
    "bytes": 1041815,
    "sha256": "8768531c58d6a0074cec843a7284639e6ef9915b57bdd70922c16e8e22018242"
  },
  {
    "id": "business-leaders-boutique-owner",
    "key": "originals/catalog/business-leaders-boutique-owner.png",
    "bytes": 1824941,
    "sha256": "df8da47d52004125eae0cef74e17d318cf5b615dec86e965d5e675785e4fa73d"
  },
  {
    "id": "business-leaders-business-coach",
    "key": "originals/catalog/business-leaders-business-coach.png",
    "bytes": 1430948,
    "sha256": "6023690a561c4926b526a7091e47389a49729a7b1b551f576c61871993099f81"
  },
  {
    "id": "business-leaders-coffee-shop-owner",
    "key": "originals/catalog/business-leaders-coffee-shop-owner.png",
    "bytes": 1528920,
    "sha256": "04573535d6516365343507eb0d6d57640bfd337d3b4df6d6fa644fb0f3483e07"
  },
  {
    "id": "business-leaders-ecommerce-owner",
    "key": "originals/catalog/business-leaders-ecommerce-owner.png",
    "bytes": 1588086,
    "sha256": "2226ca0657ad39af6ac57f5f4e3e21d5a9674735f26eb13cbb998851f8bf0014"
  },
  {
    "id": "business-leaders-event-company-founder",
    "key": "originals/catalog/business-leaders-event-company-founder.png",
    "bytes": 1349207,
    "sha256": "ea66fc3a778456b5aa0759dd12c42365ca531ece3677fee1c968d947d88e57f5"
  },
  {
    "id": "business-leaders-podcast-founder",
    "key": "originals/catalog/business-leaders-podcast-founder.png",
    "bytes": 1577683,
    "sha256": "bfb835e7e100aab4a1d89aa5adeea8418674c0f9cd9bbd94731d8a4c22838581"
  },
  {
    "id": "business-leaders-salon-owner",
    "key": "originals/catalog/business-leaders-salon-owner.png",
    "bytes": 1410048,
    "sha256": "672437c5162d81c6d9c95038b724e7b73d596f0f1bc9168e4b81bba5cf2d6196"
  },
  {
    "id": "business-leaders-studio-photographer-owner",
    "key": "originals/catalog/business-leaders-studio-photographer-owner.png",
    "bytes": 1462427,
    "sha256": "7d043d9174510545a08d39fc37fb157ef75d2d9de51fdec87c88567b3e8592a9"
  },
  {
    "id": "business-leaders-young-founder-coffee-laptop",
    "key": "originals/catalog/business-leaders-young-founder-coffee-laptop.png",
    "bytes": 1663506,
    "sha256": "01b6b98f5b29345d922131fd66b465abb7df75893a0245ba0282c54c335b733a"
  }
].map(Object.freeze));
export async function verifyAssets(bucket) {
 if (!bucket || assets.length !== 10) throw new Error('campaign_unavailable');
 for (const a of assets) {
  const obj = await bucket.get(a.key);
  if (!obj || obj.size !== a.bytes) { await obj?.body?.cancel(); throw new Error('campaign_unavailable'); }
  const bytes = await obj.arrayBuffer();
  const sig = new Uint8Array(bytes,0,8);
  if (bytes.byteLength !== a.bytes || sig.join(',') !== '137,80,78,71,13,10,26,10') throw new Error('campaign_unavailable');
  const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)), x=>x.toString(16).padStart(2,'0')).join('');
  if (digest !== a.sha256) throw new Error('campaign_unavailable');
 }
 return true;
}
