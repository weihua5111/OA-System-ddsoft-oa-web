<script setup lang="ts">
/**
 * Studio 节点卡片：类型色条、图标、名称、说明、输入输出端口、条件双分支、悬浮快捷操作与运行状态。20261223-chenweihua
 */
import { computed } from 'vue';
import { NIcon } from 'naive-ui';
import { CopyOutline, PlayOutline, TrashOutline } from '@vicons/ionicons5';
import { Handle, Position } from '@vue-flow/core';
import { nodeMeta } from './registry';
import type { EditorNode } from './types';
import { isBranchType } from './types';

export interface CanvasRunStatus {
  label: string;
  tone: 'success' | 'error' | 'warning' | 'info';
}

interface CanvasNodeData {
  node: EditorNode;
  active: boolean;
  dimmed: boolean;
  canEdit: boolean;
  issueLevel?: 'error' | 'warning';
  runStatus?: CanvasRunStatus;
  onDelete: (id: string) => void;
  onDuplicate: (id: string) => void;
  onQuickTest?: (id: string) => void;
  onQuickAdd?: (id: string, handle: string) => void;
}

const props = defineProps<{
  id: string;
  data: CanvasNodeData;
  selected?: boolean;
}>();

const node = computed(() => props.data.node);
const meta = computed(() => nodeMeta(node.value.type));
const isCondition = computed(() => isBranchType(node.value.type));
const active = computed(() => Boolean(props.data.active || props.selected));
const description = computed(() => {
  const desc = node.value.config.description.trim();
  if (desc) return desc;
  const cfg = node.value.config;
  if (node.value.type === 'LLM') return cfg.prompt.split('\n')[0] || '调用大模型生成内容';
  if (node.value.type === 'TOOL') return cfg.code ? `调用工具：${cfg.code}` : '选择平台工具或 OA 能力';
  if (node.value.type === 'KNOWLEDGE')
    return cfg.kbIds.length ? `关联 ${cfg.kbIds.length} 个知识库` : '检索关联知识库资料';
  if (node.value.type === 'ASSIGN') return `写入变量 ${cfg.assignName || 'var'}`;
  if (node.value.type === 'APPROVAL') return cfg.approvalTitle || '暂停等待人工确认';
  if (node.value.type === 'ANSWER') return cfg.template || '输出最终回复';
  if (isBranchType(node.value.type)) {
    const count = cfg.branches.length;
    if (!count) return '拖出连线添加路由分支';
    const first = cfg.branches.find(b => !b.isDefault && b.condition.trim());
    return first?.condition || `${count} 路分支路由`;
  }
  if (node.value.type === 'START') return '流程入口 · {{input}}';
  return meta.value.hint;
});
const token = computed(() => `{{${node.value.id}}}`);

function handleKey(handle: string): string {
  return `${node.value.id}-${handle}`;
}
</script>

<template>
  <div
    class="wf-node"
    :class="[
      `tone-${meta.tone}`,
      `wf-node--${node.type.toLowerCase()}`,
      {
        'is-active': active,
        'is-dimmed': data.dimmed,
        'is-error': data.issueLevel === 'error',
        'is-warning': data.issueLevel === 'warning'
      }
    ]"
  >
    <div class="wf-node-accent" />
    <div class="wf-node-head">
      <span class="wf-node-icon">
        <NIcon :size="17"><component :is="meta.icon" /></NIcon>
      </span>
      <div class="wf-node-titles">
        <div class="wf-node-title" :title="node.name">{{ node.name }}</div>
        <div class="wf-node-type">{{ meta.label }} · {{ node.type }}</div>
      </div>
      <span v-if="data.runStatus" class="wf-node-run" :class="`run-${data.runStatus.tone}`">
        {{ data.runStatus.label }}
      </span>
    </div>

    <div class="wf-node-body">
      <div class="wf-node-desc" :title="description">{{ description }}</div>
      <div v-if="isCondition && node.config.branches.length" class="wf-branches">
        <div
          v-for="branch in node.config.branches.slice(0, 4)"
          :key="branch.id"
          class="wf-branch-row"
          :class="branch.isDefault ? 'is-false' : 'is-true'"
        >
          <span class="wf-branch-label">{{ branch.isDefault ? '默认' : branch.condition.trim() || '待设条件' }}</span>
          <span class="wf-branch-target">{{ branch.target }}</span>
        </div>
        <div v-if="node.config.branches.length > 4" class="wf-branch-more">
          还有 {{ node.config.branches.length - 4 }} 路分支
        </div>
      </div>
    </div>

    <div class="wf-node-foot">
      <span class="wf-node-id">#{{ node.id }}</span>
      <span class="wf-node-token">{{ isCondition ? `${node.config.branches.length} 路分支` : token }}</span>
    </div>

    <Handle
      v-if="meta.hasTarget"
      :id="handleKey('in')"
      type="target"
      :position="Position.Left"
      :connectable="data.canEdit"
      class="wf-handle wf-handle--in"
    />
    <Handle
      v-if="meta.hasSource"
      :id="handleKey('out')"
      type="source"
      :position="Position.Right"
      :connectable="data.canEdit"
      class="wf-handle wf-handle--out"
    />

    <div v-if="data.canEdit" class="wf-node-actions nodrag nopan">
      <button v-if="data.onQuickTest" type="button" title="测试此节点" @click.stop="data.onQuickTest(node.id)">
        <NIcon :size="13"><PlayOutline /></NIcon>
      </button>
      <button type="button" title="复制节点" @click.stop="data.onDuplicate(node.id)">
        <NIcon :size="13"><CopyOutline /></NIcon>
      </button>
      <button
        v-if="node.type !== 'START'"
        type="button"
        title="删除节点"
        class="danger"
        @click.stop="data.onDelete(node.id)"
      >
        <NIcon :size="13"><TrashOutline /></NIcon>
      </button>
    </div>

    <button
      v-if="data.canEdit && data.onQuickAdd && meta.hasSource && node.type !== 'ANSWER'"
      type="button"
      class="wf-node-quick-add nodrag nopan"
      title="添加下一节点"
      @click.stop="data.onQuickAdd(node.id, 'out')"
    >
      +
    </button>
  </div>
</template>

<style scoped>
.wf-node {
  position: relative;
  width: 210px;
  min-height: 92px;
  border-radius: 12px;
  border: 1px solid rgb(var(--base-text-color) / 12%);
  background: rgb(var(--container-bg-color));
  box-shadow: 0 2px 6px rgb(var(--base-text-color) / 6%);
  color: rgb(var(--base-text-color));
  transition:
    box-shadow 0.16s ease,
    border-color 0.16s ease,
    opacity 0.16s ease,
    transform 0.16s ease;
  --wf-accent: rgb(var(--base-text-color));
  --wf-accent-soft: rgb(var(--base-text-color) / 8%);
}
.tone-success {
  --wf-accent: rgb(var(--success-color));
  --wf-accent-soft: rgb(var(--success-color) / 12%);
}
.tone-primary {
  --wf-accent: rgb(var(--primary-color));
  --wf-accent-soft: rgb(var(--primary-color) / 12%);
}
.tone-info {
  --wf-accent: rgb(var(--info-color));
  --wf-accent-soft: rgb(var(--info-color) / 12%);
}
.tone-warning {
  --wf-accent: rgb(var(--warning-color));
  --wf-accent-soft: rgb(var(--warning-color) / 14%);
}
.tone-error {
  --wf-accent: rgb(var(--error-color));
  --wf-accent-soft: rgb(var(--error-color) / 12%);
}
.tone-neutral {
  --wf-accent: rgb(var(--base-text-color) / 55%);
  --wf-accent-soft: rgb(var(--base-text-color) / 7%);
}
.wf-node:hover {
  box-shadow: 0 8px 22px rgb(var(--base-text-color) / 13%);
}
.wf-node.is-active {
  border-color: var(--wf-accent);
  box-shadow:
    0 0 0 3px var(--wf-accent-soft),
    0 8px 22px rgb(var(--base-text-color) / 12%);
}
.wf-node.is-dimmed {
  opacity: 0.34;
}
.wf-node.is-error {
  border-color: rgb(var(--error-color));
}
.wf-node.is-warning {
  border-color: rgb(var(--warning-color));
}
.wf-node-accent {
  height: 4px;
  border-radius: 11px 11px 0 0;
  background: var(--wf-accent);
}
.wf-node-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 10px 6px;
}
.wf-node-icon {
  width: 30px;
  height: 30px;
  border-radius: 9px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  background: var(--wf-accent-soft);
  color: var(--wf-accent);
}
.wf-node-titles {
  flex: 1;
  min-width: 0;
}
.wf-node-title {
  font-size: 13px;
  font-weight: 600;
  line-height: 17px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.wf-node-type {
  font-size: 10px;
  line-height: 14px;
  color: rgb(var(--base-text-color) / 55%);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.wf-node-run {
  flex: none;
  font-size: 10px;
  line-height: 16px;
  padding: 0 5px;
  border-radius: 5px;
  font-weight: 500;
}
.run-success {
  color: rgb(var(--success-color));
  background: rgb(var(--success-color) / 14%);
}
.run-error {
  color: rgb(var(--error-color));
  background: rgb(var(--error-color) / 14%);
}
.run-warning {
  color: rgb(var(--warning-color));
  background: rgb(var(--warning-color) / 16%);
}
.run-info {
  color: rgb(var(--info-color));
  background: rgb(var(--info-color) / 14%);
}
.wf-node-body {
  padding: 0 10px 7px;
}
.wf-node-desc {
  font-size: 11px;
  line-height: 16px;
  color: rgb(var(--base-text-color) / 68%);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.wf-branches {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 4px;
}
.wf-branch-row {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  height: 20px;
  padding: 0 6px;
  border-radius: 6px;
  font-size: 10px;
  background: rgb(var(--base-text-color) / 4%);
}
.wf-branch-label {
  font-weight: 600;
}
.wf-branch-target {
  max-width: 92px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: rgb(var(--base-text-color) / 55%);
}
.wf-branch-row.is-true .wf-branch-label {
  color: rgb(var(--success-color));
}
.wf-branch-row.is-false .wf-branch-label {
  color: rgb(var(--warning-color));
}
.wf-branch-row .wf-branch-label {
  max-width: 112px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.wf-branch-more {
  font-size: 10px;
  color: rgb(var(--base-text-color) / 45%);
  padding-left: 4px;
}
.wf-node-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 6px 10px 8px;
  border-top: 1px solid rgb(var(--base-text-color) / 7%);
  font-size: 10px;
  color: rgb(var(--base-text-color) / 48%);
}
.wf-node-token {
  max-width: 112px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
.wf-handle {
  width: 11px !important;
  height: 11px !important;
  border-radius: 50% !important;
  border: 2px solid rgb(var(--container-bg-color)) !important;
  background: var(--wf-accent) !important;
}
.wf-handle--in {
  left: -5px !important;
  top: 50% !important;
  transform: translateY(-50%);
}
.wf-handle--out {
  right: -5px !important;
  top: 50% !important;
  transform: translateY(-50%);
}
.wf-branch-row :deep(.wf-handle--branch) {
  right: -11px !important;
  top: 50% !important;
  transform: translateY(-50%);
}
.wf-node-actions {
  position: absolute;
  top: -14px;
  right: 8px;
  display: flex;
  gap: 2px;
  padding: 2px;
  border-radius: 8px;
  border: 1px solid rgb(var(--base-text-color) / 12%);
  background: rgb(var(--container-bg-color));
  box-shadow: 0 3px 10px rgb(var(--base-text-color) / 14%);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.15s ease;
  z-index: 2;
}
.wf-node:hover .wf-node-actions,
.wf-node.is-active .wf-node-actions {
  opacity: 1;
  pointer-events: auto;
}
.wf-node-actions button {
  width: 22px;
  height: 22px;
  border: 0;
  border-radius: 6px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  background: transparent;
  color: rgb(var(--base-text-color) / 65%);
}
.wf-node-actions button:hover {
  background: rgb(var(--base-text-color) / 7%);
  color: rgb(var(--base-text-color));
}
.wf-node-actions button.danger:hover {
  background: rgb(var(--error-color) / 12%);
  color: rgb(var(--error-color));
}
.wf-node-quick-add {
  position: absolute;
  right: -34px;
  top: 50%;
  transform: translateY(-50%);
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: 1px solid rgb(var(--base-text-color) / 12%);
  background: rgb(var(--container-bg-color));
  color: rgb(var(--base-text-color) / 65%);
  font-size: 15px;
  line-height: 16px;
  cursor: pointer;
  opacity: 0;
  transition:
    opacity 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease;
  z-index: 2;
}
.wf-node:hover .wf-node-quick-add,
.wf-node.is-active .wf-node-quick-add {
  opacity: 1;
}
.wf-node-quick-add:hover {
  border-color: rgb(var(--primary-color));
  color: rgb(var(--primary-color));
}
</style>
