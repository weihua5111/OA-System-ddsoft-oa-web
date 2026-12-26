<script setup lang="ts">
/**
 * 投票预览页面
 * @author chenweihua
 */
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { CommunityVoteStatistics } from '@/service/api/community/types';
import { request } from '@/service/request';
import { getLocale } from '@/utils/format';

// 20261226 p04：service 层未导出 fetchVotePreview（见分区汇报），按
// /community/vote/{id}/preview 约定在视图内补类型化适配。
type VotePreviewData = CommunityVoteStatistics & { canVote?: boolean };

async function fetchVotePreview(id: string | number): Promise<VotePreviewData> {
  const { data, error } = await request<VotePreviewData>({
    url: `/community/vote/${id}/preview`,
    method: 'get'
  });
  if (error || !data) throw error ?? new Error('投票预览加载失败');
  return data;
}

defineOptions({ name: 'CommunityVotePreview' });

const route = useRoute();
const router = useRouter();

const voteId = computed(() => route.params.id as string);
const loading = ref(false);
const data = ref<(CommunityVoteStatistics & { canVote?: boolean }) | null>(null);

const isExpired = computed(() => {
  if (!data.value?.vote.endTime) return false;
  return new Date(data.value.vote.endTime) < new Date();
});

const isNotStarted = computed(() => {
  if (!data.value?.vote.startTime) return false;
  return new Date(data.value.vote.startTime) > new Date();
});

const totalVotes = computed(() => {
  if (!data.value?.itemStats) return 0;
  return data.value.itemStats.reduce((sum, item) => sum + (item.voteCount || 0), 0);
});

function getPercent(voteCount: number) {
  if (totalVotes.value === 0) return 0;
  return Math.round((voteCount / totalVotes.value) * 100);
}

function formatTime(time?: string) {
  if (!time) return '';
  return new Date(time).toLocaleString(getLocale());
}

function goBack() {
  router.back();
}

async function loadData() {
  loading.value = true;
  try {
    data.value = await fetchVotePreview(voteId.value);
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="vote-preview">
    <NSpin :show="loading">
      <!-- 页面头部 -->
      <div class="page-header">
        <NButton text @click="goBack">
          <template #icon>
            <icon-park-outline-left />
          </template>
          返回
        </NButton>
        <h1 class="page-title">
          <icon-park-outline-preview class="title-icon" />
          投票预览
        </h1>
      </div>

      <!-- 投票信息 -->
      <NCard v-if="data?.vote" class="vote-card">
        <!-- 背景图 -->
        <div
          v-if="data.vote.backgroundPhoto"
          class="vote-cover"
          :style="{ backgroundImage: `url(${data.vote.backgroundPhoto})` }"
        />

        <template #header>
          <div class="vote-header">
            <h1 class="vote-title">{{ data.vote.title }}</h1>
            <NTag :type="isExpired ? 'warning' : 'success'">
              {{ isExpired ? '已结束' : isNotStarted ? '未开始' : '进行中' }}
            </NTag>
          </div>
        </template>

        <div v-if="data.vote.explainText" class="vote-desc">
          <p>{{ data.vote.explainText }}</p>
        </div>

        <div class="vote-meta">
          <div class="meta-item">
            <icon-park-outline-user />
            <span>{{ data.vote.createUserName || '匿名' }}</span>
          </div>
          <div class="meta-item">
            <icon-park-outline-people />
            <span>{{ totalVotes }} 人参与</span>
          </div>
          <div class="meta-item">
            <icon-park-outline-time />
            <span>{{ formatTime(data.vote.startTime) }} 至 {{ formatTime(data.vote.endTime) || '无限制' }}</span>
          </div>
        </div>

        <NDivider />

        <!-- 投票选项 -->
        <div class="vote-options">
          <div
            v-for="(item, index) in data.itemStats"
            :key="item.id"
            class="vote-option"
            :class="{ voted: item.voted }"
          >
            <div class="option-header">
              <NCheckbox v-if="!isExpired && !isNotStarted && !item.voted" :value="item.id" disabled />
              <NIcon v-else-if="item.voted" class="voted-icon" color="#18a058" aria-hidden="true">
                <icon-park-outline-check-circle />
              </NIcon>
              <span class="option-index">{{ index + 1 }}</span>
              <span class="option-name">{{ item.itemName }}</span>
              <span class="option-count">{{ item.voteCount }} 票</span>
              <span class="option-percent">{{ getPercent(item.voteCount) }}%</span>
            </div>
            <NProgress
              type="line"
              :percentage="getPercent(item.voteCount)"
              :height="16"
              :show-indicator="false"
              rail-color="var(--n-border-color)"
            />
            <p v-if="item.itemContent" class="option-content">
              {{ item.itemContent }}
            </p>
          </div>
        </div>

        <!-- 统计 -->
        <div class="vote-summary">
          <NGrid :cols="3" x-gap="16">
            <NGi>
              <div class="summary-item">
                <span class="summary-value">{{ data.itemStats?.length || 0 }}</span>
                <span class="summary-label">投票选项</span>
              </div>
            </NGi>
            <NGi>
              <div class="summary-item">
                <span class="summary-value">{{ totalVotes }}</span>
                <span class="summary-label">总投票数</span>
              </div>
            </NGi>
            <NGi>
              <div class="summary-item">
                <span class="summary-value">{{ data.totalParticipants }}</span>
                <span class="summary-label">参与人数</span>
              </div>
            </NGi>
          </NGrid>
        </div>
      </NCard>
    </NSpin>
  </div>
</template>

<style scoped>
.vote-preview {
  padding: 16px;
  max-width: 700px;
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
  display: flex;
  align-items: center;
  gap: 8px;
}

.title-icon {
  font-size: 24px;
  color: var(--n-primary-color);
}

.vote-card {
  margin-bottom: 16px;
}

.vote-cover {
  height: 200px;
  background-size: cover;
  background-position: center;
  border-radius: 8px;
  margin-bottom: 16px;
}

.vote-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.vote-title {
  font-size: 22px;
  font-weight: 600;
  margin: 0;
}

.vote-desc {
  color: var(--n-text-color-3);
  font-size: 14px;
  margin-bottom: 16px;
  line-height: 1.6;
}

.vote-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  font-size: 14px;
  color: var(--n-text-color-3);
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 4px;
}

.vote-options {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.vote-option {
  padding: 12px;
  border: 1px solid var(--n-border-color);
  border-radius: 8px;
  transition: border-color 0.2s;
}

.vote-option.voted {
  border-color: var(--n-success-color);
  background: rgba(24, 160, 88, 0.05);
}

.option-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.option-index {
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--n-primary-color);
  color: white;
  border-radius: 50%;
  font-size: 11px;
  font-weight: 600;
}

.option-name {
  flex: 1;
  font-weight: 500;
}

.option-count {
  color: var(--n-text-color-3);
  font-size: 14px;
}

.option-percent {
  font-weight: 600;
  color: var(--n-primary-color);
  min-width: 50px;
  text-align: right;
}

.voted-icon {
  font-size: 20px;
}

.option-content {
  font-size: 13px;
  color: var(--n-text-color-3);
  margin: 8px 0 0 28px;
}

.vote-summary {
  margin-top: 24px;
  padding: 16px;
  background: var(--n-card-color);
  border-radius: 8px;
  border: 1px solid var(--n-border-color);
}

.summary-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.summary-value {
  font-size: 24px;
  font-weight: 700;
  color: var(--n-primary-color);
}

.summary-label {
  font-size: 12px;
  color: var(--n-text-color-3);
}
</style>
