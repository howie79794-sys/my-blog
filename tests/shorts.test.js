const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { prepare, readShorts } = require("../lib/shorts");
const { parseMonth, sync } = require("../scripts/sync-shorts");

const month = "2026-12";
const heading = "## 2026-12-22 09:30";
const note = heading + "\n正文\n#公开";

test("only explicitly public entries are exported; the same date can have multiple entries", () => {
  const entries = parseMonth([
    "月记", heading, "草稿 ![[private.jpg]]", note,
    "## 2026-12-22 09:30:01", "> 引用", "", "来源：[作品](https://example.org/)", "",
    "自己的话", "#公开", "## 2026-12-22 09:31", "草稿 #公开"
  ].join("\r\n"), month);
  assert.equal(entries.length, 2);
  assert.equal(entries[0].kind, "随想");
  assert.equal(entries[1].kind, "摘录");
  assert.doesNotMatch(JSON.stringify(entries), /草稿|private|#公开/);
  const a = prepare(entries[0]);
  const b = prepare(entries[1]);
  assert.equal(a.url, "/shorts/2026-12-22-0930/");
  assert.equal(a.url, prepare({ ...entries[0], text: "新正文" }).url);
  assert.notEqual(a.url, b.url);
  assert.match(b.html, /<blockquote>[\s\S]*<\/blockquote>\s*<p>自己的话/);
  assert.match(b.credit, /href="https:\/\/example.org\/"/);
});

test("reject ambiguous, mistimed or hidden content before publication", () => {
  for (const input of [
    note + "\n" + note, note.replace("12-22", "12-32"), note.replace("12-22", "11-22"),
    note.replace("09:30", "25:11"), note.replace("正文", "%%hidden%%"),
    note.replace("正文", "[[私人笔记]]"), note.replace("正文", "文字\n#公开\n文字")
  ]) assert.throws(() => parseMonth(input, month));
  const { html } = prepare({ stamp: "2026-12-22", kind: "随想", text: '<script>x</script> [x](javascript:alert(1))' });
  assert.doesNotMatch(html, /<script|href="javascript/);
});

test("import only selected assets, never write on preview, and require explicit removal", t => {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "shorts-test-")));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const vault = path.join(root, "短句");
  const assets = path.join(vault, "assets");
  fs.mkdirSync(assets, { recursive: true });
  fs.writeFileSync(path.join(assets, "配 图.jpg"), "a");
  fs.writeFileSync(path.join(assets, "clip.mp4"), "b");
  fs.writeFileSync(path.join(assets, "other.jpg"), "private");
  const run = (markdown, write = false, prune = false) => {
    fs.writeFileSync(path.join(vault, month + ".md"), markdown);
    return sync({ root, vault, month, write, prune });
  };
  const input = note.replace("正文", "![[assets/配 图.jpg|说明]]\n![短片](assets/clip.mp4)");
  const dest = path.join(root, "shorts", month + ".json");
  assert.equal(run(input).entries.length, 1);
  assert.equal(fs.existsSync(dest), false);
  const { entries } = run(input, true);
  assert.deepEqual(prepare(entries[0]).media.map(m => m.type), ["image", "video"]);
  assert.equal(entries[0].media[0].alt, "说明");
  assert.equal(fs.readdirSync(path.join(root, "src/assets/shorts", month)).length, 2);
  assert.doesNotMatch(fs.readFileSync(dest, "utf8"), /配 图|other|private/);
  fs.symlinkSync(path.join(assets, "other.jpg"), path.join(assets, "link.jpg"));
  for (const name of ["../other.jpg", "other/other.jpg", "link.jpg", "missing.png"]) {
    assert.throws(() => run(note.replace("正文", "![[assets/" + name + "]]"), true));
  }
  assert.throws(() => run("", true), /--prune/);
  assert.equal(run(input).stale, 0);
  assert.equal(run("", true, true).stale, 2);
  assert.equal(fs.readdirSync(path.join(root, "src/assets/shorts", month)).length, 0);
  assert.equal(fs.existsSync(path.join(assets, "配 图.jpg")), true);
});

test("the public stream is newest first and has unique URLs", () => {
  const entries = readShorts();
  assert.equal(new Set(entries.map(e => e.url)).size, entries.length);
  assert.deepEqual(entries.map(e => e.stamp), entries.map(e => e.stamp).sort().reverse());
});
