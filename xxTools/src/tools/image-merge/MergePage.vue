<script setup lang="ts">
import {
  computed,
  nextTick,
  onMounted,
  onUnmounted,
  ref,
  shallowRef,
  watch,
} from "vue";
import {
  decodePicture,
  gridFrames,
  longFrames,
  pictureBounds,
  radians,
  rotatedSize,
  releasePicture,
  renderImage,
} from "./composition";
import type { Frame, Picture } from "./composition";
import { openDrafts, readDraft, writeDraft } from "./drafts";
import RotationControl from "./RotationControl.vue";
import templateData from "./layouts.json";

const templates: Record<string, number[][][]> = templateData;
const counts = Object.keys(templates).map(Number);
const ratios = ["1:1", "3:4", "9:16", "4:3", "16:9"];
const resolutions = [
  { label: "普通", width: 768 },
  { label: "标准", width: 1080 },
  { label: "高清", width: 1536 },
  { label: "超清", width: 2160 },
];
const formats = ["jpg", "png", "webp"];
const colors = [
  "#ffffff",
  "#000000",
  "#2563eb",
  "#22c55e",
  "#f97316",
  "#fde68a",
];
const sliders = [
  { label: "边距", key: "margin", max: 50 },
  { label: "间距", key: "gap", max: 40 },
  { label: "圆角", key: "radius", max: 32 },
] as const;

const mode = ref<"grid" | "long">("grid");
const vertical = ref(true);
const count = ref(2);
const layout = ref(0);
const ratio = ref("1:1");
const canvasAngle = ref(0);
const settings = ref({
  margin: 0,
  gap: 0,
  radius: 0,
  background: "#ffffff",
  format: "jpg",
  quality: 100,
});
const width = ref(2160);
const pictures = shallowRef<(Picture | undefined)[]>([]);
const selected = ref(-1);
const fileInput = ref<HTMLInputElement>();
const gallery = ref<HTMLElement>();
const error = ref("");
const importing = ref(false);
const exporting = ref(false);
const dropActive = ref(false);
const pictureDrag = ref<{
  source: number;
  pointerId: number;
  x: number;
  y: number;
  panning: boolean;
  moving: boolean;
  destination: number | null;
}>();
let targetIndex: number | undefined;
let disposed = false;

const visiblePictures = computed(() =>
  mode.value === "grid"
    ? pictures.value.slice(0, count.value)
    : pictures.value.filter((picture): picture is Picture => !!picture),
);
const hasPictures = computed(() => visiblePictures.value.some(Boolean));
const composition = computed(() => {
  const { margin, gap } = settings.value;
  if (mode.value === "long") {
    return {
      ...longFrames(
        visiblePictures.value as Picture[],
        vertical.value,
        width.value,
        margin,
        gap,
      ),
      crop: false,
      angle: canvasAngle.value,
    };
  }
  const [w, h] = ratio.value.split(":").map(Number);
  const height = Math.round((width.value * h) / w);
  return {
    width: width.value,
    height,
    crop: true,
    angle: canvasAngle.value,
    frames: gridFrames(
      templates[count.value][layout.value],
      width.value,
      height,
      margin,
      gap,
    ),
  };
});
const rotatedCanvas = computed(() => {
  const { width, height, angle } = composition.value;
  return rotatedSize(width, height, angle);
});
const activePicture = computed(() => visiblePictures.value[selected.value]);

function snapshot() {
  return {
    pictures: pictures.value,
    mode: mode.value,
    vertical: vertical.value,
    count: count.value,
    layout: layout.value,
    ratio: ratio.value,
    canvasAngle: canvasAngle.value,
    selected: selected.value,
  };
}

type EditState = ReturnType<typeof snapshot>;
const undoStack = shallowRef<EditState[]>([]);
const redoStack = shallowRef<EditState[]>([]);
const loadedPictures = new Set<Picture>();

function rememberEdit(before = snapshot()) {
  undoStack.value = [...undoStack.value.slice(-29), before];
  redoStack.value = [];
  const retained = new Set<HTMLImageElement>();
  for (const state of [snapshot(), ...undoStack.value]) {
    for (const picture of state.pictures) {
      if (picture) retained.add(picture.element);
    }
  }
  for (const picture of loadedPictures) {
    if (retained.has(picture.element)) continue;
    releasePicture(picture);
    loadedPictures.delete(picture);
  }
}

function restoreEdit(redo = false) {
  if (importing.value || pictureDrag.value) return;
  const from = redo ? redoStack : undoStack;
  const to = redo ? undoStack : redoStack;
  const state = from.value.at(-1);
  if (!state) return;
  to.value = [...to.value, snapshot()];
  from.value = from.value.slice(0, -1);
  applyEditState(state);
  error.value = "";
}

function applyEditState(state: EditState) {
  pictures.value = state.pictures;
  mode.value = state.mode;
  vertical.value = state.vertical;
  count.value = state.count;
  layout.value = state.layout;
  ratio.value = state.ratio;
  canvasAngle.value = state.canvasAngle;
  selected.value = state.selected;
}

function draftSnapshot() {
  return {
    ...snapshot(),
    width: width.value,
    settings: { ...settings.value },
  };
}

type StoredDraft = Omit<ReturnType<typeof draftSnapshot>, "pictures"> & {
  pictures: (Omit<Picture, "element"> | undefined)[];
};

const loadingDraft = ref(true);
const draftWarning = ref("");
let draftStore: { database: IDBDatabase; key: IDBValidKey } | undefined;
let saveTimer: ReturnType<typeof setTimeout> | undefined;

function saveDraft() {
  if (saveTimer === undefined || !draftStore) return;
  clearTimeout(saveTimer);
  saveTimer = undefined;
  const state = draftSnapshot();
  const draft: StoredDraft = {
    ...state,
    pictures: state.pictures.map((picture) => {
      if (!picture) return undefined;
      const { source, angle, zoom, x, y } = picture;
      return { source, angle, zoom, x, y };
    }),
  };
  const { database, key } = draftStore;
  void writeDraft(database, key, draft)
    .then(() => {
      draftWarning.value = "";
    })
    .catch(() => {
      draftWarning.value = "自动保存失败，刷新可能丢失最新修改。";
    });
}

watch(draftSnapshot, () => {
  if (loadingDraft.value || !draftStore) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveDraft, 150);
});

function saveWhenHidden() {
  if (document.visibilityState === "hidden") saveDraft();
}

async function restoreDraft() {
  try {
    const url = new URL(location.href);
    let id = url.searchParams.get("draft");
    if (!id) {
      id = crypto.randomUUID();
      url.searchParams.set("draft", id);
      history.replaceState(null, "", url.href);
    }
    const [database, tab] = await Promise.all([
      openDrafts(),
      globalThis.chrome?.tabs?.getCurrent(),
    ]);
    const key = [tab?.id ?? 0, id];
    const draft = await readDraft<StoredDraft>(database, key);
    if (draft) {
      let failedImages = 0;
      const restored = await Promise.all(
        draft.pictures.map(async (stored) => {
          if (!stored) return undefined;
          try {
            const picture = await decodePicture(stored.source);
            return { ...picture, ...stored };
          } catch {
            failedImages++;
            return undefined;
          }
        }),
      );
      if (disposed) {
        restored.forEach(releasePicture);
        return;
      }
      restored.forEach((picture) => {
        if (picture) loadedPictures.add(picture);
      });
      applyEditState({
        ...draft,
        selected: failedImages ? -1 : draft.selected,
        pictures: draft.mode === "long" ? restored.filter(Boolean) : restored,
      });
      width.value = draft.width;
      settings.value = draft.settings;
      if (failedImages) error.value = `有 ${failedImages} 张草稿图片无法恢复。`;
    }
    if (!disposed) draftStore = { database, key };
  } catch {
    draftWarning.value = "无法读取本地草稿，当前页面的编辑可能无法保存。";
  } finally {
    await nextTick();
    loadingDraft.value = false;
  }
}

function selectLayout(nextCount: number, index = 0, scroll = false) {
  if (importing.value) return;
  if (count.value !== nextCount || layout.value !== index) rememberEdit();
  chooseLayout(nextCount, index, scroll);
}

function chooseLayout(nextCount: number, index = 0, scroll = false) {
  pictureDrag.value = undefined;
  count.value = nextCount;
  layout.value = index;
  selected.value = -1;
  if (scroll)
    void nextTick(() => {
      const group = gallery.value?.querySelector<HTMLElement>(
        `#templates-${nextCount}`,
      );
      if (group && gallery.value) gallery.value.scrollTop = group.offsetTop;
    });
}

function setMode(nextMode: "grid" | "long") {
  if (mode.value === nextMode || importing.value) return;
  rememberEdit();
  selected.value = -1;
  pictureDrag.value = undefined;
  if (nextMode === "grid" && pictures.value.length > count.value)
    chooseLayout(Math.min(16, pictures.value.length), 0, true);
  if (nextMode === "long") pictures.value = pictures.value.filter(Boolean);
  mode.value = nextMode;
}

function pickFiles(index?: number) {
  if (importing.value || !fileInput.value) return;
  targetIndex = index;
  fileInput.value.multiple = index === undefined;
  fileInput.value.click();
}

async function loadFiles(
  source: File[] | (() => Promise<File[]>),
  index?: number,
) {
  if (importing.value || (Array.isArray(source) && !source.length)) return;
  importing.value = true;
  pictureDrag.value = undefined;
  error.value = "";
  const limit = index !== undefined ? 1 : mode.value === "grid" ? 16 : 50;
  try {
    const files = Array.isArray(source) ? source : await source();
    if (disposed) return;
    if (!files.length) {
      error.value = "剪贴板中没有图片，请先复制图片或截图。";
      return;
    }
    const results = await Promise.allSettled(
      files.slice(0, limit).map(decodePicture),
    );
    const decoded = results.flatMap((result) =>
      result.status === "fulfilled" ? [result.value] : [],
    );
    if (disposed) {
      decoded.forEach(releasePicture);
      return;
    }
    if (decoded.length) {
      rememberEdit();
      decoded.forEach((picture) => loadedPictures.add(picture));
      if (index !== undefined) {
        const next = pictures.value.slice();
        next[index] = decoded[0];
        pictures.value = next;
        selected.value = index;
      } else {
        if (mode.value === "grid" && decoded.length > count.value)
          chooseLayout(decoded.length, 0, true);
        pictures.value = decoded;
        selected.value = -1;
      }
    }
    if (index !== undefined && decoded.length && files.length > 1) {
      error.value = "已将第一张图片放入选中的格子。";
      return;
    }
    const skipped = files.length - decoded.length;
    if (skipped)
      error.value = `有 ${skipped} 张图片未导入。请检查文件格式和图片数量（最多 ${limit} 张）。`;
  } catch {
    error.value = "无法读取剪贴板。请复制图片后，按 Ctrl+V 或 ⌘V 粘贴。";
  } finally {
    importing.value = false;
  }
}

function pasteIntoFrame(source: File[] | (() => Promise<File[]>)) {
  if (importing.value) return;
  let index = selected.value;
  if (index < 0 && mode.value === "grid") {
    index = composition.value.frames.findIndex(
      (_, slot) => !visiblePictures.value[slot],
    );
  }
  if (index < 0 && !hasPictures.value) index = 0;
  if (index < 0) {
    error.value = "请先选中要替换的图片格子。";
    return;
  }
  void loadFiles(source, index);
}

function isTextEditor(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      !!target.closest("textarea, input:not([type=range]):not([type=color])"))
  );
}

function onPaste(event: ClipboardEvent) {
  if (loadingDraft.value) return;
  if (isTextEditor(event.target)) return;
  const files = Array.from(event.clipboardData?.files ?? []).filter((file) =>
    file.type.startsWith("image/"),
  );
  if (!files.length) return;
  event.preventDefault();
  pasteIntoFrame(files);
}

function pasteFromClipboard() {
  pasteIntoFrame(async () => {
    if (globalThis.chrome?.permissions) {
      const granted = await chrome.permissions.request({
        permissions: ["clipboardRead"],
      });
      if (!granted) throw new Error("未授予剪贴板读取权限");
    }
    const items = await navigator.clipboard.read();
    const files: File[] = [];
    for (const item of items) {
      const type = item.types.find((mime) => mime.startsWith("image/"));
      if (type) {
        const blob = await item.getType(type);
        files.push(new File([blob], "clipboard-image", { type }));
      }
    }
    return files;
  });
}

function onFileInput(event: Event) {
  const input = event.target as HTMLInputElement;
  const files = Array.from(input.files ?? []);
  input.value = "";
  void loadFiles(files, targetIndex);
}

function dropFiles(event: DragEvent, index?: number) {
  dropActive.value = false;
  const files = Array.from(event.dataTransfer?.files ?? []);
  void loadFiles(
    files,
    index !== undefined && files.length === 1 ? index : undefined,
  );
}

function clear() {
  pictureDrag.value = undefined;
  rememberEdit();
  pictures.value = [];
  selected.value = -1;
  error.value = "";
}

function replacePicture(index: number, picture?: Picture) {
  const next = pictures.value.slice();
  if (!picture && mode.value === "long") next.splice(index, 1);
  else next[index] = picture;
  pictures.value = next;
}

function removePicture() {
  const index = selected.value;
  rememberEdit();
  replacePicture(index);
  selected.value = -1;
}

function movePicture(index: number, destination: number) {
  if (
    importing.value ||
    !visiblePictures.value[index] ||
    !composition.value.frames[destination] ||
    index === destination
  )
    return;
  const next = pictures.value.slice();
  rememberEdit();
  [next[destination], next[index]] = [next[index], next[destination]];
  pictures.value = next;
  selected.value = destination;
}

const clampPosition = (value: number) => Math.max(-1, Math.min(1, value));
function zoomPicture(index: number, zoom: number) {
  const picture = pictures.value[index];
  if (picture)
    replacePicture(index, { ...picture, zoom: Math.min(5, Math.max(1, zoom)) });
}

function startPictureDrag(event: PointerEvent, index: number) {
  if (importing.value || !event.isPrimary || event.button !== 0) return;
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  pictureDrag.value = {
    source: index,
    pointerId: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    panning: mode.value === "grid" && event.altKey,
    moving: false,
    destination: null,
  };
}

function frameUnderPointer(event: PointerEvent): number | null {
  const frame = document
    .elementFromPoint(event.clientX, event.clientY)
    ?.closest<HTMLElement>(".canvas [data-frame-index]");
  return frame ? Number(frame.dataset.frameIndex) : null;
}

function updatePictureDrag(event: PointerEvent) {
  const drag = pictureDrag.value;
  if (!drag || drag.pointerId !== event.pointerId) return;
  const dx = event.clientX - drag.x;
  const dy = event.clientY - drag.y;
  if (!drag.moving && Math.hypot(dx, dy) < 5) return;
  if (!drag.moving && drag.panning) rememberEdit();
  drag.moving = true;
  drag.x = event.clientX;
  drag.y = event.clientY;
  if (!drag.panning) {
    drag.destination = frameUnderPointer(event);
    return;
  }

  const index = drag.source;
  const picture = visiblePictures.value[index];
  const frame = composition.value.frames[index];
  if (!picture || !frame) return;
  const bounds = pictureBounds(picture, frame);
  const canvas = (event.currentTarget as HTMLElement).closest<HTMLElement>(
    ".canvas-stage",
  );
  if (!canvas) return;
  const scale =
    rotatedCanvas.value.width / canvas.getBoundingClientRect().width;
  const angle = radians(canvasAngle.value + picture.angle);
  const localX = dx * Math.cos(angle) + dy * Math.sin(angle);
  const localY = dy * Math.cos(angle) - dx * Math.sin(angle);
  const required = rotatedSize(frame.width, frame.height, picture.angle);
  const overflowX = bounds.width - required.width;
  const overflowY = bounds.height - required.height;
  replacePicture(index, {
    ...picture,
    x:
      overflowX > 0
        ? clampPosition(picture.x - (localX * scale * 2) / overflowX)
        : picture.x,
    y:
      overflowY > 0
        ? clampPosition(picture.y - (localY * scale * 2) / overflowY)
        : picture.y,
  });
}

function finishPictureDrag(event: PointerEvent) {
  const drag = pictureDrag.value;
  if (!drag || drag.pointerId !== event.pointerId) return;
  pictureDrag.value = undefined;
  selected.value = drag.source;
  if (drag.moving && !drag.panning) {
    const destination = frameUnderPointer(event);
    if (destination !== null) movePicture(drag.source, destination);
  }
}

function cancelPictureDrag(event: PointerEvent) {
  if (pictureDrag.value?.pointerId === event.pointerId)
    pictureDrag.value = undefined;
}

function rotatePicture(angle: number, remember: boolean) {
  const picture = activePicture.value;
  if (!picture || picture.angle === angle) return;
  if (remember) rememberEdit();
  replacePicture(selected.value, { ...picture, angle });
}

function rotateCanvas(angle: number, remember: boolean) {
  if (canvasAngle.value === angle) return;
  if (remember) rememberEdit();
  canvasAngle.value = angle;
}

function frameStyle(frame: Frame) {
  const { width, height } = composition.value;
  return {
    left: `${(frame.x / width) * 100}%`,
    top: `${(frame.y / height) * 100}%`,
    width: `${(frame.width / width) * 100}%`,
    height: `${(frame.height / height) * 100}%`,
    borderRadius: `${(settings.value.radius / width) * 100}cqw`,
  };
}

function pictureStyle(picture: Picture, frame: Frame) {
  const bounds = pictureBounds(picture, frame, composition.value.crop);
  return {
    left: `${(bounds.x / frame.width) * 100}%`,
    top: `${(bounds.y / frame.height) * 100}%`,
    width: `${(bounds.width / frame.width) * 100}%`,
    height: `${(bounds.height / frame.height) * 100}%`,
    transform: `rotate(${picture.angle}deg)`,
  };
}

async function download() {
  if (exporting.value || !hasPictures.value) return;
  exporting.value = true;
  error.value = "";
  try {
    const exportSettings = { ...settings.value };
    const blob = await renderImage(
      composition.value,
      visiblePictures.value,
      exportSettings,
    );
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `图片拼接-${Date.now()}.${exportSettings.format}`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    error.value = "导出失败，请降低分辨率后重试。";
  } finally {
    exporting.value = false;
  }
}

function onHistoryShortcut(event: KeyboardEvent) {
  if (
    !(event.metaKey || event.ctrlKey) ||
    event.altKey ||
    isTextEditor(event.target) ||
    !["z", "y"].includes(event.key.toLowerCase())
  )
    return;
  event.preventDefault();
  restoreEdit(event.shiftKey || event.key.toLowerCase() === "y");
}

onMounted(() => {
  void restoreDraft();
  window.addEventListener("pagehide", saveDraft);
  document.addEventListener("visibilitychange", saveWhenHidden);
  window.addEventListener("paste", onPaste);
  window.addEventListener("keydown", onHistoryShortcut);
});
onUnmounted(() => {
  saveDraft();
  window.removeEventListener("pagehide", saveDraft);
  document.removeEventListener("visibilitychange", saveWhenHidden);
  window.removeEventListener("paste", onPaste);
  disposed = true;
  window.removeEventListener("keydown", onHistoryShortcut);
  loadedPictures.forEach(releasePicture);
});
</script>

<template>
  <header class="editor-header">
    <span class="brand"
      ><span class="brand-mark" aria-hidden="true">xx</span> xxTools</span
    >
    <h1>
      图片拼接
      <span class="header-detail"
        >｜
        {{
          mode === "grid"
            ? `合并 ${count} 张图片 · 布局 ${layout + 1}`
            : vertical
              ? "纵向长图"
              : "横向长图"
        }}</span
      >
    </h1>
  </header>
  <p v-if="loadingDraft" class="draft-status" role="status">正在恢复草稿…</p>
  <main v-else class="editor">
    <aside class="panel layout-panel" aria-label="拼接布局">
      <div class="layout-controls">
        <div class="mode-switch">
          <button :aria-pressed="mode === 'grid'" @click="setMode('grid')">
            布局拼接
          </button>
          <button :aria-pressed="mode === 'long'" @click="setMode('long')">
            长图拼接
          </button>
        </div>
        <div v-if="mode === 'grid'" class="count-picker">
          <button
            v-for="n in counts.slice(1, 6)"
            :key="n"
            :aria-pressed="count === n"
            @click="selectLayout(n, 0, true)"
          >
            {{ n }}
          </button>
          <select
            aria-label="更多图片数量"
            :value="count >= 7 ? count : ''"
            @change="
              selectLayout(
                Number(($event.target as HTMLSelectElement).value),
                0,
                true,
              )
            "
          >
            <option value="" disabled>7+</option>
            <option v-for="n in counts.slice(6)" :key="n" :value="n">
              {{ n }}
            </option>
          </select>
        </div>
        <div v-else class="direction-picker">
          <button
            :aria-pressed="vertical"
            @click="!vertical && (rememberEdit(), (vertical = true))"
          >
            纵向
          </button>
          <button
            :aria-pressed="!vertical"
            @click="vertical && (rememberEdit(), (vertical = false))"
          >
            横向
          </button>
        </div>
      </div>
      <div v-if="mode === 'grid'" ref="gallery" class="gallery">
        <section
          v-for="n in counts"
          :id="`templates-${n}`"
          :key="n"
          class="template-group"
        >
          <h2>{{ n }}</h2>
          <div class="template-grid">
            <button
              v-for="(template, index) in templates[n]"
              :key="index"
              :aria-label="`${n} 张图片，布局 ${index + 1}`"
              :aria-pressed="n === count && index === layout"
              @click="selectLayout(n, index)"
            >
              <span
                v-for="([x, y, w, h], cell) in template"
                :key="cell"
                :style="{
                  left: x + '%',
                  top: y + '%',
                  width: w + '%',
                  height: h + '%',
                }"
              ></span>
            </button>
          </div>
        </section>
      </div>
    </aside>

    <section
      class="panel workspace"
      aria-label="图片编辑区"
      @dragover.prevent="dropActive = true"
      @drop.prevent="dropFiles($event)"
      @dragleave.self="dropActive = false"
    >
      <div class="toolbar">
        <div class="history-actions">
          <button
            class="outline-button history-button"
            aria-label="撤回"
            title="撤回（⌘Z）"
            :disabled="importing || !!pictureDrag || !undoStack.length"
            @click="restoreEdit()"
          >
            <span aria-hidden="true">↶</span>
          </button>
          <button
            class="outline-button history-button"
            aria-label="重做"
            title="重做（⌘⇧Z）"
            :disabled="importing || !!pictureDrag || !redoStack.length"
            @click="restoreEdit(true)"
          >
            <span aria-hidden="true">↷</span>
          </button>
        </div>
        <button
          class="clear-button"
          :disabled="importing || !pictures.length"
          @click="clear"
        >
          <span aria-hidden="true">⊗</span> 清空
        </button>
        <div class="actions">
          <input
            ref="fileInput"
            type="file"
            accept="image/*"
            hidden
            @change="onFileInput"
          />
          <button
            class="outline-button"
            :disabled="importing"
            @click="pickFiles()"
          >
            <span aria-hidden="true">▣</span>
            {{ importing ? "读取中…" : "选择多张图片" }}
          </button>
          <button
            class="outline-button"
            :disabled="importing"
            @click="pasteFromClipboard"
          >
            粘贴图片
          </button>
          <button
            class="primary-button download"
            :disabled="!hasPictures || exporting || importing"
            @click="download"
          >
            <span aria-hidden="true">↓</span>
            {{ exporting ? "导出中…" : "下载" }}
          </button>
        </div>
      </div>
      <p v-if="draftWarning" class="error" role="status">{{ draftWarning }}</p>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <div v-if="activePicture" class="picture-toolbar" aria-label="当前图片">
        <span>图片 {{ selected + 1 }}</span>
        <button
          :disabled="importing || selected === 0"
          @click="movePicture(selected, selected - 1)"
        >
          前移
        </button>
        <button
          :disabled="importing || selected === composition.frames.length - 1"
          @click="movePicture(selected, selected + 1)"
        >
          后移
        </button>
        <label v-if="mode === 'grid'"
          >缩放
          <input
            type="range"
            min="1"
            max="5"
            step="0.01"
            :value="activePicture.zoom"
            @input="
              zoomPicture(
                selected,
                Number(($event.target as HTMLInputElement).value),
              )
            "
          />
          <span>{{ Math.round(activePicture.zoom * 100) }}%</span>
        </label>
        <RotationControl
          :key="selected"
          label="图片旋转"
          :angle="activePicture.angle"
          :disabled="importing || !!pictureDrag"
          @rotate="rotatePicture"
        />
        <button :disabled="importing" @click="pickFiles(selected)">替换</button>
        <button :disabled="importing" @click="removePicture">移除</button>
        <small v-if="mode === 'grid'" class="drag-hint"
          >拖动换位 · Alt + 拖动调整裁剪</small
        >
      </div>
      <div v-else-if="selected >= 0" class="picture-toolbar">
        <span>格子 {{ selected + 1 }}</span>
        <button :disabled="importing" @click="pickFiles(selected)">
          添加图片
        </button>
      </div>
      <div
        class="canvas-stage"
        :style="{
          aspectRatio: `${rotatedCanvas.width} / ${rotatedCanvas.height}`,
        }"
      >
        <div
          class="canvas"
          :class="{ 'drop-active': dropActive, empty: !hasPictures }"
          :style="{
            width: `${(composition.width / rotatedCanvas.width) * 100}%`,
            height: `${(composition.height / rotatedCanvas.height) * 100}%`,
            transform: `translate(-50%, -50%) rotate(${canvasAngle}deg)`,
            backgroundColor: settings.background,
          }"
          @dragleave.self="dropActive = false"
        >
          <template v-for="(frame, index) in composition.frames" :key="index">
            <button
              v-if="visiblePictures[index]"
              class="frame picture"
              :class="{
                selected: index === selected,
                'drag-source':
                  pictureDrag?.moving &&
                  !pictureDrag.panning &&
                  pictureDrag.source === index,
                'drag-target':
                  pictureDrag?.destination === index &&
                  pictureDrag.source !== index,
              }"
              :data-frame-index="index"
              :aria-label="`编辑图片 ${index + 1}`"
              :aria-pressed="index === selected"
              :style="frameStyle(frame)"
              @click="!$event.detail && (selected = index)"
              @dblclick="pickFiles(index)"
              @pointerdown="startPictureDrag($event, index)"
              @pointermove="updatePictureDrag"
              @pointerup="finishPictureDrag"
              @pointercancel="cancelPictureDrag"
              @lostpointercapture="cancelPictureDrag"
              @drop.stop.prevent="dropFiles($event, index)"
            >
              <img
                :src="visiblePictures[index].element.src"
                alt=""
                :style="pictureStyle(visiblePictures[index], frame)"
                draggable="false"
              />
            </button>
            <button
              v-else
              class="frame placeholder"
              :class="{
                selected: index === selected,
                'drag-target': pictureDrag?.destination === index,
              }"
              :data-frame-index="index"
              :aria-label="`选择空格 ${index + 1}`"
              :aria-pressed="index === selected"
              :style="frameStyle(frame)"
              :disabled="importing"
              @click="selected = index"
              @dblclick="pickFiles(index)"
              @drop.stop.prevent="dropFiles($event, index)"
            >
              <span aria-hidden="true">+</span>
            </button>
          </template>
          <button
            v-if="!hasPictures"
            class="empty-picker"
            :disabled="importing"
            @click="pickFiles()"
          >
            <strong><span aria-hidden="true">▣</span> 选择多张图片</strong>
            <span>支持拖放图片或直接粘贴</span>
          </button>
        </div>
      </div>
      <Teleport to="body">
        <img
          v-if="
            pictureDrag?.moving &&
            !pictureDrag.panning &&
            visiblePictures[pictureDrag.source]
          "
          class="picture-drag-preview"
          :src="visiblePictures[pictureDrag.source]?.element.src"
          :style="{ left: pictureDrag.x + 'px', top: pictureDrag.y + 'px' }"
          alt=""
          draggable="false"
        />
      </Teleport>
    </section>

    <aside class="panel settings" aria-label="图片拼接设置">
      <section class="setting-section canvas-settings">
        <h2>画布设置</h2>
        <div v-if="mode === 'grid'" class="ratio-picker">
          <button
            v-for="value in ratios"
            :key="value"
            :aria-pressed="ratio === value"
            @click="ratio !== value && (rememberEdit(), (ratio = value))"
          >
            {{ value }}
          </button>
        </div>
        <RotationControl
          label="整体旋转"
          :angle="canvasAngle"
          :disabled="!!pictureDrag"
          @rotate="rotateCanvas"
        />
      </section>
      <section class="setting-section style-settings">
        <h2>样式设置</h2>
        <label
          v-for="{ label, key, max } in sliders"
          :key="key"
          class="style-row"
        >
          <span>{{ label }}</span><output>{{ settings[key] }}px</output>
          <input
            v-model.number="settings[key]"
            type="range"
            min="0"
            :max="max"
            :aria-label="label"
            :style="{ '--progress': (settings[key] / max) * 100 + '%' }"
          />
        </label>
        <div class="background-row">
          <span>背景</span
          ><span
            class="current-swatch"
            :style="{ background: settings.background }"
            aria-hidden="true"
          ></span>
          <div class="swatches">
            <button
              v-for="color in colors"
              :key="color"
              :style="{ background: color }"
              :aria-label="`背景色 ${color}`"
              @click="settings.background = color"
            ></button>
            <input
              v-model="settings.background"
              type="color"
              aria-label="自定义背景颜色"
            />
          </div>
        </div>
      </section>
      <section class="setting-section export-settings">
        <h2>导出设置</h2>
        <div class="resolutions">
          <button
            v-for="resolution in resolutions"
            :key="resolution.width"
            :aria-pressed="width === resolution.width"
            @click="width = resolution.width"
          >
            {{ resolution.label }}<small>{{ resolution.width }}</small>
          </button>
        </div>
        <label class="quality-row">
          <span>质量</span>
          <input
            v-model.number="settings.quality"
            type="range"
            min="60"
            max="100"
            aria-label="质量"
            :disabled="settings.format === 'png'"
            :style="{ '--progress': (settings.quality - 60) * 2.5 + '%' }"
          />
          <output>{{ settings.quality }}%</output>
        </label>
        <div class="formats">
          <button
            v-for="format in formats"
            :key="format"
            :aria-pressed="settings.format === format"
            @click="settings.format = format"
          >
            {{ format === "webp" ? "WebP" : format.toUpperCase() }}
          </button>
        </div>
      </section>
    </aside>
  </main>
</template>

<style src="./editor.css"></style>
