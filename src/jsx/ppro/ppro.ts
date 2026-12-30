/** Cheap round-trip used by the panel to confirm the host script loaded. */
export const snipPing = () => "ok";

type ImportResult = {
  ok: boolean;
  message: string;
  /** Zero-based audio track the sound was placed on, or -1 if it wasn't. */
  track: number;
};

const samePath = (a: string, b: string) =>
  a.replace(/\\/g, "/").toLowerCase() === b.replace(/\\/g, "/").toLowerCase();

const findBin = (name: string): any => {
  const root: any = app.project.rootItem;
  for (let i = 0; i < root.children.numItems; i++) {
    const item = root.children[i];
    if (item.type === 2 && item.name.toLowerCase() === name.toLowerCase()) return item;
  }
  return null;
};

const findInBin = (bin: any, path: string): any => {
  for (let i = bin.children.numItems - 1; i >= 0; i--) {
    const item = bin.children[i];
    if (item.type === 1 && samePath(String(item.getMediaPath()), path)) return item;
  }
  return null;
};

/** True when nothing on the track overlaps [start, end]. */
const isFree = (track: any, start: number, end: number) => {
  for (let i = 0; i < track.clips.numItems; i++) {
    const clip = track.clips[i];
    if (clip.start.seconds < end - 0.001 && clip.end.seconds > start + 0.001) return false;
  }
  return true;
};

const clipAt = (track: any, start: number, path: string) => {
  for (let i = 0; i < track.clips.numItems; i++) {
    const clip = track.clips[i];
    // Premiere snaps to the nearest frame, so allow for the slowest frame rates.
    if (Math.abs(clip.start.seconds - start) < 0.09 && clip.projectItem && samePath(String(clip.projectItem.getMediaPath()), path))
      return true;
  }
  return false;
};

/**
 * Import one sound into a bin, and optionally place it at the playhead.
 * Only ever uses an empty stretch of an unlocked track, so no clip is overwritten.
 */
export const snipImport = (path: string, seconds: number, binName: string, place: boolean): ImportResult => {
  const fail = (message: string): ImportResult => ({ ok: false, message: message, track: -1 });
  const project: any = app.project;
  if (!project || !project.rootItem) return fail("Open a project in Premiere first.");

  let bin = findBin(binName);
  if (!bin) {
    project.rootItem.createBin(binName);
    bin = findBin(binName);
  }
  if (!bin) return fail('Premiere could not create the "' + binName + '" bin.');

  project.importFiles([path], true, bin, false);
  const item = findInBin(bin, path);
  if (!item) return fail("Premiere did not import the file.");
  if (!place) return { ok: true, message: 'Added to "' + bin.name + '"', track: -1 };

  const added = 'Added to "' + bin.name + '", but not placed: ';
  const seq: any = project.activeSequence;
  if (!seq) return { ok: true, message: added + "no sequence is open", track: -1 };

  const start = Number(seq.getPlayerPosition().seconds);
  const end = start + seconds;
  // A1 usually holds the voice, so it is tried last.
  const order: number[] = [];
  for (let i = 1; i < seq.audioTracks.numTracks; i++) order.push(i);
  order.push(0);

  for (let n = 0; n < order.length; n++) {
    const track = seq.audioTracks[order[n]];
    if (!track || track.isLocked() || !isFree(track, start, end)) continue;
    track.overwriteClip(item, start);
    if (clipAt(track, start, path)) return { ok: true, message: "Placed on A" + (order[n] + 1) + " at the playhead", track: order[n] };
  }
  return { ok: true, message: added + "no free audio track at the playhead", track: -1 };
};
