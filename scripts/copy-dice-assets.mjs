import { cpSync, existsSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

const candidates = [
  resolve("node_modules/@3d-dice/dice-box/dist/assets"),
  resolve("node_modules/@3d-dice/dice-box/src/assets"),
];

const source = candidates.find((p) => existsSync(p));
if (!source) {
  console.error("Could not locate @3d-dice/dice-box assets directory.");
  process.exit(1);
}

const target = resolve("public/assets/dice-box");
mkdirSync(target, { recursive: true });
cpSync(source, target, { recursive: true });
console.log(`Copied dice-box assets from ${source} -> ${target}`);
