<script setup lang="ts">
/**
 * 20260918-chenweihua
 * 回收站（文档 17 N3 C8）：画布 + 页面；列表 / 恢复 / 彻底删除。
 * 20260922-chenweihua：纳入已软删页面。
 *
 * 依赖：useCanvasActions、repository、document store
 * 被依赖：StructureNavigator
 */

import { computed, onMounted, ref } from 'vue';
import { useCanvasActions } from '../../composables/useCanvasActions';
import { toPageContent } from '../../composables/documentMapper';
import { alertStudioBlock, confirmStudioDanger } from '../../core/confirmDanger';
import { toMessage } from '../../core/message';
import { studioRepository } from '../../repository';
import { useDocumentStore } from '../../stores';
import type { StudioCanvas } from '../../types';

const emit = defineEmits<{ close: [] }>();

defineOptions({ name: 'StudioCanvasRecycleBin' });

const document = useDocumentStore();
const { listTrash, restoreCanvases, purgeCanvases, errorText: canvasError } = useCanvasActions();

type TrashKind = 'canvas' | 'page';

interface TrashRow {
  kind: TrashKind;
  id: string;
  name: string;
  /** 页面所属画布名（仅 page） */
  canvasName?: string;
}

const canvasItems = ref<StudioCanvas[]>([]);
const pageItems = ref<{ id: string; name: string; canvasId: string; canvasName: string }[]>([]);
const loading = ref(false);
const busy = ref(false);
const pageError = ref('');

const errorText = computed(() => canvasError.value || pageError.value);

const rows = computed<TrashRow[]>(() => {
  const canvasRows: TrashRow[] = canvasItems.value.map(c => ({
    kind: 'canvas',
    id: c.id,
    name: c.name
  }));
  const pageRows: TrashRow[] = pageItems.value.map(p => ({
    kind: 'page',
    id: p.id,
    name: p.name,
    canvasName: p.canvasName
  }));
  return [...pageRows, ...canvasRows];
});

async function reload() {
  loading.value = true;
  pageError.value = '';
  try {
    const doc = document.doc;
    canvasItems.value = await listTrash();
    if (!doc) {
      pageItems.value = [];
      return;
    }
    const records = await studioRepository.listTrashPages(doc.id);
    const canvasNameOf = (canvasId: string | null) => {
      if (!canvasId) return '未知画布';
      const local = doc.canvases.find(c => c.id === canvasId);
      if (local) return local.name;
      const fromTrash = canvasItems.value.find(c => c.id === canvasId);
      return fromTrash?.name ?? '未知画布';
    };
    pageItems.value = records.map(r => ({
      id: r.id,
      name: r.pageName,
      canvasId: r.canvasId ?? '',
      canvasName: canvasNameOf(r.canvasId ?? null)
    }));
  } catch (error) {
    pageError.value = toMessage(error, '加载回收站失败');
  } finally {
    loading.value = false;
  }
}

async function onRestore(row: TrashRow) {
  if (busy.value) return;
  busy.value = true;
  pageError.value = '';
  try {
    if (row.kind === 'canvas') {
      const ok = await restoreCanvases([row.id]);
      if (ok) await reload();
      return;
    }
    await studioRepository.restorePages([row.id]);
    if (!document.restorePages([row.id])) {
      // 本地树尚无该页（刷新后）：拉详情挂回
      const record = await studioRepository.getPage(row.id);
      const content = toPageContent(record.content);
      const page = {
        id: record.id,
        canvasId: record.canvasId ?? '',
        name: record.pageName,
        sortOrder: record.sortOrder ?? 0,
        components: content.nodes,
        comments: content.comments,
        view: content.view,
        background: content.background,
        guides: content.guides ?? [],
        deletedAt: null as number | null
      };
      document.addPage(page, record.revision);
    }
    await reload();
  } catch (error) {
    pageError.value = toMessage(error, '恢复失败');
  } finally {
    busy.value = false;
  }
}

async function onPurge(row: TrashRow) {
  if (busy.value) return;
  const ok = await confirmStudioDanger({
    title: '彻底删除',
    content:
      row.kind === 'canvas'
        ? `确定彻底删除画布「${row.name}」？此操作不可恢复。`
        : `确定彻底删除页面「${row.name}」？此操作不可恢复。`
  });
  if (!ok) return;
  busy.value = true;
  pageError.value = '';
  try {
    if (row.kind === 'canvas') {
      const done = await purgeCanvases([row.id]);
      if (done) await reload();
      return;
    }
    await studioRepository.purgePages([row.id]);
    document.removePage(row.id);
    await reload();
  } catch (error) {
    pageError.value = toMessage(error, '彻底删除失败');
    alertStudioBlock({ title: '彻底删除失败', content: pageError.value });
  } finally {
    busy.value = false;
  }
}

onMounted(() => {
  reload().catch(() => undefined);
});
</script>

<template>
  <div class="studio-nav__trash" role="dialog" aria-label="回收站">
    <div class="studio-nav__section-head">
      <span class="studio-nav__section-title">回收站</span>
      <button type="button" class="studio-icon-btn" title="关闭" @click="emit('close')">
        <span class="i-lucide-x" />
      </button>
    </div>
    <p v-if="loading" class="studio-panel__empty">加载中…</p>
    <ul v-else class="studio-nav__list" role="list">
      <li v-for="row in rows" :key="`${row.kind}-${row.id}`" class="studio-nav__row">
        <span
          class="studio-nav__row-icon"
          :class="row.kind === 'canvas' ? 'i-lucide-panel-left' : 'i-lucide-file-text'"
        />
        <span class="studio-nav__row-name">
          {{ row.name }}
          <span class="studio-nav__row-count">（{{ row.kind === 'canvas' ? '画布' : '页面' }}）</span>
        </span>
        <span v-if="row.kind === 'page' && row.canvasName" class="studio-nav__trash-meta" :title="row.canvasName">
          {{ row.canvasName }}
        </span>
        <div class="studio-nav__row-ops is-visible" @click.stop>
          <button type="button" class="studio-icon-btn" title="恢复" :disabled="busy" @click="onRestore(row)">
            <span class="i-lucide-rotate-ccw" />
          </button>
          <button type="button" class="studio-icon-btn" title="彻底删除" :disabled="busy" @click="onPurge(row)">
            <span class="i-lucide-trash-2" />
          </button>
        </div>
      </li>
      <li v-if="rows.length === 0" class="studio-panel__empty">回收站为空</li>
    </ul>
    <p v-if="errorText" class="studio-panel__empty" role="alert">{{ errorText }}</p>
  </div>
</template>
