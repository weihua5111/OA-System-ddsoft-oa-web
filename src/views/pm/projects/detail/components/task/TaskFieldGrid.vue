<script setup lang="ts">
// 20261127-chenweihua：抽屉字段网格——改动即存（父级统一走 update+version）；
// 已耗工时由工时记录联动，只读；摘要任务日期禁编辑；进度滑杆防抖提交避免拖一下打一串请求。
import { computed, ref, watch } from 'vue';
import PmUserPicker from '@/views/pm/components/PmUserPicker.vue';
import type { PmConfig, PmIteration, PmTask } from '@/types/api/pm';
import { PRIORITY_OPTIONS, isSummary, taskEditable } from './taskShared';

const props = defineProps<{
  task: PmTask;
  config: PmConfig | null;
  iterations: PmIteration[];
}>();

const emit = defineEmits<{ (e: 'save', patch: Record<string, unknown>): void }>();

const editable = computed(() => taskEditable(props.task));
const dateEditable = computed(() => editable.value && !isSummary(props.task));
const iterationOptions = computed(() => props.iterations.map(i => ({ label: i.name, value: i.id })));
const roleOptions = computed(() => (props.config?.roles || []).map(r => ({ label: r.name, value: r.code })));

function saveNum(field: string, v: number | null) {
  if ((v ?? null) !== ((props.task as unknown as Record<string, unknown>)[field] ?? null)) emit('save', { [field]: v });
}

function saveStr(field: string, v: string | null) {
  if ((v ?? null) !== (((props.task as unknown as Record<string, unknown>)[field] as string | null) ?? null))
    emit('save', { [field]: v ?? null });
}

/* 进度滑杆：本地即时回显，停止拖动 400ms 后才提交 */
// eslint-disable-next-line vue/no-setup-props-reactivity-loss -- 有意取初始快照，后续由下方 watch 同步
const progressLocal = ref(Number(props.task.progress ?? 0));
let progressTimer: ReturnType<typeof setTimeout> | null = null;
watch(
  () => props.task.progress,
  v => {
    progressLocal.value = Number(v ?? 0);
  }
);
function onProgress(v: number) {
  progressLocal.value = v;
  if (progressTimer) clearTimeout(progressTimer);
  progressTimer = setTimeout(() => emit('save', { progress: v }), 400);
}

/* 标签：逗号分隔字符串 ↔ NDynamicTags 数组 */
const tags = computed(() => (props.task.tags ? props.task.tags.split(',').filter(Boolean) : []));
function onTags(v: string[]) {
  emit('save', { tags: v.join(',') });
}

/* 描述：失焦才存，避免每敲一个字打一次接口 */
// eslint-disable-next-line vue/no-setup-props-reactivity-loss -- 有意取初始快照，后续由下方 watch 同步
const descLocal = ref(props.task.description || '');
watch(
  () => props.task.description,
  v => {
    descLocal.value = v || '';
  }
);
function saveDesc() {
  if (descLocal.value !== (props.task.description || '')) emit('save', { description: descLocal.value });
}
</script>

<template>
  <div class="pm-grid">
    <div class="pm-grid__item">
      <span class="pm-grid__label">负责人</span>
      <PmUserPicker
        :model-value="task.assigneeId ?? null"
        :disabled="!editable"
        @update:model-value="v => saveStr('assigneeId', v)"
      />
    </div>
    <div class="pm-grid__item">
      <span class="pm-grid__label">优先级</span>
      <NSelect
        :value="task.priority || 'P2'"
        :options="PRIORITY_OPTIONS"
        :disabled="!editable"
        @update:value="v => saveStr('priority', v)"
      />
    </div>
    <div class="pm-grid__item">
      <span class="pm-grid__label">计划开始</span>
      <NDatePicker
        type="date"
        clearable
        value-format="yyyy-MM-dd"
        :formatted-value="task.plannedStart ?? null"
        :disabled="!dateEditable"
        class="pm-grid__full"
        @update:formatted-value="v => saveStr('plannedStart', v)"
      />
    </div>
    <div class="pm-grid__item">
      <span class="pm-grid__label">计划结束</span>
      <NDatePicker
        type="date"
        clearable
        value-format="yyyy-MM-dd"
        :formatted-value="task.plannedEnd ?? null"
        :disabled="!dateEditable"
        class="pm-grid__full"
        @update:formatted-value="v => saveStr('plannedEnd', v)"
      />
    </div>
    <div class="pm-grid__item">
      <span class="pm-grid__label">预估工时(h)</span>
      <NInputNumber
        :value="task.estimatedHours ?? null"
        :min="0"
        :disabled="!editable"
        class="pm-grid__full"
        @update:value="v => saveNum('estimatedHours', v)"
      />
    </div>
    <div class="pm-grid__item">
      <span class="pm-grid__label">剩余工时(h)</span>
      <NInputNumber
        :value="task.remainingHours ?? null"
        :min="0"
        :disabled="!editable"
        class="pm-grid__full"
        @update:value="v => saveNum('remainingHours', v)"
      />
    </div>
    <div class="pm-grid__item">
      <span class="pm-grid__label">已耗工时(h)</span>
      <span class="pm-grid__static">{{ task.consumedHours ?? 0 }}（记工时自动累计）</span>
    </div>
    <div class="pm-grid__item">
      <span class="pm-grid__label">故事点</span>
      <NInputNumber
        :value="task.storyPoints ?? null"
        :min="0"
        :disabled="!editable"
        class="pm-grid__full"
        @update:value="v => saveNum('storyPoints', v)"
      />
    </div>
    <div class="pm-grid__item">
      <span class="pm-grid__label">迭代</span>
      <NSelect
        :value="task.iterationId ?? null"
        :options="iterationOptions"
        clearable
        :disabled="!editable"
        @update:value="v => saveStr('iterationId', v)"
      />
    </div>
    <div class="pm-grid__item">
      <span class="pm-grid__label">安全角色</span>
      <NSelect
        :value="task.securityRole ?? null"
        :options="roleOptions"
        clearable
        placeholder="不限"
        :disabled="!editable"
        @update:value="v => saveStr('securityRole', v)"
      />
    </div>
    <div class="pm-grid__item pm-grid__item--wide">
      <span class="pm-grid__label">进度 {{ progressLocal }}%</span>
      <NSlider :value="progressLocal" :min="0" :max="100" :step="5" :disabled="!editable" @update:value="onProgress" />
    </div>
    <div class="pm-grid__item pm-grid__item--wide">
      <span class="pm-grid__label">标签</span>
      <NDynamicTags :value="tags" :disabled="!editable" @update:value="onTags" />
    </div>
    <div class="pm-grid__item pm-grid__item--wide">
      <span class="pm-grid__label">描述</span>
      <NInput
        v-model:value="descLocal"
        type="textarea"
        :rows="3"
        :disabled="!editable"
        placeholder="任务描述"
        @blur="saveDesc"
      />
    </div>
    <p v-if="!editable" class="pm-grid__hint">已关闭任务只读，如需修改请先执行重新打开跃迁。</p>
    <p v-else-if="!dateEditable" class="pm-grid__hint">摘要任务日期由子任务包络自动汇总，不可直接编辑。</p>
  </div>
</template>

<style scoped>
.pm-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px 20px;
}
.pm-grid__item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.pm-grid__item--wide {
  grid-column: 1 / -1;
}
.pm-grid__label {
  font-size: 12px;
  color: var(--text-3);
}
.pm-grid__static {
  font-size: 13px;
  color: var(--text-2);
  line-height: 34px;
}
.pm-grid__full {
  width: 100%;
}
.pm-grid__hint {
  grid-column: 1 / -1;
  margin: 0;
  font-size: 12px;
  color: var(--text-3);
}
</style>
