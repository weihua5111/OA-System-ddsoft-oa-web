<!--
  20261101-chenweihua
  AppsHubViewer — 综合应用（业务组件 biz-appsHub）

  意图：把 /wecom 的【应用】模块（`views/wecom/components/wecom-apps.vue`）
  整块搬进画布，和「办事通」「办事平台」同组展示。
  同样**不做第二套静态还原**：直接复用真实组件，真实页面改版时画布自动跟着变。

  依赖：@/views/wecom/components/wecom-apps.vue（真实应用模块）
         types/business/appsHub.ts（配置契约）
  被依赖：components/biz/businessContainer/viewerRegistry.ts（appsHub 键）

  约束：
    1. 根节点 width/height 100%、overflow hidden —— 尺寸完全由画布节点盒决定（指南 §3.4）。
    2. 真实模块根 `.wecom-apps` 是 height:100% 的纵向弹性容器，
       所以包装层必须给足高度（display:flex + flex-direction:column），否则高度塌成 0。
    3. interactive = 是否预览态：编辑态整块不接指针（节点仍可拖拽/选中），
       预览态接管指针（搜索框可输入、分类标签可点）。
    4. 模块向上 emit 的 open-service（点应用卡片）画布里没有消费方；
       不挂监听即可，Vue 对未被监听的 emit 不做任何事。
    5. 预览态滚动依赖画布放行滚轮（CanvasDom.handleWheel 只读分支），本组件不做 wheel 处理。
-->
<script setup lang="ts">
import { computed } from 'vue';
import WecomApps from '@/views/wecom/components/wecom-apps.vue';
import type { BusinessComponentConfig } from '../../../types/business';

interface Props {
  /**
   * 容器统一透传的节点配置。本组件暂无可配置字段（见文件头约束 4），
   * 仍要声明出来，否则它会被当成普通 attr 落到根节点上。
   */
  // eslint-disable-next-line vue/no-unused-properties -- 暂无可配置项，见上方说明
  config: BusinessComponentConfig;
  width?: number;
  height?: number;
  /** 是否可交互（预览态 true，编辑态 false） */
  interactive?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  width: 0,
  height: 0,
  interactive: true
});

/** 尺寸优先用容器给的节点盒像素值，缺省退回 100%（与 LoginPageViewer 一致） */
const rootStyle = computed(() => ({
  width: props.width ? `${props.width}px` : '100%',
  height: props.height ? `${props.height}px` : '100%'
}));
</script>

<template>
  <div class="apps-viewer" :class="{ 'apps-viewer--interactive': interactive }" :style="rootStyle">
    <WecomApps />
  </div>
</template>

<style scoped>
.apps-viewer {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  overflow: hidden;
  /* 编辑态不接指针；预览态由下方 --interactive 打开（约束 3） */
  pointer-events: none;
}

.apps-viewer--interactive {
  pointer-events: auto;
}
</style>
