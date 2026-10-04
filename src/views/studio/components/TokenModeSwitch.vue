<script setup lang="ts">
/**
 * 底栏变量模式切换（文档 07 §4.3 / P2-T36-02）。
 * 与左栏共用 tokenMode；不落文档。20260923-chenweihua
 */

import { computed } from 'vue';
import { collectEditorModes } from '../core/token/mutate';
import { useDocumentStore } from '../stores';

defineOptions({ name: 'StudioTokenModeSwitch' });

const document = useDocumentStore();

const modes = computed(() => collectEditorModes(document.tokenCollections()));
</script>

<template>
  <div v-if="modes.length > 1" class="studio-statusbar__slot studio-token-mode" title="变量模式（仅预览）">
    <button
      v-for="mode in modes"
      :key="mode.id"
      type="button"
      class="studio-chip studio-token-mode__chip"
      :class="{ 'is-active': mode.id === document.tokenMode }"
      :aria-pressed="mode.id === document.tokenMode"
      @click="document.setTokenMode(mode.id)"
    >
      {{ mode.name }}
    </button>
  </div>
</template>

<style scoped>
.studio-token-mode {
  display: inline-flex;
  gap: 4px;
  align-items: center;
}

.studio-token-mode__chip {
  min-height: 22px;
  padding: 0 8px;
  font-size: var(--st-font-size-xs);
}
</style>
