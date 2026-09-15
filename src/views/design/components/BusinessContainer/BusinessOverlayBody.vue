<script lang="ts" setup>
/**
 * 2026-09-15 chenweihua：业务容器 Overlay 内容区（全量 Viewer）
 * 编辑器与 Preview 共用，保证预览与可编辑内容 100% 对齐
 */
import { defaultBanShiTongConfig } from '@/views/design/types/businessContainer';
import LeftMenu from '@/views/design/components/Preview/LeftMenu.vue';
import TopMenu from '@/views/design/components/Preview/TopMenu.vue';
import CarouselViewer from './viewers/CarouselViewer.vue';
import AppViewer from './viewers/AppViewer.vue';
import FolderViewer from './viewers/FolderViewer.vue';
import LayoutContainerViewer from './viewers/LayoutContainerViewer.vue';
import BanShiTongViewer from './viewers/BanShiTongViewer.vue';
import ArticleViewer from './viewers/ArticleViewer.vue';
import SearchViewer from './viewers/SearchViewer.vue';
import ServiceHallViewer from './viewers/ServiceHallViewer.vue';
import EmployeeServiceViewer from './viewers/EmployeeServiceViewer.vue';
import AppCenterViewer from './viewers/AppCenterViewer.vue';
import HelpCenterViewer from './viewers/HelpCenterViewer.vue';
import ProjectViewer from './viewers/ProjectViewer.vue';
import ContractViewer from './viewers/ContractViewer.vue';
import HumanResourcesViewer from './viewers/HumanResourcesViewer.vue';
import AppCenter2Viewer from './viewers/AppCenter2Viewer.vue';
import HomeTemplateViewer from './viewers/HomeTemplateViewer.vue';
import LoginPageViewer from './viewers/LoginPageViewer.vue';
import TrainingPlatformViewer from './viewers/TrainingPlatformViewer.vue';
// 20260428-首页面板业务组件导入
import UserInfoOneViewer from './viewers/UserInfoOneViewer.vue';
import UserInfoTwoViewer from './viewers/UserInfoTwoViewer.vue';
import UserInfoThreeViewer from './viewers/UserInfoThreeViewer.vue';
import QuickAppViewer from './viewers/QuickAppViewer.vue';
import QuickApp2Viewer from './viewers/QuickApp2Viewer.vue';
import QuickApp3Viewer from './viewers/QuickApp3Viewer.vue';
import RecentAppViewer from './viewers/RecentAppViewer.vue';
import BusinessPanelViewer from './viewers/BusinessPanelViewer.vue';
import ProcessStartViewer from './viewers/ProcessStartViewer.vue';
import FlowReportViewer from './viewers/FlowReportViewer.vue';
import CommentViewer from './viewers/CommentViewer.vue';
import MessagePanel1Viewer from './viewers/MessagePanel1Viewer.vue';
import MessagePanel2Viewer from './viewers/MessagePanel2Viewer.vue';
import NewsPanelViewer from './viewers/NewsPanelViewer.vue';
import NewsPanel2Viewer from './viewers/NewsPanel2Viewer.vue';
import NoticePanelViewer from './viewers/NoticePanelViewer.vue';
import NoticePanel2Viewer from './viewers/NoticePanel2Viewer.vue';
import CalendarPanelViewer from './viewers/CalendarPanelViewer.vue';
import Calendar1Viewer from './viewers/Calendar1Viewer.vue';
import Calendar2Viewer from './viewers/Calendar2Viewer.vue';
import ConferencePanelViewer from './viewers/ConferencePanelViewer.vue';
import ConferencePanel2Viewer from './viewers/ConferencePanel2Viewer.vue';
import ProjectPanelViewer from './viewers/ProjectPanelViewer.vue';
import ProjectPanel2Viewer from './viewers/ProjectPanel2Viewer.vue';
import TaskPanelViewer from './viewers/TaskPanelViewer.vue';
import TaskPanel1Viewer from './viewers/TaskPanel1Viewer.vue';
import TaskPanel2Viewer from './viewers/TaskPanel2Viewer.vue';
import TaskPanel3Viewer from './viewers/TaskPanel3Viewer.vue';
import BacklogPanelViewer from './viewers/BacklogPanelViewer.vue';
import BacklogPanel2Viewer from './viewers/BacklogPanel2Viewer.vue';
import WorkGroupViewer from './viewers/WorkGroupViewer.vue';
import KeyTaskPanelViewer from './viewers/KeyTaskPanelViewer.vue';
import FliePanelViewer from './viewers/FliePanelViewer.vue';
import CheckInPanelViewer from './viewers/CheckInPanelViewer.vue';
import CheckIn2PanelViewer from './viewers/CheckIn2PanelViewer.vue';
import CheckIn3PanelViewer from './viewers/CheckIn3PanelViewer.vue';
import CheckIn4PanelViewer from './viewers/CheckIn4PanelViewer.vue';
import CheckInPanel1Viewer from './viewers/CheckInPanel1Viewer.vue';
import WeatherPanelViewer from './viewers/WeatherPanelViewer.vue';
import DataSelectorPanelViewer from './viewers/DataSelectorPanelViewer.vue';
import TablePanelViewer from './viewers/TablePanelViewer.vue';
import RankingPanelViewer from './viewers/RankingPanelViewer.vue';
import DataCenterPanelViewer from './viewers/DataCenterPanelViewer.vue';
import StatisticalPanelViewer from './viewers/StatisticalPanelViewer.vue';
import SlideshowPanelViewer from './viewers/SlideshowPanelViewer.vue';
import CarouselPanelViewer from './viewers/CarouselPanelViewer.vue';
import AddressBookPanelViewer from './viewers/AddressBookPanelViewer.vue';
import AddressBook2PanelViewer from './viewers/AddressBook2PanelViewer.vue';
import AddressBook3PanelViewer from './viewers/AddressBook3PanelViewer.vue';
import MealPanelViewer from './viewers/MealPanelViewer.vue';
import DutyManagementPanelViewer from './viewers/DutyManagementPanelViewer.vue';
import AffairsTopicPanelViewer from './viewers/AffairsTopicPanelViewer.vue';
import NewFlowPanelViewer from './viewers/NewFlowPanelViewer.vue';
import AffairsPlatformNavPanelViewer from './viewers/AffairsPlatformNavPanelViewer.vue';
// 20260429-思维导图组件导入
import MindMapViewer from './viewers/MindMapViewer.vue';
// 20260822-工作台卡片业务组件导入（/wecom/workbench 8 张卡片）
import CarouselBannerViewer from './viewers/CarouselBannerViewer.vue';
import SolidBannerViewer from './viewers/SolidBannerViewer.vue';
import DynamicDataViewer from './viewers/DynamicDataViewer.vue';
import TodoDataViewer from './viewers/TodoDataViewer.vue';
import NoticeColumnViewer from './viewers/NoticeColumnViewer.vue';
import QuickEntryViewer from './viewers/QuickEntryViewer.vue';
import SystemAppsViewer from './viewers/SystemAppsViewer.vue';
import CommonMaterialsViewer from './viewers/CommonMaterialsViewer.vue';

defineProps<{
  overlay: any;
  /** 预览 true 可交互；编辑 false */
  interactive?: boolean;
  /** 编辑态遮罩防 iframe 抢事件 */
  showEditorMask?: boolean;
}>();

const emit = defineEmits<{
  menuClick: [menu: any];
  menuLoaded: [menus: any];
}>();
</script>

<template>
  <div class="bc-overlay-body">
    <!-- 页面类型：有 URL 就加载 iframe -->
    <iframe
      v-if="overlay.type === 'page' && overlay.url"
      :src="overlay.url"
      frameborder="0"
      class="bc-overlay-iframe"
    ></iframe>

    <!-- 轮播图类型：启用事件以支持自动轮播和点击 -->
    <CarouselViewer
      v-else-if="overlay.type === 'carousel' && overlay.config"
      :config="overlay.config"
      :width="parseFloat(overlay.style.width)"
      :height="parseFloat(overlay.style.height)"
      class="bc-carousel-viewer"
    />

    <!-- 菜单类型：使用 HTML 渲染清晰的菜单 -->
    <LeftMenu
      v-else-if="overlay.type === 'menu' && overlay.menuConfig?.layout === 'left'"
      :config="overlay.menuConfig"
      class="bc-menu-viewer"
      @menuClick="m => emit('menuClick', m)"
      @menuLoaded="m => emit('menuLoaded', m)"
    />
    <TopMenu
      v-else-if="overlay.type === 'menu' && overlay.menuConfig?.layout === 'top'"
      :config="overlay.menuConfig"
      class="bc-menu-viewer"
      @menuClick="m => emit('menuClick', m)"
      @menuLoaded="m => emit('menuLoaded', m)"
    />

    <!-- 应用类型：使用 HTML 渲染清晰的应用列表 -->
    <AppViewer
      v-else-if="overlay.type === 'app' && overlay.appConfig"
      :config="overlay.appConfig"
      :width="parseFloat(overlay.style.width)"
      :height="parseFloat(overlay.style.height)"
      class="bc-app-viewer"
    />

    <!-- 文件夹类型：使用 FolderViewer 渲染文件夹Tab和网格 -->
    <FolderViewer
      v-else-if="overlay.type === 'folder' && overlay.folderConfig"
      :config="overlay.folderConfig"
      :width="parseFloat(overlay.style.width)"
      :height="parseFloat(overlay.style.height)"
      class="bc-folder-viewer"
    />

    <!-- 20260914-chenweihua-布局容器 -->
    <LayoutContainerViewer
      v-else-if="overlay.type === 'layoutContainer' && overlay.layoutContainerConfig"
      :config="overlay.layoutContainerConfig"
      :width="parseFloat(overlay.style.width)"
      :height="parseFloat(overlay.style.height)"
      :interactive="interactive"
      class="bc-layout-container-viewer"
    />

    <!-- 20260915-chenweihua-办事通：编辑态只看效果 -->
    <BanShiTongViewer
      v-else-if="overlay.type === 'banShiTong'"
      :config="overlay.banShiTongConfig || defaultBanShiTongConfig"
      :width="parseFloat(overlay.style.width)"
      :height="parseFloat(overlay.style.height)"
      :interactive="interactive"
      class="bc-banshitong-viewer"
    />

    <!-- 文章列表类型：使用 ArticleViewer 渲染文章列表 -->
    <ArticleViewer
      v-else-if="overlay.type === 'articleList' && overlay.articleListConfig"
      :config="overlay.articleListConfig"
      :width="parseFloat(overlay.style.width)"
      :height="parseFloat(overlay.style.height)"
      class="bc-article-viewer"
    />

    <!-- 搜索类型：使用 SearchViewer 渲染搜索框 -->
    <SearchViewer
      v-else-if="overlay.type === 'search' && overlay.searchConfig"
      :config="overlay.searchConfig"
      :width="parseFloat(overlay.style.width)"
      :height="parseFloat(overlay.style.height)"
      class="bc-search-viewer"
    />

    <!-- 办事平台/政务服务大厅类型 -->
    <ServiceHallViewer
      v-else-if="overlay.type === 'serviceHall' || overlay.type === 'procurement'"
      class="bc-service-hall-viewer"
    />

    <!-- 自助平台类型 -->
    <EmployeeServiceViewer v-else-if="overlay.type === 'employeeService'" class="bc-employee-service-viewer" />

    <!-- 应用工作台类型 -->
    <AppCenterViewer v-else-if="overlay.type === 'appWorkbench'" class="bc-app-workbench-viewer" />

    <!-- 帮助中心类型 -->
    <HelpCenterViewer v-else-if="overlay.type === 'helpCenter'" class="bc-help-center-viewer" />

    <!-- 项目管理类型 -->
    <ProjectViewer v-else-if="overlay.type === 'projectManage'" class="bc-project-viewer" />

    <!-- 合同管理类型 -->
    <ContractViewer v-else-if="overlay.type === 'contractManage'" class="bc-contract-viewer" />

    <!-- 人事系统类型 -->
    <HumanResourcesViewer v-else-if="overlay.type === 'hrManage'" class="bc-hr-manage-viewer" />

    <!-- 应用中心类型 -->
    <AppCenter2Viewer v-else-if="overlay.type === 'appCenter'" class="bc-app-center-viewer" />

    <!-- 首页模板类型 -->
    <HomeTemplateViewer v-else-if="overlay.type === 'homeTemplate'" class="bc-home-template-viewer" />

    <!-- 登录页面类型 -->
    <LoginPageViewer v-else-if="overlay.type === 'loginPage'" class="bc-login-page-viewer" />

    <!-- 培训平台类型 -->
    <TrainingPlatformViewer v-else-if="overlay.type === 'trainingPlatform'" class="bc-training-platform-viewer" />

    <!-- 20260428-首页面板业务组件渲染 -->

    <!-- 用户信息类 -->
    <UserInfoOneViewer
      v-else-if="overlay.type === 'userInfoOne'"
      class="bc-user-info-one-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
    />
    <UserInfoTwoViewer
      v-else-if="overlay.type === 'userInfoTwo'"
      class="bc-user-info-two-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
    />
    <UserInfoThreeViewer
      v-else-if="overlay.type === 'userInfoThree'"
      class="bc-user-info-three-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
    />

    <!-- 快捷入口类 -->
    <QuickAppViewer
      v-else-if="overlay.type === 'quickApp'"
      class="bc-quick-app-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />
    <QuickApp2Viewer
      v-else-if="overlay.type === 'quickApp2'"
      class="bc-quick-app-2-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />
    <QuickApp3Viewer
      v-else-if="overlay.type === 'quickApp3'"
      class="bc-quick-app-3-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />
    <RecentAppViewer
      v-else-if="overlay.type === 'recentApp'"
      class="bc-recent-app-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />

    <!-- 业务流程类 -->
    <BusinessPanelViewer
      v-else-if="overlay.type === 'businessPanel'"
      class="bc-business-panel-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />
    <ProcessStartViewer
      v-else-if="overlay.type === 'processStart'"
      class="bc-process-start-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />
    <FlowReportViewer
      v-else-if="overlay.type === 'flowReport'"
      class="bc-flow-report-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />

    <!-- 交互面板类 -->
    <CommentViewer
      v-else-if="overlay.type === 'comment'"
      class="bc-comment-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />
    <MessagePanel1Viewer
      v-else-if="overlay.type === 'messagePanel1'"
      class="bc-message-panel-1-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />
    <MessagePanel2Viewer
      v-else-if="overlay.type === 'messagePanel2'"
      class="bc-message-panel-2-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />

    <!-- 资讯类 -->
    <NewsPanelViewer
      v-else-if="overlay.type === 'newsPanel'"
      class="bc-news-panel-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />
    <NewsPanel2Viewer
      v-else-if="overlay.type === 'newsPanel2'"
      class="bc-news-panel-2-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />
    <NoticePanelViewer
      v-else-if="overlay.type === 'noticePanel'"
      class="bc-notice-panel-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />
    <NoticePanel2Viewer
      v-else-if="overlay.type === 'noticePanel2'"
      class="bc-notice-panel-2-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />

    <!-- 日程类 -->
    <CalendarPanelViewer
      v-else-if="overlay.type === 'calendar'"
      class="bc-calendar-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />
    <Calendar1Viewer
      v-else-if="overlay.type === 'calendar1'"
      class="bc-calendar-1-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />
    <Calendar2Viewer
      v-else-if="overlay.type === 'calendar2'"
      class="bc-calendar-2-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />

    <!-- 会议类 -->
    <ConferencePanelViewer
      v-else-if="overlay.type === 'conferencePanel'"
      class="bc-conference-panel-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />
    <ConferencePanel2Viewer
      v-else-if="overlay.type === 'conferencePanel2'"
      class="bc-conference-panel-2-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />

    <!-- 项目管理类 -->
    <ProjectPanelViewer
      v-else-if="overlay.type === 'projectPanel'"
      class="bc-project-panel-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />
    <ProjectPanel2Viewer
      v-else-if="overlay.type === 'projectPanel2'"
      class="bc-project-panel-2-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />

    <!-- 任务类 -->
    <TaskPanelViewer
      v-else-if="overlay.type === 'taskPanel'"
      class="bc-task-panel-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />
    <TaskPanel1Viewer
      v-else-if="overlay.type === 'taskPanel1'"
      class="bc-task-panel-1-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />
    <TaskPanel2Viewer
      v-else-if="overlay.type === 'taskPanel2'"
      class="bc-task-panel-2-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />
    <TaskPanel3Viewer
      v-else-if="overlay.type === 'taskPanel3'"
      class="bc-task-panel-3-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />
    <BacklogPanelViewer
      v-else-if="overlay.type === 'backlogPanel'"
      class="bc-backlog-panel-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />
    <BacklogPanel2Viewer
      v-else-if="overlay.type === 'backlogPanel2'"
      class="bc-backlog-panel-2-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />
    <WorkGroupViewer
      v-else-if="overlay.type === 'workGroup'"
      class="bc-work-group-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />
    <KeyTaskPanelViewer
      v-else-if="overlay.type === 'keyTask'"
      class="bc-key-task-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />

    <!-- 文件类 -->
    <FliePanelViewer
      v-else-if="overlay.type === 'fliePanel'"
      class="bc-flie-panel-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />

    <!-- 考勤类 -->
    <CheckInPanelViewer
      v-else-if="overlay.type === 'checkIn'"
      class="bc-check-in-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />
    <CheckIn2PanelViewer
      v-else-if="overlay.type === 'checkIn2'"
      class="bc-check-in-2-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />
    <CheckIn3PanelViewer
      v-else-if="overlay.type === 'checkIn3'"
      class="bc-check-in-3-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />
    <CheckIn4PanelViewer
      v-else-if="overlay.type === 'checkIn4'"
      class="bc-check-in-4-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />
    <CheckInPanel1Viewer
      v-else-if="overlay.type === 'checkInPanel1'"
      class="bc-check-in-panel-1-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
    />

    <!-- 数据展示类 -->
    <WeatherPanelViewer
      v-else-if="overlay.type === 'weather'"
      class="bc-weather-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />
    <DataSelectorPanelViewer
      v-else-if="overlay.type === 'dataSelector'"
      class="bc-data-selector-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />
    <TablePanelViewer
      v-else-if="overlay.type === 'tableComponent'"
      class="bc-table-component-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />
    <RankingPanelViewer
      v-else-if="overlay.type === 'rankingList'"
      class="bc-ranking-list-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />
    <DataCenterPanelViewer
      v-else-if="overlay.type === 'dataCenter'"
      class="bc-data-center-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />
    <StatisticalPanelViewer
      v-else-if="overlay.type === 'statistical'"
      class="bc-statistical-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />

    <!-- 轮播类 -->
    <SlideshowPanelViewer
      v-else-if="overlay.type === 'slideshow'"
      class="bc-slideshow-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />
    <CarouselPanelViewer
      v-else-if="overlay.type === 'carouselPanel'"
      class="bc-carousel-panel-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />

    <!-- 图表类 -->
    <MindMapViewer
      v-else-if="overlay.type === 'mindmap'"
      class="bc-mindmap-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />

    <!-- 通讯录类 -->
    <AddressBookPanelViewer
      v-else-if="overlay.type === 'addressBook'"
      class="bc-address-book-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />
    <AddressBook2PanelViewer
      v-else-if="overlay.type === 'addressBook2'"
      class="bc-address-book-2-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />
    <AddressBook3PanelViewer
      v-else-if="overlay.type === 'addressBook3'"
      class="bc-address-book-3-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />

    <!-- 用餐类 -->
    <MealPanelViewer
      v-else-if="overlay.type === 'mealPanel'"
      class="bc-meal-panel-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />
    <DutyManagementPanelViewer
      v-else-if="overlay.type === 'dutyManagement'"
      class="bc-duty-management-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />

    <!-- 专题类 -->
    <AffairsTopicPanelViewer
      v-else-if="overlay.type === 'affairsTopic'"
      class="bc-affairs-topic-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />
    <NewFlowPanelViewer
      v-else-if="overlay.type === 'newFlow'"
      class="bc-new-flow-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />
    <AffairsPlatformNavPanelViewer
      v-else-if="overlay.type === 'affairsPlatformNav'"
      class="bc-affairs-platform-nav-viewer"
      :show-builtin-title="overlay.titleConfig?.showBuiltinTitle"
      :builtin-title="overlay.titleConfig?.builtinTitle"
      :builtin-more="overlay.titleConfig?.builtinMore"
    />

    <!-- 20260822-工作台卡片业务组件（/wecom/workbench 各卡片，接收 workbenchConfig） -->
    <CarouselBannerViewer
      v-else-if="overlay.type === 'carouselBanner'"
      class="bc-wb-card-viewer"
      :config="overlay.config?.workbenchConfig"
    />
    <SolidBannerViewer
      v-else-if="overlay.type === 'solidBanner'"
      class="bc-wb-card-viewer"
      :config="overlay.config?.workbenchConfig"
    />
    <DynamicDataViewer
      v-else-if="overlay.type === 'dynamicData'"
      class="bc-wb-card-viewer"
      :config="overlay.config?.workbenchConfig"
    />
    <TodoDataViewer
      v-else-if="overlay.type === 'todoData'"
      class="bc-wb-card-viewer"
      :config="overlay.config?.workbenchConfig"
    />
    <NoticeColumnViewer
      v-else-if="overlay.type === 'noticeColumn'"
      class="bc-wb-card-viewer"
      :config="overlay.config?.workbenchConfig"
    />
    <QuickEntryViewer
      v-else-if="overlay.type === 'quickEntry'"
      class="bc-wb-card-viewer"
      :config="overlay.config?.workbenchConfig"
    />
    <SystemAppsViewer
      v-else-if="overlay.type === 'systemApps'"
      class="bc-wb-card-viewer"
      :config="overlay.config?.workbenchConfig"
    />
    <CommonMaterialsViewer
      v-else-if="overlay.type === 'commonMaterials'"
      class="bc-wb-card-viewer"
      :config="overlay.config?.workbenchConfig"
    />

    <!-- 2026-09-14 chenweihua：无内容时给有色占位底，便于在灰画布上识别 -->
    <div v-else class="bc-overlay-placeholder" :style="{ background: overlay.emptyBg || '#E8F3FF' }">
      {{ overlay.placeholder || '请配置内容' }}
    </div>
    <!-- 遮罩层，防止 iframe 捕获鼠标事件影响编辑（轮播图和菜单类型不需要遮罩） -->
    <div
      v-if="showEditorMask && overlay.type !== 'carousel' && overlay.type !== 'menu'"
      class="bc-overlay-mask"
      @mousedown.stop
    ></div>
  </div>
</template>

<style lang="scss" scoped>
.bc-overlay-body {
  width: 100%;
  height: 100%;
  position: relative;
  overflow: hidden;
  border-radius: inherit;
}
.bc-overlay-iframe,
.bc-carousel-viewer,
.bc-menu-viewer,
.bc-app-viewer,
.bc-folder-viewer,
.bc-layout-container-viewer,
.bc-overlay-placeholder {
  width: 100%;
  height: 100%;
}
.bc-overlay-iframe {
  border: none;
  display: block;
}
.bc-overlay-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  color: #909399;
  font-size: 13px;
}
.bc-overlay-mask {
  position: absolute;
  inset: 0;
  z-index: 2;
  background: transparent;
}
.bc-wb-card-viewer {
  width: 100%;
  height: 100%;
}
</style>
