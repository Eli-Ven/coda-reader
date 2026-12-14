import { build } from "esbuild";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
await rm("dist", { recursive: true, force: true });
await mkdir("dist");
for (const path of [
  "manifest.json",
  "LICENSE",
  "popup.html",
  "settings.html",
  "controls.css",
])
  await cp(path, "dist/" + path);
await build({
  entryPoints: ["src/content.js", "src/worker.js", "src/controls.js"],
  outdir: "dist",
  bundle: true,
  loader: { ".css": "text" },
  format: "iife",
  target: "chrome120",
  legalComments: "eof",
});
let notices = "";
for (const dep of [
  "dom-anchor-text-quote",
  "dom-anchor-text-position",
  "dom-seek",
  "markdown-it",
  "entities",
  "mdurl",
  "linkify-it",
  "uc.micro",
  "punycode.js",
  "diff-match-patch",
  "dom-node-iterator",
  "ancestors",
  "index-of",
]) {
  if (dep === "ancestors") {
    const p = JSON.parse(
      await readFile(`node_modules/${dep}/package.json`, "utf8"),
    );
    notices += `${dep} — ${JSON.stringify(p.author)} — ${p.license}\n`;
    continue;
  }
  for (const basename of [
    "LICENSE",
    "LICENSE.md",
    "LICENSE.txt",
    "LICENSE-MIT.txt",
    "COPYING",
  ]) {
    try {
      const s = await readFile(`node_modules/${dep}/${basename}`, "utf8");
      notices += `${dep}\n${s}\n`;
      break;
    } catch (e) {
      if (e.code !== "ENOENT") throw e;
    }
  }
}
await writeFile("dist/THIRD-PARTY-NOTICES.txt", notices);
