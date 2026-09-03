<script setup lang="ts">
import { getLocale } from '@/utils/format';
/**
 * 投票参与名单页面
 * @author chenweihua
 */
import { ref, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { fetchVoteDetail} from '@/service/api/community';
import type { CommunityVote, CommunityVoteParticipant } from '@/service/api/community/types';

defineOptions({ name: 'CommunityVoteParticipation' });

const route = useRoute();
const router = useRouter();

const voteId = computed(() => route.params.id as string);
const loading = ref(false);
const vote = ref<CommunityVote | null>(null);
const participants = ref<CommunityVoteParticipant[]>([]);
const total = ref(0);
const pageNo = ref(1);
const pageSize = ref(20);

// 加载投票信息
async function loadVoteInfo() {
  try {
    vote.value = await fetchVoteDetail(voteId.value);
  } catch {
    window.$message.error('加载投票信息失败');
  }
}

// 加载参与名单
async function loadParticipants() {
  loading.value = true;
  try {
    const res = await fetchVoteParticipants(voteId.value, {
      pageNo: pageNo.value,
      pageSize: pageSize.value
    });
    if (pageNo.value === 1) {
      participants.value = res.list;
    } else {
      participants.value.push(...res.list);
    }
    total.value = res.total;
  } finally {
    loading.value = false;
  }
}

// 加载数据
async function loadData() {
  await Promise.all([loadVoteInfo(), loadParticipants()]);
}

// 加载更多
function handleLoadMore() {
  if (loading.value) return;
  if (participants.value.length >= total.value) return;
  pageNo.value++;
  loadParticipants();
}

// 返回
function goBack() {
  router.back();
}

// 格式化时间
function formatTime(time?: string) {
  if (!time) return '';
  return new Date(time).toLocaleString(getLocale());
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="vote-participation">
    <n-spin :show="loading && !vote">
      <!-- 页面头部 -->
      <div class="page-header">
        <n-button text @click="goBack">
          <template #icon>
            <icon-park-outline-left />
          </template>
          返回
        </n-button>
        <h1 class="page-title">投票参与名单</h1>
      </div>

      <!-- 投票基本信息 -->
      <n-card class="info-card" v-if="vote">
        <div class="vote-info">
          <h3 class="vote-title">{{ vote.title }}</h3>
          <n-space>
            <span class="info-item">
              <icon-park-outline-people />
              总参与人数：{{ total }}
            </span>
            <span class="info-item">
              <icon-park-outline-time />
              {{ formatTime(vote.startTime) }} 至 {{ formatTime(vote.endTime) || '无截止' }}
            </span>
          </n-space>
        </div>
      </n-card>

      <!-- 参与人员列表 -->
      <n-card title="参与人员">
        <n-spin :show="loading">
          <div v-if="participants.length === 0 && !loading" class="empty">
            <icon-park-outline-people class="empty-icon" />
            <p>暂无参与人员</p>
          </div>
          <n-table v-else :columns="columns" :data="participants" :bordered="false">
            <template #empty>
              <div class="empty">
                <icon-park-outline-people class="empty-icon" />
                <p>暂无参与人员</p>
              </div>
            </template>
          </n-table>
          <div v-if="participants.length < total" class="load-more">
            <n-button :loading="loading" @click="handleLoadMore">加载更多</n-button>
          </div>
        </n-spin>
      </n-card>
    </n-spin>
  </div>
</template>

<script lang="ts">
const columns = [
  { title: '序号', width: 70, render: (_: unknown, index: number) => index + 1 },
  { title: '用户名称', key: 'userName' },
  {
    title: '参与时间',
    key: 'answerDate',
    render: (row: { answerDate?: string }) => row.answerDate ? new Date(row.answerDate).toLocaleString(getLocale()) : ''
  }
];
</script>

<style scoped>
.vote-participation {
  padding: 16px;
  max-width: 800px;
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

.vote-info {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.vote-title {
  font-size: 16px;
  font-weight: 600;
  margin: 0;
}

.info-item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 14px;
  color: var(--n-text-color-3);
}

.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 20px;
  color: var(--n-text-color-3);
}

.empty-icon {
  font-size: 48px;
  margin-bottom: 12px;
}

.load-more {
  display: flex;
  justify-content: center;
  padding: 16px;
}
</style>
