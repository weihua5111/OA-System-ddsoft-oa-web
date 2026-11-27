<script setup lang="ts">
// 20261127-chenweihua：问答模块演示顶栏（仿 partner PvPartnerTopbar）。
// 依赖：demo/mode、demo/source。被依赖：index/ask/detail/my/admin 五页。
// 约束：只做开关展示与持久化，不直接改页面数据；关闭演示后页面改走后台服务，不静默回退假数据。
import { demoMode } from './mode';
import { setDemo } from './source';

defineProps<{ title: string }>();

defineOptions({ name: 'AnswerDemoBar' });
</script>

<template>
  <div class="answer-demo-bar">
    <div class="bar-crumb">
      <span class="bar-root">问答中心</span>
      <span class="bar-sep">/</span>
      <span class="bar-cur">{{ title }}</span>
    </div>
    <div class="bar-right">
      <div class="demo-switch" :title="demoMode ? '当前为静态演示数据，关闭后读写后台服务' : '当前读写后台服务'">
        <span class="ds-label">演示数据</span>
        <NSwitch :value="demoMode" size="small" @update:value="setDemo" />
      </div>
      <NTag size="small" :type="demoMode ? 'warning' : 'success'" :bordered="false">
        {{ demoMode ? 'DEV 演示' : '后台模式' }}
      </NTag>
    </div>
  </div>
  <NAlert v-if="!demoMode" type="info" :bordered="false" class="demo-off-tip">
    已关闭演示数据，当前数据来自后台服务；接口异常时展示空态，不自动回退演示数据。
  </NAlert>
</template>

<style scoped>
.answer-demo-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  padding: 8px 12px;
  border: 1px solid rgba(128, 128, 128, 0.18);
  border-radius: 8px;
  background: rgba(128, 128, 128, 0.06);
}
.bar-crumb {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-size: 13px;
  color: rgba(128, 128, 128, 1);
}
.bar-cur {
  overflow: hidden;
  color: inherit;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.bar-sep {
  opacity: 0.5;
}
.bar-right {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 10px;
}
.demo-switch {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
}
.ds-label {
  opacity: 0.7;
}
.demo-off-tip {
  margin-bottom: 12px;
}
</style>
