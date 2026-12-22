const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { homedir } = require("node:os");
const { kinds, prepare, shortId, mediaType } = require("../lib/shorts");

function parseMonth(markdown, month, attachment) {
  const entries = [];
  const stamps = new Set();
  const blocks = markdown.replace(/\r\n?/g, "\n").split(/^##[ \t]+/m).slice(1);
  for (const block of blocks) {
    const lines = block.trimEnd().split("\n");
    if (lines.pop()?.trim() !== "#公开") continue;
    const heading = lines.shift().trim();
    const match = /^(\d{4}-\d\d-\d\d \d\d:\d\d(?::\d\d)?)(?:\s+#(\S+))?$/.exec(heading);
    if (!match || !heading.startsWith(month + "-")) throw new Error("请检查短句日期：" + heading);
    const [, stamp, category] = match;
    shortId(stamp);
    if (stamps.has(stamp)) throw new Error("时间重复，可以加上秒数：" + stamp);
    stamps.add(stamp);
    if (category && !kinds.includes(category)) throw new Error("分类应为：" + kinds.join("、"));
    const body = [];
    const media = [];
    let source;
    if (/%%|<!--|^\s*#公开\s*$/m.test(lines.join("\n"))) {
      throw new Error(stamp + " 存在隐藏内容或重复的公开标记");
    }
    for (const line of lines) {
      const credit = /^来源[：:]\s*(.+)$/.exec(line);
      const wiki = /^!\[\[([^\]|]+)(?:\|([^\]]+))?\]\]$/.exec(line.trim());
      const image = /^!\[([^\]]*)\]\(([^)]+)\)$/.exec(line.trim());
      if (credit) {
        if (source) throw new Error(stamp + " 有多行来源");
        source = credit[1];
      } else if (wiki || image) {
        const file = wiki ? wiki[1] : decodeURIComponent(image[2]);
        const alt = wiki ? wiki[2] : image[1];
        media.push(attachment(file, alt));
      } else {
        body.push(line);
      }
    }
    const text = body.join("\n").trim();
    if (/\[\[|!\[/.test(text + (source || ""))) {
      throw new Error(stamp + " 存在内部链接或未识别的附件，请检查后重试");
    }
    const kind = category || (text.startsWith(">") ? "摘录" : "随想");
    const entry = { stamp, kind, text, source, media };
    prepare(entry);
    entries.push(entry);
  }
  return entries;
}

function readInside(folder, name) {
  const file = path.join(folder, name);
  if (fs.realpathSync(file) !== file) throw new Error("不能使用链接到其他位置的文件：" + name);
  return fs.readFileSync(file);
}

function sync({ month, vault, root, write, prune }) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error("请指定月份，例如 2026-12");
  const markdown = readInside(vault, month + ".md").toString("utf8");
  const target = path.join(root, "shorts", month + ".json");
  const previous = fs.existsSync(target) ? JSON.parse(fs.readFileSync(target, "utf8")) : [];
  const files = new Map();
  const prefix = "/assets/shorts/" + month + "/";
  const entries = parseMonth(markdown, month, (file, alt) => {
    const name = file.replace(/^(?:短句\/)?assets\//, "");
    if (/[/\\]/.test(name)) throw new Error("附件只从短句/assets 读取：" + file);
    const type = mediaType(name);
    const data = readInside(path.join(vault, "assets"), name);
    if (data.length > 25 * 1024 * 1024) throw new Error("附件超过 25 MB，请改用链接：" + name);
    const hash = createHash("sha256").update(data).digest("hex").slice(0, 24);
    const url = prefix + hash + path.extname(name).toLowerCase();
    files.set(url, data);
    const label = { image: "配图", video: "视频", audio: "音频" }[type];
    return { url, alt: !alt || /^\d+(x\d+)?$/.test(alt) ? label : alt };
  });
  const removed = previous.filter(old => !entries.some(e => e.stamp === old.stamp));
  const stale = new Set(previous.flatMap(e => e.media || []).map(m => m.url).filter(url => !files.has(url)));
  for (const url of stale) {
    if (!url.startsWith(prefix) || !/^[a-f0-9]{24}\.[a-z0-9]+$/.test(url.slice(prefix.length))) {
      throw new Error("无法确认旧附件属于此次同步：" + url);
    }
  }
  if (write && (removed.length || stale.size) && !prune) {
    throw new Error("会移除旧条目或附件。请先预览，确认后再加 --prune。");
  }
  if (write && (entries.length || previous.length)) {
    for (const [url, data] of files) {
      const dest = path.join(root, "src", url);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      if (!fs.existsSync(dest)) fs.writeFileSync(dest, data, { flag: "wx" });
    }
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, JSON.stringify(entries, null, 2) + "\n");
    for (const url of stale) fs.rmSync(path.join(root, "src", url), { force: true });
  }
  return { entries, removed, stale: stale.size };
}

if (require.main === module) {
  const [month = "", ...opts] = process.argv.slice(2);
  const write = opts.includes("--write");
  const { entries, removed, stale } = sync({
    month, write, prune: opts.includes("--prune"),
    vault: path.join(homedir(), "obsidian/howie79本地/短句"),
    root: path.resolve(__dirname, "..")
  });
  for (const entry of entries) console.log(entry.stamp, entry.kind, prepare(entry).preview);
  for (const entry of removed) console.log("移除", entry.stamp);
  console.log(write ? "已同步到本地项目。" : "仅预览。", entries.length, "条公开短句，移除旧附件", stale, "个。");
}

module.exports = { parseMonth, sync };
