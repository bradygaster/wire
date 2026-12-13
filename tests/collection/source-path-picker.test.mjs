import test from "node:test";
import assert from "node:assert/strict";
import { darwinPickerScript } from "../../lib/source-path-picker.mjs";

test("macOS picker opens at ~/.copilot with hidden items shown", () => {
    const script = darwinPickerScript("sessionRoot", "/Users/ada", () => true);
    assert.match(script, /with invisibles/);
    assert.match(script, /default location \(POSIX file "\/Users\/ada\/\.copilot"\)/);
    assert.match(script, /choose folder/);
});

test("macOS picker omits the start folder when it is missing", () => {
    const script = darwinPickerScript("appDbPath", "/Users/ada", () => false);
    assert.doesNotMatch(script, /default location/);
    assert.match(script, /with invisibles/);
    assert.match(script, /choose file/);
});

test("macOS picker escapes quotes and backslashes in the home path", () => {
    const script = darwinPickerScript("sessionRoot", '/Users/a"b\\c', () => true);
    assert.ok(script.includes('POSIX file "/Users/a\\"b\\\\c/.copilot"'));
});
