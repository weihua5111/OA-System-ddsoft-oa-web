<script setup lang="ts">
/**
 * 左栏版本历史：手动打点、列表、恢复。独立 localStorage。
 * 20260919-chenweihua
 */

import { computed, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useDocumentStore, useSelectionStore, useViewportStore } from '../../stores';
import { type VersionEntry, decodeVersionData, listVersions, pushVersion } from '../../core/versionHistory/persist';

defineOptions({ name: 'StudioVersionPanel' });

const document = useDocumentStore();
const selection = useSelectionStore();
const viewport = useViewportStore();
const { version } = storeToRefs(document);
const tick = ref(0);
const busyId = ref('');

const projectId = computed(() => document.doc?.id ?? '');

const entries = computed(() => {
  void tick.value;
  void version.value;
  return listVersions(projectId.value);
});

function refresh() {
  tick.value += 1;
}

function formatAt(at: number): string {
  const d = new Date(at);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function saveNow() {
  const doc = document.doc;
  if (!doc) return;
  const entry = pushVersion(doc.id, doc.pages, '手动保存');
  refresh();
  if (!entry) return;
}

function restore(entry: VersionEntry) {
  if (busyId.value) return;
  const slices = decodeVersionData(entry.data);
  if (!slices) return;
  busyId.value = entry.id;
  try {
    if (!document.restorePageSlices(slices)) return;
    selection.clear();
    viewport.fitToCanvas({
      width: document.doc?.width ?? 0,
      height: document.doc?.height ?? 0
    });
  } finally {
    busyId.value = '';
  }
}

watch(projectId, () => refresh());
</script>

<template>
  <div class="studio-versions">
    <p class="studio-panel__hint">本机独立存档，每项目最多 30 条；与撤销栈分开。</p>
    <button type="button" class="studio-chip" :disabled="!projectId" @click="saveNow">保存当前版本</button>
    <p v-if="entries.length === 0" class="studio-panel__empty">还没有版本。保存文档后会自动打点，也可手动保存。</p>
    <article v-for="item in entries" :key="item.id" class="studio-versions__card">
      <div class="studio-versions__body">
        <h4 class="studio-versions__title">{{ item.label }}</h4>
        <p class="studio-versions__meta">{{ formatAt(item.at) }} · {{ item.by }}</p>
      </div>
      <button type="button" class="studio-chip" :disabled="busyId === item.id" @click="restore(item)">恢复</button>
    </article>
  </div>
</template>

<style scoped>
.studio-versions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.studio-versions__card {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 8px 10px;
  background: var(--st-bg);
  border: 1px solid var(--st-border);
  border-radius: 8px;
}

.studio-versions__body {
  flex: 1 1 auto;
  min-width: 0;
}

.studio-versions__title {
  margin: 0 0 2px;
  font-size: var(--st-font-size-sm);
  font-weight: 600;
  color: var(--st-text);
}

.studio-versions__meta {
  margin: 0;
  font-size: var(--st-font-size-xs);
  color: var(--st-text-3);
}
</style>
