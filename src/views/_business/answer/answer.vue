<template>
  <div class="my-answer-container">
    <n-card class="header-card" :bordered="false">
      <div class="page-header">
        <div class="header-left">
          <h1 class="page-title">我的回答</h1>
          <span class="answer-count">共 {{ totalCount }} 个回答</span>
        </div>
        <n-button type="primary" @click="goToSquare">
          <template #icon>
            <n-icon aria-hidden="true"><AddOutline /></n-icon>
          </template>
          去问答广场
        </n-button>
      </div>

      <div class="filter-bar">
        <n-radio-group v-model:value="statusFilter" @update:value="handleStatusChange">
          <n-radio-button value="all">全部</n-radio-button>
          <n-radio-button value="accepted">已采纳</n-radio-button>
          <n-radio-button value="pending">待采纳</n-radio-button>
        </n-radio-group>
      </div>
    </n-card>

    <div class="answer-list" v-loading="loading">
      <n-empty v-if="!loading && answerList.length === 0" description="暂无回答记录" />

      <div v-else class="list-container">
        <n-card
          v-for="item in answerList"
          :key="`${item.questionId}-${item.id}`"
          class="answer-card"
          hoverable
          @click="goToDetail(item.questionId)"
        >
          <div class="answer-content">
            <div class="answer-header">
              <n-avatar :src="item.userAvatar" size="medium" />
              <div class="user-info">
                <span class="username">{{ item.userName }}</span>
                <span class="time">{{ formatDate(item.createTime) }}</span>
              </div>
              <n-tag :type="item.isAccepted === '1' ? 'success' : 'warning'" size="small">
                {{ item.isAccepted === '1' ? '已采纳' : '待采纳' }}
              </n-tag>
            </div>

            <div class="question-info">
              <span class="question-label">问题：</span>
              <span class="question-title">{{ item.questionTitle }}</span>
            </div>

            <div class="answer-text">
              {{ truncateText(item.content) }}
            </div>

            <div class="answer-stats">
              <span class="stat-item">
                <n-icon aria-hidden="true"><HeartOutline /></n-icon>
                {{ item.likeCount || 0 }} 点赞
              </span>
              <span class="stat-item">
                <n-icon aria-hidden="true"><TimeOutline /></n-icon>
                {{ item.createTime }}
              </span>
            </div>
          </div>
        </n-card>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import {
  NCard, NButton, NIcon, NAvatar, NTag, NRadioGroup, NRadioButton,
  NEmpty, useMessage
} from 'naive-ui';
import { AddOutline, HeartOutline, TimeOutline } from '@vicons/ionicons5';
import {
  fetchMyQuestions,
  fetchAnswerList,
  type QuestionVO,
  type AnswerVO
} from '@/service/api/community/answer';

interface MyAnswer extends AnswerVO {
  questionTitle?: string;
  questionReward?: number;
}

const router = useRouter();
const message = useMessage();

const loading = ref(false);
const totalCount = ref(0);
const statusFilter = ref<'all' | 'accepted' | 'pending'>('all');

const answerList = ref<MyAnswer[]>([]);

onMounted(() => {
  loadMyAnswers();
});

async function loadMyAnswers() {
  loading.value = true;
  try {
    // 我提的问题（这个页面叫"我的回答"，这里展示我提的问题下的回答数据）
    const qRes = await fetchMyQuestions({ pageNo: 1, pageSize: 50 });
    const questions: QuestionVO[] = qRes?.records || [];

    const results: MyAnswer[] = [];
    for (const q of questions) {
      try {
        const aRes = await fetchAnswerList(q.id!, 1, 50);
        const answers: AnswerVO[] = aRes?.records || [];
        for (const a of answers) {
          results.push({
            ...a,
            questionTitle: q.title,
            questionReward: q.rewardPoints
          });
        }
      } catch {
        // 跳过单个问题拉取失败
      }
    }

    // 按状态筛选
    let filtered = results;
    if (statusFilter.value === 'accepted') {
      filtered = filtered.filter(a => a.isAccepted === '1');
    } else if (statusFilter.value === 'pending') {
      filtered = filtered.filter(a => a.isAccepted !== '1');
    }

    // 按时间倒序
    filtered.sort((a, b) => (b.createTime || '').localeCompare(a.createTime || ''));

    answerList.value = filtered;
    totalCount.value = filtered.length;
  } catch (error) {
    message.error('加载我的回答失败');
    answerList.value = [];
    totalCount.value = 0;
  } finally {
    loading.value = false;
  }
}

function handleStatusChange() {
  loadMyAnswers();
}

function goToSquare() {
  router.push('/answer');
}

function goToDetail(questionId: number | string) {
  router.push(`/answer/question/detail/${questionId}`);
}

function truncateText(text?: string, maxLength = 150) {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength) + '...';
}

function formatDate(date?: string) {
  if (!date) return '';
  return date.split('T')[0];
}
</script>

<style scoped>
.my-answer-container {
  padding: 20px;
  max-width: 1200px;
  margin: 0 auto;
  min-height: calc(100vh - 120px);
}

.header-card {
  border-radius: 12px;
  margin-bottom: 20px;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.header-left {
  display: flex;
  align-items: baseline;
  gap: 12px;
}

.page-title {
  font-size: 24px;
  font-weight: 600;
  color: #333;
  margin: 0;
}

.answer-count {
  font-size: 14px;
  color: #999;
}

.filter-bar {
  padding-top: 16px;
  border-top: 1px solid #eee;
}

.answer-list {
  min-height: 400px;
}

.list-container {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.answer-card {
  border-radius: 12px;
  cursor: pointer;
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
}

.answer-card:hover {
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
}

.answer-content {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.answer-header {
  display: flex;
  align-items: center;
  gap: 12px;
}

.user-info {
  flex: 1;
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

.question-info {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 12px;
  background: var(--surface-bg-color);
  border-radius: 8px;
}

.question-label {
  font-size: 14px;
  color: #999;
  flex-shrink: 0;
}

.question-title {
  font-size: 14px;
  font-weight: 500;
  color: #333;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.answer-text {
  font-size: 14px;
  color: #666;
  line-height: 1.6;
}

.answer-stats {
  display: flex;
  gap: 20px;
  font-size: 13px;
  color: #999;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 4px;
}
</style>