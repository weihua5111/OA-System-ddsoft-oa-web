<script setup lang="ts">
/**
 * Studio 顶栏：返回、工作流名称/状态、校验、调试、保存、发布与更多操作。20261223-chenweihua
 */
import { nextTick, ref } from 'vue';
import { NButton, NDropdown, NIcon, NInput, NTag } from 'naive-ui';
import type { DropdownOption } from 'naive-ui';
import {
  ArrowBackOutline,
  CheckmarkCircleOutline,
  EllipsisHorizontalOutline,
  PlayOutline,
  RocketOutline,
  SaveOutline
} from '@vicons/ionicons5';

const props = defineProps<{
  name: string;
  status: string;
  version: number;
  dirty: boolean;
  saving: boolean;
  publishing: boolean;
  canEdit: boolean;
  canPublish: boolean;
  canDebug: boolean;
}>();

const emit = defineEmits<{
  'update:name': [value: string];
  back: [];
  save: [];
  publish: [];
  debug: [];
  validate: [];
  command: [key: string];
}>();

const editingName = ref(false);
const nameInputRef = ref<InstanceType<typeof NInput> | null>(null);

const moreOptions: DropdownOption[] = [
  { label: '版本记录', key: 'versions' },
  { label: '环境变量 / 对话变量', key: 'env' },
  { label: '导出 JSON', key: 'export' },
  { label: '导入 JSON', key: 'import' },
  { type: 'divider', key: 'd1' },
  { label: '添加便签', key: 'add-note' },
  { label: '自动整理布局', key: 'layout' },
  { label: '快捷键说明', key: 'shortcuts' }
];

function startEditName(): void {
  if (!props.canEdit) return;
  editingName.value = true;
  nextTick(() => nameInputRef.value?.focus());
}

function finishEditName(): void {
  editingName.value = false;
  if (!props.name.trim()) emit('update:name', '未命名工作流');
}
</script>

<template>
  <header class="wf-header">
    <div class="wf-header-left">
      <NButton quaternary circle size="small" title="返回工作流列表" @click="emit('back')">
        <template #icon><NIcon :size="18"><ArrowBackOutline /></NIcon></template>
      </NButton>
      <div class="wf-breadcrumb">
        <span class="wf-crumb-parent">工作流</span>
        <span class="wf-crumb-sep">/</span>
        <NInput
          v-if="editingName"
          ref="nameInputRef"
          :value="name"
          size="small"
          class="wf-name-input"
          maxlength="60"
          @update:value="emit('update:name', $event)"
          @blur="finishEditName"
          @keydown.enter="finishEditName"
        />
        <button v-else type="button" class="wf-name-btn" title="双击修改名称" @dblclick="startEditName">
          {{ name || '未命名工作流' }}
        </button>
      </div>
      <NTag size="tiny" :bordered="false" :type="status === 'PUBLISHED' ? 'success' : 'warning'">
        {{ status === 'PUBLISHED' ? '已发布' : '草稿' }}
      </NTag>
      <span class="wf-version">v{{ version }}</span>
      <span class="wf-save-state" :class="{ 'is-dirty': dirty }">
        <i class="wf-save-dot" />{{ dirty ? '有未保存修改' : '已保存' }}
      </span>
    </div>

    <div class="wf-header-actions">
      <NButton
        size="small"
        secondary
        :disabled="!canEdit"
        title="校验工作流配置"
        @click="emit('validate')"
      >
        <template #icon><NIcon :size="15"><CheckmarkCircleOutline /></NIcon></template>
        校验
      </NButton>
      <NButton
        size="small"
        secondary
        :disabled="!canDebug"
        title="打开调试台 (Ctrl+Enter)"
        @click="emit('debug')"
      >
        <template #icon><NIcon :size="15"><PlayOutline /></NIcon></template>
        调试
      </NButton>
      <NButton
        size="small"
        secondary
        :loading="saving"
        :disabled="!canEdit"
        title="保存 (Ctrl+S)"
        @click="emit('save')"
      >
        <template #icon><NIcon :size="15"><SaveOutline /></NIcon></template>
        保存
      </NButton>
      <NButton
        size="small"
        type="primary"
        :loading="publishing"
        :disabled="!canPublish"
        title="发布新版本"
        @click="emit('publish')"
      >
        <template #icon><NIcon :size="15"><RocketOutline /></NIcon></template>
        发布
      </NButton>
      <NDropdown trigger="click" :options="moreOptions" @select="key => emit('command', String(key))">
        <NButton size="small" secondary circle title="更多操作">
          <template #icon><NIcon :size="16"><EllipsisHorizontalOutline /></NIcon></template>
        </NButton>
      </NDropdown>
    </div>
  </header>
</template>

<style scoped>
.wf-header {
  height: 54px;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 0 14px;
  border-bottom: 1px solid rgb(var(--base-text-color) / 12%);
  background: rgb(var(--container-bg-color) / 96%);
  backdrop-filter: blur(10px);
  z-index: 10;
}
.wf-header-left { display: flex; align-items: center; gap: 8px; min-width: 0; }
.wf-breadcrumb { display: flex; align-items: center; gap: 6px; min-width: 0; }
.wf-crumb-parent { font-size: 12px; color: rgb(var(--base-text-color) / 50%); white-space: nowrap; }
.wf-crumb-sep { color: rgb(var(--base-text-color) / 30%); }
.wf-name-btn {
  max-width: 260px;
  padding: 2px 4px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: rgb(var(--base-text-color));
  font-size: 14px;
  font-weight: 600;
  cursor: text;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.wf-name-btn:hover { background: rgb(var(--base-text-color) / 5%); }
.wf-name-input { width: 240px; }
.wf-version {
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 5px;
  color: rgb(var(--base-text-color) / 60%);
  background: rgb(var(--base-text-color) / 6%);
  font-variant-numeric: tabular-nums;
}
.wf-save-state {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: rgb(var(--base-text-color) / 45%);
  white-space: nowrap;
}
.wf-save-state.is-dirty { color: rgb(var(--warning-color)); }
.wf-save-dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.wf-header-actions { display: flex; align-items: center; gap: 6px; flex: none; }
@media (max-width: 900px) {
  .wf-crumb-parent, .wf-save-state { display: none; }
  .wf-header { padding: 0 8px; }
  .wf-header-actions .n-button__content { display: none; }
  .wf-header-actions :deep(.n-button__icon) { margin: 0; }
}
</style>