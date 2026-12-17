<!--
  2026-10-06 chenweihua
  Studio 业务组件配置面板

  设计原则：
  1. 单一职责：只负责业务组件的 config 编辑，不耦合渲染逻辑
  2. 统一契约：标题配置由 BizConfigDialog「标题」Tab 独立承载
  3. 最小侵入：通过 store.setNodeProps 提交，与现有文档系统兼容
  4. 性能优先：字段级 diff，只提交变更项

  2026-10-08 chenweihua：布局对齐 design/editor —— 通用配置块改为
  config-row 行式结构（label 左 70px 右对齐 + 控件同行），
  API/SQL 子配置按 indent 层级缩进，与原 TitleConfig.vue 布局 100% 一致；
  原生控件全部替换为 naive-ui（NRadioGroup/NRadio/NSelect/NInput）。
-->
<script setup lang="ts">
import { computed } from 'vue';
import { useDocumentStore, useSelectionStore } from '../../stores';
import type { BusinessComponentConfig, BusinessContentType } from '../../types/business';
// 2026-10-06 chenweihua-组件专属设置块（单一职责：每个组件一个独立设置块）
import PageConfigBlock from './biz-configs/PageConfigBlock.vue';
import SearchConfigBlock from './biz-configs/SearchConfigBlock.vue';
import ArticleListConfigBlock from './biz-configs/ArticleListConfigBlock.vue';
import CarouselConfigBlock from './biz-configs/CarouselConfigBlock.vue';
import AppConfigBlock from './biz-configs/AppConfigBlock.vue';
import FolderConfigBlock from './biz-configs/FolderConfigBlock.vue';
import MenuConfigBlock from './biz-configs/MenuConfigBlock.vue';
import LayoutContainerConfigBlock from './biz-configs/LayoutContainerConfigBlock.vue';
// 2026-10-09 chenweihua：业务容器设置块（对齐 design 内容类型列表 + 对应配置区）
import BusinessContainerConfigBlock from './biz-configs/BusinessContainerConfigBlock.vue';
// 2026-10-07 chenweihua: TitleConfigBlock 已从 BizSpecificPanel 移除，
// 标题配置由 BizConfigDialog「标题」Tab 独立承载，不再依赖 showTitleBlock 控制显隐。
// 2026-10-06 chenweihua-批次1：8 个 workbench 卡片配置块
import CarouselBannerConfigBlock from './biz-configs/CarouselBannerConfigBlock.vue';
import SolidBannerConfigBlock from './biz-configs/SolidBannerConfigBlock.vue';
import TodoDataConfigBlock from './biz-configs/TodoDataConfigBlock.vue';
import DynamicDataConfigBlock from './biz-configs/DynamicDataConfigBlock.vue';
// 20261215-chenweihua：个人面板（工作台问候横幅）专属设置块，只配横幅配色
import PersonalPanelConfigBlock from './biz-configs/PersonalPanelConfigBlock.vue';
// 20261217-chenweihua：个人面板2 专属设置块（横幅配图上传 + 两行文案 + 四张统计卡 + 横幅配色）
import PersonalPanel2ConfigBlock from './biz-configs/PersonalPanel2ConfigBlock.vue';
import NoticeColumnConfigBlock from './biz-configs/NoticeColumnConfigBlock.vue';
import SystemAppsConfigBlock from './biz-configs/SystemAppsConfigBlock.vue';
import QuickEntryConfigBlock from './biz-configs/QuickEntryConfigBlock.vue';
import CommonMaterialsConfigBlock from './biz-configs/CommonMaterialsConfigBlock.vue';
// 20261214-chenweihua：通知公告（noticePanel2）专属设置块（后台轮播图 + 信息栏目取数）
import NoticePanel2ConfigBlock from './biz-configs/NoticePanel2ConfigBlock.vue';
// 2026-10-06 chenweihua-批次3：办事通专属配置块（对齐 design/BanShiTongConfig.vue）
import BanShiTongConfigBlock from './biz-configs/BanShiTongConfigBlock.vue';
// 2026-10-07 chenweihua-B3P10：轮播面板/思维导图专属配置块（对齐 design CarouselPanelViewer / MindMapViewer props）
import CarouselPanelConfigBlock from './biz-configs/CarouselPanelConfigBlock.vue';
import MindMapConfigBlock from './biz-configs/MindMapConfigBlock.vue';
// 20261008-chenweihua：登录页面专属设置块（登录页面设置页全部可配置项的集合）
import LoginPageConfigBlock from './biz-configs/LoginPageConfigBlock.vue';
// 20261101-chenweihua：办事平台专属设置块（/wecom/hall/home 大厅的观感与绑定项）
import AffairsHallConfigBlock from './biz-configs/AffairsHallConfigBlock.vue';
// 20261214-chenweihua：综合应用专属设置块（后台轮播图 + /app-admin 应用分类绑定）
import AppsHubConfigBlock from './biz-configs/AppsHubConfigBlock.vue';
import './biz-configs/config-block.css';

const document = useDocumentStore();
const selection = useSelectionStore();

/** 提取 biz- 前缀后的类型名 */
function stripBizPrefix(type: string): string {
  return type.startsWith('biz-') ? type.slice(4) : type;
}

/** 当前选中集里的业务组件节点 */
const bizNodes = computed(() => {
  return document.orderedComponents.filter(
    node => selection.isSelected(node.id) && typeof node.type === 'string' && node.type.startsWith('biz-')
  );
});

/** 同类型节点 ID 列表（用于批量写入） */
const nodeIds = computed(() => bizNodes.value.map(n => n.id));

/** 首个节点的配置（回显用） */
const firstConfig = computed((): BusinessComponentConfig => {
  const node = bizNodes.value[0];
  if (!node) return { type: '' as any };
  return (node.props?.config as BusinessComponentConfig) ?? { type: stripBizPrefix(node.type) as BusinessContentType };
});

/** 节点类型中文名 */
const typeLabel = computed(() => {
  const type = firstConfig.value.type;
  const map: Record<string, string> = {
    businessContainer: '业务容器',
    layoutContainer: '布局容器',
    page: '页面',
    menu: '菜单',
    carousel: '轮播图',
    app: '应用',
    folder: '文件',
    articleList: '文章列表',
    search: '搜索',
    banShiTong: '办事通',
    userInfoOne: '用户信息1',
    userInfoTwo: '用户信息2',
    userInfoThree: '用户信息3',
    quickApp: '快捷应用',
    quickApp2: '快捷应用2',
    quickApp3: '快捷应用3',
    recentApp: '最近应用',
    businessPanel: '业务面板',
    processStart: '新建流程',
    flowReport: '流程报表',
    messagePanel1: '消息面板1',
    messagePanel2: '消息面板2',
    newsPanel: '新闻面板',
    newsPanel2: '新闻面板2',
    noticePanel: '公告面板',
    noticePanel2: '通知公告',
    calendar: '日历',
    calendar1: '日历1',
    calendar2: '日历2',
    conferencePanel: '会议面板',
    conferencePanel2: '会议面板2',
    projectPanel: '项目面板',
    projectPanel2: '项目面板2',
    taskPanel: '任务面板',
    taskPanel1: '任务面板1',
    taskPanel2: '任务面板2',
    taskPanel3: '任务面板3',
    backlogPanel: '待办面板',
    backlogPanel2: '待办面板2',
    workGroup: '工作组',
    keyTask: '关键任务',
    fliePanel: '文件面板',
    checkIn: '签到',
    checkIn2: '签到2',
    checkIn3: '签到3',
    checkIn4: '签到4',
    checkInPanel1: '签到面板',
    weather: '天气',
    dataSelector: '数据选择器',
    tableComponent: '表格组件',
    rankingList: '排行榜',
    dataCenter: '数据中心',
    statistical: '统计面板',
    slideshow: '幻灯片',
    carouselPanel: '轮播面板',
    mindmap: '思维导图',
    addressBook: '通讯录',
    addressBook2: '通讯录2',
    addressBook3: '通讯录3',
    mealPanel: '用餐面板',
    dutyManagement: '值班管理',
    affairsTopic: '事务专题',
    newFlow: '新流程',
    affairsPlatformNav: '事务平台导航',
    carouselBanner: '轮播横幅',
    solidBanner: '固定横幅',
    dynamicData: '动态数据',
    personalPanel: '个人面板',
    // 20261217-chenweihua：个人面板2（浅色横幅 + 统计卡）
    personalPanel2: '个人面板2',
    todoData: '待办数据',
    noticeColumn: '公告栏',
    quickEntry: '快捷入口',
    systemApps: '系统应用',
    commonMaterials: '常用资料',
    comment: '评论',
    loginPage: '登录页面',
    affairsHall: '办事平台',
    appsHub: '综合应用'
  };
  return map[type] ?? type;
});

/**
 * 2026-10-08 chenweihua
 * 提交变更到 store。必须从 store 实时读取 config（而非闭包里的 firstConfig.value），
 * 避免异步/回调场景下读到过期快照，导致配置回滚或丢失。
 */
function commit(patch: Partial<BusinessComponentConfig>) {
  if (nodeIds.value.length === 0) return;
  const liveNode = document.componentById.get(nodeIds.value[0]);
  const liveConfig = (liveNode?.props?.config as BusinessComponentConfig | undefined) ?? firstConfig.value;
  document.setNodeProps(nodeIds.value, {
    config: { ...liveConfig, ...patch }
  });
}

// 组件专属设置块分发（2026-10-06 chenweihua）

const bizType = computed(() => firstConfig.value.type);

function patchConfig(patch: Record<string, unknown>) {
  commit(patch as Partial<BusinessComponentConfig>);
}
</script>

<template>
  <section v-if="bizNodes.length > 0" class="studio-biz-panel">
    <h3 class="studio-biz-panel__title">{{ typeLabel }}</h3>

    <!--
 组件专属设置块（2026-10-08 chenweihua：对齐旧版 design/editor SettingsContent.vue，
         移除新版多余的"显示模式"和"数据源"通用块，旧版根本没有这两个配置项）
-->
    <template v-if="bizType === 'page'">
      <PageConfigBlock :config="firstConfig" @commit="patchConfig" />
    </template>
    <template v-else-if="bizType === 'search'">
      <SearchConfigBlock :config="firstConfig" @commit="patchConfig" />
    </template>
    <template v-else-if="bizType === 'articleList'">
      <ArticleListConfigBlock :config="firstConfig" @commit="patchConfig" />
    </template>
    <template v-else-if="bizType === 'carousel'">
      <CarouselConfigBlock :config="firstConfig" @commit="patchConfig" />
    </template>
    <template v-else-if="bizType === 'app'">
      <AppConfigBlock :config="firstConfig" @commit="patchConfig" />
    </template>
    <template v-else-if="bizType === 'folder'">
      <FolderConfigBlock :config="firstConfig" @commit="patchConfig" />
    </template>
    <template v-else-if="bizType === 'menu'">
      <MenuConfigBlock :config="firstConfig" @commit="patchConfig" />
    </template>
    <template v-else-if="bizType === 'layoutContainer'">
      <LayoutContainerConfigBlock :config="firstConfig" @commit="patchConfig" />
    </template>
    <!--
      2026-10-09 chenweihua：业务容器。
      之前缺该分支，点【设置】只有标题、没有任何配置项，与 design/editor 不一致。
      现对齐旧设计器：内容类型列表 + 对应配置区（子配置按类型分桶保存）。
    -->
    <template v-else-if="bizType === 'businessContainer'">
      <BusinessContainerConfigBlock :config="firstConfig" @commit="patchConfig" />
    </template>
    <!-- 批次1：workbench 卡片配置块（2026-10-06 chenweihua） -->
    <template v-else-if="bizType === 'carouselBanner'">
      <CarouselBannerConfigBlock :config="firstConfig" @commit="patchConfig" />
    </template>
    <template v-else-if="bizType === 'solidBanner'">
      <SolidBannerConfigBlock :config="firstConfig" @commit="patchConfig" />
    </template>
    <template v-else-if="bizType === 'todoData'">
      <TodoDataConfigBlock :config="firstConfig" @commit="patchConfig" />
    </template>
    <template v-else-if="bizType === 'dynamicData'">
      <DynamicDataConfigBlock :config="firstConfig" @commit="patchConfig" />
    </template>
    <!-- 20261215-chenweihua：个人面板 = 工作台问候横幅，设置项只有横幅配色（同【工作台设置-纯色横幅】） -->
    <template v-else-if="bizType === 'personalPanel'">
      <PersonalPanelConfigBlock :config="firstConfig" @commit="patchConfig" />
    </template>
    <!-- 20261217-chenweihua：个人面板2 = 浅色横幅 + 四张统计卡，可上传配图、可自定义文案与配色 -->
    <template v-else-if="bizType === 'personalPanel2'">
      <PersonalPanel2ConfigBlock :config="firstConfig" @commit="patchConfig" />
    </template>
    <template v-else-if="bizType === 'noticeColumn'">
      <NoticeColumnConfigBlock :config="firstConfig" @commit="patchConfig" />
    </template>
    <!--
      20261214-chenweihua：素材「通知公告」（noticePanel2）此前没有专属设置块，点【设置】只有通用项。
      现补上后台轮播图绑定 + 信息栏目多选，交互与 /svc/basic?menu=workbench 的信息栏目设置一致。
    -->
    <template v-else-if="bizType === 'noticePanel2'">
      <NoticePanel2ConfigBlock :config="firstConfig" @commit="patchConfig" />
    </template>
    <template v-else-if="bizType === 'systemApps'">
      <SystemAppsConfigBlock :config="firstConfig" @commit="patchConfig" />
    </template>
    <template v-else-if="bizType === 'quickEntry'">
      <QuickEntryConfigBlock :config="firstConfig" @commit="patchConfig" />
    </template>
    <template v-else-if="bizType === 'commonMaterials'">
      <CommonMaterialsConfigBlock :config="firstConfig" @commit="patchConfig" />
    </template>
    <!-- 批次3：办事通配置块（2026-10-06 chenweihua） -->
    <template v-else-if="bizType === 'banShiTong'">
      <BanShiTongConfigBlock :config="firstConfig" @commit="patchConfig" />
    </template>
    <!-- B3P10：轮播面板 / 思维导图（2026-10-07 chenweihua） -->
    <template v-else-if="bizType === 'carouselPanel'">
      <CarouselPanelConfigBlock :config="firstConfig" @commit="patchConfig" />
    </template>
    <template v-else-if="bizType === 'mindmap'">
      <MindMapConfigBlock :config="firstConfig" @commit="patchConfig" />
    </template>
    <!-- 20261008-chenweihua：登录页面（品牌区/文案/链接/第三方登录/页脚全量配置） -->
    <template v-else-if="bizType === 'loginPage'">
      <LoginPageConfigBlock :config="firstConfig" @commit="patchConfig" />
    </template>
    <!-- 20261101-chenweihua：办事平台（系统名称/主题色/Logo/数据看板/Banner 与菜单绑定） -->
    <template v-else-if="bizType === 'affairsHall'">
      <AffairsHallConfigBlock :config="firstConfig" @commit="patchConfig" />
    </template>
    <!--
      20261214-chenweihua：综合应用此前没有专属设置块（点【设置】只剩通用项），
      现补上后台轮播图与应用分类两项绑定，绑定结果由 AppsHubViewer 透传给 wecom-apps 渲染。
    -->
    <template v-else-if="bizType === 'appsHub'">
      <AppsHubConfigBlock :config="firstConfig" @commit="patchConfig" />
    </template>
    <!-- 其余业务组件暂无专属设置块，仅展示通用块 -->
  </section>
</template>

<style scoped>
.studio-biz-panel {
  padding: 8px 0;
}
.studio-biz-panel__title {
  margin: 0 0 12px;
  font-size: 14px;
  font-weight: 600;
  color: #1f2937;
}
</style>
