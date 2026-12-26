<script setup lang="ts">
/**
 * 左栏版本历史：命名打点、列表、恢复、结构 diff、重命名/删除（12.24）。
 * 独立 localStorage；与撤销栈分开。20260919-chenweihua
 * P2-T30-01：命名 + 恢复前存档 + diff + 重命名/删除 + 审计优化。20260923-chenweihua
 * 20261001-chenweihua：数据源改为「后台全量 + 本地草稿合并」（跨设备可见，文档 35 §4.3）；
 *   本地无快照的后台条目（其他设备创建）仅元信息展示，恢复/对比/改名/删除禁用（无快照与后端接口支撑）。
 */

import { type ComponentPublicInstance, computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useDocumentStore, useSelectionStore, useViewportStore } from '../../stores';
import {
  type VersionDiffSummary,
  diffHighlightNodeIds,
  diffVersionSlices,
  formatDiffCounts,
  formatDiffItem
} from '../../core/versionHistory/diff';
import {
  VERSION_LABEL_MAX,
  type VersionEntry,
  decodeVersionData,
  deleteVersion,
  listMergedVersionEntries,
  pushVersion,
  renameVersion
} from '../../core/versionHistory/persist';
import PanelTitleHint from '../commons/PanelTitleHint.vue';

defineOptions({ name: 'StudioVersionPanel' });

/** 不用 document 作变量名，避免与原生 document 混淆。20260923-chenweihua */
const docStore = useDocumentStore();
const selection = useSelectionStore();
const viewport = useViewportStore();
const { version } = storeToRefs(docStore);
/** 后台全量 + 本地草稿合并后的版本列表（异步加载，见 reload）。20261001-chenweihua */
const entries = ref<VersionEntry[]>([]);
/** 后台列表加载中：避免空态提示闪现「还没有版本」。20261001-chenweihua */
const loading = ref(false);
/** 递增请求代号：丢弃切换项目/快速刷新时迟到的旧响应。20261001-chenweihua */
let reloadSeq = 0;
const busyId = ref('');
/** 命名快照草稿；空则落「手动保存」。20260923-chenweihua */
const nameDraft = ref('');
/** 正在展开 diff 的版本 id；再点同一条收起。20260923-chenweihua */
const diffOpenId = ref('');
/** 按需缓存的 diff，不随 document.version 自动重算。20260923-chenweihua */
const cachedDiff = ref<VersionDiffSummary | null>(null);
/** 行内重命名中的版本 id。20260923-chenweihua */
const renameId = ref('');
const renameDraft = ref('');
const renameInputRef = ref<HTMLInputElement | null>(null);
/** 两步删除：第一次点进确认态，第二次才删。20260923-chenweihua */
const pendingDeleteId = ref('');
/** 轻量操作反馈（替代 window.confirm / 缺 toast 基建）。20260923-chenweihua */
const feedback = ref('');
let feedbackTimer = 0;

function bindRenameInput(el: Element | ComponentPublicInstance | null) {
  renameInputRef.value = el instanceof HTMLInputElement ? el : null;
}

const projectId = computed(() => docStore.doc?.id ?? '');

/**
 * 重新拉取版本列表：后台全量（跨设备可见）+ 本地草稿合并。
 * 异步防竞态：项目切换/连续刷新时只接受最新一次响应。20261001-chenweihua
 */
async function reload() {
  const pid = projectId.value;
  const seq = ++reloadSeq;
  loading.value = true;
  const next = await listMergedVersionEntries(pid);
  if (seq !== reloadSeq) return; // 过期响应：已有更新的请求在途，丢弃
  loading.value = false;
  entries.value = next;
}

/**
 * 后台独有条目（其他设备创建、本机无快照 data）：
 * 列表可见，但恢复/对比无快照数据、改名/删除无后端接口 → 相关操作一律禁用。
 * 20261001-chenweihua
 */
function isRemoteOnly(entry: VersionEntry): boolean {
  return entry.data === '';
}

const REMOTE_ONLY_HINT = '跨设备版本，本机无快照，暂不可操作';

function showFeedback(text: string) {
  feedback.value = text;
  if (feedbackTimer) window.clearTimeout(feedbackTimer);
  feedbackTimer = window.setTimeout(() => {
    feedback.value = '';
    feedbackTimer = 0;
  }, 2200);
}

function formatAt(at: number): string {
  const d = new Date(at);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function normalizeLabel(raw: string): string {
  const next = raw.trim().slice(0, VERSION_LABEL_MAX);
  return next || '手动保存';
}

function saveNow() {
  const doc = docStore.doc;
  if (!doc) return;
  const label = normalizeLabel(nameDraft.value);
  const entry = pushVersion(doc.id, doc.pages, label);
  if (entry) {
    nameDraft.value = '';
    showFeedback('已保存版本');
  } else {
    showFeedback('内容未变，未新增版本');
  }
  void reload();
}

/**
 * 恢复前先把当前页树打成「恢复前自动存档」，防误点不可回。
 * 内容与目标版相同则 pushVersion 会跳过，仍安全。20260923-chenweihua
 */
function restore(entry: VersionEntry) {
  if (busyId.value || renameId.value || pendingDeleteId.value) return;
  // 后台独有条目无本地快照，恢复需后端快照详情接口支撑，暂不可用。20261001-chenweihua
  if (isRemoteOnly(entry)) return;
  const doc = docStore.doc;
  if (!doc) return;
  const slices = decodeVersionData(entry.data);
  if (!slices) return;
  busyId.value = entry.id;
  try {
    pushVersion(doc.id, doc.pages, '恢复前自动存档');
    if (!docStore.restorePageSlices(slices)) return;
    selection.clear();
    viewport.fitToCanvas({
      width: docStore.doc?.width ?? 0,
      height: docStore.doc?.height ?? 0
    });
    closeDiff();
    showFeedback('已恢复版本');
    void reload();
  } finally {
    busyId.value = '';
  }
}

/** 按需计算 diff 并缓存；同时高亮当前页变更节点。20260923-chenweihua */
function computeDiffFor(entry: VersionEntry): VersionDiffSummary | null {
  // 后台独有条目无本地快照，无 diff 可比。20261001-chenweihua
  if (isRemoteOnly(entry)) return null;
  const slices = decodeVersionData(entry.data);
  if (!slices) return null;
  const pages = docStore.doc?.pages;
  if (!pages) return null;
  return diffVersionSlices(pages, slices);
}

function highlightFromDiff(summary: VersionDiffSummary) {
  const pageId = docStore.doc?.currentPageId;
  if (!pageId) return;
  const ids = diffHighlightNodeIds(summary, pageId);
  if (ids.length > 0) selection.set(ids);
}

function closeDiff() {
  diffOpenId.value = '';
  cachedDiff.value = null;
}

function toggleDiff(entry: VersionEntry) {
  if (renameId.value || pendingDeleteId.value) return;
  if (diffOpenId.value === entry.id) {
    closeDiff();
    return;
  }
  const summary = computeDiffFor(entry);
  if (!summary) return;
  diffOpenId.value = entry.id;
  cachedDiff.value = summary;
  highlightFromDiff(summary);
}

/** 文档有结构变更且对比展开时，点「刷新对比」才重算（不自动跟 version）。20260923-chenweihua */
function refreshOpenDiff() {
  const id = diffOpenId.value;
  if (!id) return;
  const entry = entries.value.find(item => item.id === id);
  if (!entry) {
    closeDiff();
    return;
  }
  const summary = computeDiffFor(entry);
  if (!summary) {
    closeDiff();
    return;
  }
  cachedDiff.value = summary;
  highlightFromDiff(summary);
  showFeedback('对比已刷新');
}

/** 双击标题或点「重命名」进入行内编辑。20260923-chenweihua */
async function startRename(entry: VersionEntry) {
  if (busyId.value || pendingDeleteId.value) return;
  // 后台独有条目不在本地版本库，无重命名接口。20261001-chenweihua
  if (isRemoteOnly(entry)) return;
  pendingDeleteId.value = '';
  renameId.value = entry.id;
  renameDraft.value = entry.label;
  await nextTick();
  const el = renameInputRef.value;
  if (!el) return;
  el.focus();
  el.select();
}

function commitRename() {
  const id = renameId.value;
  if (!id) return;
  const project = projectId.value;
  renameId.value = '';
  if (!project) return;
  const next = renameDraft.value.trim().slice(0, VERSION_LABEL_MAX);
  renameDraft.value = '';
  if (!next) {
    void reload();
    return;
  }
  const updated = renameVersion(project, id, next);
  if (updated) showFeedback('已重命名');
  void reload();
}

function cancelRename() {
  renameId.value = '';
  renameDraft.value = '';
}

/**
 * 两步删除：对齐项目列表防误删；不走 window.confirm。
 * 20260923-chenweihua
 */
function askDelete(entry: VersionEntry) {
  if (busyId.value || renameId.value) return;
  // 后台独有条目不在本地版本库，无删除接口。20261001-chenweihua
  if (isRemoteOnly(entry)) return;
  const project = projectId.value;
  if (!project) return;
  if (pendingDeleteId.value !== entry.id) {
    pendingDeleteId.value = entry.id;
    return;
  }
  pendingDeleteId.value = '';
  if (!deleteVersion(project, entry.id)) return;
  if (diffOpenId.value === entry.id) closeDiff();
  if (renameId.value === entry.id) cancelRename();
  showFeedback('已删除版本');
  void reload();
}

function cancelPendingDelete() {
  pendingDeleteId.value = '';
}

/** 项目切换时重置行内状态并重拉列表；immediate 让面板打开即加载（pid 为空时安全返回空表）。20261001-chenweihua */
watch(
  projectId,
  () => {
    nameDraft.value = '';
    closeDiff();
    cancelRename();
    pendingDeleteId.value = '';
    void reload();
  },
  { immediate: true }
);

/** 换页后若对比仍开着，刷新高亮到当前页节点。20260923-chenweihua */
watch(
  () => docStore.doc?.currentPageId,
  () => {
    if (cachedDiff.value) highlightFromDiff(cachedDiff.value);
  }
);

onBeforeUnmount(() => {
  if (feedbackTimer) window.clearTimeout(feedbackTimer);
});

/** 仅用于「刷新对比」按钮是否显示提示（有未同步编辑）。不触发重算。20260923-chenweihua */
const docVersionHint = computed(() => version.value);
</script>

<template>
  <div class="studio-versions">
    <h4 class="studio-group__title">
      版本历史
      <PanelTitleHint
        text="后台主存储：在线时全量版本跨设备可见，本机离线编辑自动存草稿、联网后上推。恢复前自动存档；可对比结构差异并高亮当前页变更层；双击名称重命名；删除需点两次确认。其他设备创建的版本本机无快照，暂只读。"
      />
    </h4>

    <p v-if="feedback" class="studio-versions__feedback" role="status">{{ feedback }}</p>

    <div class="studio-prop studio-prop--stack">
      <span class="studio-prop__label">名称</span>
      <div class="studio-prop__body">
        <input
          class="studio-input"
          type="text"
          :maxlength="VERSION_LABEL_MAX"
          placeholder="可选，默认「手动保存」"
          :disabled="!projectId"
          :value="nameDraft"
          @input="nameDraft = ($event.target as HTMLInputElement).value"
          @keydown.enter.prevent="saveNow"
        />
      </div>
    </div>
    <button type="button" class="studio-chip" :disabled="!projectId" @click="saveNow">保存当前版本</button>

    <p v-if="loading" class="studio-panel__empty">正在加载版本…</p>
    <p v-else-if="entries.length === 0" class="studio-panel__empty">还没有版本。保存文档后会自动打点，也可手动保存。</p>
    <article v-for="item in entries" :key="item.id" class="studio-versions__card">
      <div class="studio-versions__body">
        <input
          v-if="renameId === item.id"
          :ref="bindRenameInput"
          class="studio-input studio-versions__rename"
          type="text"
          :maxlength="VERSION_LABEL_MAX"
          :value="renameDraft"
          aria-label="重命名版本"
          @input="renameDraft = ($event.target as HTMLInputElement).value"
          @keydown.enter.prevent="commitRename"
          @keydown.escape.prevent="cancelRename"
          @blur="commitRename"
        />
        <h4
          v-else
          class="studio-versions__title"
          :title="isRemoteOnly(item) ? REMOTE_ONLY_HINT : '双击重命名'"
          @dblclick="startRename(item)"
        >
          {{ item.label }}
        </h4>
        <p class="studio-versions__meta">
          {{ formatAt(item.at) }} · {{ item.by }}
          <template v-if="item.nodeCount">· {{ item.nodeCount }} 节点</template>
        </p>
        <template v-if="diffOpenId === item.id && cachedDiff">
          <p class="studio-versions__diff-sum">
            {{ formatDiffCounts(cachedDiff.counts) }}
            <button
              type="button"
              class="studio-versions__refresh"
              :title="`相对当前文档（v${docVersionHint}）重算`"
              @click="refreshOpenDiff"
            >
              刷新对比
            </button>
          </p>
          <ul v-if="cachedDiff.items.length > 0" class="studio-versions__diff">
            <li
              v-for="(row, index) in cachedDiff.items"
              :key="`${row.kind}-${row.pageId}-${row.nodeId ?? ''}-${index}`"
              class="studio-versions__diff-item"
              :class="`is-${row.kind}`"
            >
              {{ formatDiffItem(row) }}
            </li>
          </ul>
          <p v-if="cachedDiff.truncated" class="studio-versions__trunc">
            还有 {{ cachedDiff.totalItems - cachedDiff.items.length }} 条未显示
          </p>
        </template>
      </div>
      <div class="studio-versions__actions">
        <button
          type="button"
          class="studio-chip"
          :class="{ 'is-active': diffOpenId === item.id }"
          :disabled="!projectId || !!renameId || !!pendingDeleteId || isRemoteOnly(item)"
          :title="isRemoteOnly(item) ? REMOTE_ONLY_HINT : '相对当前文档的结构差异，并高亮当前页变更层'"
          @click="toggleDiff(item)"
        >
          对比
        </button>
        <button
          type="button"
          class="studio-chip"
          :disabled="busyId === item.id || !!renameId || !!pendingDeleteId || isRemoteOnly(item)"
          :title="isRemoteOnly(item) ? REMOTE_ONLY_HINT : '恢复到此版本（恢复前自动存档）'"
          @click="restore(item)"
        >
          恢复
        </button>
        <button
          type="button"
          class="studio-chip"
          :disabled="!projectId || busyId === item.id || !!pendingDeleteId || isRemoteOnly(item)"
          :title="isRemoteOnly(item) ? REMOTE_ONLY_HINT : '重命名此版本'"
          @click="startRename(item)"
        >
          重命名
        </button>
        <template v-if="pendingDeleteId === item.id">
          <button
            type="button"
            class="studio-chip studio-versions__danger is-confirm"
            title="再次点击确认删除"
            @click="askDelete(item)"
          >
            确认删除
          </button>
          <button type="button" class="studio-chip" @click="cancelPendingDelete">取消</button>
        </template>
        <button
          v-else
          type="button"
          class="studio-chip studio-versions__danger"
          :disabled="!projectId || busyId === item.id || !!renameId || isRemoteOnly(item)"
          :title="isRemoteOnly(item) ? REMOTE_ONLY_HINT : '删除此版本（需再确认一次）'"
          @click="askDelete(item)"
        >
          删除
        </button>
      </div>
    </article>
  </div>
</template>

<style scoped>
.studio-versions {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.studio-versions__feedback {
  margin: 0;
  padding: 4px 8px;
  font-size: var(--st-font-size-xs);
  color: var(--st-accent, #2563eb);
  background: color-mix(in srgb, var(--st-accent, #2563eb) 12%, transparent);
  border-radius: var(--studio-radius-sm, 4px);
}

.studio-versions__card {
  display: flex;
  /* 20261001-chenweihua：名称/时间在上、操作按钮在下整行铺开。
     原先是左右并排 + 按钮纵向排列，四个按钮会被压成两三行。 */
  flex-direction: column;
  gap: 6px;
  align-items: stretch;
  padding: 6px 8px;
  background: var(--st-bg-canvas);
  border: 1px solid transparent;
  border-radius: var(--studio-radius-sm, 4px);
}

.studio-versions__card:hover {
  background: var(--st-bg-hover);
}

.studio-versions__body {
  flex: 1 1 auto;
  min-width: 0;
}

.studio-versions__title {
  margin: 0 0 2px;
  font-size: var(--st-font-size-xs);
  font-weight: 600;
  color: var(--st-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: default;
}

.studio-versions__rename {
  width: 100%;
  margin-bottom: 2px;
}

.studio-versions__meta {
  margin: 0;
  font-size: var(--st-font-size-xs);
  color: var(--st-text-3);
}

/*
 * 对比/恢复/重命名/删除 一行横排。
 * 20261001-chenweihua：默认宽度（280px 面板）下四个按钮一行放得下；
 * 留 wrap 是兜底 —— 删除确认态会多出「确认删除/取消」两个按钮、面板也可能被拖窄，
 * 此时若强行 nowrap 会被 .studio-panel__content 的 overflow:hidden 裁掉，按钮点不到。
 * flex:none 防止 flex-shrink 把按钮压扁导致文字溢出；padding 收到 6px 让 5 个按钮也挤得下。
 */
.studio-versions__actions {
  display: flex;
  flex: 0 0 auto;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
}

.studio-versions__actions > .studio-chip {
  flex: none;
  padding: 0 6px;
}

.studio-versions__danger {
  color: var(--st-danger, #dc2626);
}

.studio-versions__danger:hover:not(:disabled),
.studio-versions__danger.is-confirm {
  color: #fff;
  background: var(--st-danger, #dc2626);
  border-color: var(--st-danger, #dc2626);
}

.studio-versions__diff-sum {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  margin: 4px 0 0;
  font-size: var(--st-font-size-xs);
  font-weight: 600;
  color: var(--st-text-2);
}

.studio-versions__refresh {
  margin: 0;
  padding: 0 4px;
  font: inherit;
  font-weight: 500;
  color: var(--st-accent, #2563eb);
  background: transparent;
  border: none;
  cursor: pointer;
}

.studio-versions__refresh:hover {
  text-decoration: underline;
}

.studio-versions__diff {
  max-height: 160px;
  margin: 4px 0 0;
  padding: 0;
  overflow: auto;
  list-style: none;
}

.studio-versions__trunc {
  margin: 4px 0 0;
  font-size: 11px;
  color: var(--st-text-3);
}

.studio-versions__diff-item {
  margin: 0;
  padding: 2px 0;
  font-size: 11px;
  line-height: 1.35;
  color: var(--st-text-2);
  font-variant-numeric: tabular-nums;
}

.studio-versions__diff-item.is-page-added,
.studio-versions__diff-item.is-node-added {
  color: var(--st-success, #16a34a);
}

.studio-versions__diff-item.is-page-removed,
.studio-versions__diff-item.is-node-removed {
  color: var(--st-danger, #dc2626);
}

.studio-versions__diff-item.is-node-changed,
.studio-versions__diff-item.is-page-background {
  color: var(--st-accent, #2563eb);
}
</style>
