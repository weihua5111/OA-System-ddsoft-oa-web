<script setup lang="ts">
// 20261220-chenweihua：演示态「种子里没有这张资产」时的空态（不发任何后端请求）。
// 依赖：无。被依赖：ledger-detail.vue、AsAssetDrawer.vue。
// 约束：切后台态动作由父组件执行（setDemoMode(false) → reloadAssetData → 重新加载）。
const props = withDefaults(defineProps<{ switching?: boolean; compact?: boolean }>(), {
  switching: false,
  compact: false
});

const emit = defineEmits<{ (e: 'switch'): void; (e: 'back'): void }>();
</script>

<template>
  <div class="demo-empty" :class="{ 'is-compact': props.compact }">
    <NAlert type="info" :bordered="false" title="当前为演示数据">
      演示种子里没有这张资产；切到后台态可查看真实档案。
    </NAlert>
    <NSpace :size="8">
      <NButton size="small" type="primary" :loading="props.switching" @click="emit('switch')">切到后台态并重试</NButton>
      <NButton size="small" @click="emit('back')">返回台账</NButton>
    </NSpace>
  </div>
</template>

<style scoped>
.demo-empty {
  display: flex;
  flex-direction: column;
  gap: 12px;
  align-items: flex-start;
  padding: 16px 20px;
  background: var(--surface-bg-color);
  border: 1px solid var(--line-color);
  border-radius: 6px;
}

.demo-empty.is-compact {
  padding: 4px 0;
  background: transparent;
  border: 0;
}
</style>
