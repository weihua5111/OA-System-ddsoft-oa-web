<script setup lang="ts">
/**
 * 首页面板布局组件
 * 支持自由拼接的面板首页
 */
import { computed, onMounted, provide, ref, watch } from 'vue';
// NMessage 不是 naive-ui 组件，消息提示改用 useMessage()（已导入）；删除该无效导入
import { NButton, NGi, NGrid, NIcon, NModal, NSpace, useMessage } from 'naive-ui';
import { AddOutline, SaveOutline, SettingsOutline } from '@vicons/ionicons5';
import { useAuthStore } from '@/store/modules/auth';
import type { PanelItem, PortalPanel } from '@/types/api/portal-panel';
import PanelContainer from '../components/PanelContainer.vue';
import PanelSelector from '../components/PanelSelector.vue';
import PanelCheckingIn from './panels/PanelCheckingIn.vue';
import PanelWeather from './panels/PanelWeather.vue';
import PanelCalendar from './panels/PanelCalendar.vue';
import PanelAppCarousel from './panels/PanelAppCarousel.vue';
import PanelTodoList from './panels/PanelTodoList.vue';
import PanelNotice from './panels/PanelNotice.vue';
import PanelQuickEntry from './panels/PanelQuickEntry.vue';
import PanelDutyManagement from './panels/PanelDutyManagement.vue';
import PanelMeal from './panels/PanelMeal.vue';
import PanelDataCenter from './panels/PanelDataCenter.vue';
import PanelRanking from './panels/PanelRanking.vue';
// 新增面板组件
import BusinessPanel from './panels/BusinessPanel.vue';
import ProjectPanel from './panels/ProjectPanel.vue';
import ConferencePanel from './panels/ConferencePanel.vue';
import TablePanel from './panels/TablePanel.vue';
import FliePanel from './panels/FliePanel.vue';
import SlideshowPanel from './panels/SlideshowPanel.vue';
import CardPanel from './panels/CardPanel.vue';
import GridPanel from './panels/GridPanel.vue';
import StatisticalPanel from './panels/StatisticalPanel.vue';
import TrendsPanel from './panels/TrendsPanel.vue';
// 新增面板组件
import ExcelDataPanel from './panels/ExcelDataPanel.vue';
import FlowTodoPanel from './panels/FlowTodoPanel.vue';
import FlowPiePanel from './panels/FlowPiePanel.vue';
import UserInfoPanel from './panels/UserInfoPanel.vue';
import CustomLayoutPanel from './panels/CustomLayoutPanel.vue';

/**
 * 旧版门户布局接口（fetchHomePanelData/initUserLayout/saveLayoutConfig）在下线提交中移除，
 * 共享 service 暂无对应导出；此处仅做类型桥（无运行时代码），保持原调用行为，待主控确认补 service。
 */
declare const fetchHomePanelData: (
  userId: number | string | undefined,
  layoutType: string
) => Promise<{ panels?: PanelItem[] } | null>;
declare const initUserLayout: (userId: number | string | undefined) => Promise<unknown>;
declare const saveLayoutConfig: (
  userId: number | string | undefined,
  layoutType: string,
  config: string
) => Promise<unknown>;

const message = useMessage();
const authStore = useAuthStore();

const loading = ref(false);
const editMode = ref(false);
const selectorVisible = ref(false);
const panels = ref<PanelItem[]>([]);
const selectedPanelCodes = computed(() => panels.value.map(p => p.panelCode));

const gap = computed(() => 16);

// 面板组件映射
const panelComponents: Record<string, any> = {
  checking_in: PanelCheckingIn,
  weather: PanelWeather,
  calendar: PanelCalendar,
  app_carousel: PanelAppCarousel,
  todo_list: PanelTodoList,
  notice: PanelNotice,
  quick_entry: PanelQuickEntry,
  duty_management: PanelDutyManagement,
  meal: PanelMeal,
  data_center: PanelDataCenter,
  ranking: PanelRanking,
  // 新增面板组件
  business: BusinessPanel,
  project: ProjectPanel,
  conference: ConferencePanel,
  table_panel: TablePanel,
  flie: FliePanel,
  slideshow: SlideshowPanel,
  card: CardPanel,
  grid: GridPanel,
  statistical: StatisticalPanel,
  trends: TrendsPanel,
  // 新迁移的面板组件
  excel_data: ExcelDataPanel,
  flow_todo: FlowTodoPanel,
  flow_pie: FlowPiePanel,
  user_info: UserInfoPanel,
  custom_layout: CustomLayoutPanel
};

// 计算每个面板的宽度
function getPanelSpan(panel: PanelItem) {
  return panel.span || 12;
}

function getPanelHeight(panel: PanelItem) {
  return panel.height || 300;
}

function getPanelComponent(panelCode: string) {
  return panelComponents[panelCode] || null;
}

// 加载面板数据
async function loadPanels() {
  loading.value = true;
  try {
    const userId = authStore.userInfo.user?.userId;
    const res = await fetchHomePanelData(userId, 'home');
    if (res?.panels && res.panels.length > 0) {
      panels.value = res.panels;
    } else {
      // 初始化默认面板
      await initUserLayout(userId);
      const defaultRes = await fetchHomePanelData(userId, 'home');
      if (defaultRes?.panels) {
        panels.value = defaultRes.panels;
      }
    }
  } catch (error) {
    console.error('Failed to load panels:', error);
    message.error('加载面板失败');
  } finally {
    loading.value = false;
  }
}

// 保存布局
async function saveLayout() {
  try {
    const userId = authStore.userInfo.user?.userId;
    const config = JSON.stringify(panels.value);
    await saveLayoutConfig(userId, 'home', config);
    message.success('布局保存成功');
    editMode.value = false;
  } catch (error) {
    console.error('Failed to save layout:', error);
    message.error('保存失败');
  }
}

// 添加面板
function handleAddPanels(selectedPanels: PortalPanel[]) {
  const newPanels = selectedPanels.map(
    (panel, index) =>
      ({
        instanceId: `${panel.panelCode}_${Date.now()}_${index}`,
        panelId: panel.id,
        panelCode: panel.panelCode,
        panelName: panel.panelName,
        componentPath: panel.componentPath,
        configJson: panel.configJson,
        dataApi: panel.dataApi,
        span: panel.defaultSpan || 12,
        height: panel.defaultHeight || 300,
        x: 0,
        y: 0,
        sort: panels.value.length + index + 1,
        collapsed: false,
        refreshing: false
      }) as PanelItem
  );

  panels.value.push(...newPanels);
}

// 移除面板
function handleRemovePanel(index: number) {
  panels.value.splice(index, 1);
}

// 刷新面板
async function handleRefreshPanel(index: number) {
  panels.value[index].refreshing = true;
  setTimeout(() => {
    panels.value[index].refreshing = false;
  }, 1000);
}

// 折叠面板
function handleCollapsePanel(index: number) {
  panels.value[index].collapsed = !panels.value[index].collapsed;
}

// 切换编辑模式
function toggleEditMode() {
  if (editMode.value) {
    // 退出编辑模式时保存
    saveLayout();
  } else {
    editMode.value = true;
  }
}

onMounted(() => {
  loadPanels();
});
</script>

<template>
  <div class="portal-home">
    <!-- 工具栏 -->
    <div class="portal-toolbar">
      <NSpace justify="end">
        <NButton v-if="editMode" type="primary" @click="selectorVisible = true">
          <template #icon>
            <NIcon :component="AddOutline" aria-hidden="true" />
          </template>
          添加面板
        </NButton>
        <NButton :type="editMode ? 'success' : 'default'" @click="toggleEditMode">
          <template #icon>
            <NIcon :component="editMode ? SaveOutline : SettingsOutline" aria-hidden="true" />
          </template>
          {{ editMode ? '保存布局' : '编辑布局' }}
        </NButton>
      </NSpace>
    </div>

    <!-- 面板网格 -->
    <div v-if="!loading" class="portal-grid">
      <template v-for="(panel, index) in panels" :key="panel.instanceId">
        <NGi :span="getPanelSpan(panel)">
          <PanelContainer
            :title="panel.panelName"
            :loading="panel.refreshing"
            :collapsed="panel.collapsed"
            :show-close="editMode"
            @refresh="handleRefreshPanel(index)"
            @collapse="handleCollapsePanel(index)"
            @close="handleRemovePanel(index)"
          >
            <component
              :is="getPanelComponent(panel.panelCode)"
              v-if="getPanelComponent(panel.panelCode)"
              :config="panel.configJson ? JSON.parse(panel.configJson) : {}"
              :panel-data="panel"
            />
            <div v-else class="panel-placeholder">
              <span>面板组件未找到: {{ panel.panelCode }}</span>
            </div>
          </PanelContainer>
        </NGi>
      </template>
    </div>

    <!-- 加载状态 -->
    <div v-else class="loading-placeholder">加载中...</div>

    <!-- 面板选择器 -->
    <PanelSelector v-model:visible="selectorVisible" :selected-panels="selectedPanelCodes" @confirm="handleAddPanels" />
  </div>
</template>

<style scoped>
.portal-home {
  /* 全局 padding 由 GlobalContent 的 p-16px 统一控制，页面自身不再叠加 */
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.portal-toolbar {
  margin-bottom: 16px;
  padding: 12px 16px;
  background: rgb(var(--container-bg-color));
  border-radius: var(--app-radius);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}

.portal-grid {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.loading-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 300px;
  color: var(--text-3);
  font-size: 14px;
}

.panel-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 200px;
  color: var(--text-3);
  background: var(--hover-bg-color);
  border-radius: 8px;
}

/* 拖拽样式 */
.portal-grid:has(.panel-dragging) .panel-card {
  opacity: 0.5;
}
</style>
