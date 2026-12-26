<script setup lang="ts">
/**
 * 投票页面 - 用户参与投票
 * @author chenweihua
 */
import { onMounted, reactive, ref } from 'vue';
import {
  NAvatar,
  NButton,
  NCard,
  NDescriptions,
  NDescriptionsItem,
  NEmpty,
  NH3,
  NModal,
  NPagination,
  NSpace,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import type { FlatResponseData } from '@sa/axios';
import type { CommunityVote, CommunityVoteListResp } from '@/service/api/community/types';
import { fetchVoteDetail } from '@/service/api/community';
import { request } from '@/service/request';
import VotingBackLog from './votingBackLog.vue';
import VotingContent from './VotingContent.vue';
import PreviewModal from './previewModal.vue';

// 20261226 p04：service 层未导出投票首页列表函数（见分区汇报），按
// /community/vote/home/* 约定在视图内补类型化适配并解包 flat 响应。
async function fetchVoteHomeMyParticipate(params: {
  pageNo: number;
  pageSize: number;
}): Promise<CommunityVoteListResp> {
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

function unwrapVoteDetail(res: CommunityVote | FlatResponseData<unknown, CommunityVote>): CommunityVote {
  if (res !== null && typeof res === 'object' && 'data' in res && 'error' in res) {
    if (res.error) throw res.error;
    return res.data as CommunityVote;
  }
  return res;
}

// 首页列表项在 CommunityVote 基础上回传投票状态/参与人数/说明等展示字段
type VotingListItem = CommunityVote & {
  submitState?: number;
  userVotes?: number;
  explain?: string;
};

defineOptions({ name: 'VotingPage' });

const message = useMessage();

const loading = ref(false);
const activeTab = ref('participate');
const listData = ref<VotingListItem[]>([]);
const showVotingModal = ref(false);
const currentVote = ref<CommunityVote | null>(null);
const previewVisible = ref(false);
const previewVoteId = ref<string | number | null>(null);

const pagination = reactive({
  pageNo: 1,
  pageSize: 10,
  total: 0
});

// 加载数据
async function loadData() {
  loading.value = true;
  try {
    let res;
    if (activeTab.value === 'participate') {
      res = await fetchVoteHomeMyParticipate({
        pageNo: pagination.pageNo,
        pageSize: pagination.pageSize
      });
    } else {
      res = await fetchVoteHomeMyCreate({
        pageNo: pagination.pageNo,
        pageSize: pagination.pageSize
      });
    }
    listData.value = res.list;
    pagination.total = res.total;
  } catch {
    message.error('加载数据失败');
  } finally {
    loading.value = false;
  }
}

// Tab切换
function handleTabChange() {
  pagination.pageNo = 1;
  loadData();
}

// 分页
function handlePageChange(page: number) {
  pagination.pageNo = page;
  loadData();
}

function handlePageSizeChange(pageSize: number) {
  pagination.pageSize = pageSize;
  pagination.pageNo = 1;
  loadData();
}

// 头像加载失败
function handleAvatarError(e: Event) {
  const img = e.target as HTMLImageElement;
  img.src = '/api/user/default-avatar.png';
}

// 投票详情
async function handleVoteDetail(item: CommunityVote) {
  try {
    const detail = unwrapVoteDetail(await fetchVoteDetail(item.id));
    currentVote.value = detail;
    showVotingModal.value = true;
  } catch {
    message.error('获取投票详情失败');
  }
}

// 投票成功
function handleVotingSuccess() {
  showVotingModal.value = false;
  message.success('投票成功');
  loadData();
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="voting-page-container">
    <VotingBackLog />

    <NCard class="voting-card">
      <NTabs v-model:value="activeTab" @update:value="handleTabChange">
        <NTabPane name="participate" tab="我参与的"></NTabPane>
        <NTabPane name="create" tab="我发起的"></NTabPane>
      </NTabs>

      <div class="voting-list">
        <NEmpty v-if="listData.length === 0 && !loading" description="暂无数据" />

        <div v-else>
          <NCard v-for="item in listData" :key="item.id" class="vote-item-card mb-16" :body-style="{ padding: '20px' }">
            <template #header>
              <NSpace align="center">
                <NTag v-if="item.submitState === 0" type="warning" size="small">未投票</NTag>
                <NTag v-else type="default" size="small">已投票</NTag>
                <NH3 style="margin: 0">{{ item.title }}</NH3>
              </NSpace>
            </template>

            <template #header-extra>
              <NButton type="primary" size="small" @click="handleVoteDetail(item)">投票详情</NButton>
            </template>

            <NDescriptions :column="2" label-placement="left">
              <NDescriptionsItem label="创建人">
                <NSpace align="center">
                  <NAvatar :size="24" :src="item.createUserPhoto" @error="handleAvatarError" />
                  <span>{{ item.createUserName }}</span>
                </NSpace>
              </NDescriptionsItem>
              <NDescriptionsItem label="参与人数">{{ item.userVotes || 0 }} 人</NDescriptionsItem>
              <NDescriptionsItem label="开始时间" :span="2">
                {{ item.startTime || '-' }}
              </NDescriptionsItem>
              <NDescriptionsItem label="结束时间" :span="2">
                {{ item.endTime || '-' }}
              </NDescriptionsItem>
            </NDescriptions>

            <template #footer>
              <NSpace justify="space-between" align="center">
                <span class="vote-desc">{{ item.explain || '暂无说明' }}</span>
              </NSpace>
            </template>
          </NCard>
        </div>

        <div class="pagination-wrapper">
          <NPagination
            v-model:page="pagination.pageNo"
            :page-size="pagination.pageSize"
            :page-sizes="[10, 20, 30, 50]"
            :item-count="pagination.total"
            show-size-picker
            show-quick-jumper
            @update:page="handlePageChange"
            @update:page-size="handlePageSizeChange"
          />
        </div>
      </div>
    </NCard>

    <!-- 投票详情/参与弹窗 -->
    <NModal
      v-model:show="showVotingModal"
      preset="card"
      title="投票"
      style="width: 90%; max-width: 600px"
      :bordered="false"
    >
      <VotingContent
        v-if="currentVote"
        :vote-id="currentVote.id"
        :vote-data="currentVote"
        @success="handleVotingSuccess"
        @close="showVotingModal = false"
      />
    </NModal>

    <!-- 预览弹窗（PreviewModal 为 props 驱动） -->
    <PreviewModal v-model:visible="previewVisible" :vote-id="previewVoteId" />
  </div>
</template>

<style scoped>
.voting-page-container {
  padding: 16px;
}

.voting-card {
  margin-top: 16px;
  border-radius: 8px;
}

.vote-item-card {
  border-radius: 8px;
}

.mb-16 {
  margin-bottom: 16px;
}

.vote-desc {
  color: var(--text-3);
  font-size: 14px;
}

.pagination-wrapper {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}
</style>
