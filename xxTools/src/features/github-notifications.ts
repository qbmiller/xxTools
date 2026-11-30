import { TOKEN_KEY } from "../tools/github-download/engine.mjs";
import { GITHUB_NOTIFICATIONS_KEY } from "../tools/github-notifications/settings";

export function registerGitHubNotifications(api: typeof chrome) {
  api.runtime.onMessage.addListener((message, sender, respond) => {
    if (
      message?.type !== "toolbox.github-notifications-settings" &&
      message?.type !== "toolbox.github-notifications-repo"
    )
      return;
    if (
      sender.id !== api.runtime.id ||
      sender.frameId !== 0 ||
      !sender.url?.startsWith("https://github.com/")
    )
      return;
    if (message.type === "toolbox.github-notifications-repo") {
      const repo: unknown = message.repo;
      if (
        !/^\/notifications(?:\/|$)/.test(new URL(sender.url).pathname) ||
        typeof repo !== "string" ||
        !/^[\w-]{1,39}\/[\w.-]{1,100}$/.test(repo) ||
        /\/\.{1,2}$/.test(repo)
      )
        return;

      void api.storage.local
        .get([GITHUB_NOTIFICATIONS_KEY, TOKEN_KEY])
        .then(async (data) => {
          if (data[GITHUB_NOTIFICATIONS_KEY] === false) return { ok: false };
          const headers = new Headers({
            Accept: "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
          });
          const token = data[TOKEN_KEY];
          if (typeof token === "string" && token)
            headers.set("Authorization", `Bearer ${token}`);
          const response = await fetch(`https://api.github.com/repos/${repo}`, {
            headers,
            credentials: "omit",
            redirect: "error",
            signal: AbortSignal.timeout(10000),
          });
          if (!response.ok) return { ok: false };
          const {
            full_name,
            description,
            homepage,
            stargazers_count,
            forks_count,
            subscribers_count,
            license,
            language,
            updated_at,
          } = await response.json();
          return {
            ok: true,
            data: {
              full_name,
              description,
              homepage,
              stargazers_count,
              forks_count,
              subscribers_count,
              license,
              language,
              updated_at,
            },
          };
        })
        .then(respond, () => respond({ ok: false }));
      return true;
    }
    api.storage.local.get(GITHUB_NOTIFICATIONS_KEY).then(
      (data) => respond({ enabled: data[GITHUB_NOTIFICATIONS_KEY] !== false }),
      () => respond(null),
    );
    return true;
  });
  api.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !changes[GITHUB_NOTIFICATIONS_KEY]) return;
    const enabled = changes[GITHUB_NOTIFICATIONS_KEY].newValue !== false;
    void api.tabs
      .query({ url: "https://github.com/*" })
      .then((tabs) =>
        Promise.allSettled(
          tabs.flatMap(({ id }) =>
            id === undefined
              ? []
              : [
                  api.tabs.sendMessage(id, {
                    type: "toolbox.github-notifications-update",
                    enabled,
                  }),
                ],
          ),
        ),
      )
      .catch(() => {});
  });
}
