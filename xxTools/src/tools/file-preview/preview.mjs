import { previewFormat, renderMarkdown } from "./format.mjs";
import { formatJson } from "../../core/transforms.mjs";
import styles from "./preview.css?inline";

export function installPreview(loadMermaid) {
  const format = previewFormat(location.pathname, document.contentType);
  const original = document.body.querySelector(":scope > pre");
  if (!format || !original) return;
  const source = original.textContent;
  const viewer = document.createElement("main");
  viewer.id = "xxtools-file-preview";
  const style = document.createElement("style");
  style.textContent = styles;
  const header = document.createElement("header");
  const title = document.createElement("strong");
  title.textContent = format;
  const toggle = document.createElement("button");
  toggle.textContent = "查看原文";
  header.append(title, toggle);
  const article = document.createElement("article");
  const raw = document.createElement("pre");
  raw.textContent = source;
  raw.hidden = true;
  if (format === "JSON") {
    const pre = document.createElement("pre");
    try {
      pre.textContent = formatJson(source);
    } catch {
      return;
    }
    article.append(pre);
  } else {
    article.innerHTML = renderMarkdown(source);
  }
  toggle.onclick = () => {
    article.hidden = !article.hidden;
    raw.hidden = !article.hidden;
    toggle.textContent = raw.hidden ? "查看原文" : "返回预览";
    window.scrollTo(0, 0);
  };
  viewer.append(style, header, article, raw);
  const previous = [...document.body.childNodes];
  document.body.replaceChildren(viewer);
  void renderDiagrams(article, loadMermaid);
  return () => viewer.replaceWith(...previous);
}

async function renderDiagrams(article, loadMermaid) {
  const blocks = article.querySelectorAll("pre > code.language-mermaid");
  if (!blocks.length) return;
  const library = loadMermaid();
  for (const [index, block] of blocks.entries()) {
    try {
      const mermaid = await library;
      const { svg } = await mermaid.render(
        "diagram-" + index,
        block.textContent,
      );
      // 用图片隔离 SVG，不执行图中的脚本或事件。
      const image = new Image();
      image.alt = "Mermaid 图表 " + (index + 1);
      image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
      await image.decode();
      block.parentElement.replaceWith(image);
    } catch {
      const tip = document.createElement("small");
      tip.textContent = "图表渲染失败，已保留源码";
      block.parentElement.before(tip);
    }
  }
}
