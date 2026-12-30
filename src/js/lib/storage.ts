/** Settings on disk: %APPDATA%\SnipeTube\settings.json (localStorage outside Premiere). */
import { env, fs, os, path } from "./cep/node";

const hasDisk = typeof fs.writeFileSync === "function";

const NAME = "SnipeTube";
/** The panel's first name. Settings saved under it are still picked up. */
const OLD_NAME = "SoundSnip";

const dir = (name = NAME) => {
  const base =
    env.APPDATA || (os.platform() === "darwin" ? path.join(os.homedir(), "Library", "Application Support") : os.homedir());
  return path.join(base, name);
};

const kind = (v: unknown) => (Array.isArray(v) ? "array" : typeof v);

function read(): any {
  if (!hasDisk) return JSON.parse(localStorage.getItem("snipetube") || "{}");
  const file = path.join(dir(), "settings.json");
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, "utf8"));
  const old = JSON.parse(fs.readFileSync(path.join(dir(OLD_NAME), "settings.json"), "utf8"));
  // New sounds go in the new default folder. Old ones stay put: projects link to them there.
  if (old.folder === defaultFolder(OLD_NAME)) delete old.folder;
  return old;
}

export function load<T extends object>(fallback: T): T {
  const out: any = { ...fallback };
  try {
    const saved = read();
    // Take only known settings of the right type, so a damaged file can't break the panel.
    for (const k of Object.keys(fallback)) if (kind(saved[k]) === kind(out[k])) out[k] = saved[k];
  } catch {
    /* nothing saved yet, or it can't be read */
  }
  return out;
}

export function save(data: object) {
  const json = JSON.stringify(data, null, 1);
  try {
    if (!hasDisk) return localStorage.setItem("snipetube", json);
    fs.mkdirSync(dir(), { recursive: true });
    const file = path.join(dir(), "settings.json");
    fs.writeFileSync(file + ".tmp", json, "utf8");
    fs.renameSync(file + ".tmp", file);
  } catch (e) {
    console.error("SnipeTube: could not save settings", e);
  }
}

export const defaultFolder = (name = NAME) => (hasDisk ? path.join(os.homedir(), "Music", name) : "");
