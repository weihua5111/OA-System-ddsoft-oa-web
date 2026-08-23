<script setup lang="ts">
/**
 * 投票数据统计页面
 * @author chenweihua
 */
import { ref, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { fetchVoteStatistics } from '@/service/api/community';
import type { CommunityVoteStatistics } from '@/service/api/community/types';

defineOptions({ name: 'CommunityVoteData' });

const route = useRoute();
const router = useRouter();

const voteId = computed(() => route.params.id as string);
const loading = ref(false);
const data = ref<CommunityVoteStatistics | null>(null);

// 计算总投票数
const totalVotes = computed(() => {
  if (!data.value?.itemStats) return 0;
  return data.value.itemStats.reduce((sum, item) => sum + (item.voteCount || 0), 0);
});

// 获取百分比
function getPercent(voteCount: number) {
  if (totalVotes.value === 0) return 0;
  return Math.round((voteCount / totalVotes.value) * 100);
}

// 格式化时间
function formatTime(time?: string) {
  if (!time) return '无';
  return new Date(time).toLocaleString();
}

// 获取状态文字
function getStateText(state: number | string) {
  const stateMap: Record<string, string> = {
    0: '草稿',
    1: '已发布',
    2: '已发布',
    3: '进行中',
    4: '已结束'
  };
  return stateMap[String(state)] || '未知';
}

// 返回
function goBack() {
  router.back();
}

async function loadData() {
  loading.value = true;
  try {
    data.value = await fetchVoteStatistics(voteId.value);
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="vote-data">
    <n-spin :show="loading">
      <!-- 页面头部 -->
      <div class="page-header">
        <n-button text @click="goBack">
          <template #icon>
            <icon-park-outline-left />
          </template>
          返回
        </n-button>
        <h1 class="page-title">投票数据统计</h1>
      </div>

      <!-- 投票基本信息 -->
      <n-card class="info-card" v-if="data?.vote">
        <template #header>
          <div class="card-header">
            <span class="vote-title">{{ data.vote.title }}</span>
            <n-tag :type="data.vote.state === 3 ? 'success' : 'default'">
              {{ getStateText(data.vote.state) }}
            </n-tag>
          </div>
        </template>
        <n-descriptions :column="2">
          <n-descriptions-item label="发起人">
            {{ data.vote.createUserName || '匿名' }}
          </n-descriptions-item>
          <n-descriptions-item label="总参与人数">
            <n-statistic :value="data.totalParticipants">
              <template #suffix>人</template>
            </n-statistic>
          </n-descriptions-item>
          <n-descriptions-item label="开始时间">
            {{ formatTime(data.vote.startTime) }}
          </n-descriptions-item>
          <n-descriptions-item label="结束时间">
            {{ formatTime(data.vote.endTime) }}
          </n-descriptions-item>
          <n-descriptions-item label="投票说明" :span="2">
            {{ data.vote.explainText || '无' }}
          </n-descriptions-item>
        </n-descriptions>
      </n-card>

      <!-- 投票选项统计 -->
      <n-card title="投票选项统计" class="stats-card">
        <div class="stats-list">
          <div
            v-for="(item, index) in data?.itemStats"
            :key="item.id"
            class="stats-item"
          >
            <div class="stats-header">
              <span class="stats-index">{{ index + 1 }}</span>
              <span class="stats-name">{{ item.itemName }}</span>
              <span class="stats-count">{{ item.voteCount }} 票</span>
              <span class="stats-percent">{{ getPercent(item.voteCount) }}%</span>
            </div>
            <n-progress
              type="line"
              :percentage="getPercent(item.voteCount)"
              :height="24"
              :show-indicator="false"
              :color="getProgressColor(index)"
            />
            <p class="stats-content" v-if="item.itemContent">
              {{ item.itemContent }}
            </p>
          </div>
        </div>
      </n-card>

      <!-- 统计汇总 -->
      <n-card title="统计汇总" class="summary-card">
        <n-grid :cols="3" x-gap="16">
          <n-gi>
            <n-statistic label="投票选项数" :value="data?.totalItems || 0" />
          </n-gi>
          <n-gi>
            <n-statistic label="总投票次数" :value="totalVotes" />
          </n-gi>
          <n-gi>
            <n-statistic label="参与人数" :value="data?.totalParticipants || 0" />
          </n-gi>
        </n-grid>
      </n-card>
    </n-spin>
  </div>
</template>

<style scoped>
.vote-data {
  padding: 16px;
  max-width: 900px;
  margin: 0 auto;
}

.page-header {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 16px;
}

.page-title {
  font-size: 20px;
  font-weight: 600;
  margin: 0;
}

.info-card {
  margin-bottom: 16px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.vote-title {
  font-size: 18px;
  font-weight: 600;
}

.stats-card {
  margin-bottom: 16px;
}

.stats-list {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.stats-item {
  padding: 12px;
  background: var(--n-card-color);
  border-radius: 8px;
}

.stats-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
}

.stats-index {
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--n-primary-color);
  color: white;
  border-radius: 50%;
  font-size: 12px;
  font-weight: 600;
}

.stats-name {
  flex: 1;
  font-weight: 500;
}

.stats-count {
  color: var(--n-text-color-3);
  font-size: 14px;
}

.stats-percent {
  font-weight: 600;
  color: var(--n-primary-color);
  min-width: 50px;
  text-align: right;
}

.stats-content {
  font-size: 13px;
  color: var(--n-text-color-3);
  margin: 8px 0 0;
}

.summary-card {
  margin-bottom: 16px;
}

@keyframes progress-animation {
  from {
    width: 0;
  }
}
</style>
