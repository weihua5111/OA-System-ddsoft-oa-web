/** * 问卷待办面板组件 * 功能：展示问卷统计概览（待参与/已参与/管理） * @author chenweihua * @description 参考j前端
questionBackLog.vue 实现，用于展示在首页或工作台的问卷快捷入口 */
<script setup lang="ts">
/**
 * 问卷待办面板
 * @description 展示问卷统计数据和快捷操作入口
 */
import { onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCard, NEmpty, NGi, NGrid, NSpin, NStatistic } from 'naive-ui';
import { fetchQuestionnaireHomeStats } from '@/service/api/community';

defineOptions({ name: 'CommunityQuestionnaireBackLog' });

const router = useRouter();

// 加载状态
const loading = ref(false);

// 统计数据
const statsData = reactive({
  notSubmit: 0,
  submitComplete: 0,
  myCreate: 0
});

/**
 * 加载统计数据
 */
async function loadStats() {
  loading.value = true;
  try {
    const res = await fetchQuestionnaireHomeStats();
    if (res) {
      statsData.notSubmit = res.notSubmit || 0;
      statsData.submitComplete = res.submitComplete || 0;
      statsData.myCreate = res.myCreate || 0;
    }
  } catch (error) {
    console.error('加载问卷统计数据失败:', error);
  } finally {
    loading.value = false;
  }
}

/**
 * 跳转待参与的问卷列表
 */
function goToParticipate() {
  router.push('/community/questionnaire/page?tab=participated');
}

/**
 * 跳转已参与的问卷列表
 */
function goToParticipated() {
  router.push('/community/questionnaire/page?tab=participated');
}

/**
 * 跳转问卷管理
 */
function goToManage() {
  router.push('/community/questionnaire');
}

// 初始化
onMounted(() => {
  loadStats();
});
</script>

<template>
  <NCard class="questionnaire-backlog" title="问卷待办" :bordered="true">
    <template #header-extra>
      <NButton text type="primary" @click="goToManage">
        全部
        <template #icon>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M9 18l6-6-6-6" />
          </svg>
        </template>
      </NButton>
    </template>

    <NSpin :show="loading">
      <!-- 统计数据卡片 -->
      <div class="stats-grid">
        <!-- 待参与 -->
        <div
          class="stat-item"
          role="button"
          tabindex="0"
          @click="goToParticipate"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="stat-icon pending">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2" />
              <path d="M12 6v6l4 2" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
            </svg>
          </div>
          <div class="stat-info">
            <span class="stat-value">{{ statsData.notSubmit }}</span>
            <span class="stat-label">待参与</span>
          </div>
        </div>

        <!-- 已参与 -->
        <div
          class="stat-item"
          role="button"
          tabindex="0"
          @click="goToParticipated"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="stat-icon completed">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <path
                d="M22 11.08V12a10 10 0 1 1-5.93-9.14"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
              <polyline
                points="22 4 12 14.01 9 11.01"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </div>
          <div class="stat-info">
            <span class="stat-value">{{ statsData.submitComplete }}</span>
            <span class="stat-label">已参与</span>
          </div>
        </div>

        <!-- 问卷管理 -->
        <div
          class="stat-item"
          role="button"
          tabindex="0"
          @click="goToManage"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="stat-icon manage">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <path
                d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
              <polyline
                points="14 2 14 8 20 8"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
              <line
                x1="16"
                y1="13"
                x2="8"
                y2="13"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
              <line
                x1="16"
                y1="17"
                x2="8"
                y2="17"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
              <polyline
                points="10 9 9 9 8 9"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </div>
          <div class="stat-info">
            <span class="stat-value">{{ statsData.myCreate }}</span>
            <span class="stat-label">问卷管理</span>
          </div>
        </div>
      </div>

      <!-- 快捷操作按钮 -->
      <div class="quick-actions">
        <NButton type="primary" block @click="goToParticipate">参与问卷</NButton>
      </div>

      <!-- 空状态 -->
      <NEmpty
        v-if="!loading && statsData.notSubmit === 0 && statsData.submitComplete === 0 && statsData.myCreate === 0"
        description="暂无问卷数据"
      />
    </NSpin>
  </NCard>
</template>

<style scoped>
.questionnaire-backlog {
  height: 100%;
}

.questionnaire-backlog :deep(.n-card-header) {
  padding-bottom: 12px;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  margin-bottom: 16px;
}

.stat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 16px 8px;
  background: var(--n-color);
  border-radius: 12px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  border: 1px solid var(--n-border-color);
}

.stat-item:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
  border-color: var(--n-primary-color);
}

.stat-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 12px;
}

.stat-icon.pending {
  background: linear-gradient(135deg, #1890ff 0%, #40a9ff 100%);
  color: white;
}

.stat-icon.completed {
  background: linear-gradient(135deg, #52c41a 0%, #73d13d 100%);
  color: white;
}

.stat-icon.manage {
  background: linear-gradient(135deg, #faad14 0%, #ffc53d 100%);
  color: white;
}

.stat-info {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.stat-value {
  font-size: 24px;
  font-weight: 600;
  color: var(--text-1);
  line-height: 1.2;
}

.stat-label {
  font-size: 12px;
  color: var(--text-3);
  margin-top: 4px;
}

.quick-actions {
  margin-top: 8px;
}

/* 响应式适配 */
@media (max-width: 480px) {
  .stats-grid {
    grid-template-columns: 1fr;
    gap: 8px;
  }

  .stat-item {
    flex-direction: row;
    justify-content: flex-start;
    padding: 12px 16px;
    gap: 12px;
  }

  .stat-icon {
    margin-bottom: 0;
    width: 40px;
    height: 40px;
  }

  .stat-info {
    align-items: flex-start;
    text-align: left;
  }
}
</style>
