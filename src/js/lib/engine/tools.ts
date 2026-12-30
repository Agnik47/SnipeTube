import { env, fs, os, path } from "../cep/node";
import { run } from "./run";

export type Tools = {
  ytdlp: string;
  ffmpeg: string;
  node: string;
  /** ffmpeg 8+ can fetch audio in chunks; see inputArgs. */
  chunked: boolean;
};

const isFile = (p: string) => {
  try {
    return fs.statSync(p).isFile();
  } catch {
    return false;
  }
};
const list = (dir: string): string[] => {
  try {
    return fs.readdirSync(dir) as string[];
  } catch {
    return [];
  }
};

/** Places the usual installers use, for when Premiere's PATH is out of date. */
function usualFolders(): string[] {
  if (os.platform() !== "win32") return ["/opt/homebrew/bin", "/usr/local/bin", "/usr/bin"];
  const local = env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local");
  const roaming = env.APPDATA || path.join(os.homedir(), "AppData", "Roaming");
  const out = [path.join(local, "Microsoft", "WinGet", "Links"), "C:\\Program Files\\nodejs", "C:\\ffmpeg\\bin"];

  const winget = path.join(local, "Microsoft", "WinGet", "Packages");
  for (const pkg of list(winget)) {
    if (!/ffmpeg|yt-dlp/i.test(pkg)) continue;
    out.push(path.join(winget, pkg));
    for (const sub of list(path.join(winget, pkg))) out.push(path.join(winget, pkg, sub, "bin"));
  }
  const store = path.join(local, "Packages");
  for (const pkg of list(store)) {
    if (!/^PythonSoftwareFoundation\.Python/i.test(pkg)) continue;
    const base = path.join(store, pkg, "LocalCache", "local-packages");
    for (const py of list(base)) out.push(path.join(base, py, "Scripts"));
  }
  for (const base of [path.join(roaming, "Python"), path.join(local, "Programs", "Python")])
    for (const py of list(base)) out.push(path.join(base, py, "Scripts"));
  return out;
}

export function findTool(name: string): string {
  const file = os.platform() === "win32" ? name + ".exe" : name;
  const onPath = (env.PATH || env.Path || "").split(path.delimiter);
  for (const dir of onPath.concat(usualFolders())) {
    const full = dir && path.join(dir.replace(/^"|"$/g, ""), file);
    if (full && isFile(full)) return full;
  }
  return "";
}

export const canChunk = (ffmpeg: string): Promise<boolean> =>
  run(ffmpeg, ["-hide_banner", "-h", "protocol=http"]).then(
    (help) => /-request_size/.test(help),
    () => false,
  );

export const findTools = (): Tools => ({
  ytdlp: findTool("yt-dlp"),
  ffmpeg: findTool("ffmpeg"),
  node: findTool("node"),
  chunked: false,
});
