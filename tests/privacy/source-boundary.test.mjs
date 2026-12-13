import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { contributorDataDir, dataDirFor, defaultDataDir } from "../../lib/paths.mjs";

const root = path.resolve(import.meta.dirname, "../..");

test("the default store follows each system's per-user data folder", () => {
    const home = path.resolve("/Users/ana");
    assert.equal(defaultDataDir({ platform: "darwin", env: {}, home }), path.join(home, "Library", "Application Support", "WorkIQEvidence", "data"));
    assert.equal(defaultDataDir({ platform: "linux", env: {}, home }), path.join(home, ".local", "share", "WorkIQEvidence", "data"));
    const local = path.resolve("/Local");
    assert.equal(defaultDataDir({ platform: "win32", env: { LOCALAPPDATA: local }, home }), path.join(local, "WorkIQEvidence", "data"));
});

test("macOS keeps a legacy store only when no Library store exists", () => {
    const home = path.resolve("/Users/ana");
    const legacy = path.join(home, ".local", "share", "WorkIQEvidence", "data");
    const library = path.join(home, "Library", "Application Support", "WorkIQEvidence", "data");
    const on = (...present) => (candidate) => present.includes(candidate);
    const mac = { platform: "darwin", env: {}, home };
    assert.equal(defaultDataDir({ ...mac, exists: on(legacy) }), legacy);
    assert.equal(defaultDataDir({ ...mac, exists: on(legacy, library) }), library);
    assert.equal(defaultDataDir({ ...mac, exists: on() }), library);
    assert.equal(defaultDataDir({ platform: "linux", env: {}, home, exists: on(legacy) }), legacy);
    assert.equal(defaultDataDir({ platform: "darwin", env: { LOCALAPPDATA: "/L" }, home, exists: on(legacy) }), path.join("/L", "WorkIQEvidence", "data"));
    const base = (dir) => path.dirname(path.dirname(path.dirname(contributorDataDir({ ...mac, exists: on(...dir) }))));
    assert.equal(base([legacy]), path.dirname(legacy));
    assert.equal(base([]), path.dirname(library));
});

test("runtime refuses private storage inside maintained source", () => {
    assert.throws(() => dataDirFor({ dataDir: root }), /outside/);
    assert.throws(() => dataDirFor({ dataDir: path.join(root, "private") }), /outside/);
    assert.throws(() => dataDirFor({ dataDir: "relative-data" }), /absolute/);
});

test("maintained source contains no embedded evidence collection or private runtime artifacts", async () => {
    const constants = await readFile(path.join(root, "lib", "evidence.mjs"), "utf8");
    assert.doesNotMatch(constants, /REAL_EVIDENCE|userPrompt|sourceSessionId/);
    async function check(directory) {
        for (const entry of await readdir(directory, { withFileTypes: true })) {
            if (["node_modules", ".git", "test-results", "playwright-report"].includes(entry.name)) continue;
            const file = path.join(directory, entry.name);
            assert.ok(!["app-inventory.json", "history-window.json", "events.jsonl", "scenarios.jsonl", "workiq-board-data", "private-evidence"].includes(entry.name), `Private artifact in source: ${file}`);
            if (entry.isDirectory()) await check(file);
            else if (/\.(?:mjs|json|md)$/.test(entry.name) && !file.includes(`${path.sep}tests${path.sep}`)) {
                const text = await readFile(file, "utf8");
                assert.doesNotMatch(text, /[A-Z]:\\{1,2}Users\\{1,2}[^\\\r\n"']+\\{1,2}\.copilot\\{1,2}session-state\\{1,2}[a-f0-9-]{36}/i, `Session-specific dependency in ${file}`);
            }
        }
    }
    await check(root);
});
