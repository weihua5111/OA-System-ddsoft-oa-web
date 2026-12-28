<script setup lang="ts">
/**
 * Studio 差异预览（20261227-chenweihua）：DiffPreview 白名单组件。
 * preview 内容完全来自后端回执，前端只做行拆分与文本转义展示，不计算差异、不执行脚本。
 */
import { computed } from 'vue';
import { safeCell } from '../moduleEntry';

const props = withDefaults(
  defineProps<{
    preview?: unknown;
    fields?: string[];
    title?: string;
  }>(),
  { preview: undefined, fields: () => [], title: '差异预览' }
);

const MAX_LINES = 400;

const lines = computed<string[]>(() => {
  const raw = props.preview;
  if (raw === null || raw === undefined || raw === '') return [];
  if (typeof raw === 'string') {
    return raw
      .split(/\r?\n/)
      .slice(0, MAX_LINES)
      .map(line => safeCell(line));
  }
  if (Array.isArray(raw)) {
    return raw.slice(0, MAX_LINES).map(item => safeCell(item));
  }
  if (typeof raw === 'object') {
    try {
      return JSON.stringify(raw, null, 2)
        .split('\n')
        .slice(0, MAX_LINES)
        .map(line => safeCell(line));
    } catch {
      return [];
    }
  }
  return [safeCell(raw)];
});

function lineClass(line: string): string {
  if (line.startsWith('+')) return 'sd-diff-add';
  if (line.startsWith('-')) return 'sd-diff-del';
  return '';
}
</script>

<template>
  <NCard size="small" class="sd-diff" :data-fields="fields.join(',')">
    <template #header>
      <span class="sd-diff-title">{{ title }}</span>
    </template>
    <div v-if="!lines.length" class="sd-diff-empty" role="status">暂无差异预览，查询草稿详情后展示。</div>
    <div v-else class="sd-diff-body" role="region" aria-label="差异预览">
      <div v-for="(line, index) in lines" :key="index" class="sd-diff-line" :class="lineClass(line)">{{ line }}</div>
    </div>
  </NCard>
</template>

<style scoped>
.sd-diff-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}
.sd-diff-empty {
  color: var(--text-2);
  font-size: 12px;
}
.sd-diff-body {
  max-height: 220px;
  overflow: auto;
  display: flex;
  flex-direction: column;
  gap: 1px;
  font: 12px/1.55 Consolas, 'SFMono-Regular', Menlo, monospace;
}
.sd-diff-line {
  white-space: pre-wrap;
  word-break: break-word;
  color: var(--text-1);
}
.sd-diff-add {
  color: var(--success-color, #18a058);
}
.sd-diff-del {
  color: var(--danger-text, #d03050);
}
</style>
