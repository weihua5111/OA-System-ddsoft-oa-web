<script setup lang="ts">
/**
 * 投票待办页面 - 首页面板
 * @author chenweihua
 */
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import type { CommunityVote, CommunityVoteHomeTotalNum, CommunityVoteListResp } from '@/service/api/community/types';
import { request } from '@/service/request';
import { getLocale } from '@/utils/format';

// 20261226 p04：service 层未导出投票首页三个统计/列表函数（见分区汇报），
// 按 /community/vote/home/* 约定在视图内补类型化适配并解包 flat 响应。
async function fetchVoteHomeTotalNum(): Promise<CommunityVoteHomeTotalNum> {
  const { data, error } = await request<CommunityVoteHomeTotalNum>({
    url: '/community/vote/home/totalNum',
    method: 'get'
  });
  if (error || !data) throw error ?? new Error('投票首页统计加载失败');
  return data;
}

async function fetchVoteHomeMyParticipate(params: { pageNo: number; pageSize: number }): Promise<CommunityVoteListResp> {
  const { data, error } = await request<CommunityVoteListResp>({
    url: '/community/vote/home/my/participate',
    method: 'post',
    data: params
  });
  if (error || !data) throw error ?? new Error('我参与的投票加载失败');
  return data;
}

async function fetchVoteHomeMyCreate(params: { pageNo: number; pageSize: number }): Promise<CommunityVoteListResp> {
  const { data, error } = await request<CommunityVoteListResp>({
    url: '/community/vote/home/my/create',
    method: 'post',
    data: params
  });
  if (error || !data) throw error ?? new Error('我发起的投票加载失败');
  return data;
}

defineOptions({ name: 'CommunityVoteBackLog' });

const router = useRouter();

const loading = ref(false);
const stats = ref<CommunityVoteHomeTotalNum>({
  notSubmit: 0,
  submitComplete: 0,
  myCreate: 0
});
const myParticipate = ref<CommunityVote[]>([]);
const myCreate = ref<CommunityVote[]>([]);

// 加载统计数据
async function loadStats() {
  try {
    stats.value = await fetchVoteHomeTotalNum();
  } catch {
    // 静默失败
  }
}

// 加载我参与的
async function loadMyParticipate() {
  try {
    const res = await fetchVoteHomeMyParticipate({ pageNo: 1, pageSize: 5 });
    myParticipate.value = res.list;
  } catch {
    // 静默失败
  }
}

// 加载我发起的
async function loadMyCreate() {
  try {
    const res = await fetchVoteHomeMyCreate({ pageNo: 1, pageSize: 5 });
    myCreate.value = res.list;
  } catch {
    // 静默失败
  }
}

// 加载数据
async function loadData() {
  loading.value = true;
  try {
    await Promise.all([loadStats(), loadMyParticipate(), loadMyCreate()]);
  } finally {
    loading.value = false;
  }
}

// 跳转到投票列表
function goToVoteList() {
  router.push('/community/vote');
}

// 跳转到投票详情
function goToDetail(id: string | number) {
  router.push(`/community/vote/detail/${id}`);
}

// 格式化时间
function formatTime(time?: string) {
  if (!time) return '';
  const date = new Date(time);
  return date.toLocaleDateString(getLocale());
}

// 获取状态标签
function getStatusTag(state: string | number) {
  const stateMap: Record<string, { type: string; text: string }> = {
    0: { type: 'default', text: '草稿' },
    1: { type: 'success', text: '进行中' },
    2: { type: 'success', text: '进行中' },
    3: { type: 'warning', text: '已结束' }
  };
  return stateMap[String(state)] || { type: 'default', text: '未知' };
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="vote-backlog">
    <NSpin :show="loading">
      <!-- 统计卡片 -->
      <NGrid :cols="3" x-gap="16" class="stats-grid">
        <NGi>
          <NCard class="stat-card" hoverable @click="goToVoteList">
            <div class="stat-content">
              <div class="stat-icon" style="background: #18a058">
                <icon-park-outline-clock />
              </div>
              <div class="stat-info">
                <span class="stat-value">{{ stats.notSubmit }}</span>
                <span class="stat-label">待参与</span>
              </div>
            </div>
          </NCard>
        </NGi>
        <NGi>
          <NCard class="stat-card" hoverable @click="goToVoteList">
            <div class="stat-content">
              <div class="stat-icon" style="background: #2080f0">
                <icon-park-outline-check-circle />
              </div>
              <div class="stat-info">
                <span class="stat-value">{{ stats.submitComplete }}</span>
                <span class="stat-label">已参与</span>
              </div>
            </div>
          </NCard>
        </NGi>
        <NGi>
          <NCard class="stat-card" hoverable @click="goToVoteList">
            <div class="stat-content">
              <div class="stat-icon" style="background: #d03050">
                <icon-park-outline-ballot />
              </div>
              <div class="stat-info">
                <span class="stat-value">{{ stats.myCreate }}</span>
                <span class="stat-label">我发起的</span>
              </div>
            </div>
          </NCard>
        </NGi>
      </NGrid>

      <!-- 列表区域 -->
      <NGrid :cols="2" x-gap="16" class="list-grid">
        <!-- 我参与的 -->
        <NGi>
          <NCard title="待参与投票" class="list-card">
            <template #header-extra>
              <NButton text type="primary" size="small" @click="goToVoteList">查看全部</NButton>
            </template>
            <div v-if="myParticipate.length === 0" class="empty">
              <icon-park-outline-ballot class="empty-icon" />
              <p>暂无待参与投票</p>
            </div>
            <div v-else class="vote-list">
              <div
                v-for="item in myParticipate"
                :key="item.id"
                class="vote-item"
                role="button"
                tabindex="0"
                @click="goToDetail(item.id)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <div class="vote-item-cover">
                  <NTag :type="getStatusTag(item.state).type as any" size="small">
                    {{ getStatusTag(item.state).text }}
                  </NTag>
                </div>
                <div class="vote-item-info">
                  <h4 class="vote-item-title">{{ item.title }}</h4>
                  <p class="vote-item-meta">{{ formatTime(item.startTime) }} 截止</p>
                </div>
              </div>
            </div>
          </NCard>
        </NGi>

        <!-- 我发起的 -->
        <NGi>
          <NCard title="我发起的投票" class="list-card">
            <template #header-extra>
              <NButton text type="primary" size="small" @click="goToVoteList">查看全部</NButton>
            </template>
            <div v-if="myCreate.length === 0" class="empty">
              <icon-park-outline-ballot class="empty-icon" />
              <p>暂无发起的投票</p>
            </div>
            <div v-else class="vote-list">
              <div
                v-for="item in myCreate"
                :key="item.id"
                class="vote-item"
                role="button"
                tabindex="0"
                @click="goToDetail(item.id)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <div class="vote-item-cover">
                  <NTag :type="getStatusTag(item.state).type as any" size="small">
                    {{ getStatusTag(item.state).text }}
                  </NTag>
                </div>
                <div class="vote-item-info">
                  <h4 class="vote-item-title">{{ item.title }}</h4>
                  <p class="vote-item-meta">{{ item.voteCount || 0 }} 人参与 | {{ formatTime(item.startTime) }}</p>
                </div>
              </div>
            </div>
          </NCard>
        </NGi>
      </NGrid>
    </NSpin>
  </div>
</template>

<style scoped>
.vote-backlog {
  padding: 16px;
}

.stats-grid {
  margin-bottom: 16px;
}

.stat-card {
  cursor: pointer;
  transition: transform 0.2s;
}

.stat-card:hover {
  transform: translateY(-2px);
}

.stat-content {
  display: flex;
  align-items: center;
  gap: 16px;
}

.stat-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
  color: white;
}

.stat-info {
  display: flex;
  flex-direction: column;
}

.stat-value {
  font-size: 28px;
  font-weight: 700;
  line-height: 1.2;
}

.stat-label {
  font-size: 13px;
  color: var(--n-text-color-3);
}

.list-grid {
  margin-bottom: 16px;
}

.list-card {
  height: 100%;
}

.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 32px 16px;
  color: var(--n-text-color-3);
}

.empty-icon {
  font-size: 40px;
  margin-bottom: 8px;
}

.empty p {
  margin: 0;
  font-size: 13px;
}

.vote-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.vote-item {
  display: flex;
  gap: 12px;
  padding: 8px;
  border-radius: 8px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.vote-item:hover {
  background: var(--n-hover-color);
}

.vote-item-cover {
  flex-shrink: 0;
}

.vote-item-info {
  flex: 1;
  min-width: 0;
}

.vote-item-title {
  font-size: 14px;
  font-weight: 500;
  margin: 0 0 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vote-item-meta {
  font-size: 12px;
  color: var(--n-text-color-3);
  margin: 0;
}
</style>
