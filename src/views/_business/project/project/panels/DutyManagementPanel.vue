<script setup lang="ts">
/**
 * 值班管理面板组件
 * j前端参考: dutyManagement.vue, j前端MealPanels/MealPanel1.vue
 * 
 * 功能说明：
 * 1. 值班表卡片式展示（日期+班次+值班人员）
 * 2. 白班/夜班筛选
 * 3. 月份导航
 * 4. 值班统计概览
 * 5. 刷新功能
 * 
 * 样式对齐：
 * - 卡片式布局，圆角8px
 * - 日期区块使用渐变背景
 * - 值班人员头像展示
 * - 与j前端面板风格一致
 */
import { ref, onMounted, computed, h } from 'vue';
import { NCard, NButton, NIcon, NTag, NAvatar, NEmpty, NSpin, NTabs, NTabPane, NGrid, NGi, NTooltip, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';


;;;
import PanelContainer from '../components/PanelContainer.vue';
import { fetchOndutyList, fetchDutyList } from '@/service/api/project';
import type { DutyRecord, DutyUser } from '@/types/api/project';
import { mockDutyList, mockDutyStatistics } from './mock-data';

const message = useMessage();

const loading = ref(false);
const dutyList = ref<DutyRecord[]>([]);
const currentYear = ref(new Date().getFullYear());
const currentMonth = ref(new Date().getMonth() + 1);
const activeTab = ref('all');

// 使用Mock数据（接口开发完成后可切换为真实API）
const useMockData = ref(true);

// 统计数据
const statistics = computed(() => {
  return {
    total: dutyList.value.length,
    dayShift: dutyList.value.filter(r => r.type === 'day').length,
    nightShift: dutyList.value.filter(r => r.type === 'night').length
  };
});

// 月份显示
const monthDisplay = computed(() => `${currentYear.value}年${currentMonth.value}月`);

// Tab配置
const tabOptions = [
  { label: '全部', value: 'all' },
  { label: '白班', value: 'day' },
  { label: '夜班', value: 'night' }
];

// 过滤后的值班列表
const filteredDutyList = computed(() => {
  if (activeTab.value === 'all') {
    return dutyList.value;
  }
  return dutyList.value.filter(r => r.type === activeTab.value);
});

/**
 * 获取头像URL
 */
function getAvatarUrl(photo: string | undefined): string {
  if (!photo) return '/image/touxiang.svg';
  return `/api${photo}`;
}

/**
 * 获取班次标签类型
 */
function getShiftTagType(type: string | undefined): 'success' | 'warning' {
  return type === 'day' ? 'success' : 'warning';
}

/**
 * 获取班次显示文本
 */
function getShiftText(type: string | undefined): string {
  return type === 'day' ? '白班' : '夜班';
}

/**
 * 加载值班数据
 */
async function loadDutyData() {
  loading.value = true;
  
  try {
    if (useMockData.value) {
      // 使用Mock数据
      await new Promise(resolve => setTimeout(resolve, 300));
      dutyList.value = mockDutyList(currentYear.value, currentMonth.value);
    } else {
      // 真实API调用
      const res = await fetchOndutyList(currentYear.value, currentMonth.value);
      if (res?.data) {
        dutyList.value = res.data;
      }
    }
  } catch (error) {
    console.error('加载值班数据失败:', error);
    message.error('加载值班数据失败');
  } finally {
    loading.value = false;
  }
}

/**
 * Tab切换
 */
function handleTabChange(tab: string) {
  activeTab.value = tab;
}

/**
 * 上个月
 */
function prevMonth() {
  if (currentMonth.value === 1) {
    currentMonth.value = 12;
    currentYear.value--;
  } else {
    currentMonth.value--;
  }
  loadDutyData();
}

/**
 * 下个月
 */
function nextMonth() {
  if (currentMonth.value === 12) {
    currentMonth.value = 1;
    currentYear.value++;
  } else {
    currentMonth.value++;
  }
  loadDutyData();
}

/**
 * 回到今天
 */
function goToToday() {
  currentYear.value = new Date().getFullYear();
  currentMonth.value = new Date().getMonth() + 1;
  loadDutyData();
}

/**
 * 刷新
 */
function handleRefresh() {
  loadDutyData();
  message.success('刷新成功');
}

onMounted(() => {
  loadDutyData();
});
</script>

<template>
  <div class="duty-management-panel">
    <NCard 
      :bordered="false" 
      :body-style="{ padding: '0' }" 
      style="border-radius: 8px; overflow: hidden;"
    >
      <template #header>
        <div class="panel-header">
          <div class="header-left">
            <span class="panel-title">
              <NIcon :component="CalendarOutline" :size="18" style="margin-right: 8px; color: #0088fe;" aria-hidden="true" />
              值班安排
            </span>
            <div class="month-nav">
              <NButton quaternary circle size="tiny" @click="prevMonth">
                <template #icon>
                  <NIcon :component="ChevronBackOutline" :size="16" aria-hidden="true" />
                </template>
              </NButton>
              <span class="month-text">{{ monthDisplay }}</span>
              <NButton quaternary circle size="tiny" @click="nextMonth">
                <template #icon>
                  <NIcon :component="ChevronForwardOutline" :size="16" aria-hidden="true" />
                </template>
              </NButton>
            </div>
          </div>
          <div class="header-right">
            <NButton quaternary circle size="tiny" @click="goToToday">
              <template #icon>
                <NIcon :component="TodayOutline" :size="16" aria-hidden="true" />
              </template>
            </NButton>
            <NButton quaternary circle size="tiny" @click="handleRefresh">
              <template #icon>
                <NIcon :component="RefreshOutline" :size="16" :class="{ 'is-loading': loading }" aria-hidden="true" />
              </template>
            </NButton>
          </div>
        </div>
      </template>

      <!-- 统计概览 -->
      <div class="duty-stats">
        <div class="stat-item">
          <span class="stat-value">{{ statistics.total }}</span>
          <span class="stat-label">总班次</span>
        </div>
        <div class="stat-divider"></div>
        <div class="stat-item">
          <span class="stat-value day">{{ statistics.dayShift }}</span>
          <span class="stat-label">白班</span>
        </div>
        <div class="stat-divider"></div>
        <div class="stat-item">
          <span class="stat-value night">{{ statistics.nightShift }}</span>
          <span class="stat-label">夜班</span>
        </div>
      </div>

      <!-- Tab筛选 -->
      <div class="duty-tabs">
        <div 
          v-for="tab in tabOptions" 
          :key="tab.value"
          :class="['tab-item', { active: activeTab === tab.value }]"
          @click="handleTabChange(tab.value)"
         role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
          {{ tab.label }}
        </div>
      </div>

      <!-- 值班列表 -->
      <NSpin :show="loading">
        <div class="duty-list">
          <NEmpty v-if="!loading && filteredDutyList.length === 0" description="暂无值班安排" />
          
          <div 
            v-for="record in filteredDutyList" 
            :key="record.id"
            class="duty-item"
          >
            <!-- 日期区块 -->
            <div class="duty-date">
              <div class="date-day">{{ record.date?.slice(-2) || '01' }}</div>
              <div class="date-month">{{ record.date?.slice(0, 7) || '2026-01' }}</div>
            </div>
            
            <!-- 值班信息 -->
            <div class="duty-info">
              <!-- 班次标签 -->
              <div class="duty-type">
                <NTag 
                  :type="getShiftTagType(record.type)" 
                  size="small"
                  round
                >
                  {{ getShiftText(record.type) }}
                </NTag>
              </div>
              
              <!-- 带班领导 -->
              <div v-if="record.leaderList && record.leaderList.length > 0" class="duty-leaders">
                <span class="duty-label">
                  <NIcon :component="PersonOutline" :size="12" aria-hidden="true" />
                  带班领导：
                </span>
                <div class="leader-avatars">
                  <NTooltip 
                    v-for="leader in record.leaderList.slice(0, 2)" 
                    :key="leader.id"
                    trigger="hover"
                  >
                    <template #trigger>
                      <NAvatar
                        :size="22"
                        :src="getAvatarUrl(leader.photo)"
                        round
                        class="leader-avatar"
                      />
                    </template>
                    {{ leader.name }}
                  </NTooltip>
                  <span v-if="record.leaderList.length > 2" class="more-count">
                    +{{ record.leaderList.length - 2 }}
                  </span>
                </div>
              </div>
              
              <!-- 值班人员 -->
              <div v-if="record.ontudyList && record.ontudyList.length > 0" class="duty-persons">
                <span class="duty-label">
                  <NIcon :component="PersonOutline" :size="12" aria-hidden="true" />
                  值班人员：
                </span>
                <div class="person-avatars">
                  <NTooltip 
                    v-for="person in record.ontudyList.slice(0, 4)" 
                    :key="person.id"
                    trigger="hover"
                  >
                    <template #trigger>
                      <NAvatar
                        :size="22"
                        :src="getAvatarUrl(person.photo)"
                        round
                        class="person-avatar"
                      />
                    </template>
                    {{ person.name }}
                  </NTooltip>
                  <span v-if="record.ontudyList.length > 4" class="more-count">
                    +{{ record.ontudyList.length - 4 }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.duty-management-panel {
  width: 100%;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 16px;
}

.panel-title {
  font-size: 15px;
  font-weight: 600;
  color: #333;
  display: flex;
  align-items: center;
}

.month-nav {
  display: flex;
  align-items: center;
  gap: 4px;
}

.month-text {
  font-size: 13px;
  color: #666;
  min-width: 80px;
  text-align: center;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 4px;
}

/* 统计概览 */
.duty-stats {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12px 16px;
  background: var(--hover-bg-color);
  border-top: 1px solid #f0f0f0;
  border-bottom: 1px solid #f0f0f0;
}

.stat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 0 20px;
}

.stat-value {
  font-size: 20px;
  font-weight: 600;
  color: #333;
  line-height: 1;
}

.stat-value.day {
  color: #18a058;
}

.stat-value.night {
  color: #f0a020;
}

.stat-label {
  font-size: 12px;
  color: #999;
  margin-top: 4px;
}

.stat-divider {
  width: 1px;
  height: 30px;
  background: var(--hover-bg-color);
}

/* Tab筛选 */
.duty-tabs {
  display: flex;
  padding: 0 16px;
  border-bottom: 1px solid #f0f0f0;
}

.tab-item {
  padding: 10px 16px;
  font-size: 13px;
  color: #666;
  cursor: pointer;
  border-bottom: 2px solid transparent;
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
}

.tab-item:hover {
  color: #0088fe;
}

.tab-item.active {
  color: #0088fe;
  border-bottom-color: #0088fe;
  font-weight: 500;
}

/* 值班列表 */
.duty-list {
  padding: 12px;
  max-height: 380px;
  overflow-y: auto;
}

.duty-item {
  display: flex;
  gap: 16px;
  padding: 14px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  margin-bottom: 10px;
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
}

.duty-item:hover {
  background: var(--hover-bg-color);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.duty-item:last-child {
  margin-bottom: 0;
}

/* 日期区块 */
.duty-date {
  width: 52px;
  height: 52px;
  background: linear-gradient(135deg, #0088fe, #00c4ff);
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #fff;
  flex-shrink: 0;
}

.date-day {
  font-size: 18px;
  font-weight: 700;
  line-height: 1;
}

.date-month {
  font-size: 10px;
  opacity: 0.9;
  margin-top: 2px;
}

/* 值班信息 */
.duty-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.duty-type {
  margin-bottom: 2px;
}

.duty-leaders,
.duty-persons {
  display: flex;
  align-items: center;
  gap: 8px;
}

.duty-label {
  font-size: 12px;
  color: #999;
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.leader-avatars,
.person-avatars {
  display: flex;
  align-items: center;
}

.leader-avatar,
.person-avatar {
  margin-left: -6px;
  border: 2px solid #fff;
  cursor: pointer;
  transition: transform 0.2s;
}

.leader-avatar:first-child,
.person-avatar:first-child {
  margin-left: 0;
}

.leader-avatar:hover,
.person-avatar:hover {
  transform: scale(1.1);
  z-index: 1;
}

.more-count {
  margin-left: 6px;
  font-size: 12px;
  color: #999;
}

/* 加载动画 */
.is-loading {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

:deep(.n-card) {
  border-radius: 8px;
}

/* 滚动条样式 */
.duty-list::-webkit-scrollbar {
  width: 6px;
}

.duty-list::-webkit-scrollbar-track {
  background: #f0f0f0;
  border-radius: 3px;
}

.duty-list::-webkit-scrollbar-thumb {
  background: #d9d9d9;
  border-radius: 3px;
}

.duty-list::-webkit-scrollbar-thumb:hover {
  background: #bfbfbf;
}
</style>
