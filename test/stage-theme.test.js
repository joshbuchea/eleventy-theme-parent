import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { stageTheme } from "../index.js";

const parentTheme = fileURLToPath(new URL("../theme/", import.meta.url));
const fixtures = fileURLToPath(new URL("./fixtures/", import.meta.url));

async function makeSite(t, fixture) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "theme-test-"));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  if (fixture) await fs.cp(path.join(fixtures, fixture), dir, { recursive: true });
  return dir;
}

const read = (...parts) => fs.readFile(path.join(...parts), "utf8");

test("stages unchanged parent defaults", async (t) => {
  const rootDir = await makeSite(t);
  const result = await stageTheme({ rootDir });

  assert.deepEqual(result.overrides, []);
  for (const file of ["layouts/base.njk", "layouts/post.njk", "partials/head.njk", "assets/site.js"]) {
    assert.equal(await read(rootDir, ".theme", file), await read(parentTheme, file));
  }
});

test("child files replace the parent partial and stylesheet only", async (t) => {
  const rootDir = await makeSite(t, "child-valid");
  const result = await stageTheme({ rootDir });

  assert.deepEqual(result.overrides, ["assets/styles.css", "partials/header.njk"]);
  for (const file of result.overrides) {
    assert.equal(await read(rootDir, ".theme", file), await read(rootDir, "theme", file));
  }
  assert.equal(await read(rootDir, ".theme/partials/footer.njk"), await read(parentTheme, "partials/footer.njk"));
});

test("rejects overrides outside the allowlist without touching the target", async (t) => {
  const rootDir = await makeSite(t, "child-invalid");

  await assert.rejects(stageTheme({ rootDir }), /Unsupported theme override "data"/);
  await assert.rejects(fs.access(path.join(rootDir, ".theme")), { code: "ENOENT" });
});

test("rejects .. path traversal and directories outside the project", async (t) => {
  const rootDir = await makeSite(t);

  await assert.rejects(stageTheme({ rootDir, overridesDir: "../theme" }), /must not contain "\.\."/);
  await assert.rejects(stageTheme({ rootDir, targetDir: "a/../../out" }), /must not contain "\.\."/);
  await assert.rejects(stageTheme({ rootDir, targetDir: os.tmpdir() }), /inside/);
  await assert.rejects(stageTheme({ rootDir, targetDir: "." }), /inside/);
  await assert.rejects(stageTheme({ rootDir, targetDir: "node_modules/theme" }), /node_modules/);
});

test("rejects symlinked overrides and staging directories", async (t) => {
  const rootDir = await makeSite(t, "child-valid");
  const outside = await makeSite(t);
  await fs.writeFile(path.join(outside, "secret.njk"), "secret");
  const link = path.join(rootDir, "theme/partials/leak.njk");
  try {
    await fs.symlink(path.join(outside, "secret.njk"), link);
  } catch (error) {
    if (error.code === "EPERM") return t.skip("symlinks are not permitted on this system");
    throw error;
  }

  await assert.rejects(stageTheme({ rootDir }), /partials\/leak\.njk.*symlinks/);
  await fs.rm(link);

  await fs.symlink(outside, path.join(rootDir, ".theme"));
  await assert.rejects(stageTheme({ rootDir }), /symlink/);
  assert.equal(await read(outside, "secret.njk"), "secret");
});

test("rebuild removes stale files", async (t) => {
  const rootDir = await makeSite(t);
  await stageTheme({ rootDir });
  const stale = path.join(rootDir, ".theme/partials/stale.njk");
  await fs.writeFile(stale, "stale");

  await stageTheme({ rootDir });
  await assert.rejects(fs.access(stale), { code: "ENOENT" });
});

test("refuses to delete a directory it did not generate", async (t) => {
  const rootDir = await makeSite(t);
  await fs.mkdir(path.join(rootDir, "src"));
  await fs.writeFile(path.join(rootDir, "src/index.njk"), "content");

  await assert.rejects(stageTheme({ rootDir, targetDir: "src" }), /refusing to delete/);
  assert.equal(await read(rootDir, "src/index.njk"), "content");
});
