// build SoundSnip and make it available in Premiere Pro.
//   npm run setup             build, allow unsigned panels, link into Premiere
//   npm run doctor            report what is and isn't in place (changes nothing)
//   npm run uninstall-panel   remove the link (settings are kept)
import { execFileSync, execSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ID = "com.soundsnip.panel";
const CSXS = "CSXS.12"; // Premiere 2026 and 2027 use CEP 12
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const built = path.join(root, "dist", "cep");
const win = process.platform === "win32";
const mac = process.platform === "darwin";

const appData = win
  ? path.join(os.homedir(), "AppData", "Roaming")
  : path.join(os.homedir(), "Library", "Application Support");
const link = path.join(appData, "Adobe", "CEP", "extensions", ID);

const ok = (s) => console.log(`  ok    ${s}`);
const bad = (s) => console.log(`  FAIL  ${s}`);

const debugMode = () => {
  try {
    const out = win
      ? execFileSync("reg", ["query", `HKCU\\Software\\Adobe\\${CSXS}`, "/v", "PlayerDebugMode"], { encoding: "utf8", stdio: "pipe" })
      : execFileSync("defaults", ["read", `com.adobe.${CSXS}`, "PlayerDebugMode"], { encoding: "utf8", stdio: "pipe" });
    return /\b1\s*$/.test(out.trim());
  } catch {
    return false;
  }
};

const enableDebugMode = () => {
  if (win)
    execFileSync("reg", ["add", `HKCU\\Software\\Adobe\\${CSXS}`, "/v", "PlayerDebugMode", "/t", "REG_SZ", "/d", "1", "/f"], { stdio: "pipe" });
  else execFileSync("defaults", ["write", `com.adobe.${CSXS}`, "PlayerDebugMode", "1"], { stdio: "pipe" });
};

const lstat = (p) => {
  try {
    return fs.lstatSync(p);
  } catch {
    return null;
  }
};
const linkedHere = () => {
  try {
    return fs.realpathSync(link) === fs.realpathSync(built);
  } catch {
    return false;
  }
};

const check = () => {
  let good = true;
  const test = (pass, yes, no) => {
    pass ? ok(yes) : bad(no);
    good = good && pass;
  };
  console.log("\nSoundSnip install check");
  const files = ["CSXS/manifest.xml", "main/index.html", "jsx/index.js"];
  test(files.every((f) => fs.existsSync(path.join(built, f))), `built: ${built}`, "not built. Run: npm run setup");
  test(linkedHere(), `linked: ${link}`, lstat(link) ? `${link} exists but isn't this copy of SoundSnip` : `not linked at ${link}. Run: npm run setup`);
  test(debugMode(), `unsigned panels allowed (${CSXS} PlayerDebugMode = 1)`, `unsigned panels not allowed (${CSXS}). Run: npm run setup`);
  console.log(good ? "\nReady. Restart Premiere Pro, then open Window > Extensions > SoundSnip.\n" : "\nNot ready yet.\n");
  return good;
};

if (!win && !mac) {
  console.error("Premiere Pro only runs on Windows and macOS.");
  process.exit(1);
}

if (process.argv.includes("--check")) {
  process.exit(check() ? 0 : 1);
} else if (process.argv.includes("--uninstall")) {
  const s = lstat(link);
  if (!s) console.log("SoundSnip isn't linked; nothing to remove.");
  else if (!s.isSymbolicLink()) {
    console.error(`${link} is a real folder, not a link made by setup. Remove it with your ZXP installer.`);
    process.exit(1);
  } else {
    fs.unlinkSync(link);
    console.log(`Removed ${link}\nSettings were kept in ${path.join(appData, "SoundSnip")}`);
    console.log(`Unsigned panels are still allowed (${CSXS} PlayerDebugMode).`);
  }
} else {
  const s = lstat(link);
  if (s && !s.isSymbolicLink()) {
    console.error(`Another copy of SoundSnip is installed at ${link}. Remove it first, then run setup again.`);
    process.exit(1);
  }
  execSync("npm run build", { cwd: root, stdio: "inherit" }); // the build also creates the link
  if (!debugMode()) enableDebugMode();
  process.exit(check() ? 0 : 1);
}
