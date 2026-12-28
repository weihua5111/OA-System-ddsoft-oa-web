<script setup lang="ts">
/**
 * Studio 动作栏（20261227-chenweihua）：ActionBar 白名单组件。
 * 仅渲染契约已绑定且通过白名单校验的已注册 Action，点击后 emit 给上层经统一 Action 执行器调用；
 * 本组件不直调 REST，也不判断权限/风险，确认与幂等由 Action Gateway 决策。
 */
export interface ActionBarItem {
  action: string;
  label?: string;
  disabled?: boolean;
}

withDefaults(
  defineProps<{
    actions?: ActionBarItem[];
    executing?: boolean;
    title?: string;
  }>(),
  { actions: () => [], executing: false, title: '动作栏' }
);

const emit = defineEmits<{
  invoke: [action: string];
}>();

function trigger(action: string): void {
  emit('invoke', action);
}
</script>

<template>
  <NCard size="small" class="sa-actionbar">
    <template #header>
      <span class="sa-actionbar-title">{{ title }}</span>
    </template>
    <div v-if="!actions.length" class="sa-actionbar-empty" role="status">动作栏未绑定已注册动作。</div>
    <NSpace v-else :size="8" wrap>
      <NButton
        v-for="item in actions"
        :key="item.action"
        size="small"
        secondary
        :data-action="item.action"
        :disabled="executing || item.disabled"
        @click="trigger(item.action)"
      >
        {{ item.label || item.action }}
      </NButton>
    </NSpace>
  </NCard>
</template>

<style scoped>
.sa-actionbar-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}
.sa-actionbar-empty {
  color: var(--text-2);
  font-size: 12px;
}
</style>
