import { build } from "esbuild";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
const staged = process.argv.includes("--staged");
const out = staged ? "build/store/extension" : "dist";
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
for (const path of [
  "manifest.json",
  "LICENSE",
  "popup.html",
  "settings.html",
  "controls.css",
  "icons",
  "_locales",
])
  await cp(path, `${out}/${path}`, { recursive: true });
await build({
  entryPoints: ["src/content.js", "src/worker.js", "src/controls.js"],
  outdir: out,
  bundle: true,
  loader: { ".css": "text" },
  format: "iife",
  target: "chrome120",
  legalComments: "eof",
});
let notices = "";
const sources = [];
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
  const p = JSON.parse(
    await readFile(`node_modules/${dep}/package.json`, "utf8"),
  );
  sources.push(`// ${dep} ${p.version} — https://www.npmjs.com/package/${dep}/v/${p.version}`);
  if (dep === "ancestors") {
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
await writeFile(`${out}/THIRD-PARTY-NOTICES.txt`, notices);
if (process.argv.includes("--userscript")) {
  const version = JSON.parse(await readFile("manifest.json", "utf8")).version;
  const meta = (await readFile("src/userscript/metadata.txt", "utf8"))
    .trimEnd()
    .replace("__VERSION__", version);
  const license = (await readFile("LICENSE", "utf8")) + "\n" + notices;
  await build({
    entryPoints: ["src/userscript/main.js"],
    outfile: "build/userscript/coda-reader.user.js",
    bundle: true,
    format: "iife",
    loader: { ".css": "text" },
    target: "chrome120",
    charset: "utf8",
    minify: false,
    banner: {
      js: [
        meta,
        "// ES modules and CommonJS dependencies bundled for offline use in the isolated DOM sandbox.",
        "// Source and build instructions: https://github.com/Eli-Ven/coda-reader/blob/main/CONTRIBUTING.md",
        ...sources,
        "// License notices follow the code.",
      ].join("\n"),
    },
    legalComments: "eof",
    footer: { js: `/*\n${license.replaceAll("*/", "* /")}*/` },
  });
}
