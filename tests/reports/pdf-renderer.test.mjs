import test from "node:test";
import assert from "node:assert/strict";
import { renderPdf } from "../../lib/pdf.mjs";

test("PDF falls back from Playwright's Chromium to Microsoft Edge, and says what's missing when neither starts", async () => {
    const tried = [];
    const chromium = { launch: async options => { tried.push(options.channel ?? "chromium"); throw new Error("Executable doesn't exist"); } };
    await assert.rejects(renderPdf("<!doctype html><p>Report</p>", { chromium }), {
        status: 503,
        message: "PDF needs a browser to draw the pages, and neither Playwright's Chromium nor Microsoft Edge could start on this computer. Install or update Microsoft Edge, or run npx playwright install chromium in the WIRE folder, then prepare the report again. You can also deselect PDF. No files were exported. First launch error: Executable doesn't exist",
    });
    assert.deepEqual(tried, ["chromium", "msedge"]);
});

test("WIRE_PDF_NO_SANDBOX=1 turns off the Chromium sandbox for both launch attempts; it is on by default", async () => {
    const saved = process.env.WIRE_PDF_NO_SANDBOX;
    const run = async value => {
        if (value === undefined) delete process.env.WIRE_PDF_NO_SANDBOX; else process.env.WIRE_PDF_NO_SANDBOX = value;
        const seen = [];
        const chromium = { launch: async options => { seen.push(options.chromiumSandbox); throw new Error("x\nsecond line"); } };
        await assert.rejects(renderPdf("<p>r</p>", { chromium }), { status: 503 });
        return seen;
    };
    try {
        assert.deepEqual(await run("1"), [false, false]);
        assert.deepEqual(await run(undefined), [true, true]);
    } finally {
        if (saved === undefined) delete process.env.WIRE_PDF_NO_SANDBOX; else process.env.WIRE_PDF_NO_SANDBOX = saved;
    }
});
