/**
 * A value as ExtendScript source. JSON allows U+2028 / U+2029 inside strings,
 * but ES3 treats them as line breaks, which would end the string literal early.
 */
export const toSource = (v: unknown): string =>
  (JSON.stringify(v) || "undefined").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
