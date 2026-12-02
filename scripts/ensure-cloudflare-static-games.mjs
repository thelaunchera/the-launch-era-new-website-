import { copyFile, cp, mkdir, readFile, rm } from "node:fs/promises";
import { dirname, resolve } from "node:path";
const root = process.cwd();
const gameSource = resolve(root, "public/play/sticker-studio-challenge/index.html");
const routesSource = resolve(root, "public/_routes.json");
const coachDeskSource = resolve(root, "apps-source/self-love-gym/dist");
const [gameHtml, routesJson] = await Promise.all([readFile(gameSource), readFile(routesSource)]);
if (!gameHtml.includes("<title>The Sticker Quest")) throw new Error("The standalone game source does not contain the expected Sticker Quest title.");
await readFile(resolve(coachDeskSource, "index.html"));
const outputRoots = [resolve(root, "dist"), resolve(root, "dist/client")];
const staticAppAssets = [
  { source: coachDeskSource, target: "apps/self-love-gym" },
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
  for (const relativePath of ["apps/self-love-gym/index.html","apps/self-love-gym/manifest.json","shared/slg-free-app-auth.js","email-preferences/index.html","eating/index.html","command-center/vendor/supabase-js-v2.57.0.umd.js"]) await readFile(resolve(outputRoot, relativePath));
  if (!deployedHtml.includes("<title>The Sticker Quest")) throw new Error(`Sticker Quest HTML verification failed in ${outputRoot}.`);
  const routes = JSON.parse(deployedRoutes);
  if (!routes.exclude?.includes("/play/*")) throw new Error(`Cloudflare static route exclusion is missing in ${outputRoot}.`);
  console.log(`Verified canonical Coach Desk, shared apps and static game routes in ${outputRoot}`);
}