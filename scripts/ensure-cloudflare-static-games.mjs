import { copyFile, cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
const root = process.cwd();
const gameSource = resolve(root, "public/play/sticker-studio-challenge/index.html");
const routesSource = resolve(root, "public/_routes.json");
const [gameHtml, routesJson] = await Promise.all([readFile(gameSource), readFile(routesSource)]);
if (!gameHtml.includes("<title>The Sticker Quest")) throw new Error("The standalone game source does not contain the expected Sticker Quest title.");
const outputRoots = [resolve(root, "dist"), resolve(root, "dist/client"), resolve(root, ".output/public")];
const staticAppAssets = [
  { source: resolve(root, "public/shared"), target: "shared" },
  { source: resolve(root, "public/email-preferences"), target: "email-preferences" },
  { source: resolve(root, "public/eating"), target: "eating" },
  { source: resolve(root, "public/command-center/vendor/supabase-js-v2.57.0.umd.js"), target: "command-center/vendor/supabase-js-v2.57.0.umd.js" },
];
for (const outputRoot of outputRoots) {
  // The retired coaching URL is kept in source until dependencies are fully retired, but never shipped.
  await rm(resolve(outputRoot, "apps/self-love-gym-coaching"), { recursive: true, force: true });
  for (const asset of staticAppAssets) {
    const target = resolve(outputRoot, asset.target);
    await mkdir(dirname(target), { recursive: true });
    await cp(asset.source, target, { recursive: true, force: true });
  }
  const gameTarget = resolve(outputRoot, "play/sticker-studio-challenge/index.html");
  const routesTarget = resolve(outputRoot, "_routes.json");
  await mkdir(dirname(gameTarget), { recursive: true });
  await mkdir(dirname(routesTarget), { recursive: true });
  await Promise.all([copyFile(gameSource, gameTarget), copyFile(routesSource, routesTarget)]);
  const [deployedHtml, deployedRoutes] = await Promise.all([readFile(gameTarget, "utf8"), readFile(routesTarget, "utf8")]);
  for (const relativePath of ["shared/slg-free-app-auth.js","email-preferences/index.html","eating/index.html","command-center/vendor/supabase-js-v2.57.0.umd.js"]) await readFile(resolve(outputRoot, relativePath));
  if (!deployedHtml.includes("<title>The Sticker Quest")) throw new Error(`Sticker Quest HTML verification failed in ${outputRoot}.`);
  const routes = JSON.parse(deployedRoutes);
  if (!routes.exclude?.includes("/play/*")) throw new Error(`Cloudflare static route exclusion is missing in ${outputRoot}.`);
  console.log(`Verified shared compatibility assets and static game routes in ${outputRoot}`);
}
 // Wrangler follows Nitro's generated deployment configuration. Preserve every
 // generated setting and opt into preview deployments without changing production.
 const pointerPath = resolve(root, ".wrangler/deploy/config.json");
 let configPath;
 try {
   const pointer = JSON.parse(await readFile(pointerPath, "utf8"));
   if (typeof pointer.configPath !== "string") throw new Error("Invalid Wrangler deploy config pointer");
   configPath = resolve(dirname(pointerPath), pointer.configPath);
 } catch (error) {
   if (error.code !== "ENOENT") throw error;
   for (const candidate of [".output/server/wrangler.json", ".output/server/wrangler.jsonc", ".output/wrangler.json"]) {
     try { await readFile(resolve(root, candidate)); configPath = resolve(root, candidate); break; }
     catch (error) { if (error.code !== "ENOENT") throw error; }
   }
 }
 if (configPath) {
   const config = JSON.parse(await readFile(configPath, "utf8"));
   config.previews ??= {};
   await writeFile(configPath, JSON.stringify(config, null, 2) + "\n");
   console.log("Verified Wrangler previews configuration:", configPath);
 } else if (process.env.CF_PAGES || process.env.WORKERS_CI) {
   throw new Error("Cloudflare build did not generate a Wrangler configuration");
 }
