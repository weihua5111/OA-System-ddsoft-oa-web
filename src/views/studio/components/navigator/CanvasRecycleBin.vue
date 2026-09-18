<script setup lang="ts">
/**
 * 20260918-chenweihua
 * 画布回收站（文档 17 N3 C8）：列表 / 恢复 / 彻底删除。
 *
 * 依赖：useCanvasActions
 * 被依赖：StructureNavigator
 */

import { onMounted, ref } from 'vue';
import { useCanvasActions } from '../../composables/useCanvasActions';
import type { StudioCanvas } from '../../types';

const emit = defineEmits<{ close: [] }>();

defineOptions({ name: 'StudioCanvasRecycleBin' });

const { listTrash, restoreCanvases, purgeCanvases, errorText } = useCanvasActions();

const items = ref<StudioCanvas[]>([]);
const loading = ref(false);
const busy = ref(false);

async function reload() {
  loading.value = true;
  try {
    items.value = await listTrash();
  } finally {
    loading.value = false;
  }
}

async function onRestore(id: string) {
  if (busy.value) return;
  busy.value = true;
  try {
    const ok = await restoreCanvases([id]);
    if (ok) await reload();
  } finally {
    busy.value = false;
  }
}

async function onPurge(id: string) {
  if (busy.value) return;
  busy.value = true;
  try {
    const ok = await purgeCanvases([id]);
    if (ok) await reload();
  } finally {
    busy.value = false;
  }
}

onMounted(() => {
  reload().catch(() => undefined);
});
</script>

<template>
  <div class="studio-nav__trash" role="dialog" aria-label="画布回收站">
    <div class="studio-nav__section-head">
      <span class="studio-nav__section-title">画布回收站</span>
      <button type="button" class="studio-icon-btn" title="关闭" @click="emit('close')">
        <span class="i-lucide-x" />
      </button>
    </div>
    <p v-if="loading" class="studio-panel__empty">加载中…</p>
    <ul v-else class="studio-nav__list" role="list">
      <li v-for="canvas in items" :key="canvas.id" class="studio-nav__row">
        <span class="studio-nav__row-icon i-lucide-trash-2" />
        <span class="studio-nav__row-name">{{ canvas.name }}</span>
        <div class="studio-nav__row-ops is-visible" @click.stop>
          <button type="button" class="studio-icon-btn" title="恢复" :disabled="busy" @click="onRestore(canvas.id)">
            <span class="i-lucide-rotate-ccw" />
          </button>
          <button type="button" class="studio-icon-btn" title="彻底删除" :disabled="busy" @click="onPurge(canvas.id)">
            <span class="i-lucide-trash-2" />
          </button>
        </div>
      </li>
      <li v-if="items.length === 0" class="studio-panel__empty">回收站为空</li>
    </ul>
    <p v-if="errorText" class="studio-panel__empty" role="alert">{{ errorText }}</p>
  </div>
</template>
