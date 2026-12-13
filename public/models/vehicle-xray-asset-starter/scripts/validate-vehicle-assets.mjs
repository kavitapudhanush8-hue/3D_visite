import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptDir, "..");
const manifestPath = path.join(projectRoot, "src", "assets", "vehicle-assets.json");
const publicDir = path.join(projectRoot, "public");
const MAX_BYTES = 50 * 1024 * 1024;

function fail(message) {
  console.error(`✖ ${message}`);
}

if (!fs.existsSync(manifestPath)) {
  fail("Manifest not found: src/assets/vehicle-assets.json");
  process.exit(1);
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
let errors = 0;
let ready = 0;

for (const vehicle of manifest.vehicles ?? []) {
  const paths = [
    ...(vehicle.exteriorModel ? [{ kind: "exterior", modelPath: vehicle.exteriorModel }] : []),
    ...(vehicle.assemblies ?? []).map((assembly) => ({
      kind: `assembly:${assembly.id}`,
      modelPath: assembly.modelPath,
    })),
  ];

  if (vehicle.assetStatus === "ready" && !vehicle.exteriorModel) {
    fail(`${vehicle.id}: status is "ready" but exteriorModel is empty.`);
    errors++;
  }

  for (const asset of paths) {
    if (!asset.modelPath.startsWith("/")) {
      fail(`${vehicle.id} ${asset.kind}: path must start with "/", got ${asset.modelPath}`);
      errors++;
      continue;
    }

    const relative = asset.modelPath.replace(/^\/+/, "");
    const absolute = path.resolve(publicDir, relative);
    if (!absolute.startsWith(publicDir + path.sep)) {
      fail(`${vehicle.id} ${asset.kind}: path escapes the public directory.`);
      errors++;
      continue;
    }
    if (!fs.existsSync(absolute)) {
      fail(`${vehicle.id} ${asset.kind}: file not found: public/${relative}`);
      errors++;
      continue;
    }

    const stat = fs.statSync(absolute);
    if (!stat.isFile()) {
      fail(`${vehicle.id} ${asset.kind}: path is not a file.`);
      errors++;
      continue;
    }
    if (!/\.(glb|gltf)$/i.test(absolute)) {
      fail(`${vehicle.id} ${asset.kind}: expected .glb or .gltf file.`);
      errors++;
      continue;
    }
    if (stat.size > MAX_BYTES) {
      fail(`${vehicle.id} ${asset.kind}: file exceeds 50 MB (${(stat.size / 1024 / 1024).toFixed(1)} MB).`);
      errors++;
      continue;
    }
    console.log(`✔ ${vehicle.id} ${asset.kind}: ${asset.modelPath}`);
    ready++;
  }

  if (vehicle.assetStatus === "missing" && paths.length === 0) {
    console.log(`○ ${vehicle.id}: no asset configured yet (expected).`);
  }
}

console.log(`\nValidation summary: ${ready} asset file(s) found, ${errors} error(s).`);
if (errors > 0) process.exit(1);
