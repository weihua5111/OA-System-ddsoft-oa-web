<!--
  2026-10-06 chenweihua
  Studio 业务组件配置面板

  设计原则：
  1. 单一职责：只负责业务组件的 config 编辑，不耦合渲染逻辑
  2. 统一契约：所有业务组件共享数据源/标题/显示模式三大配置块
  3. 最小侵入：通过 store.setNodeProps 提交，与现有文档系统兼容
  4. 性能优先：字段级 diff，只提交变更项

  2026-10-08 chenweihua：布局对齐 design/editor —— 通用配置块改为
  config-row 行式结构（label 左 70px 右对齐 + 控件同行），
  API/SQL 子配置按 indent 层级缩进，与原 TitleConfig.vue 布局 100% 一致；
  原生控件全部替换为 naive-ui（NRadioGroup/NRadio/NSelect/NInput）。
-->
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { NRadio, NRadioGroup } from 'naive-ui';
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
// 2026-10-07 chenweihua: TitleConfigBlock 已从 BizSpecificPanel 移除，
// 标题配置由 BizConfigDialog「标题」Tab 独立承载，不再依赖 showTitleBlock 控制显隐。
// 2026-10-06 chenweihua-批次1：8 个 workbench 卡片配置块
import CarouselBannerConfigBlock from './biz-configs/CarouselBannerConfigBlock.vue';
import SolidBannerConfigBlock from './biz-configs/SolidBannerConfigBlock.vue';
import TodoDataConfigBlock from './biz-configs/TodoDataConfigBlock.vue';
import DynamicDataConfigBlock from './biz-configs/DynamicDataConfigBlock.vue';
import NoticeColumnConfigBlock from './biz-configs/NoticeColumnConfigBlock.vue';
import SystemAppsConfigBlock from './biz-configs/SystemAppsConfigBlock.vue';
import QuickEntryConfigBlock from './biz-configs/QuickEntryConfigBlock.vue';
import CommonMaterialsConfigBlock from './biz-configs/CommonMaterialsConfigBlock.vue';
// 2026-10-06 chenweihua-批次3：办事通专属配置块（对齐 design/BanShiTongConfig.vue）
import BanShiTongConfigBlock from './biz-configs/BanShiTongConfigBlock.vue';
// 2026-10-07 chenweihua-B3P10：轮播面板/思维导图专属配置块（对齐 design CarouselPanelViewer / MindMapViewer props）
import CarouselPanelConfigBlock from './biz-configs/CarouselPanelConfigBlock.vue';
import MindMapConfigBlock from './biz-configs/MindMapConfigBlock.vue';
// 20261008-chenweihua：登录页面专属设置块（登录页面设置页全部可配置项的集合）
import LoginPageConfigBlock from './biz-configs/LoginPageConfigBlock.vue';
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
    noticePanel2: '公告面板2',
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
    todoData: '待办数据',
    noticeColumn: '公告栏',
    quickEntry: '快捷入口',
    systemApps: '系统应用',
    commonMaterials: '常用资料',
    comment: '评论',
    loginPage: '登录页面'
  };
  return map[type] ?? type;
});

/** 数据源类型选项 */
const DATA_SOURCE_TYPES = [
  { value: 'static', label: '静态数据' },
  { value: 'api', label: 'API接口' },
  { value: 'sql', label: 'SQL数据集' }
] as const;

/** 显示模式选项 */
const DISPLAY_MODES = [
  { value: 'default', label: '默认' },
  { value: 'hidden', label: '隐藏' },
  { value: 'custom', label: '自定义' }
] as const;

// ========== 本地编辑状态（防抖提交） ==========
const displayMode = ref(firstConfig.value.displayMode ?? 'default');
const dataSourceType = ref(firstConfig.value.dataSource?.type ?? 'static');
const apiUrl = ref(firstConfig.value.dataSource?.apiUrl ?? '');
const apiMethod = ref(firstConfig.value.dataSource?.apiMethod ?? 'GET');
const sqlDatasetId = ref(firstConfig.value.dataSource?.sqlDatasetId ?? '');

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

/** 显示模式变更（naive-ui NRadioGroup 回调值可能是 string/number，统一转 string） */
function onDisplayModeChange(val: string | number) {
  const v = String(val);
  displayMode.value = v as any;
  commit({ displayMode: v as any });
}

/** 数据源类型变更 */
function onDataSourceTypeChange(val: string | number | null) {
  const v = String(val ?? '');
  dataSourceType.value = v as any;
  commit({
    dataSource: {
      ...firstConfig.value.dataSource,
      type: v as any
    }
  });
}

/** API URL 变更 */
function onApiUrlChange(val: string) {
  apiUrl.value = val;
  commit({
    dataSource: {
      ...firstConfig.value.dataSource,
      type: 'api',
      apiUrl: val,
      apiMethod: apiMethod.value
    }
  });
}

/** API 方法变更 */
function onApiMethodChange(val: string | number) {
  const v = String(val);
  apiMethod.value = v as any;
  commit({
    dataSource: {
      ...firstConfig.value.dataSource,
      type: 'api',
      apiUrl: apiUrl.value,
      apiMethod: v as any
    }
  });
}

/** SQL 数据集 ID 变更 */
function onSqlDatasetChange(val: string) {
  sqlDatasetId.value = val;
  commit({
    dataSource: {
      ...firstConfig.value.dataSource,
      type: 'sql',
      sqlDatasetId: val
    }
  });
}

/** 2026-10-07 chenweihua：当选中节点变化时同步本地编辑状态 */
watch(
  firstConfig,
  cfg => {
    displayMode.value = cfg.displayMode ?? 'default';
    dataSourceType.value = cfg.dataSource?.type ?? 'static';
    apiUrl.value = cfg.dataSource?.apiUrl ?? '';
    apiMethod.value = cfg.dataSource?.apiMethod ?? 'GET';
    sqlDatasetId.value = cfg.dataSource?.sqlDatasetId ?? '';
  },
  { immediate: false }
);

// ========== 组件专属设置块分发（2026-10-06 chenweihua） ==========

const bizType = computed(() => firstConfig.value.type);

function patchConfig(patch: Record<string, unknown>) {
  commit(patch as Partial<BusinessComponentConfig>);
}
</script>

<template>
  <section v-if="bizNodes.length > 0" class="studio-biz-panel">
    <h3 class="studio-biz-panel__title">{{ typeLabel }}</h3>

    <!-- 显示模式（2026-10-08 chenweihua：config-row 行式，对齐旧设计器布局） -->
    <div class="config-row">
      <span class="config-label">显示模式：</span>
      <NRadioGroup :value="displayMode" @update:value="onDisplayModeChange">
        <NRadio v-for="opt in DISPLAY_MODES" :key="opt.value" :value="opt.value">
          {{ opt.label }}
        </NRadio>
      </NRadioGroup>
    </div>

    <!-- 数据源（config-row 行式；API/SQL 子配置按 indent 层级缩进） -->
    <div class="config-row">
      <span class="config-label">数据源：</span>
      <NSelect
        :value="dataSourceType"
        :options="DATA_SOURCE_TYPES"
        class="small-select"
        @update:value="onDataSourceTypeChange"
      />
    </div>

    <!-- API 配置 -->
    <template v-if="dataSourceType === 'api'">
      <div class="config-row indent">
        <span class="config-label">API 地址：</span>
        <NInput :value="apiUrl" placeholder="API 地址" class="flex-1" @update:value="onApiUrlChange" />
      </div>
      <div class="config-row indent">
        <span class="config-label">请求方式：</span>
        <NRadioGroup :value="apiMethod" @update:value="onApiMethodChange">
          <NRadio v-for="method in ['GET', 'POST']" :key="method" :value="method">
            {{ method }}
          </NRadio>
        </NRadioGroup>
      </div>
    </template>

    <!-- SQL 配置 -->
    <template v-if="dataSourceType === 'sql'">
      <div class="config-row indent">
        <span class="config-label">数据集 ID：</span>
        <NInput :value="sqlDatasetId" placeholder="数据集 ID" class="flex-1" @update:value="onSqlDatasetChange" />
      </div>
    </template>

    <!-- ========== 组件专属设置块（2026-10-06 chenweihua） ========== -->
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
    <!-- ========== 批次1：workbench 卡片配置块（2026-10-06 chenweihua） ========== -->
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
    <template v-else-if="bizType === 'noticeColumn'">
      <NoticeColumnConfigBlock :config="firstConfig" @commit="patchConfig" />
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
    <!-- ========== 批次3：办事通配置块（2026-10-06 chenweihua） ========== -->
    <template v-else-if="bizType === 'banShiTong'">
      <BanShiTongConfigBlock :config="firstConfig" @commit="patchConfig" />
    </template>
    <!-- ========== B3P10：轮播面板 / 思维导图（2026-10-07 chenweihua） ========== -->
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
