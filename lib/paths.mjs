import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { realpathSync, existsSync } from "node:fs";

const sourceRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

// Windows: %LOCALAPPDATA%. macOS: ~/Library/Application Support, where Mac apps keep their data. Linux and WSL: ~/.local/share.
// On macOS an existing legacy ~/.local/share store is kept while no Library store exists; nothing is moved.
export function defaultDataDir({ platform = process.platform, env = process.env, home = os.homedir(), exists = existsSync } = {}) {
    const leaf = path.join("WorkIQEvidence", "data");
    if (env.LOCALAPPDATA) return path.join(env.LOCALAPPDATA, leaf);
    const legacy = path.join(home, ".local", "share", leaf);
    if (platform !== "darwin") return legacy;
    const library = path.join(home, "Library", "Application Support", leaf);
    return exists(legacy) && !exists(library) ? legacy : library;
}

export function contributorDataDir(options) {
    const checkout = realpathSync.native(sourceRoot);
    const key = createHash("sha256").update(checkout).digest("hex");
    return path.join(path.dirname(defaultDataDir(options)), "checkouts", key, "data");
}

export function dataDirFor(context) {
    const value = context?.dataDir ?? process.env.WORKIQ_EVIDENCE_DATA_DIR ?? defaultDataDir();
    if (typeof value !== "string" || !path.isAbsolute(value)) {
        throw new Error("WIRE requires an absolute private data directory.");
    }
    const resolved = path.resolve(value);
    const relative = path.relative(sourceRoot, resolved);
    if (relative === "" || relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative)) {
        throw new Error("Private data must be outside the maintained source directory.");
    }
    return resolved;
}
