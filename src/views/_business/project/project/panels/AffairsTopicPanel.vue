<script setup lang="ts">
/**
 * 办事专题面板组件 - AffairsTopicPanel
 * j前端参考: 旧tr/src/views/tenderApp/Home/index.vue (招标平台/办事专题部分)
 *
 * 功能说明：
 * 1. 展示办事专题列表（图标、标题、描述）
 * 2. 支持专题分类筛选
 * 3. 支持快捷入口跳转
 * 4. 支持专题角标数字显示
 */
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NAvatar,
  NBadge,
  NButton,
  NCard,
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
  BriefcaseOutline,
  BusinessOutline,
  CarOutline,
  ChevronForwardOutline,
  ConstructOutline,
  DocumentTextOutline,
  EllipsisHorizontalOutline,
  HeartOutline,
  PersonOutline,
  SearchOutline,
  SettingsOutline
} from '@vicons/ionicons5';

const router = useRouter();
const message = useMessage();

const loading = ref(false);
const searchKeyword = ref('');
const selectedCategory = ref<string | null>(null);

// 专题分类选项
const categoryOptions: SelectOption[] = [
  { label: '全部', value: null },
  { label: '人事办事', value: 'hr' },
  { label: '行政办事', value: 'admin' },
  { label: '财务办事', value: 'finance' },
  { label: 'IT服务', value: 'it' },
  { label: '采购办事', value: 'purchase' }
];

// 办事专题Mock数据
interface AffairTopic {
  id: string;
  title: string;
  description: string;
  icon: string;
  category: string;
  items: AffairItem[];
  num?: number;
  color?: string;
}

interface AffairItem {
  id: string;
  name: string;
  url?: string;
  icon?: string;
}

const mockAffairTopics: AffairTopic[] = [
  {
    id: '1',
    title: '人事办事',
    description: '请假、报销、转正、离职等人事相关流程',
    icon: 'person',
    category: 'hr',
    color: '#1890ff',
    num: 3,
    items: [
      { id: '101', name: '请假申请', url: '/flow/leave' },
      { id: '102', name: '费用报销', url: '/flow/expense' },
      { id: '103', name: '转正申请', url: '/flow/probation' },
      { id: '104', name: '离职申请', url: '/flow/resignation' }
    ]
  },
  {
    id: '2',
    title: '行政办事',
    description: '用章、物资领用、场地预约等行政流程',
    icon: 'business',
    category: 'admin',
    color: '#52c41a',
    items: [
      { id: '201', name: '用章申请', url: '/flow/seal' },
      { id: '202', name: '物资领用', url: '/flow/material' },
      { id: '203', name: '场地预约', url: '/flow/venue' }
    ]
  },
  {
    id: '3',
    title: '财务办事',
    description: '付款、预算、发票等财务流程',
    icon: 'document',
    category: 'finance',
    color: '#faad14',
    num: 2,
    items: [
      { id: '301', name: '付款申请', url: '/flow/payment' },
      { id: '302', name: '预算申请', url: '/flow/budget' },
      { id: '303', name: '发票申请', url: '/flow/invoice' }
    ]
  },
  {
    id: '4',
    title: 'IT服务',
    description: '设备申请、系统权限、工单处理等IT流程',
    icon: 'settings',
    category: 'it',
    color: '#722ed1',
    items: [
      { id: '401', name: '设备申请', url: '/flow/device' },
      { id: '402', name: '系统权限', url: '/flow/permission' },
      { id: '403', name: '工单处理', url: '/flow/workorder' }
    ]
  },
  {
    id: '5',
    title: '采购办事',
    description: '采购申请、供应商管理、合同审批等采购流程',
    icon: 'cart',
    category: 'purchase',
    color: '#eb2f96',
    items: [
      { id: '501', name: '采购申请', url: '/flow/purchase' },
      { id: '502', name: '供应商管理', url: '/flow/supplier' },
      { id: '503', name: '合同审批', url: '/flow/contract' }
    ]
  },
  {
    id: '6',
    title: '车辆管理',
    description: '用车申请、维修保养、加油充值等车辆流程',
    icon: 'car',
    category: 'admin',
    color: '#13c2c2',
    items: [
      { id: '601', name: '用车申请', url: '/flow/car' },
      { id: '602', name: '维修保养', url: '/flow/maintenance' }
    ]
  }
];

// 根据分类筛选和搜索过滤专题
const filteredTopics = computed(() => {
  let result = mockAffairTopics;

  // 按分类筛选
  if (selectedCategory.value) {
    result = result.filter(topic => topic.category === selectedCategory.value);
  }

  // 按关键词搜索
  if (searchKeyword.value) {
    const keyword = searchKeyword.value.toLowerCase();
    result = result.filter(
      topic =>
        topic.title.toLowerCase().includes(keyword) ||
        topic.description.toLowerCase().includes(keyword) ||
        topic.items.some(item => item.name.toLowerCase().includes(keyword))
    );
  }

  return result;
});

// 获取图标组件
function getIconComponent(iconName: string) {
  const iconMap: Record<string, any> = {
    person: PersonOutline,
    business: BriefcaseOutline,
    document: DocumentTextOutline,
    settings: SettingsOutline,
    heart: HeartOutline,
    cart: CarOutline,
    car: CarOutline,
    construct: ConstructOutline,
    ellipsis: EllipsisHorizontalOutline
  };
  return iconMap[iconName] || BusinessOutline;
}

// 打开专题详情
function openTopicDetail(topic: AffairTopic) {
  message.info(`打开专题: ${topic.title}`);
  // 实际项目中可以跳转专题详情页
}

// 打开专题内的办事项
function openAffairItem(item: AffairItem, topic: AffairTopic) {
  if (item.url) {
    window.open(item.url, '_blank');
  } else {
    message.info(`打开办事项: ${item.name}`);
  }
}

// 跳转到办事中心
function gotoAffairsCenter() {
  router.push({ name: 'AffairsCenter' });
}

// 专题分类切换
function handleCategoryChange(category: string | null) {
  selectedCategory.value = category;
}

// 搜索
function handleSearch(keyword: string) {
  searchKeyword.value = keyword;
}

onMounted(() => {
  // 加载数据（实际项目中调用API）
});
</script>

<template>
  <div class="affairs-topic-panel">
    <NCard :bordered="false" :body-style="{ padding: '0' }" style="border-radius: 8px">
      <template #header>
        <div class="panel-header">
          <span class="panel-title">
            <span class="title-wire"></span>
            办事专题
          </span>
          <div class="header-actions">
            <NInput
              v-model:value="searchKeyword"
              placeholder="搜索专题"
              size="small"
              clearable
              style="width: 160px; margin-right: 8px"
              @keyup.enter="handleSearch(searchKeyword)"
            >
              <template #prefix>
                <NIcon :component="SearchOutline" :size="16" aria-hidden="true" />
              </template>
            </NInput>
            <NIcon
              :component="EllipsisHorizontalOutline"
              :size="26"
              class="more-icon"
              aria-hidden="true"
              @click="gotoAffairsCenter"
            />
          </div>
        </div>
      </template>

      <NSpin :show="loading">
        <div class="topics-container">
          <!-- 分类筛选 -->
          <div class="category-tabs">
            <NTag
              v-for="option in categoryOptions"
              :key="option.value as string"
              :type="selectedCategory === option.value ? 'primary' : 'default'"
              :strong="true"
              checkable
              :checked="selectedCategory === option.value"
              style="margin-right: 8px; cursor: pointer"
              @update:checked="handleCategoryChange(option.value as string | null)"
            >
              {{ option.label }}
            </NTag>
          </div>

          <!-- 专题列表 -->
          <div v-if="filteredTopics.length > 0" class="topics-grid">
            <div v-for="topic in filteredTopics" :key="topic.id" class="topic-card">
              <div
                class="topic-header"
                role="button"
                tabindex="0"
                @click="openTopicDetail(topic)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <div class="topic-icon" :style="{ backgroundColor: topic.color + '15', color: topic.color }">
                  <NIcon :component="getIconComponent(topic.icon)" :size="28" aria-hidden="true" />
                </div>
                <div class="topic-info">
                  <div class="topic-title">
                    {{ topic.title }}
                    <NBadge v-if="topic.num && topic.num > 0" :value="topic.num" :max="99" :offset="[-5, 5]" />
                  </div>
                  <div class="topic-desc">{{ topic.description }}</div>
                </div>
                <NIcon :component="ChevronForwardOutline" :size="18" class="topic-arrow" aria-hidden="true" />
              </div>

              <div class="topic-items">
                <NTooltip v-for="item in topic.items.slice(0, 4)" :key="item.id" trigger="hover">
                  <template #trigger>
                    <div
                      class="item-tag"
                      role="button"
                      tabindex="0"
                      @click="openAffairItem(item, topic)"
                      @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                      @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                    >
                      {{ item.name }}
                    </div>
                  </template>
                  {{ item.name }}
                </NTooltip>
                <div v-if="topic.items.length > 4" class="more-items">+{{ topic.items.length - 4 }}</div>
              </div>
            </div>
          </div>

          <NEmpty v-else description="暂无相关专题" />
        </div>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.affairs-topic-panel {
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

.more-icon {
  cursor: pointer;
  color: var(--text-3);
  transition: color 0.2s;
}

.more-icon:hover {
  color: var(--text-1);
}

.topics-container {
  padding: 0 16px 16px;
}

.category-tabs {
  padding: 12px 0;
  border-bottom: 1px solid var(--line-color);
  margin-bottom: 12px;
}

.topics-grid {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.topic-card {
  background: var(--hover-bg-color);
  border-radius: 8px;
  padding: 16px;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  cursor: pointer;
}

.topic-card:hover {
  background: var(--fill-3);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}

.topic-header {
  display: flex;
  align-items: center;
  margin-bottom: 12px;
}

.topic-icon {
  width: 48px;
  height: 48px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 12px;
  flex-shrink: 0;
}

.topic-info {
  flex: 1;
  min-width: 0;
}

.topic-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
  display: flex;
  align-items: center;
  gap: 8px;
}

.topic-desc {
  font-size: 13px;
  color: var(--text-2);
  margin-top: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.topic-arrow {
  color: var(--text-4);
  margin-left: 8px;
  transition: transform 0.2s;
}

.topic-card:hover .topic-arrow {
  transform: translateX(4px);
  color: var(--text-3);
}

.topic-items {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.item-tag {
  padding: 4px 12px;
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--line-color);
  border-radius: 4px;
  font-size: 12px;
  color: var(--text-2);
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.item-tag:hover {
  border-color: rgb(var(--primary-color));
  color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 0.06);
}

.more-items {
  padding: 4px 12px;
  background: var(--hover-bg-color);
  border-radius: 4px;
  font-size: 12px;
  color: var(--text-3);
  display: flex;
  align-items: center;
}

@media (max-width: 768px) {
  .topics-grid {
    gap: 8px;
  }

  .topic-card {
    padding: 12px;
  }

  .topic-icon {
    width: 40px;
    height: 40px;
  }
}
</style>
