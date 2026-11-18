<script setup lang="ts">
// 20261115-chenweihua：演示开关本体。关闭即切后台数据源（读写统一），状态持久化。
import { demoMode, setDemoMode } from '../demo/mode';
import { reloadHrData } from '../demo/source';

async function onToggle(v: boolean) {
  setDemoMode(v);
  await reloadHrData();
}
</script>

<template>
  <NTooltip>
    <template #trigger>
      <div class="hr-demo-switch">
        <span class="hr-demo-switch__label">演示数据</span>
        <NSwitch :value="demoMode" size="small" @update:value="onToggle" />
      </div>
    </template>
    开=静态演示种子数据（需显式开启）；关=真实后台接口（生产默认，未就绪的域显示空态）
  </NTooltip>
</template>

<style scoped>
.hr-demo-switch {
  display: flex;
  align-items: center;
  gap: 6px;
}
.hr-demo-switch__label {
  font-size: 12px;
  opacity: 0.75;
}
</style>
