import assert from "node:assert/strict";
import test from "node:test";
import { previewKey, previewUrl } from "../src/tools/file-preview/settings.mjs";
import {
  previewFormat,
  renderMarkdown,
} from "../src/tools/file-preview/format.mjs";

test("只预览匹配后缀的文本文件，跳过 HTML 页面和伪后缀", () => {
  assert.equal(previewFormat("/guide.md", "text/markdown"), "Markdown");
  assert.equal(previewFormat("/README.MD", "text/plain"), "Markdown");
  assert.equal(previewFormat("/a.markdown", "text/x-markdown"), "Markdown");
  assert.equal(previewFormat("/a.json", "application/json"), "JSON");
  assert.equal(previewFormat("/a.json", "text/plain"), "JSON");
  assert.equal(previewFormat("/blob/main/a.md", "text/html"), null);
  assert.equal(previewFormat("/a.jsonp", "text/plain"), null);
  assert.equal(previewFormat("/a.md5", "text/plain"), null);
});

test("隐藏开头的许可注释，仅标记内嵌 Mermaid 代码块", () => {
  const html = renderMarkdown(
    "<!-- license -->\n# 指南\n\n```mermaid\nflowchart LR\nA-->B\n```\n\n```js\n<!-- code -->\n```",
  );
  assert.match(html, /^<h1>指南<\/h1>/);
  assert.match(
    html,
    /<pre><code class="language-mermaid">flowchart LR\nA--&gt;B/,
  );
  assert.match(html, /language-js">\&lt;!-- code --&gt;/);
});

test("保留相对链接，禁用原始 HTML 和脚本链接", () => {
  const html = renderMarkdown(
    "[下一页](./next.md)\n\n<script>alert(1)</script>\n\n[x](javascript:alert(1))",
  );
  assert.match(html, /href="\.\/next.md"/);
  assert.doesNotMatch(html, /<script|href="javascript:/);
});

test("两种预览独立开关，只打开对应格式的文件直链", () => {
  assert.notEqual(previewKey("Markdown"), previewKey("JSON"));
  const guide = "https://iotdb.apache.org/guide.md?raw=1#step";
  assert.equal(previewUrl(guide, "Markdown"), guide);
  assert.equal(previewUrl(guide, "JSON"), null);
  assert.equal(
    previewUrl("file:///tmp/test.json", "JSON"),
    "file:///tmp/test.json",
  );
  assert.equal(previewUrl("javascript:alert(1)//a.md", "Markdown"), null);
  assert.equal(previewUrl("https://example.com/?a=.json", "JSON"), null);
  assert.equal(previewUrl("abc", "JSON"), null);
});
