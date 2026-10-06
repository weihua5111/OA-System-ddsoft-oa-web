<script setup lang="ts">
/**
 * 2026-10-06 chenweihua
 * Studio 业务组件统一渲染器
 *
 * 设计原则：
 * 1. 单一职责：只负责根据 type 分发到对应的 viewer 组件
 * 2. 零耦合：不依赖 design/editor 的全局状态
 * 3. 性能优先：异步加载大组件，小组件同步加载
 * 4. 类型安全：所有 props 都有严格的 TypeScript 类型
 */
import { computed, defineAsyncComponent } from 'vue';
import type { BusinessComponentConfig, BusinessContentType } from '../../types/business';

// 同步加载小组件（< 300行）
import UserInfoOneViewer from './viewers/UserInfoOneViewer.vue';
import UserInfoTwoViewer from './viewers/UserInfoTwoViewer.vue';
import UserInfoThreeViewer from './viewers/UserInfoThreeViewer.vue';
import QuickAppViewer from './viewers/QuickAppViewer.vue';
import QuickApp2Viewer from './viewers/QuickApp2Viewer.vue';
import QuickApp3Viewer from './viewers/QuickApp3Viewer.vue';
import RecentAppViewer from './viewers/RecentAppViewer.vue';
import AffairsTopicViewer from './viewers/AffairsTopicViewer.vue';
import CarouselViewer from './viewers/CarouselViewer.vue';
import AppViewer from './viewers/AppViewer.vue';
import ArticleViewer from './viewers/ArticleViewer.vue';
import SearchViewer from './viewers/SearchViewer.vue';

const props = withDefaults(defineProps<Props>(), {
  config: () => ({ type: 'businessContainer' }),
  width: 300,
  height: 200,
  interactive: false
});
// 异步加载大组件（>= 300行），减少首屏负担
const LayoutContainerViewer = defineAsyncComponent(() => import('./viewers/LayoutContainerViewer.vue'));
const FolderViewer = defineAsyncComponent(() => import('./viewers/FolderViewer.vue'));
const BanShiTongViewer = defineAsyncComponent(() => import('./viewers/BanShiTongViewer.vue'));
const BusinessPanelViewer = defineAsyncComponent(() => import('./viewers/BusinessPanelViewer.vue'));
const ProcessStartViewer = defineAsyncComponent(() => import('./viewers/ProcessStartViewer.vue'));
const AddressBookViewer = defineAsyncComponent(() => import('./viewers/AddressBookViewer.vue'));
const AddressBook2Viewer = defineAsyncComponent(() => import('./viewers/AddressBook2Viewer.vue'));
const AddressBook3Viewer = defineAsyncComponent(() => import('./viewers/AddressBook3Viewer.vue'));
const AffairsPlatformNavViewer = defineAsyncComponent(() => import('./viewers/AffairsPlatformNavViewer.vue'));

interface Props {
  /** 业务组件类型 */
  type: BusinessContentType;
  /** 组件配置 */
  config?: BusinessComponentConfig;
  /** 容器宽度 */
  width?: number;
  /** 容器高度 */
  height?: number;
  /** 是否可交互（编辑态false，预览态true） */
  interactive?: boolean;
}

/** 计算组件通用的绑定属性 */
const viewerProps = computed(() => ({
  config: props.config,
  width: props.width,
  height: props.height,
  interactive: props.interactive
}));

/** 组件映射表：type -> viewer 组件 */
const VIEWER_MAP: Record<string, unknown> = {
  // 形状
  businessContainer: null, // 特殊：递归容器
  layoutContainer: LayoutContainerViewer,
  page: null, // 特殊：iframe
  menu: null, // 特殊：菜单组件
  carousel: CarouselViewer,
  app: AppViewer,
  folder: FolderViewer,
  articleList: ArticleViewer,
  search: SearchViewer,
  // 业务组件 - 用户/通讯
  userInfoOne: UserInfoOneViewer,
  userInfoTwo: UserInfoTwoViewer,
  userInfoThree: UserInfoThreeViewer,
  quickApp: QuickAppViewer,
  quickApp2: QuickApp2Viewer,
  quickApp3: QuickApp3Viewer,
  recentApp: RecentAppViewer,
  addressBook: AddressBookViewer,
  addressBook2: AddressBook2Viewer,
  addressBook3: AddressBook3Viewer,
  affairsPlatformNav: AffairsPlatformNavViewer,
  affairsTopic: AffairsTopicViewer,
  // 业务组件 - 流程/面板
  businessPanel: BusinessPanelViewer,
  processStart: ProcessStartViewer,
  // 办事通
  banShiTong: BanShiTongViewer
};

/** 获取当前类型对应的 viewer 组件 */
const currentViewer = computed(() => {
  const viewer = VIEWER_MAP[props.type];
  if (!viewer) {
    console.warn(`[BusinessRenderer] 未实现的组件类型: ${props.type}`);
    return null;
  }
  return viewer;
});
</script>

<template>
  <div class="business-renderer" :style="{ width: width + 'px', height: height + 'px' }">
    <!-- 业务容器：递归渲染子内容 -->
    <template v-if="type === 'businessContainer'">
      <div class="business-container">
        <!-- TODO: 实现递归渲染逻辑 -->
        <div class="placeholder">业务容器（待实现递归渲染）</div>
      </div>
    </template>

    <!-- 页面：iframe 嵌入 -->
    <template v-else-if="type === 'page'">
      <iframe
        v-if="config?.url"
        :src="config.url"
        class="page-iframe"
        :style="{ width: '100%', height: '100%', border: 'none' }"
        sandbox="allow-scripts allow-same-origin"
      />
      <div v-else class="placeholder">请配置页面 URL</div>
    </template>

    <!-- 菜单：特殊处理 -->
    <template v-else-if="type === 'menu'">
      <div class="placeholder">菜单组件（待实现）</div>
    </template>

    <!-- 通用 viewer 渲染 -->
    <component :is="currentViewer" v-else-if="currentViewer" v-bind="viewerProps" />

    <!-- 未实现提示 -->
    <div v-else class="placeholder">组件「{{ type }}」尚未实现</div>
  </div>
</template>

<style scoped>
.business-renderer {
  position: relative;
  overflow: hidden;
}

.placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  background: #f5f5f5;
  color: #999;
  font-size: 14px;
}

.page-iframe {
  display: block;
}
</style>
