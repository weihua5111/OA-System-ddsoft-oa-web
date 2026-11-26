<script setup lang="ts">
// 20261127-chenweihua：行内编辑单元格——标题双击、状态下拉（跃迁）、负责人弹层、日期直编。
// 摘要任务日期禁编辑（FR-4.1 包络由后端汇总）；已关闭任务整行只读（FR-3.4）。
import { computed, nextTick, ref } from 'vue';
import type { InputInst } from 'naive-ui';
import PmStatusTag from '@/views/pm/components/PmStatusTag.vue';
import PmUserPicker from '@/views/pm/components/PmUserPicker.vue';
import type { PmConfig, PmTask } from '@/types/api/pm';
import { isSummary, statusCategory, statusName, taskEditable } from './taskShared';

const props = defineProps<{
  row: PmTask;
  field: 'title' | 'status' | 'assignee' | 'plannedStart' | 'plannedEnd';
  config?: PmConfig | null;
  editable?: boolean;
  statusOptions?: { label: string; value: string }[];
}>();

const emit = defineEmits<{
  (e: 'save', value: string | null): void;
  (e: 'transition', status: string): void;
}>();

const canEdit = computed(() => {
  if (props.editable === false || !taskEditable(props.row)) return false;
  if ((props.field === 'plannedStart' || props.field === 'plannedEnd') && isSummary(props.row)) return false;
  return true;
});

/* 标题：双击进编辑，Enter/失焦提交，Esc 取消 */
const editing = ref(false);
const draft = ref('');
const inputRef = ref<InputInst | null>(null);

function startEdit() {
  if (!canEdit.value) return;
  draft.value = props.row.title;
  editing.value = true;
  nextTick(() => inputRef.value?.focus());
}

function commitTitle() {
  if (!editing.value) return;
  editing.value = false;
  const v = draft.value.trim();
  if (v && v !== props.row.title) emit('save', v);
}

/* 状态：标签 + 下拉，选中即走 transition（不是普通字段 update） */
const cat = computed(
  () => props.row.statusCategory || statusCategory(props.config ?? null, props.row.itemType, props.row.status)
);
const sName = computed(() => statusName(props.config ?? null, props.row.itemType, props.row.status));
const canTransition = computed(() => Boolean(props.statusOptions?.length) && props.editable !== false);

function onTransition(key: string) {
  emit('transition', key);
}

/* 负责人：点击弹层选人，选中即保存并收起 */
const pickerShow = ref(false);

function onAssignee(v: string | null) {
  pickerShow.value = false;
  if (String(v ?? '') !== String(props.row.assigneeId ?? '')) emit('save', v);
}

/* 日期：NDatePicker 空值必须 null（"" 会崩溃） */
const dateValue = computed(
  () => (props.field === 'plannedStart' ? props.row.plannedStart : props.row.plannedEnd) ?? null
);

function onDate(v: string | null) {
  if ((v ?? null) !== (dateValue.value ?? null)) emit('save', v ?? null);
}
</script>

<template>
  <!-- 标题 -->
  <NInput
    v-if="field === 'title' && editing"
    ref="inputRef"
    v-model:value="draft"
    size="small"
    @blur="commitTitle"
    @keyup.enter="commitTitle"
    @keyup.esc="editing = false"
  />
  <span
    v-else-if="field === 'title'"
    class="pm-cell-title"
    :class="{ 'pm-cell-editable': canEdit }"
    :title="canEdit ? '双击编辑标题' : undefined"
    @dblclick="startEdit"
  >
    {{ row.title }}
  </span>

  <!-- 状态 -->
  <NDropdown
    v-else-if="field === 'status' && canTransition"
    trigger="click"
    size="small"
    :options="statusOptions"
    @select="onTransition"
  >
    <span class="pm-cell-editable"><PmStatusTag :category="cat" :name="sName" /></span>
  </NDropdown>
  <PmStatusTag v-else-if="field === 'status'" :category="cat" :name="sName" />

  <!-- 负责人 -->
  <NPopover v-else-if="field === 'assignee' && canEdit" v-model:show="pickerShow" trigger="click" placement="bottom">
    <template #trigger>
      <span class="pm-cell-editable pm-cell-assignee">{{ row.assigneeName || '未指派' }}</span>
    </template>
    <div class="pm-cell-picker">
      <PmUserPicker :model-value="row.assigneeId ?? null" @update:model-value="onAssignee" />
    </div>
  </NPopover>
  <span v-else-if="field === 'assignee'" :class="{ 'pm-cell-muted': !row.assigneeName }">
    {{ row.assigneeName || '未指派' }}
  </span>

  <!-- 日期 -->
  <NDatePicker
    v-else-if="canEdit"
    type="date"
    size="small"
    clearable
    value-format="yyyy-MM-dd"
    :formatted-value="dateValue"
    @update:formatted-value="onDate"
  />
  <span v-else :class="{ 'pm-cell-muted': !dateValue }">{{ dateValue || '—' }}</span>
</template>

<style scoped>
.pm-cell-title {
  display: inline-block;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: middle;
  color: var(--text-1);
}
.pm-cell-editable {
  cursor: pointer;
  border-radius: 4px;
  transition: background-color 0.15s;
}
.pm-cell-editable:hover {
  background: var(--hover-bg-color);
}
.pm-cell-assignee {
  color: var(--text-2);
}
.pm-cell-muted {
  color: var(--text-4);
}
.pm-cell-picker {
  width: 220px;
}
</style>
