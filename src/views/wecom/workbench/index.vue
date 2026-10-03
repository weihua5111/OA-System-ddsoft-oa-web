<script setup lang="ts">
/**
 * 工作台页面（layout.base）
 * 双模式：
 *  - 从节点菜单访问：vertical-menu 附加 _nav=1 标记 → base-layout 走完整导航（当前窗口/新窗口/标签页由 open_way 决定）
 *  - 直接在浏览器输入 URL（无 _nav）：base-layout 渲染全屏无导航
 * 打开方式由节点菜单的【打开方式】属性决定，不在此写死。
 *
 * 说明：本组件置于 workbench/index.vue 目录结构，便于 elegant-router 稳定扫描生成
 * wecom_workbench 视图映射，避免 dev 重启时被覆盖导致路由 404。
 */
import { defineAsyncComponent } from 'vue';
import WorkbenchSkeleton from '../components/workbench-skeleton.vue';

defineOptions({
  name: 'WecomWorkbenchPage'
});

// 20260822-性能优化-首页骨架屏缓冲：
// wecom-workbench.vue 是 2500+ 行的单体组件，原先随路由 chunk 同步引入：
//   - dev 下首次进入首页要等它现场编译，白屏感明显；
//   - 生产下它把路由 chunk 撑大，下载/解析期间页面无内容。
// 改为 defineAsyncComponent 后：
//   1) 大组件拆为独立 chunk，加载/编译期间展示 1:1 布局的骨架屏（见 workbench-skeleton.vue），
//      用户看到的是"内容正在来"而不是白屏；
//   2) delay=100：加载足够快时（缓存命中）不闪骨架屏，直接出内容；
//   3) 骨架屏与真实页面容器样式一致，切换无布局跳动（CLS）。
const WecomWorkbench = defineAsyncComponent({
  loader: () => import('../components/wecom-workbench.vue'),
  loadingComponent: WorkbenchSkeleton,
  delay: 100
});
</script>

<template>
  <div class="wecom-workbench-page">
    <WecomWorkbench />
  </div>
</template>

<style scoped>
/* 适配 layout.base 内容区：父容器为 flex 且 min-h-0，这里用 min-height:0 + flex 撑满可视高度 */
.wecom-workbench-page {
  width: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
</style>
