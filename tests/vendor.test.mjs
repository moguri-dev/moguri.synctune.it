import assert from "node:assert/strict";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { canonicalPages, screenshotFiles, screenshots } from "../scripts/catalogue.mjs";
import { readVendor } from "../scripts/vendor.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));

test("synced Moguri documents and screenshots match their recorded source", async () => {
  const record = await readVendor(root);
  assert.equal(record.repository, "moguri-dev/moguri");
  assert.match(record.commit, /^[0-9a-f]{40}$/);
  assert.deepEqual(Object.keys(record.documents).sort(), canonicalPages.map((page) => page.upstream).sort());
  assert.equal(record.screenshots.fixtures, "generated");
  assert.match(record.screenshots.commit, /^[0-9a-f]{40}$/);
  for (const shot of screenshots) {
    for (const { png } of screenshotFiles(shot)) {
      const bytes = await readFile(join(root, png));
      assert.deepEqual(bytes.subarray(0, 8), Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), png);
      const { width, height } = record.screenshots.files[png];
      assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [width, height], png);
      assert.ok(width >= 1120, `${png} is too small for a high-density display`);
      const webp = await readFile(join(root, png.replace(/\.png$/, ".webp")));
      assert.equal(webp.subarray(8, 12).toString("ascii"), "WEBP", png);
      assert.ok(webp.length < bytes.length, `${png} needs a smaller WebP copy`);
    }
    assert.ok(shot.alt.length > 60, `${shot.name} needs descriptive alt text`);
  }
});

test("edited synced documents or screenshots fail the integrity check", async () => {
  const copy = await mkdtemp(join(tmpdir(), "moguri-vendor-"));
  try {
    await cp(join(root, "vendor"), join(copy, "vendor"), { recursive: true });
    await cp(join(root, "assets/screenshots"), join(copy, "assets/screenshots"), { recursive: true });
    await readVendor(copy);
    const file = join(copy, "vendor/moguri/docs/installation.md");
    const original = await readFile(file);
    await writeFile(file, `${original}\nAn unreviewed local edit.\n`);
    await assert.rejects(readVendor(copy), /installation\.md was edited/);
    await writeFile(file, original);
    await writeFile(join(copy, "assets/screenshots/moguri-waiting.png"), "not a capture");
    await assert.rejects(readVendor(copy), /moguri-waiting\.png doesn't match/);
    await cp(join(root, "assets/screenshots/moguri-waiting.png"), join(copy, "assets/screenshots/moguri-waiting.png"));
    await writeFile(join(copy, "assets/screenshots/moguri-waiting.webp"), "not a conversion");
    await assert.rejects(readVendor(copy), /moguri-waiting\.webp doesn't match/);
  } finally {
    await rm(copy, { recursive: true, force: true });
  }
});
