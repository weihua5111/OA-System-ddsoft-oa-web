<!--
  20261101-chenweihua
  AffairsHallViewer — 办事平台（业务组件 biz-affairsHall）

  意图：把 /wecom/hall/home 的政务办事大厅整页搬进画布，和「办事通」同组展示。
  不做第二套静态还原——直接复用真实组件 `views/wecom/components/wecom-hall.vue`，
  这样大厅改版时设计器里的组件自动跟着变，不会出现「画布一套、真实页面另一套」。

  依赖：@/views/wecom/components/wecom-hall.vue（真实大厅整页）
         types/business/affairsHall.ts（配置契约）
  被依赖：components/biz/businessContainer/viewerRegistry.ts（viewerRegistry 的 affairsHall 键）

  约束：
    1. 根节点 width/height: 100%、overflow: hidden —— 尺寸完全由画布节点盒决定，
       自己不撑开（开发指南 §3.4）。
    2. 大厅根 `.hall-shell` 是 `flex: 1; min-height: 0` 的纵向弹性容器，
       所以本包装层必须是 display:flex + flex-direction:column，否则大厅高度塌成 0。
    3. interactive 的语义是「是否预览态」：编辑态 false（整块不接指针，节点可正常拖拽/选中），
       预览态 true（搜索框、导航、按钮可真实交互）。
    4. 编辑态不接管指针 ≠ 不能拖：DOM 事件会穿透到父级 es-drager 外壳，拖拽照常工作。
    5. 预览态滚动依赖画布放行滚轮（CanvasDom.handleWheel 的只读分支），
       本组件自身不做任何 wheel 处理。
-->
<script setup lang="ts">
import { computed } from 'vue';
import WecomHall from '@/views/wecom/components/wecom-hall.vue';
import type { BusinessComponentConfig } from '../../../types/business';
import type { AffairsHallConfig } from '../../../types/business/affairsHall';

interface Props {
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

/**
 * 透传给真实大厅的配置。
 * 走 computed 而不是存副本：设置面板每次 commit 都会整体换掉 props.config，
 * 存副本会一直读到拖进来那一次的旧值（开发指南 §3.6）。
 */
const hallConfig = computed(() => props.config as unknown as AffairsHallConfig);

/** 尺寸优先用上层传入的节点盒像素值，缺省时退回 100%（与 LoginPageViewer 一致） */
const rootStyle = computed(() => ({
  width: props.width ? `${props.width}px` : '100%',
  height: props.height ? `${props.height}px` : '100%'
}));
</script>

<template>
  <div class="ah-viewer" :class="{ 'ah-viewer--interactive': interactive }" :style="rootStyle">
    <WecomHall :config="hallConfig" :inline-navigation="true" />
  </div>
</template>

<style scoped>
.ah-viewer {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  overflow: hidden;
  /* 20261216-chenweihua：底色/圆角不在组件内写死，统一交给右侧【样式】面板的容器配置，
     否则配了也看不出来（被这里盖住）；拖入时的默认观感由素材默认节点样式给 */
  /* 编辑态不接指针（约束 3、4）；预览态由下方 --interactive 打开 */
  pointer-events: none;
}

.ah-viewer--interactive {
  pointer-events: auto;
}
</style>
