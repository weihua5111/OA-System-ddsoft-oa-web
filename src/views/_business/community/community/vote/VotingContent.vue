<script setup lang="ts">
/**
 * 投票内容组件 - 用户投票表单
 * @author chenweihua
 */
import { computed, onMounted, ref } from 'vue';
import { NButton, NDivider, NEmpty, NIcon, NProgress, useMessage } from 'naive-ui';
import type { FlatResponseData } from '@sa/axios';
import type { CommunityVote, CommunityVoteItem, CommunityVoteStatistics } from '@/service/api/community/types';
import { fetchVoteDetail } from '@/service/api/community';
import { request } from '@/service/request';

const props = defineProps<{
  voteId?: string | number;
  voteData?: CommunityVote;
}>();

const emit = defineEmits<{
  (e: 'success'): void;
  (e: 'close'): void;
}>();

// 20261226 p04：service 层未导出 fetchVoteSubmit / fetchVoteUserSummary（见分区汇报），
// 按 /community/vote/* 约定在视图内补类型化适配并解包 flat 响应。
async function fetchVoteSubmit(data: { voteId: string | number; voteListIds: Array<string | number> }) {
  const { error } = await request({ url: '/community/vote/submit', method: 'post', data });
  if (error) throw error;
}

async function fetchVoteUserSummary(id: string | number): Promise<CommunityVoteStatistics> {
  const { data, error } = await request<CommunityVoteStatistics>({
    url: `/community/vote/${id}/user-summary`,
    method: 'get'
  });
  if (error || !data) throw error ?? new Error('投票参与摘要加载失败');
  return data;
}

function unwrapVoteDetail(res: CommunityVote | FlatResponseData<unknown, CommunityVote>): CommunityVote {
  if (res !== null && typeof res === 'object' && 'data' in res && 'error' in res) {
    if (res.error) throw res.error;
    return res.data as CommunityVote;
  }
  return res;
}

defineOptions({ name: 'VotingContent' });

const message = useMessage();

const submitting = ref(false);
const selectedItems = ref<(string | number)[]>([]);
const showResult = ref(false);
const localVoteData = ref<CommunityVote | null>(null);

const isRadioType = computed(() => {
  const items = localVoteData.value?.items || props.voteData?.items || [];
  return items.every(item => item.choiceType === 'radio' || !item.choiceType);
});

const voteData = computed(() => localVoteData.value || props.voteData);

function isItemSelected(itemId: string | number) {
  return selectedItems.value.includes(itemId);
}

function handleSelectItem(item: CommunityVoteItem) {
  const itemId = item.id;
  if (isRadioType.value) {
    selectedItems.value = [itemId];
  } else {
    const index = selectedItems.value.indexOf(itemId);
    if (index > -1) {
      selectedItems.value.splice(index, 1);
    } else {
      selectedItems.value.push(itemId);
    }
  }
}

function getItemPercent(itemId: string | number) {
  const items = voteData.value?.items || [];
  const item = items.find(i => i.id === itemId);
  const totalVotes = items.reduce((sum, i) => sum + (i.voteCount || 0), 0);
  if (!item || totalVotes === 0) return 0;
  return Math.round(((item.voteCount || 0) / totalVotes) * 100);
}

async function handleSubmit() {
  if (selectedItems.value.length === 0) {
    message.warning('请至少选择一个选项');
    return;
  }

  if (!voteData.value?.id) {
    message.error('投票ID不存在');
    return;
  }

  submitting.value = true;
  try {
    await fetchVoteSubmit({
      voteId: voteData.value.id,
      voteListIds: selectedItems.value
    });
    showResult.value = true;
    message.success('投票成功');
    emit('success');

    // 重新加载数据获取最新结果
    await loadVoteData();
  } catch {
    message.error('投票失败');
  } finally {
    submitting.value = false;
  }
}

async function loadVoteData() {
  if (props.voteId) {
    try {
      const detail = await fetchVoteDetail(props.voteId);
      localVoteData.value = unwrapVoteDetail(detail);
    } catch {
      // ignore
    }
  }
}

async function checkUserVoted() {
  if (props.voteId) {
    try {
      const result = await fetchVoteUserSummary(props.voteId);
      if (result && result.itemStats) {
        selectedItems.value = result.itemStats.filter(item => item.voted).map(item => item.id);
        if (selectedItems.value.length > 0) {
          showResult.value = true;
        }
      }
    } catch {
      // ignore
    }
  }
}

onMounted(async () => {
  if (props.voteId) {
    await loadVoteData();
    await checkUserVoted();
  }
});
</script>

<template>
  <div class="voting-content">
    <!-- 投票头部信息 -->
    <div
      class="vote-header"
      :style="{
        backgroundImage: voteData?.backgroundPhoto ? `url(${voteData.backgroundPhoto})` : undefined
      }"
    >
      <div class="vote-title">{{ voteData?.title || '投票标题' }}</div>
      <div class="vote-desc">{{ voteData?.explainText || '暂无说明' }}</div>
      <div class="vote-info">
        <span>发起人：{{ voteData?.createUserName || '-' }}</span>
        <span class="divider">|</span>
        <span>参与人数：{{ voteData?.voteCount || 0 }}</span>
        <span class="divider">|</span>
        <span>{{ voteData?.startTime }} ~ {{ voteData?.endTime }}</span>
      </div>
    </div>

    <!-- 投票选项 -->
    <div class="vote-options">
      <NEmpty v-if="!voteData?.items || voteData.items.length === 0" description="暂无投票选项" />

      <div v-else>
        <div
          v-for="(item, index) in voteData.items"
          :key="item.id"
          class="vote-option-item"
          :class="{ selected: isItemSelected(item.id) }"
          role="button"
          tabindex="0"
          @click="handleSelectItem(item)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="option-selector">
            <NIcon v-if="isRadioType" :size="20" aria-hidden="true">
              <CircleOutline v-if="!isItemSelected(item.id)" />
              <CheckmarkCircle v-else />
            </NIcon>
            <NIcon v-else :size="20" aria-hidden="true">
              <SquareOutline v-if="!isItemSelected(item.id)" />
              <Checkbox v-else />
            </NIcon>
          </div>
          <div class="option-content">
            <div class="option-name">{{ item.itemName }}</div>
            <div v-if="item.itemContent" class="option-desc">{{ item.itemContent }}</div>
          </div>
        </div>
      </div>
    </div>

    <!-- 投票按钮 -->
    <div class="vote-actions">
      <NButton type="primary" size="large" block :loading="submitting" @click="handleSubmit">提交投票</NButton>
    </div>

    <!-- 结果展示 -->
    <div v-if="showResult" class="vote-result">
      <NDivider>投票结果</NDivider>
      <div v-for="(item, index) in voteData?.items" :key="item.id" class="result-item">
        <div class="result-header">
          <span>{{ item.itemName }}</span>
          <span>{{ getItemPercent(item.id) }}% ({{ item.voteCount || 0 }}票)</span>
        </div>
        <NProgress
          type="line"
          :percentage="getItemPercent(item.id)"
          :color="isItemSelected(item.id) ? '#18a058' : '#2080f0'"
          :show-indicator="false"
          :height="20"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.voting-content {
  padding: 16px;
}

.vote-header {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  background-size: cover;
  background-position: center;
  color: #fff;
  padding: 24px;
  border-radius: 12px;
  margin-bottom: 20px;
  min-height: 150px;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
}

.vote-title {
  font-size: 22px;
  font-weight: bold;
  margin-bottom: 8px;
}

.vote-desc {
  font-size: 14px;
  opacity: 0.9;
  margin-bottom: 12px;
}

.vote-info {
  font-size: 12px;
  opacity: 0.8;
}

.vote-info .divider {
  margin: 0 8px;
}

.vote-options {
  margin-bottom: 20px;
}

.vote-option-item {
  display: flex;
  align-items: flex-start;
  padding: 16px;
  border: 2px solid #e5e5e5;
  border-radius: 8px;
  margin-bottom: 12px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.vote-option-item:hover {
  border-color: #2080f0;
  background: #f0f9ff;
}

.vote-option-item.selected {
  border-color: #18a058;
  background: #f0fdf4;
}

.option-selector {
  margin-right: 12px;
  color: var(--text-3);
}

.vote-option-item.selected .option-selector {
  color: #18a058;
}

.option-content {
  flex: 1;
}

.option-name {
  font-size: 16px;
  font-weight: 500;
  margin-bottom: 4px;
}

.option-desc {
  font-size: 14px;
  color: var(--text-2);
}

.vote-actions {
  margin-top: 24px;
}

.vote-result {
  margin-top: 24px;
}

.result-item {
  margin-bottom: 16px;
}

.result-header {
  display: flex;
  justify-content: space-between;
  margin-bottom: 8px;
  font-size: 14px;
}
</style>
