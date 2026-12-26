<script setup lang="ts">
/**
 * 投票详情页面
 * @author chenweihua
 */
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { FlatResponseData } from '@sa/axios';
import { fetchVoteDetail } from '@/service/api/community';
import type { CommunityVote, CommunityVoteItem } from '@/service/api/community/types';
import { request } from '@/service/request';
import { getLocale } from '@/utils/format';

// 20261226 p04：service 层未导出 fetchVoteSubmit（见分区汇报），按 /community/vote/submit
// 约定在视图内补类型化适配。
async function fetchVoteSubmit(data: { voteId: string | number; voteListIds: Array<string | number> }) {
  const { error } = await request({ url: '/community/vote/submit', method: 'post', data });
  if (error) throw error;
}

// vote service 在 VOTE_BACKEND_READY=false 时返回 mock 裸数据，开启后返回 flat 响应
function unwrapVoteDetail(res: CommunityVote | FlatResponseData<unknown, CommunityVote>): CommunityVote {
  if (res !== null && typeof res === 'object' && 'data' in res && 'error' in res) {
    if (res.error) throw res.error;
    return res.data as CommunityVote;
  }
  return res;
}

defineOptions({ name: 'CommunityVoteDetail' });

const route = useRoute();
const router = useRouter();

const loading = ref(false);
const submitting = ref(false);
const vote = ref<CommunityVote>({
  id: '',
  title: '',
  // VoteStatus：1未发布 2已发布 3已开始 4已结束；初始按未发布占位（与原 'draft' 兜底展示一致）
  state: 1,
  createUser: '',
  voteCount: 0
});
const selectedItems = ref<Array<string | number>>([]);

const voteId = computed(() => route.params.id as string);

// 2/3 视为进行中（原视图字符串 'published' 语义），其余状态按已结束/不可投展示
const isPublished = computed(() => vote.value.state === 2 || vote.value.state === 3);

const isExpired = computed(() => {
  if (!vote.value.endTime) return false;
  return new Date(vote.value.endTime) < new Date();
});

const isNotStarted = computed(() => {
  if (!vote.value.startTime) return false;
  return new Date(vote.value.startTime) > new Date();
});

const canVote = computed(() => {
  return isPublished.value && !isExpired.value && !isNotStarted.value && !vote.value.hasVoted;
});

async function loadDetail() {
  loading.value = true;
  try {
    vote.value = unwrapVoteDetail(await fetchVoteDetail(voteId.value));
  } finally {
    loading.value = false;
  }
}

async function handleSubmitVote() {
  if (selectedItems.value.length === 0) {
    window.$message.warning('请选择至少一个选项');
    return;
  }
  submitting.value = true;
  try {
    await fetchVoteSubmit({
      voteId: voteId.value,
      voteListIds: selectedItems.value
    });
    window.$message.success('投票成功');
    await loadDetail();
  } catch {
    window.$message.error('投票失败，请重试');
  } finally {
    submitting.value = false;
  }
}

function goBack() {
  router.back();
}

function getPercent(item: CommunityVoteItem) {
  if (!vote.value.voteCount || vote.value.voteCount === 0) return 0;
  return Math.round((item.voteCount / vote.value.voteCount) * 100);
}

function formatTime(time?: string) {
  if (!time) return '';
  return new Date(time).toLocaleString(getLocale());
}

onMounted(() => {
  loadDetail();
});
</script>

<template>
  <div class="vote-detail">
    <NSpin :show="loading">
      <!-- 返回按钮 -->
      <div class="back-bar">
        <NButton text @click="goBack">
          <template #icon>
            <icon-park-outline-left />
          </template>
          返回列表
        </NButton>
      </div>

      <!-- 投票信息 -->
      <NCard class="vote-card">
        <template #header>
          <div class="vote-header">
            <h1 class="vote-title">{{ vote.title }}</h1>
            <NTag :type="isPublished ? 'success' : 'default'">
              {{ isPublished ? '进行中' : '已结束' }}
            </NTag>
          </div>
        </template>

        <div v-if="vote.explainText" class="vote-desc">
          <p>{{ vote.explainText }}</p>
        </div>

        <div class="vote-info">
          <NSpace vertical>
            <NSpace>
              <span class="label">发起人：</span>
              <span>{{ vote.createUserName || '匿名' }}</span>
            </NSpace>
            <NSpace>
              <span class="label">投票人数：</span>
              <span>{{ vote.voteCount || 0 }} 人</span>
            </NSpace>
            <NSpace>
              <span class="label">开始时间：</span>
              <span>{{ formatTime(vote.startTime) }}</span>
            </NSpace>
            <NSpace>
              <span class="label">结束时间：</span>
              <span>{{ formatTime(vote.endTime) || '无限制' }}</span>
            </NSpace>
          </NSpace>
        </div>

        <NDivider />

        <!-- 投票选项 -->
        <div class="vote-options">
          <template v-if="vote.hasVoted || isExpired">
            <!-- 查看结果模式 -->
            <div v-for="item in vote.items" :key="item.id" class="vote-option result">
              <div class="option-header">
                <span class="option-name">{{ item.itemName }}</span>
                <span class="option-count">{{ item.voteCount || 0 }} 票</span>
              </div>
              <NProgress type="line" :percentage="getPercent(item)" :height="20" :show-indicator="true" />
              <p v-if="item.itemContent" class="option-content">
                {{ item.itemContent }}
              </p>
            </div>
          </template>

          <template v-else-if="canVote">
            <!-- 投票模式 -->
            <NCheckboxGroup v-model:value="selectedItems">
              <div v-for="item in vote.items" :key="item.id" class="vote-option">
                <NCheckbox :value="item.id" :label="item.itemName" />
                <p v-if="item.itemContent" class="option-content">
                  {{ item.itemContent }}
                </p>
              </div>
            </NCheckboxGroup>

            <div class="vote-submit">
              <NButton
                type="primary"
                size="large"
                :loading="submitting"
                :disabled="selectedItems.length === 0"
                @click="handleSubmitVote"
              >
                确认投票
              </NButton>
            </div>
          </template>

          <template v-else>
            <NResult status="info" title="暂不可投票">
              <template #footer>
                <NSpace justify="center">
                  <NButton @click="goBack">返回列表</NButton>
                </NSpace>
              </template>
            </NResult>
          </template>
        </div>
      </NCard>
    </NSpin>
  </div>
</template>

<style scoped>
.vote-detail {
  padding: 16px;
  max-width: 700px;
  margin: 0 auto;
}

.back-bar {
  margin-bottom: 16px;
}

.vote-card {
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
}

.vote-info {
  font-size: 14px;
}

.vote-info .label {
  color: var(--n-text-color-3);
  min-width: 70px;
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

.vote-option:hover {
  border-color: var(--n-primary-color);
}

.vote-option.result {
  border: none;
  padding: 8px 0;
}

.option-header {
  display: flex;
  justify-content: space-between;
  margin-bottom: 8px;
}

.option-name {
  font-weight: 500;
}

.option-count {
  color: var(--n-text-color-3);
}

.option-content {
  font-size: 13px;
  color: var(--n-text-color-3);
  margin: 8px 0 0;
}

.vote-submit {
  display: flex;
  justify-content: center;
  margin-top: 16px;
}
</style>
