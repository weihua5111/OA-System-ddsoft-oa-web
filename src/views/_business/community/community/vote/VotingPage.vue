<template>
  <div class="voting-page-container">
    <voting-back-log />
    
    <n-card class="voting-card">
      <n-tabs v-model:value="activeTab" @update:value="handleTabChange">
        <n-tab-pane name="participate" tab="我参与的"></n-tab-pane>
        <n-tab-pane name="create" tab="我发起的"></n-tab-pane>
      </n-tabs>

      <div class="voting-list">
        <n-empty v-if="listData.length === 0 && !loading" description="暂无数据" />
        
        <div v-else>
          <n-card
            v-for="item in listData"
            :key="item.id"
            class="vote-item-card mb-16"
            :body-style="{ padding: '20px' }"
          >
            <template #header>
              <n-space align="center">
                <n-tag v-if="item.submitState === 0" type="warning" size="small">未投票</n-tag>
                <n-tag v-else type="default" size="small">已投票</n-tag>
                <n-h3 style="margin: 0">{{ item.title }}</n-h3>
              </n-space>
            </template>

            <template #header-extra>
              <n-button type="primary" size="small" @click="handleVoteDetail(item)">
                投票详情
              </n-button>
            </template>

            <n-descriptions :column="2" label-placement="left">
              <n-descriptions-item label="创建人">
                <n-space align="center">
                  <n-avatar
                    :size="24"
                    :src="item.createUserPhoto"
                    @error="handleAvatarError"
                  />
                  <span>{{ item.createUserName }}</span>
                </n-space>
              </n-descriptions-item>
              <n-descriptions-item label="参与人数">
                {{ item.userVotes || 0 }} 人
              </n-descriptions-item>
              <n-descriptions-item label="开始时间" :span="2">
                {{ item.startTime || '-' }}
              </n-descriptions-item>
              <n-descriptions-item label="结束时间" :span="2">
                {{ item.endTime || '-' }}
              </n-descriptions-item>
            </n-descriptions>

            <template #footer>
              <n-space justify="space-between" align="center">
                <span class="vote-desc">{{ item.explain || '暂无说明' }}</span>
              </n-space>
            </template>
          </n-card>
        </div>

        <div class="pagination-wrapper">
          <n-pagination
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
    </n-card>

    <!-- 投票详情/参与弹窗 -->
    <n-modal
      v-model:show="showVotingModal"
      preset="card"
      title="投票"
      style="width: 90%; max-width: 600px"
      :bordered="false"
    >
      <voting-content
        v-if="currentVote"
        :vote-id="currentVote.id"
        :vote-data="currentVote"
        @success="handleVotingSuccess"
        @close="showVotingModal = false"
      />
    </n-modal>

    <!-- 预览弹窗 -->
    <preview-modal ref="previewModalRef" />
  </div>
</template>

<script setup lang="ts">
/**
 * 投票页面 - 用户参与投票
 * @author chenweihua
 */
import { ref, reactive, onMounted } from 'vue';
import {
  NCard,
  NTabs,
  NTabPane,
  NButton,
  NSpace,
  NH3,
  NTag,
  NAvatar,
  NDescriptions,
  NDescriptionsItem,
  NEmpty,
  NPagination,
  NModal,
  useMessage
} from 'naive-ui';
import VotingBackLog from './votingBackLog.vue';
import VotingContent from './VotingContent.vue';
import PreviewModal from './previewModal.vue';
import type { CommunityVote } from '@/service/api/community/types';
import {
  fetchVoteHomeMyParticipate,
  fetchVoteHomeMyCreate,
  fetchVoteDetail
} from '@/service/api/community';

defineOptions({ name: 'VotingPage' });

const message = useMessage();

const loading = ref(false);
const activeTab = ref('participate');
const listData = ref<CommunityVote[]>([]);
const showVotingModal = ref(false);
const currentVote = ref<CommunityVote | null>(null);

const pagination = reactive({
  pageNo: 1,
  pageSize: 10,
  total: 0
});

const previewModalRef = ref<{ show: (id: number) => void } | null>(null);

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
    const detail = await fetchVoteDetail(item.id);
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
  color: #999;
  font-size: 14px;
}

.pagination-wrapper {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}
</style>
