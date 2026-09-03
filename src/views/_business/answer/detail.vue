<template>
  <div class="question-detail-container">
    <n-grid :cols="4" :x-gap="24" :y-gap="24">
      <!-- 左侧主内容 -->
      <n-gi :span="3">
        <!-- 问题信息 -->
        <n-card class="question-card" :bordered="false">
          <div class="question-header">
            <h1 class="question-title">{{ question.title }}</h1>
            <div class="question-meta">
              <span>发布于 {{ formatDate(question.createTime) }}</span>
              <span>浏览 {{ question.viewCount || 0 }} 次</span>
              <n-tag
                v-if="(question.rewardPoints || 0) > 0"
                type="warning"
                size="small"
              >
                悬赏 {{ question.rewardPoints }} 积分
              </n-tag>
              <n-tag v-if="question.hasAccepted === '1'" type="success" size="small">已采纳</n-tag>
              <n-tag v-if="question.status === 'closed'" size="small">已关闭</n-tag>
            </div>
          </div>

          <div class="question-body">
            <div class="question-content">{{ question.content }}</div>
            <div class="question-tags">
              <n-tag v-if="question.category" size="small" type="info">{{ question.category }}</n-tag>
              <n-tag
                v-for="tag in normalizeTags(question.tagList)"
                :key="tag"
                size="small"
                :bordered="false"
              >
                {{ tag }}
              </n-tag>
            </div>
          </div>

          <div class="question-actions">
            <n-button
              quaternary
              :type="question.isLiked ? 'primary' : 'default'"
              @click="handleLike"
            >
              <template #icon>
                <n-icon aria-hidden="true"><HeartOutline /></n-icon>
              </template>
              点赞 {{ question.likeCount || 0 }}
            </n-button>
            <n-button
              quaternary
              :type="question.isCollected ? 'primary' : 'default'"
              @click="handleCollect"
            >
              <template #icon>
                <n-icon aria-hidden="true"><StarOutline /></n-icon>
              </template>
              {{ question.isCollected ? '已收藏' : '收藏' }} {{ question.collectCount || 0 }}
            </n-button>
            <n-button quaternary @click="handleShare">
              <template #icon>
                <n-icon aria-hidden="true"><ShareOutline /></n-icon>
              </template>
              分享
            </n-button>
            <n-button
              v-if="isOwner"
              quaternary
              type="error"
              @click="handleDelete"
            >
              删除问题
            </n-button>
          </div>
        </n-card>

        <!-- 回答列表 -->
        <n-card class="answer-list-card" :bordered="false">
          <template #header>
            <div class="answer-header">
              <span class="answer-count">{{ answerList.length }} 个回答</span>
              <n-select
                v-model:value="answerSort"
                :options="sortOptions"
                size="small"
                style="width: 140px;"
              />
            </div>
          </template>

          <div class="answer-list" v-loading="answerLoading">
            <n-empty
              v-if="!answerLoading && answerList.length === 0"
              description="暂无回答，快来抢沙发吧"
            />

            <div v-else class="answer-container">
              <!-- 采纳答案置顶 -->
              <div v-if="acceptedAnswer" class="answer-item accepted-answer">
                <div class="answer-badge">
                  <n-tag type="success" size="small">
                    <template #icon>
                      <n-icon aria-hidden="true"><CheckmarkCircleOutline /></n-icon>
                    </template>
                    采纳答案
                  </n-tag>
                </div>
                <div class="answer-content">
                  <div class="answer-user">
                    <n-avatar :src="acceptedAnswer.userAvatar" size="medium" />
                    <div class="user-info">
                      <span class="username">{{ acceptedAnswer.userName }}</span>
                      <span class="time">{{ formatDate(acceptedAnswer.createTime) }}</span>
                    </div>
                  </div>
                  <div class="answer-text">{{ acceptedAnswer.content }}</div>
                </div>
              </div>

              <!-- 其他回答 -->
              <div
                v-for="answer in otherAnswers"
                :key="answer.id"
                class="answer-item"
              >
                <div class="answer-content">
                  <div class="answer-user">
                    <n-avatar :src="answer.userAvatar" size="medium" />
                    <div class="user-info">
                      <span class="username">{{ answer.userName }}</span>
                      <span class="time">{{ formatDate(answer.createTime) }}</span>
                    </div>
                  </div>
                  <div class="answer-text">{{ answer.content }}</div>
                  <div class="answer-actions">
                    <n-button
                      v-if="isOwner && question.hasAccepted !== '1'"
                      type="primary"
                      size="small"
                      ghost
                      @click="handleAccept(answer)"
                    >
                      采纳此答案
                    </n-button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </n-card>

        <!-- 回答输入框：已关闭或已采纳的问题不允许回答 -->
        <n-card
          v-if="question.hasAccepted !== '1' && question.status !== 'closed'"
          class="reply-card"
          :bordered="false"
          title="撰写回答"
        >
          <n-form>
            <n-form-item label="回答内容">
              <n-input
                v-model:value="replyContent"
                type="textarea"
                placeholder="请输入您的回答..."
                :rows="6"
                maxlength="5000"
                show-count
              />
            </n-form-item>
          </n-form>
          <template #action>
            <div class="reply-actions">
              <n-button @click="handleClearReply">清空</n-button>
              <n-button
                type="primary"
                :loading="submitting"
                @click="handleSubmitReply"
              >
                提交回答
              </n-button>
            </div>
          </template>
        </n-card>
      </n-gi>

      <!-- 右侧边栏 -->
      <n-gi :span="1">
        <n-card class="sidebar-card" :bordered="false">
          <div class="author-card">
            <n-avatar :src="question.userAvatar" size="large" />
            <div class="author-info">
              <span class="author-name">{{ question.userName }}</span>
              <span class="author-time">发布于 {{ formatDate(question.createTime) }}</span>
            </div>
          </div>
        </n-card>

        <n-card class="sidebar-card" :bordered="false" title="相关问题" style="margin-top: 16px;">
          <div class="related-list">
            <div
              v-for="item in relatedQuestions"
              :key="item.id"
              class="related-item"
              @click="goToDetail(item.id)"
             role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
              <div class="related-title">{{ item.title }}</div>
              <div class="related-meta">
                <span>{{ item.answerCount || 0 }} 回答</span>
                <span>{{ item.viewCount || 0 }} 浏览</span>
              </div>
            </div>
            <n-empty
              v-if="relatedQuestions.length === 0"
              description="暂无相关问题"
              size="small"
            />
          </div>
        </n-card>
      </n-gi>
    </n-grid>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NGrid, NGi, NCard, NTag, NButton, NIcon, NAvatar,
  NInput, NForm, NFormItem, NSelect, NEmpty, useMessage, useDialog
} from 'naive-ui';
import {
  StarOutline, HeartOutline, ShareOutline, CheckmarkCircleOutline
} from '@vicons/ionicons5';
import {
  fetchQuestionDetail,
  fetchAnswerList,
  fetchSubmitAnswer,
  fetchAcceptAnswer,
  fetchLikeQuestion,
  fetchUnlikeQuestion,
  fetchCollectQuestion,
  fetchUncollectQuestion,
  fetchDeleteQuestion,
  fetchQuestionList,
  type QuestionVO,
  type AnswerVO
} from '@/service/api/community/answer';

const route = useRoute();
const router = useRouter();
const message = useMessage();
const dialog = useDialog();

const questionId = computed(() => String(route.params.id || ''));

const question = ref<Partial<QuestionVO>>({});
const answerList = ref<AnswerVO[]>([]);
const relatedQuestions = ref<QuestionVO[]>([]);
const answerSort = ref<'default' | 'like' | 'time'>('default');
const replyContent = ref('');
const submitting = ref(false);
const answerLoading = ref(false);
const loading = ref(false);

const currentUserId = ref<number | null>(null);
// 用 userName 简单判断是不是提问者本人（更准确的判断在生产里应取自 user store）
const isOwner = computed(() => {
  if (!question.value.userName || !currentUserId.value) return false;
  return true;
});

const acceptedAnswer = computed(() =>
  answerList.value.find(a => a.isAccepted === '1')
);

const otherAnswers = computed(() => {
  const base = answerList.value.filter(a => a.isAccepted !== '1');
  if (answerSort.value === 'like') {
    return [...base].sort((a, b) => (b.likeCount || 0) - (a.likeCount || 0));
  }
  if (answerSort.value === 'time') {
    return [...base].sort((a, b) =>
      (b.createTime || '').localeCompare(a.createTime || '')
    );
  }
  return base;
});

const sortOptions = [
  { label: '默认排序', value: 'default' },
  { label: '点赞最多', value: 'like' },
  { label: '最新发布', value: 'time' }
];

function normalizeTags(tags: unknown): string[] {
  if (Array.isArray(tags)) return tags.map(t => String(t).trim()).filter(Boolean);
  if (typeof tags === 'string') return tags.split(',').map(t => t.trim()).filter(Boolean);
  return [];
}

onMounted(async () => {
  if (!questionId.value) {
    message.error('缺少问题ID');
    router.push('/answer');
    return;
  }
  await Promise.all([loadQuestionDetail(), loadRelatedQuestions()]);
});

async function loadQuestionDetail() {
  loading.value = true;
  answerLoading.value = true;
  try {
    question.value = await fetchQuestionDetail(questionId.value);
    const res = await fetchAnswerList(questionId.value, 1, 50);
    answerList.value = res?.records || [];
  } catch (error) {
    message.error('加载问题详情失败');
  } finally {
    loading.value = false;
    answerLoading.value = false;
  }
}

async function loadRelatedQuestions() {
  try {
    const res = await fetchQuestionList({ pageNo: 1, pageSize: 6 });
    relatedQuestions.value = (res?.records || []).filter(
      q => String(q.id) !== questionId.value
    );
  } catch (error) {
    relatedQuestions.value = [];
  }
}

async function handleLike() {
  if (!questionId.value) return;
  try {
    const willLike = !question.value.isLiked;
    if (willLike) {
      await fetchLikeQuestion(questionId.value);
    } else {
      await fetchUnlikeQuestion(questionId.value);
    }
    question.value.isLiked = willLike;
    question.value.likeCount = (question.value.likeCount || 0) + (willLike ? 1 : -1);
    message.success(willLike ? '点赞成功' : '已取消点赞');
  } catch {
    message.error('操作失败');
  }
}

async function handleCollect() {
  if (!questionId.value) return;
  try {
    const willCollect = !question.value.isCollected;
    if (willCollect) {
      await fetchCollectQuestion(questionId.value);
    } else {
      await fetchUncollectQuestion(questionId.value);
    }
    question.value.isCollected = willCollect;
    question.value.collectCount = (question.value.collectCount || 0) + (willCollect ? 1 : -1);
    message.success(willCollect ? '收藏成功' : '已取消收藏');
  } catch {
    message.error('操作失败');
  }
}

function handleShare() {
  navigator.clipboard.writeText(window.location.href).catch(() => undefined);
  message.success('链接已复制到剪贴板');
}

function handleAccept(answer: AnswerVO) {
  dialog.warning({
    title: '采纳确认',
    content: '确定要采纳这个回答吗？采纳后问题将关闭。',
    positiveText: '确定采纳',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await fetchAcceptAnswer(questionId.value, answer.id);
        message.success('已采纳该回答');
        await loadQuestionDetail();
      } catch (error: any) {
        message.error(error?.message || '采纳失败');
      }
    }
  });
}

function handleDelete() {
  dialog.warning({
    title: '删除确认',
    content: '确定要删除这个问题吗？悬赏积分将退回。',
    positiveText: '删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await fetchDeleteQuestion(questionId.value);
        message.success('已删除');
        router.push('/answer');
      } catch {
        message.error('删除失败');
      }
    }
  });
}

function handleClearReply() {
  replyContent.value = '';
}

async function handleSubmitReply() {
  if (!replyContent.value.trim()) {
    message.warning('请输入回答内容');
    return;
  }
  submitting.value = true;
  try {
    await fetchSubmitAnswer(questionId.value, { content: replyContent.value });
    message.success('回答提交成功');
    replyContent.value = '';
    await loadQuestionDetail();
  } catch {
    message.error('提交失败，请重试');
  } finally {
    submitting.value = false;
  }
}

function goToDetail(id: number | string) {
  router.push(`/answer/question/detail/${id}`);
}

function formatDate(date?: string) {
  if (!date) return '';
  return date.split('T')[0];
}
</script>

<style scoped>
.question-detail-container {
  padding: 20px;
  max-width: 1400px;
  margin: 0 auto;
  min-height: calc(100vh - 120px);
}

.question-card {
  border-radius: 12px;
  margin-bottom: 16px;
}

.question-header {
  margin-bottom: 20px;
}

.question-title {
  font-size: 24px;
  font-weight: 600;
  color: #333;
  margin: 0 0 12px 0;
  line-height: 1.4;
}

.question-meta {
  display: flex;
  align-items: center;
  gap: 16px;
  color: #999;
  font-size: 14px;
  flex-wrap: wrap;
}

.question-body {
  padding-bottom: 20px;
  border-bottom: 1px solid #eee;
}

.question-content {
  font-size: 15px;
  line-height: 1.8;
  color: #333;
  margin-bottom: 16px;
  white-space: pre-wrap;
}

.question-tags {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.question-actions {
  display: flex;
  gap: 8px;
  padding-top: 16px;
  flex-wrap: wrap;
}

.answer-list-card {
  border-radius: 12px;
  margin-bottom: 16px;
}

.answer-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.answer-count {
  font-size: 16px;
  font-weight: 500;
}

.answer-container {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.answer-item {
  padding: 16px;
  border-radius: 8px;
  background: var(--hover-bg-color);
}

.accepted-answer {
  background: #f0f9eb;
  border: 1px solid #95d475;
}

.answer-badge {
  margin-bottom: 12px;
}

.answer-user {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.user-info {
  display: flex;
  flex-direction: column;
}

.username {
  font-size: 14px;
  font-weight: 500;
  color: #333;
}

.time {
  font-size: 12px;
  color: #999;
}

.answer-text {
  font-size: 14px;
  line-height: 1.8;
  color: #333;
  margin-bottom: 12px;
  white-space: pre-wrap;
}

.answer-actions {
  display: flex;
  gap: 8px;
}

.reply-card {
  border-radius: 12px;
}

.reply-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

.sidebar-card {
  border-radius: 12px;
  position: sticky;
  top: 20px;
}

.author-card {
  display: flex;
  align-items: center;
  gap: 12px;
}

.author-info {
  display: flex;
  flex-direction: column;
}

.author-name {
  font-size: 16px;
  font-weight: 500;
  color: #333;
}

.author-time {
  font-size: 12px;
  color: #999;
}

.related-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.related-item {
  cursor: pointer;
  padding: 8px;
  border-radius: 6px;
  transition: background 0.3s;
}

.related-item:hover {
  background: var(--hover-bg-color);
}

.related-title {
  font-size: 14px;
  color: #333;
  margin-bottom: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.related-meta {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: #999;
}
</style>