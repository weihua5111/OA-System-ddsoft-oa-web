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
import { resolveSafeUrl } from '@/utils/safeUrl';
import type { BusinessComponentConfig, BusinessContentType } from '../../types/business';
// 同步加载小组件（< 300行）
import UserInfoOneViewer from '../biz/userInfo/UserInfoOneViewer.vue';
import UserInfoTwoViewer from '../biz/userInfo/UserInfoTwoViewer.vue';
import UserInfoThreeViewer from '../biz/userInfo/UserInfoThreeViewer.vue';
import QuickAppViewer from '../biz/quickApp/QuickAppViewer.vue';
import QuickApp2Viewer from '../biz/quickApp2/QuickApp2Viewer.vue';
import QuickApp3Viewer from '../biz/quickApp3/QuickApp3Viewer.vue';
import RecentAppViewer from '../biz/recentApp/RecentAppViewer.vue';
import AffairsTopicViewer from '../biz/affairsTopic/AffairsTopicViewer.vue';
import CarouselViewer from '../biz/carousel/CarouselViewer.vue';
import AppViewer from '../biz/app/AppViewer.vue';
import ArticleViewer from '../biz/articleList/ArticleListViewer.vue';
import SearchViewer from '../biz/search/SearchViewer.vue';

const props = withDefaults(defineProps<Props>(), {
  config: () => ({ type: 'businessContainer' }),
  width: 300,
  height: 200,
  interactive: false
});

// 异步加载大组件（>= 300行），减少首屏负担
const LayoutContainerViewer = defineAsyncComponent(() => import('../biz/layoutContainer/LayoutContainerViewer.vue'));
const FolderViewer = defineAsyncComponent(() => import('../biz/folder/FolderViewer.vue'));
const BanShiTongViewer = defineAsyncComponent(() => import('../biz/banShiTong/BanShiTongViewer.vue'));
const BusinessPanelViewer = defineAsyncComponent(() => import('../biz/businessPanel/BusinessPanelViewer.vue'));
const ProcessStartViewer = defineAsyncComponent(() => import('../biz/processStart/ProcessStartViewer.vue'));
const AddressBookViewer = defineAsyncComponent(() => import('../biz/addressBook/AddressBookViewer.vue'));
const AddressBook2Viewer = defineAsyncComponent(() => import('../biz/addressBook2/AddressBook2Viewer.vue'));
const AddressBook3Viewer = defineAsyncComponent(() => import('../biz/addressBook3/AddressBook3Viewer.vue'));
const AffairsPlatformNavViewer = defineAsyncComponent(
  () => import('../biz/affairsPlatformNav/AffairsPlatformNavViewer.vue')
);
const FlowReportViewer = defineAsyncComponent(() => import('../biz/flowReport/FlowReportViewer.vue'));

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
  flowReport: FlowReportViewer,
  // 办事通
  banShiTong: BanShiTongViewer
};

/** 获取当前类型对应的 viewer 组件 */
const currentViewer = computed(() => {
  const viewer = VIEWER_MAP[props.type];
  if (!viewer) {
    // eslint-disable-next-line no-console
    console.warn(`[BusinessRenderer] 未实现的组件类型: ${props.type}`);
    return null;
  }
  return viewer;
});

// 20261112-chenweihua：页面 URL 是作者配置数据，先过协议白名单（审计 M8）。
// 原 sandbox="allow-scripts allow-same-origin" 对同源内容等于无沙箱（可自拆沙箱）——
// 同源页本就是本站可信内容，不加假沙箱；跨源嵌入去掉 allow-same-origin，
// 阻止被嵌页读取本站 cookie/storage
const pageUrl = computed(() => resolveSafeUrl(String(props.config?.url ?? '')));
const isSameOriginPage = computed(() => {
  try {
    return new URL(pageUrl.value).origin === window.location.origin;
  } catch {
    return false;
  }
});
</script>

<template>
  <!-- eslint-disable-next-line vue/no-static-inline-styles -->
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
        v-if="pageUrl"
        :src="pageUrl"
        class="page-iframe"
        :sandbox="isSameOriginPage ? undefined : 'allow-scripts allow-forms allow-popups'"
      />
      <div v-else class="placeholder">请配置有效的 http(s) 页面 URL</div>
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
  width: 100%;
  height: 100%;
  border: none;
}
</style>
