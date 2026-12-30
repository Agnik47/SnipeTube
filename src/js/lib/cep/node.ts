// The Node.js modules SoundSnip uses inside the panel, and nothing else.
// In Premiere they come from CEP's require; in unit tests from Node itself.
const load = (name: string): any => {
  const w = globalThis as any;
  if (typeof w.require === "function") return w.require(name);
  if (typeof w.process?.getBuiltinModule === "function") return w.process.getBuiltinModule(name);
  return {};
};

export const fs = load("fs") as typeof import("fs");
export const os = load("os") as typeof import("os");
export const path = load("path") as typeof import("path");
export const childProcess = load("child_process") as typeof import("child_process");

// Vite replaces a literal `process.env` with an empty object in the build, which
// would hide PATH from the panel, so the environment is read through globalThis.
export const env: Record<string, string | undefined> = (globalThis as any)["process"]?.["env"] ?? {};
