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

/*
 * 20261022-chenweihua：首卡顶部留白统一为 16px。
 *
 * wecom-workbench 组件给最上方卡片加了 12px 上边距，那是为 /wecom 内嵌子 Tab 场景准备的
 * （内嵌容器没有任何 padding，去掉后首卡会紧贴子 Tab 栏）。
 * 而独立路由页外层 base-layout 已经给了 16px padding，12 + 16 = 28px，明显大于卡片之间的
 * 16px 间距，视觉上「第一张卡片上下间距特别大」。
 * 这里只在页面壳作用域内把首卡的上边距 / 上内边距归零，顶部留白就与左右内缩、卡片间距同为 16px；
 * 组件本身不改，内嵌场景保持原样。选择器写成「首卡」而非某个具体卡片，是为了兼容
 * 白色横幅 / 搜索轮播 / 顶部大图三种开关组合下谁是第一个元素。
 */
.wecom-workbench-page :deep(.wecom-workbench > .search-carousel:first-child),
.wecom-workbench-page :deep(.wecom-workbench > .workbench-top-cards:first-child) {
  margin-top: 0;
}
.wecom-workbench-page :deep(.wecom-workbench > .banner-wrap:first-child) {
  padding-top: 0;
}
/* 20261112-chenweihua：顶部横幅全关时首元素是主体网格 .workbench-body，组件给它补了
   12px 上边距（内嵌场景用），独立页同样归零，顶部留白仍只由 base-layout 的 16px 提供。 */
.wecom-workbench-page :deep(.wecom-workbench > .workbench-body:first-child) {
  margin-top: 0;
}
/* 关闭「动态数据」的空轨道补偿只在独立页生效：内嵌场景已由组件归零（负边距会裁掉首卡） */
.wecom-workbench-page :deep(.wecom-workbench > .workbench-body.stat-row-off:first-child) {
  margin-top: -16px;
}

/* 骨架屏首块同步归零，避免「加载态 → 内容态」切换时整页上下跳动（CLS） */
.wecom-workbench-page :deep(.workbench-skeleton > .wsk-carousel:first-child) {
  margin-top: 0;
}
</style>
