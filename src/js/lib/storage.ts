/** Settings on disk: %APPDATA%\SoundSnip\settings.json (localStorage outside Premiere). */
import { env, fs, os, path } from "./cep/node";

const hasDisk = typeof fs.writeFileSync === "function";

const dir = () => {
  const base =
    env.APPDATA || (os.platform() === "darwin" ? path.join(os.homedir(), "Library", "Application Support") : os.homedir());
  return path.join(base, "SoundSnip");
};

export function load<T extends object>(fallback: T): T {
  try {
    const raw = hasDisk ? fs.readFileSync(path.join(dir(), "settings.json"), "utf8") : localStorage.getItem("soundsnip") || "{}";
    const saved = JSON.parse(raw as string);
    const out: any = { ...fallback };
    // Take only known settings of the right type, so a damaged file can't break the panel.
    for (const k of Object.keys(fallback)) if (typeof saved[k] === typeof (fallback as any)[k]) out[k] = saved[k];
    return out;
  } catch {
    return { ...fallback };
  }
}

export function save(data: object) {
  const json = JSON.stringify(data, null, 1);
  try {
    if (!hasDisk) return localStorage.setItem("soundsnip", json);
    fs.mkdirSync(dir(), { recursive: true });
    const file = path.join(dir(), "settings.json");
    fs.writeFileSync(file + ".tmp", json, "utf8");
    fs.renameSync(file + ".tmp", file);
  } catch (e) {
    console.error("SoundSnip: could not save settings", e);
  }
}

export const defaultFolder = () => (hasDisk ? path.join(os.homedir(), "Music", "SoundSnip") : "");
