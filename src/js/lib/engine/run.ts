import { childProcess, env } from "../cep/node";

export class ToolError extends Error {}
export class Cancelled extends Error {
  constructor() {
    super("Cancelled");
  }
}

/** Lets a newer request stop the programs an older one started. */
export class Job {
  cancelled = false;
  private stops: (() => void)[] = [];
  onCancel(stop: () => void) {
    if (this.cancelled) stop();
    else this.stops.push(stop);
  }
  cancel() {
    if (this.cancelled) return;
    this.cancelled = true;
    this.stops.forEach((s) => s());
    this.stops = [];
  }
}

type Options = {
  job?: Job;
  /** Receives stdout as it arrives; without it the text is returned. */
  onData?: (chunk: Uint8Array) => void;
  timeoutMs?: number;
};

/** Run a program without a shell and resolve with its stdout. */
export function run(exe: string, args: string[], { job, onData, timeoutMs = 90000 }: Options = {}): Promise<string> {
  return new Promise((resolve, reject) => {
    if (job?.cancelled) return reject(new Cancelled());
    const vars = { ...env, PYTHONUTF8: "1", PYTHONIOENCODING: "utf-8" };
    const child = childProcess.spawn(exe, args, { windowsHide: true, env: vars as any, stdio: ["ignore", "pipe", "pipe"] });
    const decoder = new TextDecoder("utf-8");
    let out = "";
    let err = "";
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill();
    }, timeoutMs);
    job?.onCancel(() => child.kill());

    child.stdout!.on("data", (d: Uint8Array) => {
      if (job?.cancelled) return;
      if (onData) onData(d);
      else out += decoder.decode(d, { stream: true });
    });
    child.stderr!.on("data", (d: Uint8Array) => {
      err = (err + String(d)).slice(-8000);
    });
    child.on("error", (e: Error) => {
      clearTimeout(timer);
      reject(new ToolError(`Could not start ${exe}: ${e.message}`));
    });
    child.on("close", (code: number | null) => {
      clearTimeout(timer);
      if (job?.cancelled) reject(new Cancelled());
      else if (timedOut) reject(new ToolError("Timed out"));
      else if (code !== 0) reject(new ToolError(err.trim() || `Exited with code ${code}`));
      else resolve(out);
    });
  });
}
