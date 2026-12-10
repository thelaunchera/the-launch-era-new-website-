import { stat, copyFile, cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
const root = process.cwd();
const gameSource = resolve(root, "public/play/sticker-studio-challenge/index.html");
const routesSource = resolve(root, "public/_routes.json");
const [gameHtml, routesJson] = await Promise.all([readFile(gameSource), readFile(routesSource)]);
if (!gameHtml.includes("<title>The Sticker Quest")) throw new Error("The standalone game source does not contain the expected Sticker Quest title.");
const outputRoots = [resolve(root, "dist"), resolve(root, "dist/client"), resolve(root, ".output/public")];
const staticAppAssets = [
  { source: resolve(root, "public/pop-peel-studio"), target: "pop-peel-studio" },
  { source: resolve(root, "public/shared"), target: "shared" },
  { source: resolve(root, "public/email-preferences"), target: "email-preferences" },
  { source: resolve(root, "public/command-center/vendor/supabase-js-v2.57.0.umd.js"), target: "command-center/vendor/supabase-js-v2.57.0.umd.js" },
];
for (const outputRoot of outputRoots) {
  // The retired coaching URL is kept in source until dependencies are fully retired, but never shipped.
  await rm(resolve(outputRoot, "apps/self-love-gym-coaching"), { recursive: true, force: true });
  for (const asset of staticAppAssets) {
    const target = resolve(outputRoot, asset.target);
    await mkdir(dirname(target), { recursive: true });
    if (asset.target === "shared" && !(await stat(asset.source).catch(error => { if (error.code === "ENOENT") return null; throw error; }))) continue;
    await cp(asset.source, target, { recursive: true, force: true });
  }
  await rm(resolve(outputRoot, "shared/slg-free-app-auth.js"), { force: true });
  // Replace only the legacy entry point; retain compatibility assets until live QA.
  await mkdir(resolve(outputRoot, "eating"), { recursive: true });
  await writeFile(resolve(outputRoot, "eating/index.html"), "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"referrer\" content=\"no-referrer\"><meta name=\"robots\" content=\"noindex,follow\"><link rel=\"canonical\" href=\"https://gym.thelaunchera.com/eating/\"><script>location.replace(\"https://gym.thelaunchera.com/eating/\"+location.search+location.hash)</script></head><body><a rel=\"noreferrer\" href=\"https://gym.thelaunchera.com/eating/\">Continue to Better Eating</a></body></html>");
  const gameTarget = resolve(outputRoot, "play/sticker-studio-challenge/index.html");
  const routesTarget = resolve(outputRoot, "_routes.json");
  await mkdir(dirname(gameTarget), { recursive: true });
  await mkdir(dirname(routesTarget), { recursive: true });
  await Promise.all([copyFile(gameSource, gameTarget), copyFile(routesSource, routesTarget)]);
  const [deployedHtml, deployedRoutes] = await Promise.all([readFile(gameTarget, "utf8"), readFile(routesTarget, "utf8")]);
  for (const relativePath of ["email-preferences/index.html","eating/index.html","command-center/vendor/supabase-js-v2.57.0.umd.js"]) await readFile(resolve(outputRoot, relativePath));
  if (!deployedHtml.includes("<title>The Sticker Quest")) throw new Error(`Sticker Quest HTML verification failed in ${outputRoot}.`);
  const routes = JSON.parse(deployedRoutes);
  if (!routes.exclude?.includes("/pop-peel-studio") || !routes.exclude?.includes("/pop-peel-studio/*")) throw new Error(`Private Studio static route exclusions missing in ${outputRoot}.`);
  const studioHtml = await readFile(resolve(outputRoot, "pop-peel-studio/index.html"), "utf8");
  if (!studioHtml.includes("<title>Pop &amp; Peel | Private Studio</title>") || !studioHtml.includes("id=\"loginform\"")) throw new Error(`Private Studio HTML verification failed in ${outputRoot}.`);
  if (!routes.exclude?.includes("/play/*")) throw new Error(`Cloudflare static route exclusion is missing in ${outputRoot}.`);
  const studio = await readFile(resolve(outputRoot, "pop-peel-studio/index.html"), "utf8");
  if (!studio.includes("PP_STUDIO_D1_PAGES_PREVIEW") || !routes.exclude?.includes("/pop-peel-studio") || !routes.exclude?.includes("/pop-peel-studio/*")) throw new Error(`Studio static route verification failed in ${outputRoot}`);
  await readFile(resolve(outputRoot, "pop-peel-studio/pp-studio-api.js"));
  console.log(`Verified shared compatibility assets and static game routes in ${outputRoot}`);
}