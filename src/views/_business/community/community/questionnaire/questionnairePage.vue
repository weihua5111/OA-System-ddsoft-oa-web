/** * 问卷填写/参与页面 * FlowEngine 社区问卷模块 * 功能：用户参与问卷填写，包含题目展示、表单填写、答案提交 * @author
chenweihua */
<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NAlert, NButton, NCard, NInput, NProgress, NResult, NSpace, NSpin, NTag, useMessage } from 'naive-ui';
import { fetchQuestionnaireDetail, fetchQuestionnaireSubmit } from '@/service/api/community';
import type {
  CommunityQuestionnaire,
  CommunityQuestionnaireAnswerDTO,
  CommunityQuestionnaireQuestion
} from '@/service/api/community/types';
import { getLocale } from '@/utils/format';

import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
defineOptions({ name: 'CommunityQuestionnaireFillPage' });

const route = useRoute();
const router = useRouter();
const message = useMessage();

/** 问卷ID */
const questionnaireId = computed(() => route.params.id as string);

/** 加载状态 */
const loading = ref(false);
const submitting = ref(false);

/** 问卷数据 */
const questionnaire = ref<CommunityQuestionnaire>({
  id: '',
  title: '',
  description: '',
  state: 'draft',
  startTime: '',
  endTime: '',
  anonymous: false,
  participantCount: 0,
  submittedCount: 0,
  createUser: '',
  createTime: '',
  questions: []
});

/** 用户答案 */
const userAnswers = ref<Map<string | number, string | string[]>>(new Map());

/** 提交状态 */
const submitted = ref(false);

/** 开始时间 */
const startTime = ref<number>(Date.now());

/** 是否可以参与 */
const canParticipate = computed(() => {
  if (questionnaire.value.state !== 'published') return false;
  const now = Date.now();
  if (questionnaire.value.startTime && new Date(questionnaire.value.startTime).getTime() > now) return false;
  if (questionnaire.value.endTime && new Date(questionnaire.value.endTime).getTime() < now) return false;
  return true;
});

/** 参与提示 */
const participateMessage = computed(() => {
  if (questionnaire.value.state === 'draft') return '该问卷尚未发布';
  if (questionnaire.value.state === 'closed') return '该问卷已结束';
  const now = Date.now();
  if (questionnaire.value.startTime && new Date(questionnaire.value.startTime).getTime() > now) return '该问卷尚未开始';
  if (questionnaire.value.endTime && new Date(questionnaire.value.endTime).getTime() < now) return '该问卷已结束';
  return '';
});

/** 检查必填题是否都已填写 */
const canSubmit = computed(() => {
  if (!questionnaire.value.questions) return false;

  for (const question of questionnaire.value.questions) {
    if (question.required) {
      const answer = userAnswers.value.get(question.id);
      if (!answer || (Array.isArray(answer) && answer.length === 0) || answer === '') {
        return false;
      }
    }
  }
  return true;
});

/** 未填写提示 */
const missingAnswers = computed(() => {
  const missing: number[] = [];
  questionnaire.value.questions?.forEach((q, index) => {
    if (q.required) {
      const answer = userAnswers.value.get(q.id);
      if (!answer || (Array.isArray(answer) && answer.length === 0) || answer === '') {
        missing.push(index + 1);
      }
    }
  });
  return missing;
});

/** 加载问卷详情 */
async function loadDetail() {
  if (!questionnaireId.value) {
    message.warning('缺少问卷ID');
    return;
  }

  loading.value = true;
  try {
    const res = await fetchQuestionnaireDetail(questionnaireId.value);
    questionnaire.value = res.data || res;

    // 初始化答案
    if (questionnaire.value.questions) {
      questionnaire.value.questions.forEach(q => {
        if (q.questionType === 'checkbox') {
          userAnswers.value.set(q.id, []);
        } else {
          userAnswers.value.set(q.id, '');
        }
      });
    }
  } catch (error) {
    console.error('加载问卷详情失败:', error);
    message.error('加载问卷详情失败');
  } finally {
    loading.value = false;
  }
}

/** 设置单选题答案 */
function setRadioAnswer(questionId: string | number, value: string) {
  userAnswers.value.set(questionId, value);
}

/** 切换多选题选项 */
function toggleCheckboxOption(questionId: string | number, optionId: string | number) {
  const current = (userAnswers.value.get(questionId) as string[]) || [];
  const index = current.indexOf(String(optionId));

  if (index === -1) {
    current.push(String(optionId));
  } else {
    current.splice(index, 1);
  }

  userAnswers.value.set(questionId, [...current]);
}

/** 检查选项是否选中 */
function isOptionSelected(questionId: string | number, optionId: string | number): boolean {
  const answer = userAnswers.value.get(questionId);
  if (!answer) return false;
  if (Array.isArray(answer)) {
    return answer.includes(String(optionId));
  }
  return answer === String(optionId);
}

/** 设置文本答案 */
function setTextAnswer(questionId: string | number, value: string) {
  userAnswers.value.set(questionId, value);
}

/** 提交问卷 */
async function handleSubmit() {
  if (!canSubmit.value) {
    message.warning(`请完成第 ${missingAnswers.value.join('、')} 题`);
    return;
  }

  submitting.value = true;

  try {
    const answers: CommunityQuestionnaireAnswerDTO[] = [];

    questionnaire.value.questions?.forEach(q => {
      const answer = userAnswers.value.get(q.id);
      answers.push({
        questionId: q.id,
        answerContent: Array.isArray(answer) ? answer.join(',') : String(answer ?? '')
      });
    });

    await fetchQuestionnaireSubmit({
      questionnaireId: questionnaireId.value,
      answers
    });

    submitted.value = true;
    message.success('提交成功，感谢您的参与！');
  } catch (error: unknown) {
    console.error('提交失败:', error);
    const err = error as Error;
    message.error(err?.message || '提交失败，请重试');
  } finally {
    submitting.value = false;
  }
}

/** 返回详情页 */
function goToDetail() {
  router.push(`/community/questionnaire/detail/${questionnaireId.value}`);
}

/** 返回列表 */
function goBack() {
  router.push('/community/questionnaire');
}

/** 获取选项前缀 */
function getOptionPrefix(type: string, index: number) {
  if (type === 'radio') {
    return String.fromCharCode(65 + index); // A, B, C, D...
  }
  return String(index + 1);
}

/** 格式化时间 */
function formatTime(time?: string) {
  if (!time) return '无限制';
  return new Date(time).toLocaleString(getLocale());
}

onMounted(() => {
  loadDetail();
  startTime.value = Date.now();
});
</script>

<template>
  <div class="questionnaire-fill-page">
    <div class="fill-container">
      <!-- 提交成功 -->
      <NSpin :show="submitted">
        <NCard class="success-card">
          <NResult status="success" title="提交成功" description="感谢您的参与，您的答案已提交">
            <template #footer>
              <NSpace justify="center">
                <NButton @click="goToDetail">查看问卷详情</NButton>
                <NButton type="primary" @click="goBack">返回列表</NButton>
              </NSpace>
            </template>
          </NResult>
        </NCard>
      </NSpin>

      <!-- 问卷内容 -->
      <NSpin :show="loading">
        <div v-if="questionnaire.id">
          <!-- 不可以参与 -->
          <NCard v-if="!canParticipate" class="warning-card">
            <NResult status="warning" title="暂不可参与" :description="participateMessage">
              <template #footer>
                <NSpace justify="center">
                  <NButton @click="goToDetail">查看问卷详情</NButton>
                  <NButton @click="goBack">返回列表</NButton>
                </NSpace>
              </template>
            </NResult>
          </NCard>

          <!-- 可以参与 -->
          <div v-else class="questionnaire-content">
            <!-- 问卷头部 -->
            <div
              class="questionnaire-header"
              :style="{
                backgroundImage: 'url(https://picsum.photos/1200/300?random=' + questionnaire.id + ')'
              }"
            >
              <div class="header-overlay">
                <h1 class="questionnaire-title">{{ questionnaire.title }}</h1>
                <div class="questionnaire-meta">
                  <span class="meta-item">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <circle cx="12" cy="12" r="10"></circle>
                      <polyline points="12 6 12 12 16 14"></polyline>
                    </svg>
                    {{ formatTime(questionnaire.endTime) }} 截止
                  </span>
                  <span class="meta-item highlight">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                      <circle cx="9" cy="7" r="4"></circle>
                      <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                      <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
                    </svg>
                    {{ questionnaire.submittedCount || 0 }} 人已参与
                  </span>
                </div>
              </div>
            </div>

            <!-- 问卷说明 -->
            <div v-if="questionnaire.description" class="questionnaire-description">
              <div class="description-title">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="12" cy="12" r="10"></circle>
                  <line x1="12" y1="16" x2="12" y2="12"></line>
                  <line x1="12" y1="8" x2="12.01" y2="8"></line>
                </svg>
                问卷说明
              </div>
              <p>{{ questionnaire.description }}</p>
            </div>

            <!-- 题目列表 -->
            <div class="questions-section">
              <!-- 填写提示 -->
              <NAlert v-if="missingAnswers.length > 0" type="warning" class="fill-hint" :show-icon="false">
                请完成所有必填题目（第 {{ missingAnswers.join('、') }} 题为必填）
              </NAlert>

              <div
                v-for="(question, qIndex) in questionnaire.questions"
                :key="question.id"
                class="question-item"
                :class="{
                  answered:
                    (question.required && userAnswers.get(question.id)) ||
                    (!question.required && userAnswers.get(question.id))
                }"
              >
                <div class="question-header">
                  <span class="question-number">{{ qIndex + 1 }}</span>
                  <span class="question-content" v-html="sanitizeRichTextHtml(question.questionContent)"></span>
                  <span v-if="question.required" class="required-star">*</span>
                </div>

                <!-- 单选题 -->
                <div v-if="question.questionType === 'radio'" class="options-list">
                  <div
                    v-for="(option, oIndex) in question.options"
                    :key="option.id"
                    class="option-item radio"
                    :class="{ selected: isOptionSelected(question.id, option.id) }"
                    role="button"
                    tabindex="0"
                    @click="setRadioAnswer(question.id, String(option.id))"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    <span class="option-prefix radio">{{ getOptionPrefix('radio', oIndex) }}</span>
                    <span class="option-content" v-html="sanitizeRichTextHtml(option.optionContent)"></span>
                    <span v-if="isOptionSelected(question.id, option.id)" class="option-check">
                      <svg
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2"
                      >
                        <polyline points="20 6 9 17 4 12"></polyline>
                      </svg>
                    </span>
                  </div>
                </div>

                <!-- 多选题 -->
                <div v-else-if="question.questionType === 'checkbox'" class="options-list">
                  <div
                    v-for="(option, oIndex) in question.options"
                    :key="option.id"
                    class="option-item checkbox"
                    :class="{ selected: isOptionSelected(question.id, option.id) }"
                    role="button"
                    tabindex="0"
                    @click="toggleCheckboxOption(question.id, option.id)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    <span class="option-prefix checkbox">{{ getOptionPrefix('checkbox', oIndex) }}</span>
                    <span class="option-content" v-html="sanitizeRichTextHtml(option.optionContent)"></span>
                    <span v-if="isOptionSelected(question.id, option.id)" class="option-check">
                      <svg
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2"
                      >
                        <polyline points="20 6 9 17 4 12"></polyline>
                      </svg>
                    </span>
                  </div>
                </div>

                <!-- 问答题 -->
                <div v-else-if="question.questionType === 'textarea'" class="text-input">
                  <NInput
                    type="textarea"
                    :rows="4"
                    placeholder="请输入您的回答..."
                    :value="String(userAnswers.get(question.id) || '')"
                    @update:value="(val: string) => setTextAnswer(question.id, val)"
                  />
                </div>

                <!-- 填空题 -->
                <div v-else-if="question.questionType === 'input'" class="text-input">
                  <NInput
                    placeholder="请输入您的回答..."
                    :value="String(userAnswers.get(question.id) || '')"
                    @update:value="(val: string) => setTextAnswer(question.id, val)"
                  />
                </div>
              </div>
            </div>

            <!-- 提交按钮 -->
            <div class="submit-section">
              <NButton type="primary" size="large" :loading="submitting" :disabled="!canSubmit" @click="handleSubmit">
                <template #icon>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <line x1="22" y1="2" x2="11" y2="13"></line>
                    <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
                  </svg>
                </template>
                提交问卷
              </NButton>
              <p class="submit-hint">提交后将无法修改答案，请确认后再提交</p>
            </div>
          </div>
        </div>

        <!-- 加载中/不存在 -->
        <NCard v-else-if="!loading">
          <NResult status="info" title="问卷不存在" description="该问卷可能已被删除或您没有访问权限">
            <template #footer>
              <NButton @click="goBack">返回列表</NButton>
            </template>
          </NResult>
        </NCard>
      </NSpin>
    </div>
  </div>
</template>

<style scoped>
.questionnaire-fill-page {
  padding: 24px;
  min-height: 100vh;
  background: linear-gradient(135deg, #f5f7fa 0%, #e4e8ec 100%);
}

.fill-container {
  max-width: 800px;
  margin: 0 auto;
}

/* 成功卡片 */
.success-card {
  margin-bottom: 16px;
}

/* 警告卡片 */
.warning-card {
  margin-bottom: 16px;
}

/* 问卷内容 */
.questionnaire-content {
  animation: fadeIn 0.5s ease;
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* 问卷头部 */
.questionnaire-header {
  position: relative;
  height: 200px;
  background-size: cover;
  background-position: center;
  border-radius: 16px;
  overflow: hidden;
  margin-bottom: 20px;
}

.header-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(135deg, rgba(102, 126, 234, 0.95) 0%, rgba(118, 75, 162, 0.95) 100%);
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  color: white;
  padding: 24px;
}

.questionnaire-title {
  font-size: 28px;
  font-weight: 700;
  margin: 0 0 16px;
  text-align: center;
  text-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
}

.questionnaire-meta {
  display: flex;
  gap: 24px;
  font-size: 14px;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 6px;
  opacity: 0.9;
}

.meta-item.highlight {
  background: rgba(255, 255, 255, 0.2);
  padding: 6px 14px;
  border-radius: 20px;
}

/* 问卷说明 */
.questionnaire-description {
  padding: 20px 24px;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  margin-bottom: 20px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.description-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 12px;
  color: #667eea;
}

.questionnaire-description p {
  margin: 0;
  line-height: 1.8;
  color: var(--text-2);
  font-size: 15px;
}

/* 题目列表 */
.questions-section {
  background: rgb(var(--container-bg-color));
  border-radius: 16px;
  padding: 24px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06);
}

.fill-hint {
  margin-bottom: 20px;
}

.question-item {
  padding: 20px;
  background: var(--hover-bg-color);
  border: 2px solid transparent;
  border-radius: 12px;
  margin-bottom: 16px;
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
}

.question-item:last-child {
  margin-bottom: 0;
}

.question-item.answered {
  border-color: #52c41a;
  background: #f6ffed;
}

.question-header {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 16px;
}

.question-number {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 28px;
  height: 28px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border-radius: 50%;
  font-weight: 600;
  font-size: 14px;
  flex-shrink: 0;
}

.question-content {
  flex: 1;
  font-size: 16px;
  font-weight: 500;
  line-height: 1.6;
  color: var(--text-1);
}

.required-star {
  color: #ff4d4f;
  font-size: 18px;
  font-weight: bold;
}

/* 选项列表 */
.options-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.option-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  background: rgb(var(--container-bg-color));
  border: 2px solid var(--line-color);
  border-radius: 10px;
  cursor: pointer;
  transition:
    transform 0.2s ease,
    opacity 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease,
    box-shadow 0.2s ease;
}

.option-item:hover {
  border-color: #667eea;
  background: #f8f9ff;
}

.option-item.selected {
  border-color: #667eea;
  background: #eef1ff;
}

.option-prefix {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 32px;
  height: 32px;
  border-radius: 8px;
  font-weight: 600;
  font-size: 14px;
  flex-shrink: 0;
}

.option-prefix.radio {
  background: var(--fill-3);
  color: var(--text-2);
}

.option-item.selected .option-prefix.radio {
  background: #667eea;
  color: white;
}

.option-prefix.checkbox {
  background: var(--fill-3);
  color: var(--text-2);
  border-radius: 4px;
}

.option-item.selected .option-prefix.checkbox {
  background: #667eea;
  color: white;
}

.option-content {
  flex: 1;
  font-size: 15px;
  color: var(--text-1);
  line-height: 1.5;
}

.option-check {
  color: #667eea;
  flex-shrink: 0;
}

/* 文本输入 */
.text-input {
  padding-left: 40px;
}

.text-input :deep(.n-input) {
  border-radius: 10px;
}

/* 提交区域 */
.submit-section {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 32px 20px;
  margin-top: 20px;
  background: rgb(var(--container-bg-color));
  border-radius: 16px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06);
}

.submit-section .n-button {
  min-width: 200px;
  height: 48px;
  font-size: 16px;
  border-radius: 24px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border: none;
  box-shadow: 0 4px 14px rgba(102, 126, 234, 0.4);
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
}

.submit-section .n-button:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 6px 20px rgba(102, 126, 234, 0.5);
}

.submit-section .n-button:disabled {
  background: #d9d9d9;
  box-shadow: none;
}

.submit-hint {
  margin: 12px 0 0;
  font-size: 13px;
  color: var(--text-3);
}

/* 响应式 */
@media (max-width: 768px) {
  .questionnaire-fill-page {
    padding: 12px;
  }

  .questionnaire-header {
    height: 160px;
  }

  .questionnaire-title {
    font-size: 22px;
  }

  .questionnaire-meta {
    flex-direction: column;
    gap: 8px;
    align-items: center;
  }

  .questions-section {
    padding: 16px;
  }

  .question-item {
    padding: 16px;
  }

  .text-input {
    padding-left: 0;
  }
}
</style>
