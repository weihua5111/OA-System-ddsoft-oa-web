<!--
  20261214-chenweihua
  TodoDataViewer — 待办数据（业务组件 biz-todoData）

  意图：画布上的「待办数据」= 工作台 /wecom/workbench 那张「日历 + 待办」合并卡片，
  原样复用同一个组件 `views/wecom/components/wecom-calendar-todo.vue`
  （左栏日历 + 待办占比饼图，右栏待办/已办/抄送 tabs + 流程真实列表），
  和办事大厅 affairsHall、综合应用 appsHub 同一做法 —— 不做第二套静态还原，
  工作台那张卡改版时画布自动跟着变，不会出现「画布一套、真实页面另一套」。

  依赖：@/views/wecom/components/wecom-calendar-todo.vue（真实卡片，自带模板/取数/样式）
  被依赖：components/biz/businessContainer/viewerRegistry.ts（viewerRegistry 的 todoData 键）

  约束：
    1. 与旧版自绘静态卡的差异（有意为之，非回归）：标题、行内操作等由卡片自身承担，
       因此不再渲染 PanelHeader；设置面板的 config.title / showBuiltinTitle / builtinMore
       对本素材不再有效果。
    2. 根节点尺寸由上层传入的画布节点盒像素值决定（缺省退回 100%），自己不撑开（开发指南 §3.4）。
    3. interactive 的语义与其它 viewer 一致：编辑态 false 整块不接指针，节点照常拖拽/选中；
       预览态 true 才能切 tab、点标题跳审批详情。
    4. 卡片根节点在子组件内自带 `.calendar-todo-card`（与工作台 .main-card 等价的一份外壳），
       所以脱离 wecom-workbench 的样式作用域也能原样着色。
    5. 20261214：外壳（背景 / 圆角 / 描边 / 阴影）归素材节点盒统一给，故渲染时传 `embedded`，
       让卡片只画内容与内边距、不再自绘一层白卡，避免「节点盒一层背景 + 卡片一层背景」叠加。
-->
<script setup lang="ts">
import { computed } from 'vue';
import WecomCalendarTodo from '@/views/wecom/components/wecom-calendar-todo.vue';
import type { BusinessComponentConfig } from '../../../types/business';

interface Props {
  // eslint-disable-next-line vue/no-unused-properties -- 真实卡片无配置项，prop 仅为 viewer 契约而留（不声明会作为 attr 落到根元素 DOM）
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

/** 尺寸优先用节点盒像素值，缺省时铺满父容器（与 AffairsHallViewer 一致） */
const rootStyle = computed(() => ({
  width: props.width ? `${props.width}px` : '100%',
  height: props.height ? `${props.height}px` : '100%'
}));
</script>

<template>
  <div class="tdv" :class="{ 'tdv--interactive': interactive }" :style="rootStyle">
    <WecomCalendarTodo embedded />
  </div>
</template>

<style scoped>
.tdv {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  overflow: hidden;
  /* 编辑态不接指针（约束 3）：DOM 事件穿透到父级 es-drager 外壳，拖拽/选中照常工作 */
  pointer-events: none;
}
.tdv--interactive {
  pointer-events: auto;
}
/* 卡片填满节点盒：工作台上这条由 .wb-card-slot > .main-card{flex:1} 负责，
   画布里没有那层槽位，故由本包装层给出（min-height:0 让卡内列表自己滚动，
   而不是把卡片顶出节点盒）。 */
.tdv > .calendar-todo-card {
  flex: 1;
  min-height: 0;
  min-width: 0;
}
</style>
