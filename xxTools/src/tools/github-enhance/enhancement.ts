// 页面功能参考 github_enhance.js，原作者 mshll 与人民的勤务员。
const headerSelector =
  '#repository-container-header strong a, a[data-pjax="#repo-content-pjax-container"][itemprop="name"]';
const listSelector = [
  '[data-testid="results-list"] .search-title a',
  '[data-testid="list-view-item-title-container"] h4 a',
  "#user-repositories-list h3 a",
  "#user-starred-repos h3 a",
].join(", ");
const marker = "data-xxtools-github-enhance";
const staleAfter = 183 * 24 * 60 * 60 * 1000;

interface RepositoryInfo {
  size: number;
  pushed_at: string | null;
  owner: { type: string };
}

function repositoryPath(url: URL) {
  if (url.origin !== location.origin) return;
  const match = url.pathname.match(/^\/([\w-]+)\/([\w.-]+)(?:\/|$)/);
  if (match && ![".", ".."].includes(match[2]))
    return match[0].replace(/\/$/, "");
}

function formatSize(kilobytes: number) {
  const units = ["KB", "MB", "GB", "TB"];
  let unit = 0;
  while (kilobytes >= 1024 && unit < units.length - 1) {
    kilobytes /= 1024;
    unit++;
  }
  return `${Number(kilobytes.toFixed(1))} ${units[unit]}`;
}

function createLink(label: string, href: string) {
  const link = document.createElement("a");
  link.textContent = label;
  link.href = href;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  return link;
}

export function installGitHubEnhancement() {
  const controller = new AbortController();
  const cache = new Map<string, Promise<RepositoryInfo | undefined>>();
  const annotated = new WeakMap<HTMLAnchorElement, string>();
  let page = location.href;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let retryAt = 0;

  function request(path: string) {
    const key = path.toLowerCase();
    const cached = cache.get(key);
    if (cached) return cached;
    if (Date.now() < retryAt) return;
    if (cache.size >= 100) cache.delete(cache.keys().next().value!);
    const pending = fetch(`https://api.github.com/repos${path}`, {
      credentials: "omit",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (response.status === 403 || response.status === 429) {
          const reset =
            Number(response.headers.get("x-ratelimit-reset")) * 1000;
          retryAt = Math.max(Date.now() + 60_000, reset || 0);
        }
        if (response.ok) return (await response.json()) as RepositoryInfo;
      })
      .catch(() => undefined);
    cache.set(key, pending);
    return pending;
  }

  function clear() {
    document.querySelectorAll(`[${marker}]`).forEach((node) => node.remove());
  }

  async function annotate(anchor: HTMLAnchorElement) {
    const path = repositoryPath(new URL(anchor.href));
    const currentPage = location.href;
    if (!path || annotated.get(anchor) === currentPage + path) return;
    annotated.set(anchor, currentPage + path);

    const header = anchor.matches(headerSelector);
    if (
      header &&
      path.toLowerCase() !== repositoryPath(new URL(currentPage))?.toLowerCase()
    )
      return;
    const info = await request(path);
    if (
      controller.signal.aborted ||
      location.href !== currentPage ||
      !anchor.isConnected ||
      repositoryPath(new URL(anchor.href)) !== path
    )
      return;

    const badge = document.createElement("span");
    badge.setAttribute(marker, "");
    badge.className = header ? "ml-2 color-fg-muted" : "ml-2 Label";
    if (typeof info?.size === "number")
      badge.textContent = formatSize(info.size);
    if (header) {
      const [owner] = path.slice(1).split("/");
      const repos =
        info?.owner?.type === "Organization"
          ? `/orgs/${owner}/repositories`
          : `/${owner}?tab=repositories`;
      badge.append(
        " · ",
        createLink("所属仓库", repos),
        " · ",
        createLink("OSS Insight", `https://ossinsight.io/analyze${path}`),
        " · ",
        createLink(
          "Active Forks",
          `https://techgaun.github.io/active-forks/index.html#${path.slice(1)}`,
        ),
      );
      const pushedAt = Date.parse(info?.pushed_at ?? "");
      if (Date.now() - pushedAt >= staleAfter) {
        const warning = document.createElement("span");
        warning.className = "ml-2 Label Label--attention";
        warning.textContent = `半年未更新 · 最后推送 ${new Date(pushedAt).toLocaleDateString("zh-CN")}`;
        badge.append(warning);
      }
    }
    if (badge.hasChildNodes()) {
      const previous = anchor.nextElementSibling;
      if (previous?.hasAttribute(marker)) previous.remove();
      anchor.after(badge);
    }
  }

  function scan() {
    timer = undefined;
    if (page !== location.href) {
      page = location.href;
      clear();
    }
    document
      .querySelectorAll<HTMLAnchorElement>(`${headerSelector}, ${listSelector}`)
      .forEach((anchor) => void annotate(anchor));
  }

  const schedule = () => {
    timer ??= setTimeout(scan, 100);
  };
  const observer = new MutationObserver(schedule);
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["href"],
  });
  window.addEventListener("popstate", schedule);
  document.addEventListener("turbo:load", schedule);
  scan();

  return () => {
    controller.abort();
    observer.disconnect();
    clearTimeout(timer);
    window.removeEventListener("popstate", schedule);
    document.removeEventListener("turbo:load", schedule);
    clear();
  };
}
