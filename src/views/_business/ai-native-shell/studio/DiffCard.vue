<script setup lang="ts">
/**
 * Studio 差异卡片（20261228 STUDIO-FE-07）：DiffCard v2 白名单组件。
 * 只读展示投影提供的 added/updated/removed/summary 数据并做文本级高亮，
 * 不计算真实差异、不执行业务写、仅纯文本渲染。
 */
import { computed } from 'vue';
import { safeCell } from '../moduleEntry';

interface DiffSection {
  field: string;
  lines: string[];
  tone: string;
}

const props = withDefaults(
  defineProps<{
    fields?: string[];
    data?: Record<string, unknown> | null;
    source?: string;
    title?: string;
  }>(),
  { fields: () => [], data: null, source: '', title: '差异卡' }
);

function fieldTone(field: string): string {
  if (field === 'added') return 'sdc-line-add';
  if (field === 'updated') return 'sdc-line-upd';
  if (field === 'removed') return 'sdc-line-del';
  return 'sdc-line-neutral';
}

function toLines(raw: unknown): string[] {
  if (raw === null || raw === undefined || raw === '') return [];
  if (Array.isArray(raw)) return raw.map(item => safeCell(item));
  if (typeof raw === 'object') {
    try {
      return [safeCell(JSON.stringify(raw))];
    } catch {
      return [];
    }
  }
  return [safeCell(raw)];
}

const sections = computed<DiffSection[]>(() => {
  const data = props.data ?? {};
  return props.fields.flatMap<DiffSection>(field => {
    if (!(field in data)) return [];
    const lines = toLines(data[field]);
    if (!lines.length) return [];
    return [{ field, lines, tone: fieldTone(field) }];
  });
});

const empty = computed(() => !props.fields.length || sections.value.length === 0);
</script>

<template>
  <NCard size="small" class="sdc-diff" :data-source="source">
    <template #header>
      <span class="sdc-diff-title">{{ title }}</span>
    </template>
    <div v-if="!fields.length" class="sdc-diff-empty" role="status">契约未声明 DiffCard 字段。</div>
    <div v-else-if="empty" class="sdc-diff-empty" role="status">暂无差异数据，查询草稿详情后展示。</div>
    <div v-else class="sdc-sections" role="region" aria-label="差异卡">
      <section
        v-for="section in sections"
        :key="section.field"
        class="sdc-section"
        :data-diff-field="section.field"
      >
        <span class="sdc-section-label">{{ section.field }}</span>
        <div class="sdc-section-lines">
          <div
            v-for="(line, index) in section.lines"
            :key="`${section.field}-${index}`"
            class="sdc-line"
            :class="section.tone"
          >
            {{ line }}
          </div>
        </div>
      </section>
    </div>
  </NCard>
</template>

<style scoped>
.sdc-diff-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}
.sdc-diff-empty {
  color: var(--text-2);
  font-size: 12px;
}
.sdc-sections {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.sdc-section {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 6px 8px;
  border: 1px solid var(--line-color);
  border-radius: 5px;
  background: var(--fill-2);
}
.sdc-section-label {
  color: var(--text-2);
  font-size: 11.5px;
}
.sdc-section-lines {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font: 12px/1.55 Consolas, 'SFMono-Regular', Menlo, monospace;
  word-break: break-word;
  white-space: pre-wrap;
}
.sdc-line-add {
  color: var(--success-color, #18a058);
}
.sdc-line-del {
  color: var(--danger-text, #d03050);
}
.sdc-line-upd {
  color: var(--primary-color, #2080f0);
}
.sdc-line-neutral {
  color: var(--text-1);
}
</style>
