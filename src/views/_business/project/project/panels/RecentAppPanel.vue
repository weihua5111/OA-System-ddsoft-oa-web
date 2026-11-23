<script setup lang="ts">
/**
 * 最近应用面板组件
 * j前端参考: QuickApplication.vue
 *
 * 功能说明：
 * 1. 最近使用的应用列表网格展示
 * 2. 应用图标、名称展示
 * 3. 使用频率/次数显示
 * 4. 最后使用时间显示
 * 5. 点击启动应用
 * 6. 搜索过滤功能
 * 7. 排序切换（按时间/按频率）
 */
import { computed, h, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NAvatar,
  NButton,
  NCard,
  NEmpty,
  NGrid,
  NGridItem,
  NIcon,
  NInput,
  NSelect,
  NSpin,
  NTag,
  NTooltip,
  useMessage
} from 'naive-ui';
import type { SelectOption } from 'naive-ui';
import {
  CreateOutline,
  DocumentTextOutline,
  EllipsisHorizontalOutline,
  HammerOutline,
  RefreshOutline,
  RocketOutline,
  SearchOutline,
  TimeOutline
} from '@vicons/ionicons5';
import PanelContainer from '../components/PanelContainer.vue';

interface Props {
  /** 面板标题 */
  title?: string;
  /** 显示数量 */
  pageSize?: number;
  /** 是否显示搜索框 */
  showSearch?: boolean;
  /** 是否显示排序选项 */
  showSort?: boolean;
  /** 是否显示刷新按钮 */
  showRefresh?: boolean;
  /** 排序方式: time - 按时间, frequency - 按频率 */
  defaultSort?: 'time' | 'frequency';
}

const props = withDefaults(defineProps<Props>(), {
  title: '最近应用',
  pageSize: 12,
  showSearch: true,
  showSort: true,
  showRefresh: true,
  defaultSort: 'time'
});

const emit = defineEmits<{
  (e: 'refresh'): void;
  (e: 'appClick', app: RecentAppItem): void;
  (e: 'more'): void;
}>();

const router = useRouter();
const message = useMessage();

// 加载状态
const loading = ref(false);

// 搜索关键词
const searchKeyword = ref('');

// 当前排序方式
const sortBy = ref<'time' | 'frequency'>(props.defaultSort);

// 排序选项
const sortOptions: SelectOption[] = [
  { label: '按使用时间', value: 'time' },
  { label: '按使用频率', value: 'frequency' }
];

/**
 * 最近应用项
 */
export interface RecentAppItem {
  id: string;
  name: string;
  icon: string;
  iconColor?: string;
  lastUsed: string;
  lastUsedTime?: string;
  useCount: number;
  description?: string;
  url?: string;
  category?: string;
  hot?: boolean;
}

/**
 * 应用图标映射
 */
const iconMap: Record<string, any> = {
  'document-text': DocumentTextOutline,
  time: TimeIcon,
  cube: HammerOutline,
  rocket: RocketOutline,
  create: CreateOutline,
  default: HammerOutline
};

/**
 * 应用图标颜色
 */
const iconColors = [
  { bg: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', text: '#fff' },
  { bg: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)', text: '#fff' },
  { bg: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)', text: '#fff' },
  { bg: 'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)', text: '#fff' },
  { bg: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)', text: '#fff' },
  { bg: 'linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)', text: '#333' },
  { bg: 'linear-gradient(135deg, #ff9a9e 0%, #fecfef 100%)', text: '#fff' },
  { bg: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', text: '#fff' }
];

/**
 * 分类标签颜色
 */
const categoryColors: Record<string, { bg: string; color: string }> = {
  流程: { bg: '#e6f7ff', color: '#1890ff' },
  考勤: { bg: '#f6ffed', color: '#52c41a' },
  文档: { bg: '#fff7e6', color: '#fa8c16' },
  项目: { bg: '#f9f0ff', color: '#722ed1' },
  会议: { bg: '#fff1f0', color: '#f5222d' },
  报表: { bg: '#e6f7ff', color: '#13c2c2' },
  系统: { bg: '#f5f5f5', color: '#666' }
};

// Mock数据
const mockApps: RecentAppItem[] = [
  {
    id: '1',
    name: 'OA审批',
    icon: 'document-text',
    iconColor: '#1890ff',
    lastUsed: '2分钟前',
    lastUsedTime: '2026-04-28 01:31:00',
    useCount: 156,
    description: '流程审批管理',
    url: '/workflow/approval',
    category: '流程',
    hot: true
  },
  {
    id: '2',
    name: '考勤打卡',
    icon: 'time',
    iconColor: '#52c41a',
    lastUsed: '10分钟前',
    lastUsedTime: '2026-04-28 01:23:00',
    useCount: 89,
    description: '考勤记录查询',
    url: '/hr/attendance/punch',
    category: '考勤',
    hot: true
  },
  {
    id: '3',
    name: '新闻公告',
    icon: 'document-text',
    iconColor: '#722ed1',
    lastUsed: '30分钟前',
    lastUsedTime: '2026-04-28 01:03:00',
    useCount: 234,
    description: '公司新闻公告',
    url: '/news/list',
    category: '文档',
    hot: true
  },
  {
    id: '4',
    name: '项目管理',
    icon: 'cube',
    iconColor: '#fa8c16',
    lastUsed: '1小时前',
    lastUsedTime: '2026-04-28 00:33:00',
    useCount: 67,
    description: '项目进度管理',
    url: '/project/index',
    category: '项目'
  },
  {
    id: '5',
    name: '会议预约',
    icon: 'time',
    iconColor: '#f5222d',
    lastUsed: '2小时前',
    lastUsedTime: '2026-04-27 23:33:00',
    useCount: 45,
    description: '会议室预约',
    url: '/meeting/book',
    category: '会议',
    hot: true
  },
  {
    id: '6',
    name: '文档中心',
    icon: 'document-text',
    iconColor: '#13c2c2',
    lastUsed: '3小时前',
    lastUsedTime: '2026-04-27 22:33:00',
    useCount: 123,
    description: '文档管理',
    url: '/document/list',
    category: '文档'
  },
  {
    id: '7',
    name: '数据报表',
    icon: 'cube',
    iconColor: '#1890ff',
    lastUsed: '1天前',
    lastUsedTime: '2026-04-27 01:33:00',
    useCount: 78,
    description: '数据统计分析',
    url: '/report/list',
    category: '报表'
  },
  {
    id: '8',
    name: '系统设置',
    icon: 'cube',
    iconColor: '#666',
    lastUsed: '2天前',
    lastUsedTime: '2026-04-26 01:33:00',
    useCount: 34,
    description: '系统配置管理',
    url: '/system/settings',
    category: '系统'
  },
  {
    id: '9',
    name: '任务管理',
    icon: 'create',
    iconColor: '#52c41a',
    lastUsed: '3天前',
    lastUsedTime: '2026-04-25 01:33:00',
    useCount: 56,
    description: '任务分配与跟踪',
    url: '/task/list',
    category: '项目'
  },
  {
    id: '10',
    name: '通讯录',
    icon: 'document-text',
    iconColor: '#722ed1',
    lastUsed: '4天前',
    lastUsedTime: '2026-04-24 01:33:00',
    useCount: 45,
    description: '员工通讯录',
    url: '/contacts/list',
    category: '系统'
  },
  {
    id: '11',
    name: '用车申请',
    icon: 'rocket',
    iconColor: '#fa8c16',
    lastUsed: '5天前',
    lastUsedTime: '2026-04-23 01:33:00',
    useCount: 23,
    description: '公务用车申请',
    url: '/vehicle/apply',
    category: '流程'
  },
  {
    id: '12',
    name: '物品领用',
    icon: 'cube',
    iconColor: '#13c2c2',
    lastUsed: '6天前',
    lastUsedTime: '2026-04-22 01:33:00',
    useCount: 18,
    description: '办公物品领用',
    url: '/goods/apply',
    category: '流程'
  }
];

// 应用列表
const appList = ref<RecentAppItem[]>([]);

/**
 * 过滤后的应用列表
 */
const filteredApps = computed(() => {
  let result = [...appList.value];

  // 搜索过滤
  if (searchKeyword.value) {
    const keyword = searchKeyword.value.toLowerCase();
    result = result.filter(
      app =>
        app.name.toLowerCase().includes(keyword) ||
        app.description?.toLowerCase().includes(keyword) ||
        app.category?.toLowerCase().includes(keyword)
    );
  }

  // 排序
  if (sortBy.value === 'frequency') {
    result.sort((a, b) => b.useCount - a.useCount);
  } else {
    result.sort((a, b) => {
      const timeA = a.lastUsedTime || '';
      const timeB = b.lastUsedTime || '';
      return timeB.localeCompare(timeA);
    });
  }

  return result;
});

/**
 * 显示的应用列表（限制数量）
 */
const displayApps = computed(() => {
  return filteredApps.value.slice(0, props.pageSize);
});

/**
 * 获取应用图标
 */
function getAppIcon(iconName: string) {
  return iconMap[iconName] || iconMap.default;
}

/**
 * 获取应用图标颜色配置
 */
function getIconStyle(app: RecentAppItem) {
  const colorIndex = Number.parseInt(app.id) % iconColors.length;
  return iconColors[colorIndex];
}

/**
 * 获取分类颜色
 */
function getCategoryStyle(category?: string) {
  if (!category) return { bg: '#f5f5f5', color: '#666' };
  return categoryColors[category] || { bg: '#f5f5f5', color: '#666' };
}

/**
 * 加载应用列表
 */
async function loadApps() {
  loading.value = true;

  try {
    // 模拟API调用延迟
    await new Promise(resolve => setTimeout(resolve, 300));
    appList.value = mockApps;
  } catch (error) {
    console.error('加载应用列表失败:', error);
    message.error('加载应用列表失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 点击应用
 */
function handleAppClick(app: RecentAppItem) {
  emit('appClick', app);

  if (app.url) {
    // 判断是否内部路由
    if (app.url.startsWith('/')) {
      router.push(app.url);
    } else {
      window.open(app.url, '_blank');
    }
  }

  message.success(`启动应用: ${app.name}`);
}

/**
 * 刷新
 */
function handleRefresh() {
  loadApps();
  emit('refresh');
  message.success('刷新成功');
}

/**
 * 排序方式改变
 */
function handleSortChange(value: 'time' | 'frequency') {
  sortBy.value = value;
}

/**
 * 搜索
 */
function handleSearch(value: string) {
  searchKeyword.value = value;
}

onMounted(() => {
  loadApps();
});
</script>

<template>
  <div class="recent-app-panel">
    <NCard :bordered="false" :body-style="{ padding: '0' }" style="border-radius: 12px">
      <template #header>
        <div class="panel-header">
          <div class="header-left">
            <span class="panel-title">{{ title }}</span>
            <span class="app-count">共 {{ appList.length }} 个应用</span>
          </div>

          <div class="header-actions">
            <!-- 搜索框 -->
            <NInput
              v-if="showSearch"
              v-model:value="searchKeyword"
              placeholder="搜索应用..."
              clearable
              size="small"
              style="width: 160px"
              @keyup.enter="handleSearch(searchKeyword)"
            >
              <template #prefix>
                <NIcon :component="SearchOutline" :size="14" aria-hidden="true" />
              </template>
            </NInput>

            <!-- 排序选择 -->
            <NSelect
              v-if="showSort"
              :value="sortBy"
              :options="sortOptions"
              size="small"
              style="width: 120px"
              @update:value="handleSortChange"
            />

            <!-- 刷新按钮 -->
            <NButton v-if="showRefresh" text type="primary" @click="handleRefresh">
              <template #icon>
                <NIcon :component="RefreshOutline" aria-hidden="true" />
              </template>
            </NButton>

            <!-- 更多按钮 -->
            <NButton text type="default" @click="$emit('more')">
              <NIcon :component="EllipsisHorizontalOutline" :size="20" aria-hidden="true" />
            </NButton>
          </div>
        </div>
      </template>

      <NSpin :show="loading">
        <div class="app-grid-container">
          <NEmpty v-if="!loading && displayApps.length === 0" description="暂无应用" />

          <div v-else class="app-grid">
            <div
              v-for="app in displayApps"
              :key="app.id"
              class="app-item"
              role="button"
              tabindex="0"
              @click="handleAppClick(app)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <!-- 应用图标 -->
              <div class="app-icon" :style="{ background: getIconStyle(app).bg }">
                <NIcon
                  :component="getAppIcon(app.icon)"
                  :size="28"
                  :style="{ color: getIconStyle(app).text }"
                  aria-hidden="true"
                />

                <!-- 热门标签 -->
                <div v-if="app.hot" class="hot-badge">
                  <NTag size="tiny" type="warning" round>HOT</NTag>
                </div>
              </div>

              <!-- 应用名称 -->
              <div class="app-name">{{ app.name }}</div>

              <!-- 使用次数 -->
              <div class="app-usage">
                <NIcon :component="TimeOutline" :size="12" aria-hidden="true" />
                <span>{{ app.useCount }}次</span>
              </div>

              <!-- 最后使用时间 -->
              <div class="app-last-used">
                {{ app.lastUsed }}
              </div>

              <!-- 分类标签 -->
              <NTooltip v-if="app.category" trigger="hover">
                <template #trigger>
                  <div
                    class="app-category"
                    :style="{
                      background: getCategoryStyle(app.category).bg,
                      color: getCategoryStyle(app.category).color
                    }"
                  >
                    {{ app.category }}
                  </div>
                </template>
                <div>{{ app.description }}</div>
              </NTooltip>
            </div>
          </div>

          <!-- 空状态占位 -->
          <div v-if="!loading && displayApps.length === 0" class="empty-placeholder" />
        </div>
      </NSpin>

      <!-- 刷新按钮 -->
      <div v-if="showRefresh" class="refresh-btn-fixed">
        <NButton quaternary circle size="small" @click="handleRefresh">
          <template #icon>
            <NIcon :component="RefreshOutline" aria-hidden="true" />
          </template>
        </NButton>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.recent-app-panel {
  width: 100%;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  flex-wrap: wrap;
  gap: 12px;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.panel-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.app-count {
  font-size: 12px;
  color: var(--text-3);
  background: var(--hover-bg-color);
  padding: 2px 8px;
  border-radius: 10px;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.app-grid-container {
  padding: 16px;
  min-height: 200px;
}

.app-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(100px, 1fr));
  gap: 16px;
}

.app-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 16px 8px;
  border-radius: 12px;
  cursor: pointer;
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
  background: rgb(var(--container-bg-color));
  border: 1px solid transparent;
}

.app-item:hover {
  background: #f8f9fa;
  border-color: var(--line-color);
  transform: translateY(-4px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
}

.app-icon {
  width: 56px;
  height: 56px;
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  margin-bottom: 10px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  transition: transform 0.2s ease;
}

.app-item:hover .app-icon {
  transform: scale(1.08);
}

.hot-badge {
  position: absolute;
  top: -6px;
  right: -6px;
}

.hot-badge :deep(.n-tag) {
  font-size: 9px;
  padding: 0 4px;
  height: 16px;
  line-height: 16px;
}

.app-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
  margin-bottom: 6px;
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
}

.app-usage {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: var(--text-3);
  margin-bottom: 4px;
}

.app-last-used {
  font-size: 10px;
  color: var(--text-4);
  margin-bottom: 6px;
}

.app-category {
  font-size: 10px;
  padding: 2px 8px;
  border-radius: 10px;
  cursor: pointer;
}

.empty-placeholder {
  height: 200px;
}

.refresh-btn-fixed {
  position: absolute;
  right: 16px;
  bottom: 16px;
}

:deep(.n-card) {
  border-radius: 12px;
  position: relative;
}

:deep(.n-input) {
  border-radius: 6px;
}

:deep(.n-select) {
  border-radius: 6px;
}

/* 响应式布局 */
@media (max-width: 768px) {
  .app-grid {
    grid-template-columns: repeat(auto-fill, minmax(80px, 1fr));
    gap: 12px;
  }

  .app-item {
    padding: 12px 6px;
  }

  .app-icon {
    width: 48px;
    height: 48px;
    border-radius: 12px;
  }

  .app-name {
    font-size: 12px;
  }
}

/* 滚动条样式 */
.app-grid-container::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}

.app-grid-container::-webkit-scrollbar-track {
  background: var(--hover-bg-color);
  border-radius: 3px;
}

.app-grid-container::-webkit-scrollbar-thumb {
  background: #dcdfe6;
  border-radius: 3px;
}

.app-grid-container::-webkit-scrollbar-thumb:hover {
  background: #c0c4cc;
}
</style>
