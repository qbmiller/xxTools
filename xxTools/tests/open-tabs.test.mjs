import { test } from "node:test";
import assert from "node:assert/strict";
import { effectScope, nextTick, ref } from "vue";
import { useOpenTabs } from "../src/bookmarks/open-tabs.mjs";

function setup(t) {
  const enabled = ref(false);
  const scope = effectScope();
  t.after(() => scope.stop());
  const rows = [
    { id: 1, title: "首页", url: "https://www.example.org/" },
    { id: 2, title: "文档", url: "https://example.org/docs" },
    { id: 3, title: "副本", url: "https://example.org/docs" },
    { id: 4, pendingUrl: "chrome://newtab" },
    { id: -1 },
  ];
  const listeners = new Set();
  const events = {};
  for (const name of [
    "onCreated",
    "onRemoved",
    "onUpdated",
    "onActivated",
    "onReplaced",
    "onAttached",
    "onMoved",
  ]) {
    events[name] = {
      addListener: (fn) => listeners.add(fn),
      removeListener: (fn) => listeners.delete(fn),
    };
  }
  const calls = [];
  const browser = {
    tabs: {
      ...events,
      async query(options) {
        assert.deepEqual(options, {});
        return rows;
      },
      async update(id, options) {
        calls.push(["activate", id, options]);
        return { windowId: 88 };
      },
      async remove(id) {
        calls.push(["close", id]);
        const index = rows.findIndex((row) => row.id === id);
        if (index < 0) throw new Error("missing");
        rows.splice(index, 1);
      },
    },
    windows: {
      async update(id, options) {
        calls.push(["focus", id, options]);
      },
    },
  };
  const view = scope.run(() => useOpenTabs(enabled, browser));
  return { enabled, view, calls, listeners, rows };
}

test("仅在 Tab 视图订阅变化，按域名分组并支持标题和网址组合搜索", async (t) => {
  const { enabled, view, listeners, rows } = setup(t);
  assert.equal(listeners.size, 0);
  enabled.value = true;
  await nextTick();
  assert.deepEqual(
    view.groups.value.map((g) => [g.id, g.items.length]),
    [
      ["example.org", 3],
      ["其他地址", 1],
    ],
  );
  view.query.value = "DOCS 副本";
  assert.deepEqual(
    view.groups.value[0].items.map((tab) => tab.id),
    [3],
  );
  rows.pop();
  rows.pop();
  for (const notify of listeners) notify();
  await new Promise((resolve) => setTimeout(resolve, 125));
  assert.equal(view.tabs.value.length, 3);
  enabled.value = false;
  await nextTick();
  assert.equal(listeners.size, 0);
  assert.deepEqual(view.tabs.value, []);
});

test("按 ID 切换重复网址并聚焦所属窗口，关闭仅移除指定标签页", async (t) => {
  const { enabled, view, calls } = setup(t);
  enabled.value = true;
  await nextTick();
  await view.act(3, "focus");
  await view.act(2, "close");
  assert.deepEqual(calls, [
    ["activate", 3, { active: true }],
    ["focus", 88, { focused: true }],
    ["close", 2],
  ]);
  assert.deepEqual(
    view.tabs.value.map((tab) => tab.id),
    [1, 3, 4],
  );
  await view.act(2, "close");
  assert.match(view.actionError.value, /关闭标签页失败/);
});
