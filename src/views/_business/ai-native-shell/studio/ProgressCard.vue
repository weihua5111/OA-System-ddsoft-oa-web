<script setup lang="ts">
/**
 * Studio 进度卡片（20261228 STUDIO-FE-07）：ProgressCard v2 白名单组件。
 * 阶段与步骤状态来自契约 fields（stage/steps/status）与投影数据，只做展示映射，不判定业务状态机。
 */
import { computed } from 'vue';
import { safeCell } from '../moduleEntry';

interface StepItem {
  key: string;
  label: string;
  status: string;
}

const props = withDefaults(
  defineProps<{
    fields?: string[];
    data?: Record<string, unknown> | null;
    source?: string;
    title?: string;
  }>(),
  { fields: () => [], data: null, source: '', title: '进度' }
);

function allowed(field: string): boolean {
  return props.fields.includes(field);
}

function textOf(raw: unknown): string {
  if (raw === null || raw === undefined || raw === '') return '';
  return safeCell(raw);
}

const stage = computed(() => (allowed('stage') && props.data ? textOf(props.data.stage) : ''));
const status = computed(() => (allowed('status') && props.data ? textOf(props.data.status) : ''));

const steps = computed<StepItem[]>(() => {
  if (!allowed('steps') || !props.data || !Array.isArray(props.data.steps)) return [];
  return props.data.steps.map((item, index) => {
    if (item && typeof item === 'object' && !Array.isArray(item)) {
      const record = item as Record<string, unknown>;
      const labelRaw = record.label ?? record.name ?? record.title ?? record.step;
      return {
        key: String(index),
        label: textOf(labelRaw) || `步骤 ${index + 1}`,
        status: textOf(record.status)
      };
    }
    return { key: String(index), label: textOf(item) || `步骤 ${index + 1}`, status: '' };
  });
});

function tagType(value: string): 'default' | 'success' | 'warning' | 'error' | 'info' {
  const upper = value.toUpperCase();
  if (['DONE', 'COMPLETED', 'SUCCESS', 'FINISHED'].includes(upper)) return 'success';
  if (['FAILED', 'ERROR'].includes(upper)) return 'error';
  if (['RUNNING', 'DOING', 'IN_PROGRESS'].includes(upper)) return 'info';
  if (['WAITING', 'PENDING', 'TODO'].includes(upper)) return 'warning';
  return 'default';
}

const empty = computed(() => !stage.value && !status.value && !steps.value.length);
</script>

<template>
  <NCard size="small" class="spr-progress" :data-source="source">
    <template #header>
      <span class="spr-progress-title">{{ title }}</span>
    </template>
    <div v-if="!fields.length" class="spr-progress-empty" role="status">契约未声明 ProgressCard 字段。</div>
    <div v-else-if="empty" class="spr-progress-empty" role="status">暂无生成进度。</div>
    <div v-else class="spr-progress-body">
      <div v-if="stage || status" class="spr-progress-head">
        <span v-if="stage" class="spr-progress-stage" data-field="stage">阶段：{{ stage }}</span>
        <NTag v-if="status" size="small" :type="tagType(status)" :bordered="false" data-field="status">
          {{ status }}
        </NTag>
      </div>
      <ol v-if="steps.length" class="spr-steps" role="list">
        <li
          v-for="step in steps"
          :key="step.key"
          class="spr-step"
          :data-step-status="step.status"
        >
          <span class="spr-step-label">{{ step.label }}</span>
          <NTag v-if="step.status" size="small" :type="tagType(step.status)" :bordered="false">
            {{ step.status }}
          </NTag>
        </li>
      </ol>
    </div>
  </NCard>
</template>

<style scoped>
.spr-progress-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}
.spr-progress-empty {
  color: var(--text-2);
  font-size: 12px;
}
.spr-progress-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.spr-progress-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 12.5px;
  color: var(--text-1);
}
.spr-steps {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.spr-step {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 4px 8px;
  border: 1px solid var(--line-color);
  border-radius: 5px;
  background: var(--fill-2);
  font-size: 12px;
  color: var(--text-2);
}
.spr-step-label {
  word-break: break-word;
  color: var(--text-1);
}
</style>
