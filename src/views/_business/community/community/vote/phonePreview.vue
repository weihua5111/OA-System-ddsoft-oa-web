<script setup lang="ts">
/**
 * 手机端投票预览组件
 * @author chenweihua
 */
import { computed, ref, watch } from 'vue';
import type { FlatResponseData } from '@sa/axios';
import { fetchVoteDetail } from '@/service/api/community';
import type { CommunityVote, CommunityVoteItem } from '@/service/api/community/types';
import { getLocale } from '@/utils/format';

const props = defineProps<{
  /** 投票ID */
  voteId: string | number;
  /** 是否显示 */
  visible: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'close'): void;
}>();

defineOptions({ name: 'CommunityVotePhonePreview' });

// vote service mock 分支返回裸数据，就绪分支返回 flat 响应，统一解包
function unwrapVoteDetail(res: CommunityVote | FlatResponseData<unknown, CommunityVote>): CommunityVote {
  if (res !== null && typeof res === 'object' && 'data' in res && 'error' in res) {
    if (res.error) throw res.error;
    return res.data as CommunityVote;
  }
  return res;
}

const loading = ref(false);
const vote = ref<CommunityVote | null>(null);

const isExpired = computed(() => {
  if (!vote.value?.endTime) return false;
  return new Date(vote.value.endTime) < new Date();
});

const isNotStarted = computed(() => {
  if (!vote.value?.startTime) return false;
  return new Date(vote.value.startTime) > new Date();
});

const totalVotes = computed(() => {
  return vote.value?.items?.reduce((sum, item) => sum + (item.voteCount || 0), 0) || 0;
});

function getPercent(item: CommunityVoteItem) {
  if (totalVotes.value === 0) return 0;
  return Math.round(((item.voteCount || 0) / totalVotes.value) * 100);
}

function formatTime(time?: string) {
  if (!time) return '';
  return new Date(time).toLocaleString(getLocale());
}

function close() {
  emit('update:visible', false);
  emit('close');
}

async function loadData() {
  if (!props.visible) return;
  loading.value = true;
  try {
    vote.value = unwrapVoteDetail(await fetchVoteDetail(props.voteId));
  } finally {
    loading.value = false;
  }
}

function getStatusTag(state: string | number) {
  const stateMap: Record<string, { type: string; text: string }> = {
    0: { type: 'default', text: '草稿' },
    1: { type: 'success', text: '进行中' },
    2: { type: 'success', text: '进行中' },
    3: { type: 'warning', text: '已结束' }
  };
  return stateMap[String(state)] || { type: 'default', text: '未知' };
}
watch(
  () => props.visible,
  val => {
    if (val) {
      loadData();
    }
  },
  { immediate: true }
);
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    class="phone-preview-modal"
    :style="{ width: '375px', padding: '0' }"
    :mask-closable="true"
    @update:show="emit('update:visible', $event)"
    @close="close"
  >
    <template #header>
      <div class="modal-header">
        <span>手机预览</span>
        <NTag :type="getStatusTag(vote?.state || 0).type as any" size="small">
          {{ getStatusTag(vote?.state || 0).text }}
        </NTag>
      </div>
    </template>

    <NSpin :show="loading">
      <!-- 手机端容器 -->
      <div class="phone-container">
        <!-- 背景图 -->
        <div
          v-if="vote?.backgroundPhoto"
          class="phone-cover"
          :style="{ backgroundImage: `url(${vote.backgroundPhoto})` }"
        />
        <div v-else class="phone-cover phone-cover-default" />

        <!-- 投票信息 -->
        <div class="phone-content">
          <h1 class="phone-title">{{ vote?.title }}</h1>

          <div class="phone-meta">
            <span class="meta-item">
              <icon-park-outline-user />
              {{ vote?.createUserName || '匿名' }}
            </span>
            <span class="meta-item">
              <icon-park-outline-people />
              {{ totalVotes }} 人参与
            </span>
          </div>

          <div v-if="vote?.explainText" class="phone-desc">
            <p>{{ vote.explainText }}</p>
          </div>

          <NDivider />

          <!-- 投票选项 -->
          <div class="phone-options">
            <div v-for="(item, index) in vote?.items" :key="item.id" class="phone-option">
              <div class="option-header">
                <span class="option-index">{{ index + 1 }}</span>
                <span class="option-name">{{ item.itemName }}</span>
              </div>
              <NProgress
                type="line"
                :percentage="getPercent(item)"
                :height="12"
                :show-indicator="false"
                rail-color="rgba(255,255,255,0.3)"
                fill-color="#ffffff"
              />
              <div class="option-footer">
                <span class="option-count">{{ item.voteCount || 0 }} 票</span>
                <span class="option-percent">{{ getPercent(item) }}%</span>
              </div>
              <p v-if="item.itemContent" class="option-content">
                {{ item.itemContent }}
              </p>
            </div>
          </div>

          <!-- 底部信息 -->
          <div class="phone-footer">
            <span v-if="isExpired">投票已结束</span>
            <span v-else-if="isNotStarted">投票未开始</span>
            <span v-else>{{ formatTime(vote?.startTime) }} - {{ formatTime(vote?.endTime) || '无限制' }}</span>
          </div>
        </div>
      </div>
    </NSpin>
  </NModal>
</template>

<style scoped>
.phone-preview-modal :deep(.n-card-header) {
  padding: 12px 16px;
  border-bottom: 1px solid var(--n-border-color);
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.phone-container {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 0 0 8px 8px;
  overflow: hidden;
  min-height: 500px;
  color: white;
}

.phone-cover {
  height: 180px;
  background-size: cover;
  background-position: center;
}

.phone-cover-default {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

.phone-content {
  padding: 16px;
}

.phone-title {
  font-size: 18px;
  font-weight: 700;
  margin: 0 0 12px;
  line-height: 1.4;
}

.phone-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 12px;
  opacity: 0.9;
  margin-bottom: 12px;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 4px;
}

.phone-desc {
  font-size: 13px;
  opacity: 0.9;
  line-height: 1.5;
  margin-bottom: 12px;
}

.phone-desc p {
  margin: 0;
}

.phone-options {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.phone-option {
  padding: 12px;
  background: rgba(255, 255, 255, 0.15);
  border-radius: 8px;
  backdrop-filter: blur(10px);
}

.option-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.option-index {
  width: 18px;
  height: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgb(var(--container-bg-color));
  color: #667eea;
  border-radius: 50%;
  font-size: 10px;
  font-weight: 700;
}

.option-name {
  flex: 1;
  font-size: 14px;
  font-weight: 500;
}

.option-footer {
  display: flex;
  justify-content: space-between;
  margin-top: 6px;
  font-size: 11px;
  opacity: 0.8;
}

.option-content {
  font-size: 12px;
  opacity: 0.8;
  margin: 6px 0 0;
  line-height: 1.4;
}

.phone-footer {
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid rgba(255, 255, 255, 0.2);
  font-size: 12px;
  opacity: 0.8;
  text-align: center;
}
</style>
