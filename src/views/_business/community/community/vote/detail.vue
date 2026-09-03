<script setup lang="ts">
import { getLocale } from '@/utils/format';
/**
 * 投票详情页面
 * @author chenweihua
 */
import { ref, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { fetchVoteDetail} from '@/service/api/community';
import type { CommunityVote, CommunityVoteItem } from '@/service/api/community/types';

defineOptions({ name: 'CommunityVoteDetail' });

const route = useRoute();
const router = useRouter();

const loading = ref(false);
const submitting = ref(false);
const vote = ref<CommunityVote>({
  id: '',
  title: '',
  state: 'draft',
  createUser: '',
  voteCount: 0
});
const selectedItems = ref<Array<string | number>>([]);

const voteId = computed(() => route.params.id as string);

const isExpired = computed(() => {
  if (!vote.value.endTime) return false;
  return new Date(vote.value.endTime) < new Date();
});

const isNotStarted = computed(() => {
  if (!vote.value.startTime) return false;
  return new Date(vote.value.startTime) > new Date();
});

const canVote = computed(() => {
  return (
    vote.value.state === 'published' &&
    !isExpired.value &&
    !isNotStarted.value &&
    !vote.value.hasVoted
  );
});

async function loadDetail() {
  loading.value = true;
  try {
    vote.value = await fetchVoteDetail(voteId.value);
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
    <n-spin :show="loading">
      <!-- 返回按钮 -->
      <div class="back-bar">
        <n-button text @click="goBack">
          <template #icon>
            <icon-park-outline-left />
          </template>
          返回列表
        </n-button>
      </div>

      <!-- 投票信息 -->
      <n-card class="vote-card">
        <template #header>
          <div class="vote-header">
            <h1 class="vote-title">{{ vote.title }}</h1>
            <n-tag :type="vote.state === 'published' ? 'success' : 'default'">
              {{ vote.state === 'published' ? '进行中' : '已结束' }}
            </n-tag>
          </div>
        </template>

        <div class="vote-desc" v-if="vote.explainText">
          <p>{{ vote.explainText }}</p>
        </div>

        <div class="vote-info">
          <n-space vertical>
            <n-space>
              <span class="label">发起人：</span>
              <span>{{ vote.createUserName || '匿名' }}</span>
            </n-space>
            <n-space>
              <span class="label">投票人数：</span>
              <span>{{ vote.voteCount || 0 }} 人</span>
            </n-space>
            <n-space>
              <span class="label">开始时间：</span>
              <span>{{ formatTime(vote.startTime) }}</span>
            </n-space>
            <n-space>
              <span class="label">结束时间：</span>
              <span>{{ formatTime(vote.endTime) || '无限制' }}</span>
            </n-space>
          </n-space>
        </div>

        <n-divider />

        <!-- 投票选项 -->
        <div class="vote-options">
          <template v-if="vote.hasVoted || isExpired">
            <!-- 查看结果模式 -->
            <div
              v-for="item in vote.items"
              :key="item.id"
              class="vote-option result"
            >
              <div class="option-header">
                <span class="option-name">{{ item.itemName }}</span>
                <span class="option-count">{{ item.voteCount || 0 }} 票</span>
              </div>
              <n-progress
                type="line"
                :percentage="getPercent(item)"
                :height="20"
                :show-indicator="true"
              />
              <p class="option-content" v-if="item.itemContent">
                {{ item.itemContent }}
              </p>
            </div>
          </template>

          <template v-else-if="canVote">
            <!-- 投票模式 -->
            <n-checkbox-group v-model:value="selectedItems">
              <div
                v-for="item in vote.items"
                :key="item.id"
                class="vote-option"
              >
                <n-checkbox :value="item.id" :label="item.itemName" />
                <p class="option-content" v-if="item.itemContent">
                  {{ item.itemContent }}
                </p>
              </div>
            </n-checkbox-group>

            <div class="vote-submit">
              <n-button
                type="primary"
                size="large"
                :loading="submitting"
                :disabled="selectedItems.length === 0"
                @click="handleSubmitVote"
              >
                确认投票
              </n-button>
            </div>
          </template>

          <template v-else>
            <n-result status="info" title="暂不可投票">
              <template #footer>
                <n-space justify="center">
                  <n-button @click="goBack">返回列表</n-button>
                </n-space>
              </template>
            </n-result>
          </template>
        </div>
      </n-card>
    </n-spin>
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
