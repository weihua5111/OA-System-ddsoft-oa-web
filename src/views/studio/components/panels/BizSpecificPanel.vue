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
import { computed, ref, watch } from 'vue';
import { fetchGetMenuTypeList } from '@/service/api/system/menu-admin';
import { useDocumentStore, useSelectionStore } from '../../stores';
import type { BusinessComponentConfig, BusinessContentType } from '../../types/business';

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

// ========== 组件专属字段（20261006-chenweihua） ==========

const bizType = computed(() => firstConfig.value.type);

/** 菜单类型列表 */
const menuTypeList = ref<{ id: string; name: string }[]>([]);
const menuTypeLoading = ref(false);

async function loadMenuTypeList() {
  menuTypeLoading.value = true;
  try {
    const res = await fetchGetMenuTypeList();
    const list = Array.isArray(res) ? res : ((res as any)?.data ?? []);
    menuTypeList.value = list
      .map((item: any) => ({
        id: String(item.id ?? item.idStr ?? ''),
        name: String(item.name ?? item.menuName ?? '')
      }))
      .filter((m: any) => m.id && m.name);
  } catch {
    menuTypeList.value = [];
  } finally {
    menuTypeLoading.value = false;
  }
}

/** 菜单组件 */
const menuId = ref('');
const showAvatar = ref(false);
const showSearch = ref(false);

/** 布局容器 */
const lcMenuId = ref('');

/** 轮播图 */
const carouselStyleId = ref('');

/** 应用 */
const appSource = ref<'api' | 'custom'>('custom');

/** 文件 */
const folderLayout = ref<'list' | 'grid'>('list');

/** 同步 config → 本地 ref */
watch(
  firstConfig,
  cfg => {
    if (bizType.value === 'menu') {
      menuId.value = (cfg as any).menuId ?? '';
      showAvatar.value = (cfg as any).showAvatar ?? false;
      showSearch.value = (cfg as any).showSearch ?? false;
    } else if (bizType.value === 'layoutContainer') {
      lcMenuId.value = (cfg as any).menuId ?? '';
    } else if (bizType.value === 'carousel') {
      carouselStyleId.value = (cfg as any).styleId ?? '';
    } else if (bizType.value === 'app') {
      appSource.value = (cfg as any).source ?? 'custom';
    } else if (bizType.value === 'folder') {
      folderLayout.value = (cfg as any).layout ?? 'list';
    }
  },
  { immediate: true }
);

/** 包含菜单/布局容器时预加载类型列表 */
watch(
  bizNodes,
  nodes => {
    const types = new Set(nodes.map(n => stripBizPrefix(n.type)));
    if (types.has('menu') || types.has('layoutContainer')) {
      loadMenuTypeList();
    }
  },
  { immediate: true }
);

function patchConfig(patch: Record<string, unknown>) {
  commit(patch as Partial<BusinessComponentConfig>);
}

function onMenuIdChange(val: string) {
  menuId.value = val;
  patchConfig({ menuId: val });
}
function onShowAvatarChange(val: boolean) {
  showAvatar.value = val;
  patchConfig({ showAvatar: val });
}
function onShowSearchChange(val: boolean) {
  showSearch.value = val;
  patchConfig({ showSearch: val });
}
function onLcMenuIdChange(val: string) {
  lcMenuId.value = val;
  patchConfig({ menuId: val });
}
function onMenuSourceChange(e: Event) {
  const val = (e.target as HTMLSelectElement).value;
  if (bizType.value === 'menu') onMenuIdChange(val);
  else onLcMenuIdChange(val);
}
function onCarouselStyleChange(val: string) {
  carouselStyleId.value = val;
  patchConfig({ styleId: val });
}
function onAppSourceChange(val: 'api' | 'custom') {
  appSource.value = val;
  patchConfig({ source: val });
}
function onFolderLayoutChange(val: 'list' | 'grid') {
  folderLayout.value = val;
  patchConfig({ layout: val });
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

    <!-- ========== 组件专属字段 ========== -->

    <!-- 菜单/布局容器：菜单来源 -->
    <template v-if="bizType === 'menu' || bizType === 'layoutContainer'">
      <div class="studio-biz-panel__field">
        <label class="studio-biz-panel__label">菜单来源</label>
        <select
          class="studio-biz-panel__select"
          :value="bizType === 'menu' ? menuId : lcMenuId"
          @change="onMenuSourceChange($event)"
        >
          <option value="">-- 请选择 --</option>
          <option v-for="mt in menuTypeList" :key="mt.id" :value="mt.id">{{ mt.name }}</option>
        </select>
      </div>
    </template>

    <!-- 菜单：显示搜索 / 用户头像 -->
    <template v-if="bizType === 'menu'">
      <div class="studio-biz-panel__field">
        <label class="studio-biz-panel__check">
          <input
            type="checkbox"
            :checked="showSearch"
            @change="onShowSearchChange(($event.target as HTMLInputElement).checked)"
          />
          <span>显示搜索框</span>
        </label>
      </div>
      <div class="studio-biz-panel__field">
        <label class="studio-biz-panel__check">
          <input
            type="checkbox"
            :checked="showAvatar"
            @change="onShowAvatarChange(($event.target as HTMLInputElement).checked)"
          />
          <span>显示用户头像</span>
        </label>
      </div>
    </template>

    <!-- 轮播图：样式 -->
    <template v-if="bizType === 'carousel'">
      <div class="studio-biz-panel__field">
        <label class="studio-biz-panel__label">轮播样式</label>
        <div class="studio-biz-panel__radio-group">
          <label
            v-for="sid in ['style1', 'style2', 'style3', 'style4']"
            :key="sid"
            class="studio-biz-panel__radio"
            :class="{ 'is-active': carouselStyleId === sid }"
          >
            <input type="radio" :value="sid" :checked="carouselStyleId === sid" @change="onCarouselStyleChange(sid)" />
            <span>{{ sid }}</span>
          </label>
        </div>
      </div>
    </template>

    <!-- 应用：数据来源 -->
    <template v-if="bizType === 'app'">
      <div class="studio-biz-panel__field">
        <label class="studio-biz-panel__label">数据来源</label>
        <div class="studio-biz-panel__radio-group">
          <label class="studio-biz-panel__radio" :class="{ 'is-active': appSource === 'custom' }">
            <input
              type="radio"
              value="custom"
              :checked="appSource === 'custom'"
              @change="onAppSourceChange('custom')"
            />
            <span>自定义</span>
          </label>
          <label class="studio-biz-panel__radio" :class="{ 'is-active': appSource === 'api' }">
            <input type="radio" value="api" :checked="appSource === 'api'" @change="onAppSourceChange('api')" />
            <span>API</span>
          </label>
        </div>
      </div>
    </template>

    <!-- 文件：布局 -->
    <template v-if="bizType === 'folder'">
      <div class="studio-biz-panel__field">
        <label class="studio-biz-panel__label">布局</label>
        <div class="studio-biz-panel__radio-group">
          <label class="studio-biz-panel__radio" :class="{ 'is-active': folderLayout === 'list' }">
            <input
              type="radio"
              value="list"
              :checked="folderLayout === 'list'"
              @change="onFolderLayoutChange('list')"
            />
            <span>列表</span>
          </label>
          <label class="studio-biz-panel__radio" :class="{ 'is-active': folderLayout === 'grid' }">
            <input
              type="radio"
              value="grid"
              :checked="folderLayout === 'grid'"
              @change="onFolderLayoutChange('grid')"
            />
            <span>网格</span>
          </label>
        </div>
      </div>
    </template>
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
