/**
 * Reads the files a visitor picks, in their browser: checks type and size, and opens .zip files in
 * memory. Nothing is written to disk. The server checks everything again.
 */
import { unzipSync } from "fflate";

/** A problem with an upload, worded for the person who picked the file. */
export class UploadError extends Error {}

export interface UploadRules {
  /** Lowercase, with the dot: [".csv", ".txt"]. */
  extensions: string[];
  maxFiles: number;
  maxFileBytes: number;
  maxTotalBytes: number;
}

export interface TextFile {
  name: string;
  text: string;
}

/** Entries of any kind in one .zip. Far above a real export, low enough to stop a flood. */
const MAX_ZIP_ENTRIES = 200;

const ext = (name: string) => /\.[a-z0-9]+$/i.exec(name)?.[0].toLowerCase() ?? "";
const short = (name: string) => (name.split(/[\\/]/).pop() ?? name).replace(/[\u0000-\u001f]/g, "").slice(0, 60);
const size = (bytes: number) => (bytes >= 1_000_000 ? `${bytes / 1_000_000} MB` : `${Math.round(bytes / 1000)} KB`);
const kinds = (r: UploadRules) =>
  r.extensions.length > 1 ? `${r.extensions.slice(0, -1).join(", ")} or ${r.extensions.at(-1)}` : r.extensions[0]!;

function decode(bytes: Uint8Array, name: string): string {
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    // Excel on Windows often saves CSVs in the older encoding.
    text = new TextDecoder("windows-1252").decode(bytes);
  }
  if (text.includes("\u0000"))
    throw new UploadError(`${name} isn't a plain text file, so export it again as text or CSV and add that.`);
  return text;
}

/** Opens a .zip in memory. Only files with an allowed extension are unpacked. */
export function readZip(bytes: Uint8Array, rules: UploadRules, zipName = "The .zip"): TextFile[] {
  let entries = 0;
  let files = 0;
  let total = 0;
  const problem = (m: string): never => {
    throw new UploadError(m);
  };
  let out: Record<string, Uint8Array>;
  try {
    out = unzipSync(bytes, {
      // Runs before an entry is unpacked, on the sizes the .zip states.
      filter(f) {
        if (++entries > MAX_ZIP_ENTRIES)
          problem(`${zipName} holds more than ${MAX_ZIP_ENTRIES} files, so zip only the ones this agent needs.`);
        if (f.name.endsWith("/") || /(^|\/)(__MACOSX\/|\.)/.test(f.name)) return false;
        if (ext(f.name) === ".zip")
          problem(`${zipName} has another .zip inside (${short(f.name)}), so unpack that one first and add its files.`);
        if (!rules.extensions.includes(ext(f.name))) return false;
        if (++files > rules.maxFiles)
          problem(`${zipName} holds more than ${rules.maxFiles} ${kinds(rules)} files, so keep only the ones you need.`);
        total += f.originalSize;
        if (f.originalSize > rules.maxFileBytes)
          problem(`${short(f.name)} in ${zipName} is larger than ${size(rules.maxFileBytes)}, so export a shorter period.`);
        if (total > rules.maxTotalBytes)
          problem(`${zipName} unpacks to more than ${size(rules.maxTotalBytes)}, so zip fewer or smaller files.`);
        return true;
      },
    });
  } catch (e) {
    if (e instanceof UploadError) throw e;
    // fflate unpacks into a buffer of the stated size, so an entry that lies about its size fails here.
    throw new UploadError(`${zipName} can't be opened, so make the .zip again without a password, or add the files directly.`);
  }
  const read = Object.entries(out);
  if (!read.length) throw new UploadError(`${zipName} has no ${kinds(rules)} file inside, so add one and zip it again.`);
  return read.map(([name, b]) => ({ name: short(name), text: decode(b, short(name)) }));
}

/** The picked files as text, with any .zip opened. Throws UploadError with what to do about it. */
export async function readUploads(list: FileList | File[], rules: UploadRules): Promise<TextFile[]> {
  const out: TextFile[] = [];
  for (const f of Array.from(list)) {
    const name = short(f.name);
    if (ext(f.name) === ".zip") {
      if (f.size > rules.maxTotalBytes)
        throw new UploadError(`${name} is larger than ${size(rules.maxTotalBytes)}, so zip fewer or smaller files.`);
      out.push(...readZip(new Uint8Array(await f.arrayBuffer()), rules, name));
      continue;
    }
    if (!rules.extensions.includes(ext(f.name)))
      throw new UploadError(`${name} isn't a file this agent reads, so add a ${kinds(rules)} file (or a .zip of them).`);
    if (f.size > rules.maxFileBytes)
      throw new UploadError(`${name} is larger than ${size(rules.maxFileBytes)}, so export a shorter period or split it.`);
    out.push({ name, text: decode(new Uint8Array(await f.arrayBuffer()), name) });
  }
  if (out.length > rules.maxFiles)
    throw new UploadError(`That's ${out.length} files and this agent reads ${rules.maxFiles} at most, so pick fewer.`);
  if (out.reduce((a, f) => a + f.text.length, 0) > rules.maxTotalBytes)
    throw new UploadError(`Those files add up to more than ${size(rules.maxTotalBytes)}, so add fewer or smaller ones.`);
  return out;
}
