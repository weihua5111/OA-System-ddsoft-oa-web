<script setup lang="ts">
/**
 * 问答详情页面
 * @author chenweihua
 */
import { ref, reactive, onMounted, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  fetchQuestionDetail,
  fetchQuestionAnswer,
  fetchQuestionAcceptAnswer,
  fetchQuestionLike
} from '@/service/api/community';
import type { CommunityQuestion, CommunityAnswer } from '@/service/api/community/types';
import { useAuthStore } from '@/store/modules/auth';
import { getLocale } from '@/utils/format';

defineOptions({ name: 'CommunityQuestionDetail' });

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();

const loading = ref(false);
const submitting = ref(false);
const question = ref<CommunityQuestion & { answers: CommunityAnswer[] }>({
  id: '',
  userId: '',
  comment: '',
  title: '',
  answers: []
});
const answerContent = ref('');

const questionId = computed(() => route.params.id as string);

const isAuthor = computed(() => {
  return authStore.userInfo.user?.userId?.toString() === question.value.userId;
});

const currentUserId = computed(() => authStore.userInfo.user?.userId?.toString());

async function loadDetail() {
  loading.value = true;
  try {
    const res = await fetchQuestionDetail(questionId.value);
    question.value = res;
  } finally {
    loading.value = false;
  }
}

async function handleSubmitAnswer() {
  if (!answerContent.value.trim()) return;
  submitting.value = true;
  try {
    await fetchQuestionAnswer(questionId.value, {
      questionId: questionId.value,
      content: answerContent.value
    });
    window.$message.success('回答提交成功');
    answerContent.value = '';
    await loadDetail();
  } finally {
    submitting.value = false;
  }
}

async function handleAcceptAnswer(answerId: string | number) {
  try {
    await fetchQuestionAcceptAnswer(questionId.value, answerId);
    window.$message.success('已采纳该答案');
    await loadDetail();
  } catch {
    window.$message.error('采纳失败');
  }
}

async function handleLikeQuestion() {
  try {
    await fetchQuestionLike(questionId.value);
    await loadDetail();
    window.$message.success('点赞成功');
  } catch {
    window.$message.error('点赞失败');
  }
}

function goBack() {
  router.back();
}

function formatTime(time?: string) {
  if (!time) return '';
  const date = new Date(time);
  return date.toLocaleString(getLocale());
}

onMounted(() => {
  loadDetail();
});
</script>

<template>
  <div class="question-detail">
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

      <!-- 问题内容 -->
      <n-card class="question-card">
        <div class="question-header">
          <h1 class="question-title">
            <n-tag v-if="question.topFlag === '1'" type="warning">置顶</n-tag>
            <n-tag v-if="question.eliteFlag === '1'" type="success">精华</n-tag>
            {{ question.title }}
          </h1>
          <div class="question-meta">
            <n-avatar
              v-if="question.userPhoto"
              :src="question.userPhoto"
              :size="32"
              round
            />
            <n-avatar v-else :size="32" round>
              <icon-park-outline-user />
            </n-avatar>
            <span class="author">{{ question.userName }}</span>
            <span class="time">发布于 {{ formatTime(question.createTime) }}</span>
            <n-tag v-if="question.tag" size="small">{{ question.tag }}</n-tag>
          </div>
        </div>
        <n-divider />
        <div class="question-body">
          <div v-html="question.comment"></div>
        </div>
        <div class="question-actions">
          <n-space>
            <n-button size="small" @click="handleLikeQuestion">
              <template #icon>
                <icon-park-outline-like />
              </template>
              点赞 {{ question.likeCount || 0 }}
            </n-button>
            <n-button size="small" @click="goBack">
              <template #icon>
                <icon-park-outline-comment />
              </template>
              回复
            </n-button>
          </n-space>
        </div>
      </n-card>

      <!-- 回答列表 -->
      <n-card class="answers-card">
        <template #header>
          <div class="answers-header">
            <span>{{ question.answers?.length || 0 }} 个回答</span>
          </div>
        </template>
        <div v-if="!question.answers?.length" class="empty-answers">
          <icon-park-outline-comment-dots class="empty-icon" />
          <p>暂无回答，来发表你的见解吧</p>
        </div>
        <div v-else class="answer-list">
          <div
            v-for="answer in question.answers"
            :key="answer.id"
            class="answer-item"
          >
            <div class="answer-header">
              <n-avatar
                v-if="answer.userPhoto"
                :src="answer.userPhoto"
                :size="32"
                round
              />
              <n-avatar v-else :size="32" round>
                <icon-park-outline-user />
              </n-avatar>
              <div class="answer-info">
                <span class="author">{{ answer.userName }}</span>
                <span class="time">{{ formatTime(answer.createTime) }}</span>
              </div>
              <div class="answer-badges">
                <n-tag v-if="answer.accepted" type="success" size="small">
                  <template #icon>
                    <icon-park-outline-check-circle />
                  </template>
                  已采纳
                </n-tag>
                <n-tag v-if="answer.topFlag === '1'" type="warning" size="small">置顶</n-tag>
              </div>
            </div>
            <div class="answer-body">
              <div v-html="answer.comment"></div>
            </div>
            <div class="answer-actions">
              <n-space>
                <n-button size="tiny" @click="handleLikeQuestion">
                  <icon-park-outline-like />
                  {{ answer.likeCount || 0 }}
                </n-button>
                <n-button
                  v-if="isAuthor && !answer.accepted"
                  size="tiny"
                  type="success"
                  @click="handleAcceptAnswer(answer.id)"
                >
                  采纳答案
                </n-button>
              </n-space>
            </div>
          </div>
        </div>
      </n-card>

      <!-- 回答输入框 -->
      <n-card class="answer-form-card">
        <template #header>
          <span>发表回答</span>
        </template>
        <n-input
          v-model:value="answerContent"
          type="textarea"
          placeholder="请输入你的回答..."
          :rows="4"
        />
        <template #footer>
          <div class="form-footer">
            <n-button
              type="primary"
              :loading="submitting"
              :disabled="!answerContent.trim()"
              @click="handleSubmitAnswer"
            >
              提交回答
            </n-button>
          </div>
        </template>
      </n-card>
    </n-spin>
  </div>
</template>

<style scoped>
.question-detail {
  padding: 16px;
  max-width: 900px;
  margin: 0 auto;
}

.back-bar {
  margin-bottom: 16px;
}

.question-card,
.answers-card,
.answer-form-card {
  margin-bottom: 16px;
}

.question-header {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.question-title {
  font-size: 22px;
  font-weight: 600;
  margin: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.question-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  color: var(--n-text-color-3);
}

.question-body {
  font-size: 15px;
  line-height: 1.8;
  color: var(--n-text-color);
}

.question-actions {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--n-border-color);
}

.answers-header {
  font-weight: 500;
}

.empty-answers {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 40px 20px;
  color: var(--n-text-color-3);
}

.empty-icon {
  font-size: 48px;
  margin-bottom: 12px;
}

.answer-list {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.answer-item {
  padding: 16px;
  background: var(--n-color);
  border-radius: 8px;
}

.answer-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.answer-info {
  display: flex;
  flex-direction: column;
}

.answer-info .author {
  font-weight: 500;
  font-size: 14px;
}

.answer-info .time {
  font-size: 12px;
  color: var(--n-text-color-3);
}

.answer-badges {
  margin-left: auto;
  display: flex;
  gap: 8px;
}

.answer-body {
  font-size: 14px;
  line-height: 1.7;
  color: var(--n-text-color);
  margin-bottom: 12px;
}

.answer-actions {
  display: flex;
  justify-content: flex-end;
}

.form-footer {
  display: flex;
  justify-content: flex-end;
}
</style>
