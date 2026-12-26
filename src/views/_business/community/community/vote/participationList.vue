<script setup lang="ts">
/**
 * 投票参与名单页面
 * @author chenweihua
 */
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { FlatResponseData } from '@sa/axios';
import { fetchVoteDetail } from '@/service/api/community';
import type {
  CommunityVote,
  CommunityVoteParticipant,
  CommunityVoteParticipantsResp
} from '@/service/api/community/types';
import { request } from '@/service/request';
import { getLocale } from '@/utils/format';

// 20261226 p04：service 层未导出 fetchVoteParticipants（见分区汇报），按
// /community/vote/{id}/participants 约定在视图内补类型化适配。
async function fetchVoteParticipants(
  voteId: string | number,
  params: { pageNo: number; pageSize: number }
): Promise<CommunityVoteParticipantsResp> {
  const { data, error } = await request<CommunityVoteParticipantsResp>({
    url: `/community/vote/${voteId}/participants`,
    method: 'post',
    data: params
  });
  if (error || !data) throw error ?? new Error('参与名单加载失败');
  return data;
}

function unwrapVoteDetail(res: CommunityVote | FlatResponseData<unknown, CommunityVote>): CommunityVote {
  if (res !== null && typeof res === 'object' && 'data' in res && 'error' in res) {
    if (res.error) throw res.error;
    return res.data as CommunityVote;
  }
  return res;
}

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
    vote.value = unwrapVoteDetail(await fetchVoteDetail(voteId.value));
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

<script lang="ts">
const columns = [
  { title: '序号', width: 70, render: (_: unknown, index: number) => index + 1 },
  { title: '用户名称', key: 'userName' },
  {
    title: '参与时间',
    key: 'answerDate',
    render: (row: { answerDate?: string }) =>
      row.answerDate ? new Date(row.answerDate).toLocaleString(getLocale()) : ''
  }
];
</script>

<template>
  <div class="vote-participation">
    <NSpin :show="loading && !vote">
      <!-- 页面头部 -->
      <div class="page-header">
        <NButton text @click="goBack">
          <template #icon>
            <icon-park-outline-left />
          </template>
          返回
        </NButton>
        <h1 class="page-title">投票参与名单</h1>
      </div>

      <!-- 投票基本信息 -->
      <NCard v-if="vote" class="info-card">
        <div class="vote-info">
          <h3 class="vote-title">{{ vote.title }}</h3>
          <NSpace>
            <span class="info-item">
              <icon-park-outline-people />
              总参与人数：{{ total }}
            </span>
            <span class="info-item">
              <icon-park-outline-time />
              {{ formatTime(vote.startTime) }} 至 {{ formatTime(vote.endTime) || '无截止' }}
            </span>
          </NSpace>
        </div>
      </NCard>

      <!-- 参与人员列表 -->
      <NCard title="参与人员">
        <NSpin :show="loading">
          <div v-if="participants.length === 0 && !loading" class="empty">
            <icon-park-outline-people class="empty-icon" />
            <p>暂无参与人员</p>
          </div>
          <NTable v-else :columns="columns" :data="participants" :bordered="false">
            <template #empty>
              <div class="empty">
                <icon-park-outline-people class="empty-icon" />
                <p>暂无参与人员</p>
              </div>
            </template>
          </NTable>
          <div v-if="participants.length < total" class="load-more">
            <NButton :loading="loading" @click="handleLoadMore">加载更多</NButton>
          </div>
        </NSpin>
      </NCard>
    </NSpin>
  </div>
</template>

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
