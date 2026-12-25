import MarkdownIt from "markdown-it";

export function previewFormat(path, mime) {
  if (
    /\.json$/i.test(path) &&
    /^(text\/plain|application\/(?:[\w.-]+\+)?json)$/i.test(mime)
  )
    return "JSON";
  if (
    /\.(md|markdown)$/i.test(path) &&
    /^text\/(plain|markdown|x-markdown)$/i.test(mime)
  )
    return "Markdown";
  return null;
}

export function renderMarkdown(source) {
  const md = new MarkdownIt({ html: false });
  // 隐藏文档开头的许可证注释，保留代码块中的注释。
  return md.render(source.replace(/^\s*<!--[\s\S]*?-->\s*(?=\n|$)/, ""));
}
