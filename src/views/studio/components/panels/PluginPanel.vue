<script setup lang="ts">
/**
 * 左栏插件页：读本地目录，一次只跑一个 iframe。
 * sandbox 只有 allow-scripts。停止时拆掉 iframe 并收口撤销。
 * 20260919-chenweihua
 */

import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useDocumentStore, useSelectionStore } from '../../stores';
import { type PluginManifest, parseManifest } from '../../core/plugin/protocol';
import { PluginSession } from '../../core/plugin/session';
import { createPluginApi } from '../../core/plugin/bridge';
import { buildPluginSrcdoc } from '../../core/plugin/srcdoc';
import { pluginNotice } from '../../core/plugin/notice';

interface ListedPlugin {
  folder: string;
  manifest: PluginManifest;
}

const document = useDocumentStore();
const selection = useSelectionStore();
const { version, currentPage } = storeToRefs(document);
const { selectedIds } = storeToRefs(selection);

const listed = ref<ListedPlugin[]>([]);
const loadError = ref('');
const runningFolder = ref('');
const srcdoc = ref('');
const hasUi = ref(false);
const frame = ref<HTMLIFrameElement | null>(null);
let session: PluginSession | null = null;

function asset(path: string): string {
  const base = import.meta.env.BASE_URL || '/';
  return `${base.endsWith('/') ? base : `${base}/`}${path}`;
}

async function readText(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`读取失败 ${res.status}`);
  return res.text();
}

async function loadCatalog() {
  loadError.value = '';
  try {
    const index = JSON.parse(await readText(asset('studio-plugins/index.json'))) as { plugins?: unknown };
    const folders = Array.isArray(index.plugins)
      ? index.plugins.filter((item): item is string => typeof item === 'string')
      : [];
    const next: ListedPlugin[] = [];
    for (const folder of folders) {
      if (!/^[a-z0-9-]+$/.test(folder)) continue;
      // eslint-disable-next-line no-await-in-loop -- 插件清单逐个读取：并发打开大量文件反而更慢，且失败要能定位到具体插件目录
      const parsed = parseManifest(JSON.parse(await readText(asset(`studio-plugins/${folder}/manifest.json`))));
      if (!parsed.ok) {
        loadError.value = `${folder}: ${parsed.error}`;
        continue;
      }
      next.push({ folder, manifest: parsed.manifest });
    }
    listed.value = next;
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '插件目录读取失败';
  }
}

function post(data: unknown) {
  const win = frame.value?.contentWindow;
  if (!win || !session || session.stopped) return;
  // 20261016 安全修复：srcdoc + sandbox=allow-scripts 的插件帧为不透明源（origin 'null'），
  // 固定 targetOrigin 为 'null'，不再用 '*' 向任意嵌套帧广播。
  win.postMessage(data, 'null');
}

function onMessage(event: MessageEvent) {
  const win = frame.value?.contentWindow;
  if (!win || event.source !== win) return;
  if (event.origin !== 'null') return;
  const res = session?.accept(event.data);
  if (res) win.postMessage(res, 'null');
}

function stop() {
  window.removeEventListener('message', onMessage);
  session?.stop();
  session = null;
  document.commitPluginEdits();
  runningFolder.value = '';
  srcdoc.value = '';
  hasUi.value = false;
}

async function start(item: ListedPlugin) {
  stop();
  try {
    const sdk = await readText(asset('studio-plugin-sdk/studio.js'));
    const main = await readText(asset(`studio-plugins/${item.folder}/${item.manifest.main}`));
    const ui = item.manifest.ui ? await readText(asset(`studio-plugins/${item.folder}/${item.manifest.ui}`)) : '';
    session = new PluginSession(createPluginApi(), item.manifest.permissions, undefined, message => {
      pluginNotice.value = message || '插件已停止';
      stop();
    });
    window.addEventListener('message', onMessage);
    hasUi.value = Boolean(item.manifest.ui);
    runningFolder.value = item.folder;
    srcdoc.value = buildPluginSrcdoc(sdk, main, ui, window.location.origin);
  } catch (error) {
    stop();
    loadError.value = error instanceof Error ? error.message : '插件启动失败';
  }
}

watch(selectedIds, () => post({ kind: 'event', name: 'selectionchange', payload: null }));
watch(version, () => post({ kind: 'event', name: 'documentchange', payload: null }));
watch(
  () => currentPage.value?.id,
  () => post({ kind: 'event', name: 'pagechange', payload: null })
);

onMounted(loadCatalog);
onBeforeUnmount(stop);
</script>

<template>
  <p v-if="loadError" class="studio-panel__empty">{{ loadError }}</p>
  <p v-if="pluginNotice" class="studio-panel__hint">{{ pluginNotice }}</p>
  <p v-if="listed.length === 0 && !loadError" class="studio-panel__empty">没有本地插件</p>
  <div v-for="item in listed" :key="item.folder" class="studio-plugin-row">
    <div class="studio-plugin-row__meta">
      <span class="studio-plugin-row__name">{{ item.manifest.name }}</span>
      <span class="studio-plugin-row__ver">{{ item.manifest.version }}</span>
    </div>
    <button v-if="runningFolder !== item.folder" type="button" class="studio-chip" @click="start(item)">运行</button>
    <button v-else type="button" class="studio-chip" @click="stop">停止</button>
  </div>
  <iframe
    v-if="srcdoc"
    ref="frame"
    class="studio-plugin-frame"
    :class="{ 'is-headless': !hasUi }"
    sandbox="allow-scripts"
    :srcdoc="srcdoc"
    title="插件"
  />
</template>

<style scoped>
.studio-plugin-row {
  display: flex;
  gap: 8px;
  align-items: center;
  min-height: 32px;
  margin-bottom: 6px;
}

.studio-plugin-row__meta {
  display: flex;
  flex: 1 1 auto;
  gap: 6px;
  align-items: baseline;
  min-width: 0;
}

.studio-plugin-row__name {
  overflow: hidden;
  font-size: var(--st-font-size-xs);
  color: var(--st-text);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.studio-plugin-row__ver {
  flex: 0 0 auto;
  font-size: var(--st-font-size-xs);
  color: var(--st-text-muted);
}

.studio-plugin-frame {
  width: 100%;
  height: 240px;
  margin-top: 8px;
  background: var(--st-bg);
  border: 1px solid var(--st-border);
}

.studio-plugin-frame.is-headless {
  position: absolute;
  width: 0;
  height: 0;
  border: 0;
}
</style>
