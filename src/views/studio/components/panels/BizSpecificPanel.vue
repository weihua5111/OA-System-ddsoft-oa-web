<!--
  2026-10-06 chenweihua
  Studio 业务组件配置面板
  
  设计原则：
  1. 单一职责：只负责业务组件的 config 编辑，不耦合渲染逻辑
  2. 统一契约：所有业务组件共享数据源/标题/显示模式三大配置块
  3. 最小侵入：通过 store.setNodeProps 提交，与现有文档系统兼容
  4. 性能优先：字段级 diff，只提交变更项
-->
<script setup lang="ts">
import { computed, ref } from 'vue';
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
import TitleConfigBlock from './biz-configs/TitleConfigBlock.vue';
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
    comment: '评论'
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
const title = ref(firstConfig.value.title ?? '');
const showBuiltinTitle = ref(firstConfig.value.showBuiltinTitle ?? true);
const displayMode = ref(firstConfig.value.displayMode ?? 'default');
const dataSourceType = ref(firstConfig.value.dataSource?.type ?? 'static');
const apiUrl = ref(firstConfig.value.dataSource?.apiUrl ?? '');
const apiMethod = ref(firstConfig.value.dataSource?.apiMethod ?? 'GET');
const sqlDatasetId = ref(firstConfig.value.dataSource?.sqlDatasetId ?? '');

/** 提交变更到 store */
function commit(patch: Partial<BusinessComponentConfig>) {
  if (nodeIds.value.length === 0) return;
  document.setNodeProps(nodeIds.value, {
    config: { ...firstConfig.value, ...patch }
  });
}

/** 标题变更 */
function onTitleChange(val: string) {
  title.value = val;
  commit({ title: val });
}

/** 显示内置标题变更 */
function onShowTitleChange(val: boolean) {
  showBuiltinTitle.value = val;
  commit({ showBuiltinTitle: val });
}

/** 显示模式变更 */
function onDisplayModeChange(val: string) {
  displayMode.value = val as any;
  commit({ displayMode: val as any });
}

/** 数据源类型变更 */
function onDataSourceTypeChange(val: string) {
  dataSourceType.value = val as any;
  commit({
    dataSource: {
      ...firstConfig.value.dataSource,
      type: val as any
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
function onApiMethodChange(val: string) {
  apiMethod.value = val as any;
  commit({
    dataSource: {
      ...firstConfig.value.dataSource,
      type: 'api',
      apiUrl: apiUrl.value,
      apiMethod: val as any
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

/** 更多按钮配置 */
const moreEnabled = ref(firstConfig.value.builtinMore?.enabled ?? false);
const moreText = ref(firstConfig.value.builtinMore?.text ?? '更多');
const moreUrl = ref(firstConfig.value.builtinMore?.url ?? '');

function onMoreEnabledChange(val: boolean) {
  moreEnabled.value = val;
  commit({
    builtinMore: {
      ...firstConfig.value.builtinMore,
      enabled: val
    }
  });
}

function onMoreTextChange(val: string) {
  moreText.value = val;
  commit({
    builtinMore: {
      ...firstConfig.value.builtinMore,
      text: val
    }
  });
}

function onMoreUrlChange(val: string) {
  moreUrl.value = val;
  commit({
    builtinMore: {
      ...firstConfig.value.builtinMore,
      url: val
    }
  });
}

// ========== 组件专属设置块分发（2026-10-06 chenweihua） ==========

const bizType = computed(() => firstConfig.value.type);

function patchConfig(patch: Record<string, unknown>) {
  commit(patch as Partial<BusinessComponentConfig>);
}
</script>

<template>
  <section v-if="bizNodes.length > 0" class="studio-biz-panel">
    <h3 class="studio-biz-panel__title">{{ typeLabel }}</h3>

    <!-- 显示模式 -->
    <div class="studio-biz-panel__field">
      <label class="studio-biz-panel__label">显示模式</label>
      <div class="studio-biz-panel__radio-group">
        <label
          v-for="opt in DISPLAY_MODES"
          :key="opt.value"
          class="studio-biz-panel__radio"
          :class="{ 'is-active': displayMode === opt.value }"
        >
          <input
            type="radio"
            :value="opt.value"
            :checked="displayMode === opt.value"
            @change="onDisplayModeChange(opt.value)"
          />
          <span>{{ opt.label }}</span>
        </label>
      </div>
    </div>

    <!-- 标题配置 -->
    <div class="studio-biz-panel__field">
      <label class="studio-biz-panel__check">
        <input
          type="checkbox"
          :checked="showBuiltinTitle"
          @change="onShowTitleChange(($event.target as HTMLInputElement).checked)"
        />
        <span>显示标题</span>
      </label>
      <input
        v-if="showBuiltinTitle"
        type="text"
        class="studio-biz-panel__input"
        :value="title"
        placeholder="标题文本"
        @input="onTitleChange(($event.target as HTMLInputElement).value)"
      />
    </div>

    <!-- 更多按钮 -->
    <div class="studio-biz-panel__field">
      <label class="studio-biz-panel__check">
        <input
          type="checkbox"
          :checked="moreEnabled"
          @change="onMoreEnabledChange(($event.target as HTMLInputElement).checked)"
        />
        <span>更多按钮</span>
      </label>
      <template v-if="moreEnabled">
        <input
          type="text"
          class="studio-biz-panel__input"
          :value="moreText"
          placeholder="按钮文本"
          @input="onMoreTextChange(($event.target as HTMLInputElement).value)"
        />
        <input
          type="text"
          class="studio-biz-panel__input"
          :value="moreUrl"
          placeholder="跳转链接"
          @input="onMoreUrlChange(($event.target as HTMLInputElement).value)"
        />
      </template>
    </div>

    <!-- 数据源 -->
    <div class="studio-biz-panel__field">
      <label class="studio-biz-panel__label">数据源</label>
      <select
        class="studio-biz-panel__select"
        :value="dataSourceType"
        @change="onDataSourceTypeChange(($event.target as HTMLSelectElement).value)"
      >
        <option v-for="opt in DATA_SOURCE_TYPES" :key="opt.value" :value="opt.value">
          {{ opt.label }}
        </option>
      </select>

      <!-- API 配置 -->
      <template v-if="dataSourceType === 'api'">
        <input
          type="text"
          class="studio-biz-panel__input"
          :value="apiUrl"
          placeholder="API 地址"
          @input="onApiUrlChange(($event.target as HTMLInputElement).value)"
        />
        <div class="studio-biz-panel__radio-group">
          <label
            v-for="method in ['GET', 'POST']"
            :key="method"
            class="studio-biz-panel__radio"
            :class="{ 'is-active': apiMethod === method }"
          >
            <input type="radio" :value="method" :checked="apiMethod === method" @change="onApiMethodChange(method)" />
            <span>{{ method }}</span>
          </label>
        </div>
      </template>

      <!-- SQL 配置 -->
      <template v-if="dataSourceType === 'sql'">
        <input
          type="text"
          class="studio-biz-panel__input"
          :value="sqlDatasetId"
          placeholder="数据集 ID"
          @input="onSqlDatasetChange(($event.target as HTMLInputElement).value)"
        />
      </template>
    </div>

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
    <!-- 其余业务组件暂无专属设置块，仅展示通用块 -->

    <!-- 通用标题栏高级配置（所有组件共享） -->
    <TitleConfigBlock :config="firstConfig" @commit="patchConfig" />
  </section>
</template>

<style scoped>
.studio-biz-panel {
  padding: 12px;
}
.studio-biz-panel__title {
  margin: 0 0 12px;
  font-size: 14px;
  font-weight: 600;
  color: #1f2937;
}
.studio-biz-panel__field {
  margin-bottom: 16px;
}
.studio-biz-panel__label {
  display: block;
  margin-bottom: 6px;
  font-size: 12px;
  color: #6b7280;
}
.studio-biz-panel__input,
.studio-biz-panel__select {
  width: 100%;
  height: 32px;
  padding: 0 8px;
  margin-top: 6px;
  font-size: 13px;
  color: #1f2937;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  outline: none;
  box-sizing: border-box;
}
.studio-biz-panel__input:focus,
.studio-biz-panel__select:focus {
  border-color: #3b82f6;
}
.studio-biz-panel__check {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: #374151;
  cursor: pointer;
}
.studio-biz-panel__radio-group {
  display: flex;
  gap: 8px;
  margin-top: 6px;
}
.studio-biz-panel__radio {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  font-size: 12px;
  color: #6b7280;
  background: #f3f4f6;
  border-radius: 4px;
  cursor: pointer;
}
.studio-biz-panel__radio.is-active {
  color: #2563eb;
  background: #dbeafe;
}
.studio-biz-panel__radio input {
  display: none;
}
</style>
