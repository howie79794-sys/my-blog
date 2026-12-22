# 稼轩长短句（Eleventy）

个人博客记录。

## 本地启动

```bash
npm install
npm run dev
```

## 构建产物

```bash
npm run build
```

## 构建并生成搜索索引（Pagefind）

```bash
npm run build:search
```

## 写作方式

在 `src/posts/` 下新增 Markdown 文件，写好 Front Matter：

```md
---
layout: layouts/post.njk
title: 文章标题
date: 2026-04-14
tags:
  - 生活记录
excerpt: 摘要
---

正文...
```

## 短句

在 Obsidian 的 `短句/YYYY-MM.md` 里写，每条用二级标题标明北京时间。
标题里的分类可省略，可选随想、摘录、见闻、影音、随拍、收藏。时间也是分享地址的一部分，精确到分或秒。

```md
## 2026-12-22 20:15 #摘录

> 引用原文

来源：[作品名](https://example.org/)

自己的想法

![[assets/照片.jpg|照片说明]]

#公开
```

只有末尾独立一行写了 `#公开` 的条目才同步。草稿必须另起二级标题。
仅从 `短句/assets` 读取明确引用的图片、音频和视频，每个不超过 25 MB。
不要把私密内容、含定位信息的照片原件或未获授权的媒体放到公开条目中。

```bash
npm run shorts:sync -- 2026-12
npm run shorts:sync -- 2026-12 --write
npm run test:shorts
npm run build
```

先预览，再按月写入本地 `shorts/YYYY-MM.json` 和 `src/assets/shorts/YYYY-MM/`。
涉及移除时需核实预览后另加 `--prune`。预览和写入均不会改动 Obsidian，也不会提交或部署。
公开版本历史不会随撤稿消失。撤稿后用干净的输出目录重新构建，避免旧页面残留。

也可直接在 `shorts/` 下用独立 JSON 文件维护已确认的公开内容。
`shorts/diary.json` 是原日记摘录，沿用原日期，不计入日记总数。
短句流在 `/shorts/`，首页显示最近三条。分类仅显示实际使用过的类别。

## 评论系统（Giscus）

在 `src/_data/site.json` 修改 `giscus` 配置字段。

## RSS

自动生成 `/feed.xml`。
