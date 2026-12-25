export const previewKey = (format) => `toolbox.file-preview.${format}`;

export function previewUrl(value, format) {
  if (!URL.canParse(value)) return null;
  const url = new URL(value);
  if (!["http:", "https:", "file:"].includes(url.protocol)) return null;
  const suffix =
    format === "JSON" ? /\.(json|JSON)$/ : /\.(md|MD|markdown|MARKDOWN)$/;
  return suffix.test(url.pathname) ? url.href : null;
}
