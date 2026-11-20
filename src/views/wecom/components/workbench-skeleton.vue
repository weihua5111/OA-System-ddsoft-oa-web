<script setup lang="ts">
/**
 * 工作台首页骨架屏
 *
 * 20260822-性能优化-首页骨架屏缓冲：
 * 作为 wecom-workbench 大组件（2500+ 行）的 defineAsyncComponent loadingComponent，
 * 在组件 chunk 下载/编译/解析期间展示，消除白屏感。
 * 布局 1:1 对齐真实页面（轮播横幅 + 双列卡片 + 系统应用 + 常用资料），
 * 内容加载完成后切换，避免布局跳动（CLS）。
 * 复用项目通用 Skeleton 组件（见 08-前端性能优化规范 2.2 骨架屏约定）。
 */
import Skeleton from '@/components/Skeleton/skeleton.vue';

defineOptions({ name: 'WorkbenchSkeleton' });
</script>

<template>
  <div class="workbench-skeleton">
    <!-- ═══ 轮播横幅区（对齐 .search-carousel：240px 高、16px 圆角） ═══ -->
    <div class="wsk-carousel">
      <div class="wsk-carousel-inner">
        <!-- 左侧：问候语 + 日期天气 + 搜索框 -->
        <div class="wsk-carousel-left">
          <Skeleton height="28px" width="60%" border-radius="8px" />
          <Skeleton height="16px" width="42%" border-radius="8px" />
          <Skeleton height="44px" width="92%" border-radius="22px" />
        </div>
        <!-- 右侧：轮播公告/图片占位 -->
        <div class="wsk-carousel-right">
          <Skeleton height="120px" width="220px" border-radius="12px" />
        </div>
      </div>
    </div>

    <!-- ═══ 卡片区（对齐 .workbench-body：16px 间距） ═══ -->
    <div class="wsk-body">
      <!-- 双列卡片（对齐 .workbench-cols：左列 统计/待办/日历，右列 通知/快捷） -->
      <div class="wsk-cols">
        <div class="wsk-col">
          <Skeleton height="96px" border-radius="12px" />
          <Skeleton height="200px" border-radius="12px" />
          <Skeleton height="220px" border-radius="12px" />
        </div>
        <div class="wsk-col">
          <Skeleton height="240px" border-radius="12px" />
          <Skeleton height="260px" border-radius="12px" />
        </div>
      </div>
      <!-- 系统应用区 -->
      <Skeleton height="180px" border-radius="12px" />
      <!-- 常用资料区 -->
      <Skeleton height="140px" border-radius="12px" />
    </div>
  </div>
</template>

<style scoped>
/* 容器样式与 .wecom-workbench 保持一致，切换真实内容时无视觉跳动 */
.workbench-skeleton {
  flex: 1;
  min-height: 0;
  border-radius: 12px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
}

/* 对齐 .search-carousel */
.wsk-carousel {
  margin: 16px auto 0;
  width: 100%;
  box-sizing: border-box;
  padding: 0;
  flex-shrink: 0;
}

/* 对齐 .carousel-slides 尺寸，底色用浅渐变模拟轮播图 */
.wsk-carousel-inner {
  height: 240px;
  border-radius: 16px;
  background: linear-gradient(120deg, #e8ecf6 0%, #dde4f2 100%);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 24px 40px;
  box-sizing: border-box;
}

/* 20261120-chenweihua：暗色下轮播占位不能是浅蓝渐变，换成深色同向渐变 */
html.dark .wsk-carousel-inner {
  background: linear-gradient(120deg, rgb(38, 41, 50) 0%, rgb(30, 33, 41) 100%);
}

.wsk-carousel-left {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 55%;
}

/* 对齐 .workbench-body */
.wsk-body {
  padding: 16px 0 8px;
  margin: 0 auto;
  width: 100%;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* 对齐 .workbench-cols / .wb-col */
.wsk-cols {
  display: flex;
  align-items: stretch;
  gap: 16px;
}

.wsk-col {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
</style>
