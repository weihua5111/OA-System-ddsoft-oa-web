<script setup lang="ts">
/**
 * 条件路由分支编辑器：任意多分支，每条出边独立配置表达式或设为默认分支。20261228-chenweihua
 */
import { computed } from 'vue';
import { NButton, NIcon, NInput, NSelect, NTag } from 'naive-ui';
import { AddOutline, TrashOutline } from '@vicons/ionicons5';
import type { EditorBranch, EditorNode } from './types';
import { nextBranchId } from './types';

const props = defineProps<{
  node: EditorNode;
  nodes: EditorNode[];
  canEdit: boolean;
}>();

const emit = defineEmits<{ 'update:node': [value: EditorNode] }>();

const isIntent = computed(() => props.node.type === 'INTENT');

const targetOptions = computed(() =>
  props.nodes.filter(n => n.id !== props.node.id).map(n => ({ label: `${n.name}（${n.id}）`, value: n.id }))
);

function update(list: EditorBranch[]): void {
  if (!props.canEdit) return;
  const cleaned = list.map(branch => ({
    ...branch,
    condition: branch.isDefault ? '' : branch.condition,
    target: branch.target || ''
  }));
  emit('update:node', { ...props.node, config: { ...props.node.config, branches: cleaned } });
}

function addBranch(): void {
  const branches = props.node.config.branches;
  if (branches.length >= 8) return;
  const hasDefault = branches.some(b => b.isDefault);
  update([...branches, { id: nextBranchId(branches), condition: '', target: '', isDefault: !hasDefault }]);
}

function patchBranch(id: string, partial: Partial<EditorBranch>): void {
  update(props.node.config.branches.map(branch => (branch.id === id ? { ...branch, ...partial } : branch)));
}

function setDefault(id: string): void {
  const current = props.node.config.branches.find(b => b.id === id);
  const togglingOff = Boolean(current?.isDefault);
  update(props.node.config.branches.map(branch => ({ ...branch, isDefault: togglingOff ? false : branch.id === id })));
}

function removeBranch(id: string): void {
  update(props.node.config.branches.filter(branch => branch.id !== id));
}
</script>

<template>
  <div class="wf-field">
    <label class="wf-label">
      路由分支
      <em>按顺序判断，命中首条后只走该分支</em>
    </label>
    <div class="wf-branch-list">
      <div v-for="(branch, index) in node.config.branches" :key="branch.id" class="wf-branch-card">
        <div class="wf-branch-card-head">
          <span class="wf-branch-index">分支 {{ index + 1 }}</span>
          <NTag v-if="branch.isDefault" size="tiny" type="warning" :bordered="false">默认兜底</NTag>
          <div class="wf-branch-card-actions">
            <NButton
              size="tiny"
              secondary
              :type="branch.isDefault ? 'warning' : 'default'"
              :disabled="!canEdit"
              @click="setDefault(branch.id)"
            >
              {{ branch.isDefault ? '取消默认' : '设为默认' }}
            </NButton>
            <NButton
              size="tiny"
              quaternary
              circle
              :disabled="!canEdit"
              title="移除此分支"
              @click="removeBranch(branch.id)"
            >
              <template #icon>
                <NIcon :size="14"><TrashOutline /></NIcon>
              </template>
            </NButton>
          </div>
        </div>
        <NInput
          :value="branch.condition"
          size="small"
          :disabled="!canEdit || branch.isDefault"
          :placeholder="
            branch.isDefault
              ? isIntent
                ? '未命中任何意图时走此分支'
                : '以上条件都不满足时走此分支'
              : isIntent
                ? '例如：咨询 / 投诉 / 办理'
                : `例如 {{input}} contains '关键词'`
          "
          @update:value="patchBranch(branch.id, { condition: $event })"
        />
        <NSelect
          :value="branch.target || null"
          size="small"
          :disabled="!canEdit"
          filterable
          :options="targetOptions"
          placeholder="选择此分支要执行的节点"
          @update:value="patchBranch(branch.id, { target: $event || '' })"
        />
      </div>
      <div v-if="!node.config.branches.length" class="wf-help">
        还没有分支：可在画布从节点右侧圆点拖拽连线，或点击下方按钮添加。
      </div>
      <NButton size="small" dashed block :disabled="!canEdit || node.config.branches.length >= 8" @click="addBranch">
        <template #icon>
          <NIcon :size="14"><AddOutline /></NIcon>
        </template>
        添加路由分支（{{ node.config.branches.length }}/8）
      </NButton>
    </div>
    <div class="wf-help">
      支持 equals / contains / exists / &gt; &lt; 等表达式；默认分支不需要表达式，且只能有一个。
    </div>
  </div>
</template>

<style scoped src="./workflow-form.css"></style>
