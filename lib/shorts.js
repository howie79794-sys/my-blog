const fs = require("node:fs");
const path = require("node:path");
const MarkdownIt = require("markdown-it");

const kinds = ["随想", "摘录", "见闻", "影音", "随拍", "收藏"];
const md = new MarkdownIt({ breaks: true, linkify: true, html: false })
  .disable(["image", "heading", "lheading"]);
md.validateLink = url => /^(https?:\/\/|\/(?![\/\\]))/i.test(url);

function mediaType(file) {
  if (/\.(jpg|jpeg|png|webp|gif|avif)$/i.test(file)) return "image";
  if (/\.(mp4|webm)$/i.test(file)) return "video";
  if (/\.(mp3|m4a|ogg)$/i.test(file)) return "audio";
  throw new Error("短句附件格式不支持：" + file);
}

function shortId(stamp) {
  const date = stamp.slice(0, 10);
  if (!/^\d{4}-\d\d-\d\d( ([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?)?$/.test(stamp)
    || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date) {
    throw new Error("短句日期或时间有误：" + stamp);
  }
  return stamp.replace(" ", "-").replaceAll(":", "");
}

function prepare({ stamp, kind, text = "", source = "", media = [] }) {
  const id = shortId(stamp);
  if (!kinds.includes(kind)) throw new Error(stamp + " 未知分类：" + kind);
  if (!text.trim() && !media.length && !source) throw new Error(stamp + " 没有正文");
  const tokens = md.parse(text, {});
  const summary = tokens.filter(t => t.type === "inline")
    .flatMap(t => t.children)
    .filter(t => t.type === "text" || t.type === "code_inline")
    .map(t => t.content).join("").trim();
  const attachments = media.map(({ url, alt }) => {
    if (!/^\/assets\/(images|shorts)\/[a-zA-Z0-9_/-]+\.\w+$/.test(url)) {
      throw new Error(stamp + " 附件地址有误：" + url);
    }
    return { url, alt, type: mediaType(url) };
  });
  const [date, time] = stamp.split(" ");
  return {
    id, stamp, date, time, kind, url: "/shorts/" + id + "/",
    datetime: time ? date + "T" + time + "+08:00" : date,
    html: md.renderer.render(tokens, md.options, {}),
    credit: md.renderInline(source),
    media: attachments,
    preview: summary.slice(0, 120) || media[0]?.alt || kind
  };
}

function readShorts() {
  const dir = path.join(__dirname, "../shorts");
  const entries = fs.readdirSync(dir).filter(name => name.endsWith(".json"))
    .flatMap(name => JSON.parse(fs.readFileSync(path.join(dir, name), "utf8")))
    .map(prepare).sort((a, b) => b.stamp.localeCompare(a.stamp));
  const ids = new Set();
  for (const entry of entries) {
    if (ids.has(entry.id)) throw new Error("短句时间重复：" + entry.stamp);
    ids.add(entry.id);
    for (const item of entry.media) {
      if (!fs.existsSync(path.join(__dirname, "../src", item.url))) {
        throw new Error("找不到短句附件：" + item.url);
      }
    }
  }
  return entries;
}

module.exports = { kinds, readShorts, shortId, mediaType, prepare };
