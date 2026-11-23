<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NCard, NEmpty, NGi, NGrid, NSpin, NStatistic, NTag } from 'naive-ui';
import { Icon } from '@iconify/vue';
import { fetchEmployeeStats, fetchPersonnelStats } from '@/service/api/modules/personnel';
import type { EmployeeStatsVO, PersonnelStatsVO } from '@/types/api/personnel';

defineOptions({ name: 'PersonnelManagementIndex' });

const router = useRouter();
const route = useRoute();

const loading = ref(false);
const stats = ref<EmployeeStatsVO>({});
const personnelStats = ref<PersonnelStatsVO>({
  trialCount: 0,
  totalCount: 0,
  newHireCount: 0,
  leaveCount: 0,
  hrCostMonth: 0,
  hrCostTotal: 0,
  onJobCount: 0,
  recruitingCount: 0
});
const activeTab = ref('overview');

const menuOptions = [
  {
    label: '员工档案',
    key: 'archives',
    icon: 'ant-design:idcard-outlined',
    path: '/personnel/archives'
  },
  {
    label: '工资管理',
    key: 'wages',
    icon: 'ant-design:wallet-outlined',
    path: '/personnel/wages'
  },
  {
    label: '合同管理',
    key: 'contract',
    icon: 'ant-design:file-text-outlined',
    path: '/personnel/contract'
  }
];

const reminders = ref([
  { type: 'system', title: '张三申请修改个人资料，请处理', time: '', status: 'error' },
  { type: 'success', title: '张三的转正即将到期，请处理', time: '', status: 'warning' },
  { type: 'error', title: '张三的合同即将到期，请处理', time: '', status: 'error' }
]);

async function loadData() {
  loading.value = true;
  try {
    const [employeeRes, personnelRes] = await Promise.all([fetchEmployeeStats(), fetchPersonnelStats()]);
    stats.value = employeeRes.data || {};
    personnelStats.value = personnelRes.data || {};
  } catch (error) {
    console.warn('加载人事首页统计失败，已使用默认值回退:', error);
    stats.value = {};
    personnelStats.value = {
      trialCount: 0,
      totalCount: 0,
      newHireCount: 0,
      leaveCount: 0,
      hrCostMonth: 0,
      hrCostTotal: 0,
      onJobCount: 0,
      recruitingCount: 0
    };
  } finally {
    loading.value = false;
  }
}

function navigateTo(path: string) {
  router.push(path);
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="personnel-index-container">
    <!-- 页面标题 -->
    <div class="page-header">
      <h1 class="page-title">
        <NIcon size="28" color="#667eea" aria-hidden="true"><i class="i-ant-design-team-outlined" /></NIcon>
        人事管理
      </h1>
      <p class="page-subtitle">员工档案 / 工资管理 / 合同管理</p>
    </div>

    <!-- 核心统计数据 (从 旧tr 迁移) -->
    <NGrid :cols="4" :x-gap="16" :y-gap="16" class="core-stats-grid">
      <NGi>
        <NCard class="stat-card stat-primary" hoverable>
          <div class="stat-content">
            <div class="stat-icon-wrapper" style="background: rgba(102, 126, 234, 0.1)">
              <NIcon size="28" color="#667eea" aria-hidden="true"><i class="i-ant-design-team-outlined" /></NIcon>
            </div>
            <div class="stat-info">
              <div class="stat-label">试用期/总人数</div>
              <div class="stat-value-lg">
                <span class="stat-highlight">{{ personnelStats.trialCount || 0 }}</span>
                <span class="stat-divider">/</span>
                <span>{{ personnelStats.totalCount || 0 }}</span>
                <span class="stat-unit">人</span>
              </div>
            </div>
          </div>
        </NCard>
      </NGi>

      <NGi>
        <NCard class="stat-card stat-success" hoverable>
          <div class="stat-content">
            <div class="stat-icon-wrapper" style="background: rgba(24, 160, 88, 0.1)">
              <NIcon size="28" color="#18a058" aria-hidden="true"><i class="i-ant-design-user-add-outlined" /></NIcon>
            </div>
            <div class="stat-info">
              <div class="stat-label">新招人员/离职人员</div>
              <div class="stat-value-lg">
                <span class="stat-highlight" style="color: #18a058">{{ personnelStats.newHireCount || 0 }}</span>
                <span class="stat-divider">/</span>
                <span style="color: #d4240e">{{ personnelStats.leaveCount || 0 }}</span>
                <span class="stat-unit">人</span>
              </div>
            </div>
          </div>
        </NCard>
      </NGi>

      <NGi>
        <NCard class="stat-card stat-warning" hoverable>
          <div class="stat-content">
            <div class="stat-icon-wrapper" style="background: rgba(212, 107, 8, 0.1)">
              <NIcon size="28" color="#d46b08" aria-hidden="true"><i class="i-ant-design-wallet-outlined" /></NIcon>
            </div>
            <div class="stat-info">
              <div class="stat-label">人月人力成本/本月人力成本</div>
              <div class="stat-value-lg">
                <span class="stat-highlight" style="color: #d46b08">{{ personnelStats.hrCostMonth || 0 }}</span>
                <span class="stat-divider">/</span>
                <span>{{ personnelStats.hrCostTotal || 0 }}</span>
                <span class="stat-unit">万</span>
              </div>
            </div>
          </div>
        </NCard>
      </NGi>

      <NGi>
        <NCard class="stat-card stat-info" hoverable>
          <div class="stat-content">
            <div class="stat-icon-wrapper" style="background: rgba(102, 126, 234, 0.1)">
              <NIcon size="28" color="#667eea" aria-hidden="true"><i class="i-ant-design-shopping-outlined" /></NIcon>
            </div>
            <div class="stat-info">
              <div class="stat-label">在岗人数/待招人数</div>
              <div class="stat-value-lg">
                <span class="stat-highlight">{{ personnelStats.onJobCount || 0 }}</span>
                <span class="stat-divider">/</span>
                <span>{{ personnelStats.recruitingCount || 0 }}</span>
                <span class="stat-unit">人</span>
              </div>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 快捷入口 + 提醒 -->
    <NGrid :cols="3" :x-gap="16" :y-gap="16" class="main-grid">
      <!-- 快捷入口 -->
      <NGi :span="2">
        <NCard title="快捷入口" class="shortcut-card">
          <div class="shortcut-grid">
            <div
              v-for="item in menuOptions"
              :key="item.key"
              class="shortcut-item"
              role="button"
              tabindex="0"
              @click="navigateTo(item.path)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="shortcut-icon">
                <Icon :icon="item.icon" size="32" aria-hidden="true" />
              </div>
              <span class="shortcut-label">{{ item.label }}</span>
            </div>
          </div>
        </NCard>
      </NGi>

      <!-- 提醒消息 (从 旧tr 迁移) -->
      <NGi>
        <NCard title="提醒消息" class="reminder-card">
          <template #header-extra>
            <NButton text type="primary" size="small">更多</NButton>
          </template>
          <div v-if="reminders.length === 0">
            <NEmpty description="暂无提醒" />
          </div>
          <div v-else class="reminder-list">
            <div v-for="(item, index) in reminders" :key="index" class="reminder-item">
              <div class="reminder-dot" :class="`dot-${item.status}`" />
              <div class="reminder-content">
                <div class="reminder-title">
                  <NTag v-if="item.type === 'system'" type="error" size="small" :bordered="false">系统消息</NTag>
                  <NTag v-else-if="item.type === 'success'" type="success" size="small" :bordered="false">
                    转正提醒
                  </NTag>
                  <NTag v-else type="warning" size="small" :bordered="false">合同到期</NTag>
                  <span class="reminder-text">{{ item.title }}</span>
                </div>
              </div>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 加载状态 -->
    <NSpin :show="loading" class="loading-spinner" />
  </div>
</template>

<style scoped>
.personnel-index-container {
  padding: 24px;
  max-width: 1400px;
  margin: 0 auto;
}

.page-header {
  margin-bottom: 24px;
}

.page-title {
  font-size: 24px;
  font-weight: 600;
  color: #1a1a2e;
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 0 0 4px 0;
}

.page-subtitle {
  color: var(--text-3);
  font-size: 14px;
  margin: 0;
}

.core-stats-grid {
  margin-bottom: 16px;
}

.stat-cards {
  margin-bottom: 16px;
}

.stat-card {
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.08);
}

.stat-content {
  display: flex;
  align-items: center;
  gap: 16px;
}

.stat-icon-wrapper {
  width: 56px;
  height: 56px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.stat-info {
  flex: 1;
  min-width: 0;
}

.stat-value {
  font-size: 28px;
  font-weight: 700;
  color: #1a1a2e;
  line-height: 1.2;
}

.stat-value-lg {
  font-size: 22px;
  font-weight: 700;
  color: #1a1a2e;
  line-height: 1.3;
}

.stat-highlight {
  font-weight: 700;
}

.stat-divider {
  margin: 0 4px;
  color: var(--text-3);
}

.stat-unit {
  font-size: 14px;
  color: var(--text-3);
  font-weight: 400;
  margin-left: 2px;
}

.stat-label {
  font-size: 13px;
  color: var(--text-3);
  margin-bottom: 4px;
}

.stat-footer {
  margin-top: 12px;
  display: flex;
  gap: 8px;
}

.main-grid {
  margin-top: 16px;
}

.shortcut-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}

.shortcut-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 20px;
  border-radius: 12px;
  background: var(--surface-bg-color);
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.shortcut-item:hover {
  background: #667eea15;
  transform: translateY(-2px);
}

.shortcut-icon {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: #667eea15;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #667eea;
}

.shortcut-label {
  font-size: 14px;
  font-weight: 500;
  color: #1a1a2e;
}

.reminder-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.reminder-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 8px 0;
  border-bottom: 1px solid var(--line-color);
}

.reminder-item:last-child {
  border-bottom: none;
}

.reminder-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  margin-top: 6px;
  flex-shrink: 0;
}

.dot-warning {
  background: #d46b08;
}

.dot-success {
  background: #18a058;
}

.dot-info {
  background: #667eea;
}

.dot-error {
  background: #d4240e;
}

.reminder-content {
  flex: 1;
}

.reminder-title {
  font-size: 13px;
  color: #1a1a2e;
  line-height: 1.5;
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.reminder-text {
  word-break: break-all;
}

.reminder-time {
  font-size: 12px;
  color: var(--text-3);
  margin-top: 2px;
}

.loading-spinner {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
}
</style>
