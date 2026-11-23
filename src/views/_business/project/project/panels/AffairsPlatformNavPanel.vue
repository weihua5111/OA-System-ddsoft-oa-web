<script setup lang="ts">
/**
 * 办事平台导航面板组件 - AffairsPlatformNavPanel
 * j前端参考: 旧tr/src/components/Resources/Panel/SystemManagement.vue
 *
 * 功能说明：
 * 1. 展示平台导航列表（图标、名称、URL）
 * 2. 支持分类导航
 * 3. 支持搜索过滤
 * 4. 支持快捷入口跳转
 */
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NAvatar,
  NButton,
  NCard,
  NCollapse,
  NCollapseItem,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NSpace,
  NSpin,
  NTag,
  NTooltip,
  useMessage
} from 'naive-ui';
import type { SelectOption } from 'naive-ui';
import {
  AddOutline,
  BriefcaseOutline,
  BusinessOutline,
  CarOutline,
  ConstructOutline,
  DocumentTextOutline,
  GlobeOutline,
  HeartOutline,
  LinkOutline,
  PersonOutline,
  SearchOutline,
  SettingsOutline,
  Star,
  StarOutline
} from '@vicons/ionicons5';

const router = useRouter();
const message = useMessage();

const loading = ref(false);
const searchKeyword = ref('');
const selectedCategory = ref<string | null>(null);

// 收藏的平台ID集合
const favoriteIds = ref<Set<string>>(new Set());

// 平台分类选项
const categoryOptions: SelectOption[] = [
  { label: '全部平台', value: null },
  { label: '办公平台', value: 'office' },
  { label: '人力资源', value: 'hr' },
  { label: '财务系统', value: 'finance' },
  { label: '业务系统', value: 'business' },
  { label: '基础设施', value: 'infra' }
];

// 办事平台导航Mock数据
interface PlatformNav {
  id: string;
  name: string;
  url: string;
  icon: string;
  category: string;
  description: string;
  color?: string;
  isExternal?: boolean;
}

const mockPlatformNav: PlatformNav[] = [
  {
    id: '1',
    name: 'OA办公平台',
    url: '/oa',
    icon: 'briefcase',
    category: 'office',
    color: '#1890ff',
    description: '协同办公系统，支持审批流程、文档管理等'
  },
  {
    id: '2',
    name: '人力资源系统',
    url: '/hr',
    icon: 'person',
    category: 'hr',
    color: '#52c41a',
    description: '员工管理、招聘、培训、绩效考核等功能'
  },
  {
    id: '3',
    name: '财务管理系统',
    url: '/finance',
    icon: 'document',
    category: 'finance',
    color: '#faad14',
    description: '预算管理、报销审批、成本控制等功能'
  },
  {
    id: '4',
    name: '采购管理系统',
    url: '/purchase',
    icon: 'cart',
    category: 'business',
    color: '#eb2f96',
    description: '采购申请、供应商管理、合同审批等'
  },
  {
    id: '5',
    name: '客户关系管理',
    url: '/crm',
    icon: 'heart',
    category: 'business',
    color: '#722ed1',
    description: '客户信息、销售管理、商机跟踪等功能'
  },
  {
    id: '6',
    name: '项目管理平台',
    url: '/project',
    icon: 'folder',
    category: 'business',
    color: '#13c2c2',
    description: '项目立项、任务分配、进度跟踪等功能'
  },
  {
    id: '7',
    name: '知识库系统',
    url: '/wiki',
    icon: 'book',
    category: 'office',
    color: '#fa8c16',
    description: '文档管理、知识沉淀、搜索查阅等功能'
  },
  {
    id: '8',
    name: '邮件系统',
    url: '/mail',
    icon: 'mail',
    category: 'office',
    color: '#1890ff',
    description: '企业邮箱、邮件收发、通讯录等功能',
    isExternal: true
  },
  {
    id: '9',
    name: '会议管理系统',
    url: '/meeting',
    icon: 'videocam',
    category: 'office',
    color: '#52c41a',
    description: '会议室预约、视频会议、会议纪要等功能'
  },
  {
    id: '10',
    name: '车辆管理系统',
    url: '/vehicle',
    icon: 'car',
    category: 'infra',
    color: '#13c2c2',
    description: '用车申请、车辆调度、维修保养等功能'
  },
  {
    id: '11',
    name: 'IT运维平台',
    url: '/it',
    icon: 'settings',
    category: 'infra',
    color: '#722ed1',
    description: '工单处理、设备管理、故障报修等功能'
  },
  {
    id: '12',
    name: '数据中心',
    url: '/datacenter',
    icon: 'server',
    category: 'infra',
    color: '#f5222d',
    description: '数据报表、统计图表、分析看板等功能'
  }
];

// 根据分类筛选和搜索过滤平台
const filteredPlatforms = computed(() => {
  let result = mockPlatformNav;

  // 按分类筛选
  if (selectedCategory.value) {
    result = result.filter(platform => platform.category === selectedCategory.value);
  }

  // 按关键词搜索
  if (searchKeyword.value) {
    const keyword = searchKeyword.value.toLowerCase();
    result = result.filter(
      platform => platform.name.toLowerCase().includes(keyword) || platform.description.toLowerCase().includes(keyword)
    );
  }

  return result;
});

// 按分类分组显示
const groupedPlatforms = computed(() => {
  const groups: Record<string, PlatformNav[]> = {};

  filteredPlatforms.value.forEach(platform => {
    if (!groups[platform.category]) {
      groups[platform.category] = [];
    }
    groups[platform.category].push(platform);
  });

  return groups;
});

// 获取分类标签
function getCategoryLabel(category: string): string {
  const option = categoryOptions.find(opt => opt.value === category);
  return (option?.label as string) || category;
}

// 获取分类颜色
function getCategoryColor(category: string): string {
  const colorMap: Record<string, string> = {
    office: '#1890ff',
    hr: '#52c41a',
    finance: '#faad14',
    business: '#eb2f96',
    infra: '#13c2c2'
  };
  return colorMap[category] || '#999';
}

// 获取图标组件
function getIconComponent(iconName: string) {
  const iconMap: Record<string, any> = {
    briefcase: BriefcaseOutline,
    person: PersonOutline,
    document: DocumentTextOutline,
    settings: SettingsOutline,
    heart: HeartOutline,
    cart: CarOutline,
    car: CarOutline,
    construct: ConstructOutline,
    folder: BusinessOutline,
    book: DocumentTextOutline,
    mail: DocumentTextOutline,
    videocam: BusinessOutline,
    server: SettingsOutline
  };
  return iconMap[iconName] || GlobeOutline;
}

// 打开平台
function openPlatform(platform: PlatformNav) {
  if (platform.url) {
    if (platform.isExternal) {
      window.open(platform.url, '_blank');
    } else {
      window.open(platform.url, '_blank');
    }
  } else {
    message.info(`打开平台: ${platform.name}`);
  }
}

// 切换收藏状态
function toggleFavorite(platform: PlatformNav, event: Event) {
  event.stopPropagation();

  if (favoriteIds.value.has(platform.id)) {
    favoriteIds.value.delete(platform.id);
    message.success('已取消收藏');
  } else {
    favoriteIds.value.add(platform.id);
    message.success('已添加收藏');
  }

  // 触发响应式更新
  favoriteIds.value = new Set(favoriteIds.value);
}

// 检查是否已收藏
function isFavorite(platformId: string): boolean {
  return favoriteIds.value.has(platformId);
}

// 跳转到平台导航管理页
function gotoPlatformManage() {
  router.push({ name: 'PlatformManage' });
}

// 分类切换
function handleCategoryChange(category: string | null) {
  selectedCategory.value = category;
}

onMounted(() => {
  // 初始化收藏数据（实际项目中从本地存储或API获取）
  const savedFavorites = localStorage.getItem('platformFavorites');
  if (savedFavorites) {
    try {
      favoriteIds.value = new Set(JSON.parse(savedFavorites));
    } catch (e) {
      console.error('Failed to parse saved favorites:', e);
    }
  }
});
</script>

<template>
  <div class="affairs-platform-nav-panel">
    <NCard :bordered="false" :body-style="{ padding: '0' }" style="border-radius: 8px">
      <template #header>
        <div class="panel-header">
          <span class="panel-title">
            <span class="title-wire"></span>
            平台导航
          </span>
          <div class="header-actions">
            <NInput
              v-model:value="searchKeyword"
              placeholder="搜索平台"
              size="small"
              clearable
              style="width: 140px; margin-right: 8px"
            >
              <template #prefix>
                <NIcon :component="SearchOutline" :size="16" aria-hidden="true" />
              </template>
            </NInput>
            <NButton text type="primary" size="small" @click="gotoPlatformManage">
              <template #icon>
                <NIcon :component="AddOutline" :size="16" aria-hidden="true" />
              </template>
              管理
            </NButton>
          </div>
        </div>
      </template>

      <NSpin :show="loading">
        <div class="platforms-container">
          <!-- 分类导航 -->
          <div class="category-nav">
            <div
              v-for="option in categoryOptions"
              :key="option.value as string"
              class="category-item"
              :class="[{ active: selectedCategory === option.value }]"
              role="button"
              tabindex="0"
              @click="handleCategoryChange(option.value as string | null)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              {{ option.label }}
            </div>
          </div>

          <!-- 平台列表 -->
          <div v-if="filteredPlatforms.length > 0" class="platforms-grid">
            <div
              v-for="platform in filteredPlatforms"
              :key="platform.id"
              class="platform-card"
              role="button"
              tabindex="0"
              @click="openPlatform(platform)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="platform-icon" :style="{ backgroundColor: platform.color + '15' }">
                <NIcon
                  :component="getIconComponent(platform.icon)"
                  :size="24"
                  :style="{ color: platform.color }"
                  aria-hidden="true"
                />
              </div>
              <div class="platform-info">
                <div class="platform-name">
                  {{ platform.name }}
                  <NIcon
                    v-if="platform.isExternal"
                    :component="LinkOutline"
                    :size="12"
                    style="color: #999; margin-left: 4px"
                    aria-hidden="true"
                  />
                </div>
                <div class="platform-desc">{{ platform.description }}</div>
              </div>
              <div class="platform-actions">
                <NTooltip trigger="hover">
                  <template #trigger>
                    <NIcon
                      :component="isFavorite(platform.id) ? Star : StarOutline"
                      :size="18"
                      class="favorite-icon"
                      :class="[{ active: isFavorite(platform.id) }]"
                      aria-hidden="true"
                      @click="toggleFavorite(platform, $event)"
                    />
                  </template>
                  {{ isFavorite(platform.id) ? '取消收藏' : '添加收藏' }}
                </NTooltip>
              </div>
            </div>
          </div>

          <NEmpty v-else description="暂无相关平台" />
        </div>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.affairs-platform-nav-panel {
  width: 100%;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  min-height: auto;
}

.panel-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
  display: flex;
  align-items: center;
}

.title-wire {
  width: 4px;
  height: 20px;
  background: #0376f5;
  display: inline-block;
  margin-right: 8px;
  border-radius: 5px;
}

.header-actions {
  display: flex;
  align-items: center;
}

.platforms-container {
  padding: 0 16px 16px;
}

.category-nav {
  display: flex;
  gap: 8px;
  padding: 12px 0;
  border-bottom: 1px solid var(--line-color);
  margin-bottom: 12px;
  overflow-x: auto;
}

.category-item {
  padding: 6px 16px;
  background: var(--hover-bg-color);
  border-radius: 16px;
  font-size: 13px;
  color: var(--text-2);
  cursor: pointer;
  white-space: nowrap;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.category-item:hover {
  background: var(--hover-bg-color);
}

.category-item.active {
  background: rgb(var(--primary-color));
  color: #fff;
}

.platforms-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

.platform-card {
  display: flex;
  align-items: center;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.platform-card:hover {
  background: var(--fill-3);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}

.platform-icon {
  width: 44px;
  height: 44px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 12px;
  flex-shrink: 0;
}

.platform-info {
  flex: 1;
  min-width: 0;
}

.platform-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  display: flex;
  align-items: center;
}

.platform-desc {
  font-size: 12px;
  color: var(--text-3);
  margin-top: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.platform-actions {
  display: flex;
  align-items: center;
  margin-left: 8px;
}

.favorite-icon {
  color: var(--text-4);
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.favorite-icon:hover {
  color: #faad14;
  transform: scale(1.1);
}

.favorite-icon.active {
  color: #faad14;
}

@media (max-width: 768px) {
  .platforms-grid {
    grid-template-columns: 1fr;
  }

  .category-nav {
    gap: 4px;
  }

  .category-item {
    padding: 4px 12px;
    font-size: 12px;
  }
}

@media (max-width: 1200px) {
  .platforms-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (min-width: 1400px) {
  .platforms-grid {
    grid-template-columns: repeat(3, 1fr);
  }
}
</style>
