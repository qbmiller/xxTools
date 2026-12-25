<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { previewKey, previewUrl } from "./settings.mjs";

const props = defineProps<{ format: "Markdown" | "JSON" }>();
const markdown = props.format === "Markdown";
const key = previewKey(props.format);
const enabled = ref(true);
const busy = ref(true);
const link = ref("");
const error = ref("");
const storage = globalThis.chrome?.storage?.local;

function sync(changes: Record<string, chrome.storage.StorageChange>) {
  if (key in changes) enabled.value = changes[key].newValue !== false;
}
onMounted(async () => {
  try {
    enabled.value = (await storage.get(key))[key] !== false;
    storage.onChanged.addListener(sync);
    busy.value = false;
  } catch {
    error.value = "请在 xxTools 扩展侧栏中打开此工具。";
  }
});
onUnmounted(() => storage?.onChanged.removeListener(sync));

async function toggle() {
  busy.value = true;
  error.value = "";
  const next = !enabled.value;
  try {
    await storage.set({ [key]: next });
    enabled.value = next;
  } catch {
    error.value = "设置保存失败，请重试。";
  } finally {
    busy.value = false;
  }
}

async function openFile() {
  const url = previewUrl(link.value.trim(), props.format);
  if (!url) {
    error.value = markdown
      ? "请输入 .md 或 .markdown 文件的直链。"
      : "请输入 .json 文件的直链。";
    return;
  }
  error.value = "";
  try {
    await chrome.tabs.create({ url });
  } catch {
    error.value = "无法打开文件，请检查链接和扩展权限。";
  }
}
</script>
<template>
  <label class="preview-setting">
    <span>
      <strong>自动预览 {{ format }} 文件</strong>
      <small>{{
        markdown
          ? "打开 .md 或 .markdown 文件时，渲染正文和内嵌 Mermaid 图表。"
          : "打开 .json 文件时自动缩进排版，保留大整数和重复键。"
      }}</small>
    </span>
    <input
      type="checkbox"
      role="switch"
      :checked="enabled"
      :disabled="busy"
      @change="toggle"
    />
  </label>
  <form @submit.prevent="openFile">
    <div class="field-heading">
      <label :for="key">文件链接</label>
      <button
        v-if="markdown"
        type="button"
        class="text-button"
        @click="
          link = 'https://iotdb.apache.org/guide.md';
          error = '';
        "
      >
        填入示例
      </button>
    </div>
    <input
      :id="key"
      class="preview-link"
      v-model="link"
      type="text"
      :placeholder="
        markdown
          ? 'https://iotdb.apache.org/guide.md'
          : 'https://example.com/data.json'
      "
    />
    <div class="actions">
      <button
        class="primary-button"
        :disabled="busy || !enabled || !link.trim()"
      >
        在新标签页预览
      </button>
    </div>
  </form>
  <p v-if="error" class="error-message" role="alert">{{ error }}</p>
  <p class="tool-intro">
    {{
      enabled
        ? "直接打开文件链接也会自动预览，可随时切换到原文。"
        : "自动预览已关闭，开启后即可预览文件。"
    }}本地文件需在扩展详情中开启「允许访问文件网址」。
  </p>
</template>
<style scoped>
.preview-setting {
  display: flex;
  align-items: center;
  gap: 16px;
  justify-content: space-between;
  padding: 14px;
  border: 1px solid #dfe6da;
  border-radius: 12px;
  background: white;
  margin-bottom: 18px;
  cursor: pointer;
}
small {
  display: block;
  color: #637263;
  margin-top: 5px;
  line-height: 1.6;
}
input[type="checkbox"] {
  width: 18px;
  height: 18px;
  flex: none;
  accent-color: #315f45;
}
.preview-link {
  width: 100%;
  padding: 10px;
  border: 1px solid #dfe6da;
  border-radius: 8px;
}
</style>
