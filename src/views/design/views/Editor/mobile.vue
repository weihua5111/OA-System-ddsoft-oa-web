<script lang="ts" setup>
import { defineAsyncComponent } from 'vue';
import PageVersionAutoSave from '@/views/design/components/PageVersion/PageVersionAutoSave.vue';
// 20260810-陈伟华-性能优化：Mobile 内的 CanvasHeader/Center/Footer 改为异步加载。
const CanvasHeader = defineAsyncComponent(() => import('./CanvasHeader/index.vue'));
const CanvasCenter = defineAsyncComponent(() => import('./CanvasCenter/index.vue'));
const CanvasFooter = defineAsyncComponent(() => import('./CanvasFooter/index.vue'));
</script>

<template>
  <div class="yft-design">
    <div class="layout-content">
      <!-- <MobileThumb class="layout-mobile-thumb" />  -->
      <div class="layout-mobile-center">
        <CanvasHeader class="center-header" />
        <CanvasCenter class="center-body" />
        <CanvasFooter class="center-footer" />
      </div>
    </div>
    <div class="layout-barcode">
      <svg id="barcode"></svg>
    </div>
    <!-- 20260321-陈伟华-移动端同屏启动版本自动保存（与行端行为一致） -->
    <PageVersionAutoSave />
  </div>
</template>

<style lang="scss" scoped>
.yft-design {
  height: 100%;
}
.layout-content {
  height: calc(100% - 40px);
  display: flex;
}
.layout-mobile-thumb {
  position: absolute;
  z-index: 10;
  width: 160px;
  height: 100%;
  display: flex;
  flex-shrink: 0;
  border-right: solid 1px $borderColor;
  background-color: #fff;
  flex-direction: column;
  user-select: none;
  transition:
    left 0.5s linear,
    right 0.5s linear;
}
.layout-mobile-center {
  width: 100%;

  .center-header {
    position: relative;
    border-bottom: 1px solid $borderColor;
    background-color: #fff;
    display: flex;
    justify-content: space-between;
    padding: 0 10px;
    font-size: 13px;
    user-select: none;
    height: 40px;
  }
  .center-body {
    height: calc(100% - 40px);
  }
  .center-footer {
    height: 40px;
    position: relative;
    border-top: 1px solid $borderColor;
    background-color: $lightGray;
    line-height: 1.5;
    display: flex;
    justify-content: space-between;
  }
}
.layout-barcode {
  position: absolute;
  top: -200px;
}
</style>
