<!--
  20261101-chenweihua
  AppsHubViewer — 综合应用（业务组件 biz-appsHub）

  意图：把 /wecom 的【应用】模块（`views/wecom/components/wecom-apps.vue`）
  整块搬进画布，和「办事通」「办事平台」同组展示。
  同样不做第二套静态还原：直接复用真实组件，真实页面改版时画布自动跟着变。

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

  20261214-chenweihua：
    · 默认数据对齐 /wecom/apps-standalone —— 补上 use-app-admin-source。
      之前不传，画布走的是老的 /sys/appClassify + /{id}/apps 链路（该链路 category_id 在存量数据里
      全为空，分类下经常一个应用都取不到），与独立页看到的不是同一份数据。
    · 顶部宣传图、应用分类改为读 config（设置面板写回）：宣传图是快照、直接传地址；
      分类是接口数据、只传所选 id 由 wecom-apps 现取现归组。两项都没绑定就维持独立页表现。
  20261216-chenweihua：新增两个显隐开关（showBanners / showAppsHeader），透传给组件控制
      顶部宣传图区与顶部栏（分类标题）是否渲染；缺字段按显示，存量节点表现不变。
-->
<script setup lang="ts">
import { computed } from 'vue';
import WecomApps from '@/views/wecom/components/wecom-apps.vue';
import type { AppsHubConfig } from '../../../types/business';

interface Props {
  /** 容器统一透传的节点配置（bannerImages / appCategoryIds 由 AppsHubConfigBlock 写回） */
  config: AppsHubConfig;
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

/** 绑定的宣传图地址；空数组 → wecom-apps 回落内置 4 张办公场景图 */
const bannerImages = computed<string[]>(() => {
  const list = props.config?.bannerImages;
  return Array.isArray(list) ? list.map(String).filter(Boolean) : [];
});

/** 选定的应用分类 id：雪花 ID 一律按字符串传给组件比对（Number() 会丢精度） */
const categoryIds = computed<string[]>(() => {
  const list = props.config?.appCategoryIds;
  return Array.isArray(list) ? list.map(String) : [];
});

/**
 * 20261216-chenweihua：两个显隐开关。
 * 只认显式的 false —— 改版前存下的文档没有这两个键，缺省即显示，
 * 兜底口径与 AppsHubConfigBlock.readSwitch、wecom-apps 的 props 默认值一致。
 */
const showBanners = computed(() => props.config?.showBanners !== false);
const showAppsHeader = computed(() => props.config?.showAppsHeader !== false);
</script>

<template>
  <div class="apps-viewer" :class="{ 'apps-viewer--interactive': interactive }" :style="rootStyle">
    <WecomApps
      use-app-admin-source
      :banners="bannerImages"
      :category-ids="categoryIds"
      :show-banners="showBanners"
      :show-apps-header="showAppsHeader"
    />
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
