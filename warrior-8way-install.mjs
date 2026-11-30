import {existsSync, readFileSync, writeFileSync} from "node:fs";

const indexPath = new URL("./index.html", import.meta.url);
const manifestPath = new URL("./src/cherrift_manifest.json", import.meta.url);
const modulePath = "src/cherrift_warrior_cherry.js";

try {
  if (!existsSync(indexPath) || !existsSync(manifestPath) || !existsSync(new URL(modulePath, import.meta.url))) {
    throw new Error("A ZIP-et a CHERRIFT gyökérmappájába bontsd ki, az index.html mellé.");
  }
  const index = readFileSync(indexPath, "utf8");
  const manifestText = readFileSync(manifestPath, "utf8");
  const manifest = JSON.parse(manifestText);
  if (!manifest.entrypoints || !/^[\w.-]+$/.test(manifest.buildId ?? "")) {
    throw new Error("A CHERRIFT buildazonosítója vagy belépési listája hiányzik.");
  }
  const lighting = /^([ \t]*)(<script\s+src=["'](?:\.\/)?src\/cherrift_lighting\.js(?:\?[^"']*)?["'][^>]*><\/script>)/m;
  if (!lighting.test(index)) throw new Error("A CHERRIFT világítási modulja nem található az index.html-ben.");
  const newline = index.includes("\r\n") ? "\r\n" : "\n";
  const nextIndex = index.includes(modulePath) ? index : index.replace(lighting, (_, indent, tag) =>
    `${indent}<script src="${modulePath}?v=${manifest.buildId}"></script>${newline}${indent}${tag}`);
  let outputManifest = manifestText;
  if (manifest.entrypoints.warriorCherry && manifest.entrypoints.warriorCherry !== modulePath) {
    throw new Error("A manifest már másik Warrior belépési pontot tartalmaz.");
  }
  if (!manifest.entrypoints.warriorCherry) {
    outputManifest = manifestText.replace(/("entrypoints"\s*:\s*\{)(\s*)/, (_, start, indent) =>
      `${start}${indent}"warriorCherry": "${modulePath}",${indent}`);
    if (JSON.parse(outputManifest).entrypoints.warriorCherry !== modulePath) throw new Error("A manifest frissítése sikertelen.");
  }
  if (outputManifest !== manifestText) writeFileSync(manifestPath, outputManifest);
  if (nextIndex !== index) writeFileSync(indexPath, nextIndex);
  console.log("Warrior Cherry nyolcirányú animációja telepítve. Frissítsd a játékot.");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
