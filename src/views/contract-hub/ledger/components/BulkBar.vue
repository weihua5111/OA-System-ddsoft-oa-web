<script setup lang="ts">
/**
 * 台账：批量操作条
 *
 * 依赖：选中数量
 * 被依赖：台账编排页
 * 约束：破坏性操作（归档）需二次确认；演示阶段动作只提示不落库，
 *       通过 disabled 与提示说明，避免"点了没反应"的假动作。
 */
import { ref } from 'vue';
import { NPopconfirm } from 'naive-ui';

const props = defineProps<{ selected: number }>();
const emit = defineEmits<{ clear: [] }>();

const lastAction = ref('');

function act(name: string): void {
  // 演示阶段不落库，明确提示而不是静默成功；后端接入后在此调用仓储批量接口。
  lastAction.value = `「${name}」将在后端接口接入后开放，涉及 ${props.selected} 份合同`;
}

function clearAction(): void {
  lastAction.value = '';
}
</script>

<template>
  <div class="bulk-bar">
    <div class="bulk-left">
      <strong class="ch-num">已选 {{ selected }} 项</strong>
      <button type="button" class="bulk-action" @click="act('改负责人')">改负责人</button>
      <button type="button" class="bulk-action" @click="act('改状态')">改状态</button>
      <button type="button" class="bulk-action" @click="act('导出')">导出</button>
      <NPopconfirm @positive-click="act('归档')">
        <template #trigger>
          <button type="button" class="bulk-action danger">归档</button>
        </template>
        确认将选中的 {{ selected }} 份合同归档？归档后不可直接编辑。
      </NPopconfirm>
      <button type="button" class="bulk-clear" @click="emit('clear')">取消选择</button>
    </div>
    <span v-if="lastAction" class="bulk-hint">
      {{ lastAction }}
      <button type="button" @click="clearAction">×</button>
    </span>
  </div>
</template>

<style scoped>
.bulk-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  border: 1px solid var(--ch-primary);
  border-radius: var(--ch-radius);
  background: var(--ch-primary-softer);
}
.bulk-left {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.bulk-left strong {
  color: var(--ch-text);
  font-size: 13px;
}
.bulk-action {
  padding: 4px 8px;
  border: 0;
  border-radius: var(--ch-radius-sm);
  background: transparent;
  color: var(--ch-primary);
  font-size: 12px;
  cursor: pointer;
}
.bulk-action:hover {
  background: var(--ch-primary-soft);
}
.bulk-action.danger {
  color: var(--ch-error);
}
.bulk-clear {
  padding: 4px 8px;
  border: 0;
  background: transparent;
  color: var(--ch-muted);
  font-size: 12px;
  cursor: pointer;
}
.bulk-hint {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--ch-muted);
  font-size: 12px;
}
.bulk-hint button {
  border: 0;
  background: transparent;
  color: var(--ch-muted);
  cursor: pointer;
}
</style>
