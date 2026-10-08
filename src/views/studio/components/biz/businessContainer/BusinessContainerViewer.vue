<!--
  20261006-chenweihua
  BusinessContainerViewer — 业务容器分发器
  轻量级 type -> viewer 映射，替代 design/editor 中 746 行的全量注册表
  按类型动态分发到对应 viewer，不耦合具体业务
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * BusinessContainerViewer — 业务容器分发器
 * 按 config.type 动态映射到对应 viewer 组件
 */
import { type Component, computed, defineAsyncComponent } from 'vue';
import type { BusinessComponentConfig } from '../../../types/business';
import PanelHeader from '../shared/PanelHeader.vue';

interface Props {
  config: BusinessComponentConfig;
  width?: number;
  height?: number;
  /**
   * 20261008-chenweihua：是否可交互。
   * 由画布按「编辑态 / 预览态」透传（对齐 BanShiTongViewer 的同名口径），
   * 只有真正带表单的 viewer 会消费它；其余 viewer 收到也会忽略。
   */
  interactive?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  width: 400,
  height: 300,
  interactive: false
});

// 类型到 viewer 的映射表（动态 import，按需加载）
const viewerMap: Record<string, () => Promise<{ default: Component }>> = {
  // 形状
  layoutContainer: () => import('../layoutContainer/LayoutContainerViewer.vue'),
  page: () => import('../page/PageViewer.vue'),
  menu: () => import('../menu/MenuViewer.vue'),
  carousel: () => import('../carousel/CarouselViewer.vue'),
  app: () => import('../app/AppViewer.vue'),
  folder: () => import('../folder/FolderViewer.vue'),
  articleList: () => import('../articleList/ArticleListViewer.vue'),
  search: () => import('../search/SearchViewer.vue'),
  // 业务组件
  banShiTong: () => import('../banShiTong/BanShiTongViewer.vue'),
  userInfoOne: () => import('../userInfo/UserInfoOneViewer.vue'),
  userInfoTwo: () => import('../userInfo/UserInfoTwoViewer.vue'),
  userInfoThree: () => import('../userInfo/UserInfoThreeViewer.vue'),
  quickApp: () => import('../quickApp/QuickAppViewer.vue'),
  quickApp2: () => import('../quickApp2/QuickApp2Viewer.vue'),
  quickApp3: () => import('../quickApp3/QuickApp3Viewer.vue'),
  recentApp: () => import('../recentApp/RecentAppViewer.vue'),
  businessPanel: () => import('../businessPanel/BusinessPanelViewer.vue'),
  processStart: () => import('../processStart/ProcessStartViewer.vue'),
  flowReport: () => import('../flowReport/FlowReportViewer.vue'),
  messagePanel1: () => import('../messagePanel/MessagePanel1Viewer.vue'),
  messagePanel2: () => import('../messagePanel/MessagePanel2Viewer.vue'),
  newsPanel: () => import('../newsPanel/NewsPanelViewer.vue'),
  newsPanel2: () => import('../newsPanel/NewsPanel2Viewer.vue'),
  noticePanel: () => import('../noticePanel/NoticePanelViewer.vue'),
  noticePanel2: () => import('../noticePanel/NoticePanel2Viewer.vue'),
  calendar: () => import('../calendar/Calendar1Viewer.vue'),
  calendar1: () => import('../calendar/Calendar1Viewer.vue'),
  calendar2: () => import('../calendar2/Calendar2Viewer.vue'),
  conferencePanel: () => import('../conferencePanel/ConferencePanelViewer.vue'),
  conferencePanel2: () => import('../conferencePanel2/ConferencePanel2Viewer.vue'),
  projectPanel: () => import('../projectPanel/ProjectPanelViewer.vue'),
  projectPanel2: () => import('../projectPanel2/ProjectPanel2Viewer.vue'),
  taskPanel: () => import('../taskPanel/TaskPanelViewer.vue'),
  taskPanel1: () => import('../taskPanel1/TaskPanel1Viewer.vue'),
  taskPanel2: () => import('../taskPanel2/TaskPanel2Viewer.vue'),
  taskPanel3: () => import('../taskPanel3/TaskPanel3Viewer.vue'),
  backlogPanel: () => import('../backlogPanel/BacklogPanelViewer.vue'),
  backlogPanel2: () => import('../backlogPanel/BacklogPanel2Viewer.vue'),
  workGroup: () => import('../workGroup/WorkGroupViewer.vue'),
  keyTask: () => import('../keyTask/KeyTaskViewer.vue'),
  fliePanel: () => import('../fliePanel/FliePanelViewer.vue'),
  checkIn: () => import('../checkIn/CheckInPanelViewer.vue'),
  checkIn2: () => import('../checkIn2/CheckIn2PanelViewer.vue'),
  checkIn3: () => import('../checkIn3/CheckIn3PanelViewer.vue'),
  checkIn4: () => import('../checkIn4/CheckIn4PanelViewer.vue'),
  checkInPanel1: () => import('../checkInPanel1/CheckInPanel1Viewer.vue'),
  weather: () => import('../weather/WeatherViewer.vue'),
  dataSelector: () => import('../dataSelector/DataSelectorPanelViewer.vue'),
  tableComponent: () => import('../tableComponent/TablePanelViewer.vue'),
  rankingList: () => import('../rankingList/RankingPanelViewer.vue'),
  dataCenter: () => import('../dataCenter/DataCenterPanelViewer.vue'),
  statistical: () => import('../statistical/StatisticalPanelViewer.vue'),
  slideshow: () => import('../slideshow/SlideshowPanelViewer.vue'),
  carouselPanel: () => import('../carouselPanel/CarouselPanelViewer.vue'),
  mindmap: () => import('../mindmap/MindMapViewer.vue'),
  addressBook: () => import('../addressBook/AddressBookViewer.vue'),
  addressBook2: () => import('../addressBook2/AddressBook2Viewer.vue'),
  addressBook3: () => import('../addressBook3/AddressBook3Viewer.vue'),
  mealPanel: () => import('../mealPanel/MealPanelViewer.vue'),
  dutyManagement: () => import('../dutyManagement/DutyManagementViewer.vue'),
  affairsTopic: () => import('../affairsTopic/AffairsTopicViewer.vue'),
  newFlow: () => import('../newFlow/NewFlowViewer.vue'),
  affairsPlatformNav: () => import('../affairsPlatformNav/AffairsPlatformNavViewer.vue'),
  carouselBanner: () => import('../carouselBanner/CarouselBannerViewer.vue'),
  solidBanner: () => import('../solidBanner/SolidBannerViewer.vue'),
  dynamicData: () => import('../dynamicData/DynamicDataViewer.vue'),
  todoData: () => import('../todoData/TodoDataViewer.vue'),
  noticeColumn: () => import('../noticeColumn/NoticeColumnViewer.vue'),
  quickEntry: () => import('../quickEntry/QuickEntryViewer.vue'),
  systemApps: () => import('../systemApps/SystemAppsViewer.vue'),
  commonMaterials: () => import('../commonMaterials/CommonMaterialsViewer.vue'),
  comment: () => import('../comment/CommentViewer.vue'),
  // 20261008-chenweihua：登录页面（整页版式 + 真实登录表单）
  loginPage: () => import('../loginPage/LoginPageViewer.vue')
};

const resolvedViewer = computed(() => {
  const loader = viewerMap[props.config.type];
  if (!loader) return null;
  return defineAsyncComponent({
    loader,
    delay: 0,
    timeout: 10000
  });
});
</script>

<template>
  <div class="business-container-viewer">
    <!--
      2026-10-07 chenweihua
      businessContainer 自身渲染：带统一标题栏（PanelHeader）+ 内容区。
      之前缺少该分支，落到 fallback，导致标题设置后画布不可见。
    -->
    <div v-if="config.type === 'businessContainer'" class="bc-root">
      <PanelHeader
        :title="config.title"
        :show-title="config.showBuiltinTitle !== false"
        :more="config.builtinMore"
        :config="config"
      />
      <div class="bc-root__body">
        <div class="bc-root__placeholder">
          <i class="i-lucide-box" />
          <span>业务容器</span>
        </div>
      </div>
    </div>

    <component
      :is="resolvedViewer"
      v-else-if="resolvedViewer"
      :config="config"
      :width="width"
      :height="height"
      :interactive="interactive"
    />
    <div v-else class="business-container-viewer__fallback">
      <i class="i-lucide-box" />
      <span>业务容器: {{ config.type }}</span>
    </div>
  </div>
</template>

<style scoped>
.business-container-viewer {
  width: 100%;
  height: 100%;
}

/* businessContainer 自身根：纵向弹性布局，标题栏固定高度，内容区自适应 */
.bc-root {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  background: #fff;
  border-radius: 8px;
  overflow: hidden;
}
.bc-root__body {
  flex: 1;
  min-height: 0;
  overflow: auto;
}
.bc-root__placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  height: 100%;
  color: #9ca3af;
}
.bc-root__placeholder i {
  width: 24px;
  height: 24px;
}

.business-container-viewer__fallback {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  height: 100%;
  color: #9ca3af;
  background: #f9fafb;
  border-radius: 8px;
}
.business-container-viewer__fallback i {
  width: 32px;
  height: 32px;
}
</style>
