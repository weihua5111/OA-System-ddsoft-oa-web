/** * 问卷预览弹窗组件 * 功能：展示问卷详情和预览效果，支持填写和提交问卷 * @author chenweihua * @description 参考j前端
previewModal.vue + preview.vue 实现 */
<script setup lang="ts">
/**
 * 问卷预览弹窗
 * @description 用于预览问卷内容，支持查看问卷统计结果和提交答案
 */
import { computed, reactive, ref, watch } from 'vue';
import {
  NAvatar,
  NButton,
  NCard,
  NCheckbox,
  NCheckboxGroup,
  NModal,
  NProgress,
  NRadio,
  NRadioGroup,
  NResult,
  NSpace,
  NSpin
} from 'naive-ui';
import {
  fetchQuestionnaireDetail,
  fetchQuestionnaireStatistics,
  fetchQuestionnaireSubmit
} from '@/service/api/community';
import type {
  CommunityQuestionnaire,
  CommunityQuestionnaireAnswerDTO,
  CommunityQuestionnaireSubmitDTO
} from '@/service/api/community/types';
import { getLocale } from '@/utils/format';

import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
const props = withDefaults(defineProps<Props>(), {
  show: false,
  previewMode: false
});

/**
 * Emits 定义
 */
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'success'): void;
  (e: 'close'): void;
}>();

defineOptions({ name: 'CommunityQuestionnairePreviewModal' });

/**
 * Props 定义
 */
interface Props {
  /** 问卷ID */
  questionnaireId?: string | number;
  /** 是否显示弹窗 */
  show: boolean;
  /** 是否为预览模式（不显示提交按钮） */
  previewMode?: boolean;
}

/**
 * 响应式数据
 */
const loading = ref(false);
const submitting = ref(false);
const questionnaireData = ref<CommunityQuestionnaire | null>(null);
const userAnswers = ref<Map<string | number, any>>(new Map());
const showSuccess = ref(false);

/**
 * 问卷题目选项渲染列表
 */
interface QuestionOption {
  id?: string | number;
  content: string;
  percent?: number;
  voted?: boolean;
}

/**
 * 渲染后的题目列表
 */
interface RenderedQuestion {
  id: string | number;
  questionContent: string;
  questionType: string;
  required: boolean;
  options: QuestionOption[];
  userAnswer?: any;
  arrList?: QuestionOption[];
  radio?: number;
  checkedList?: number[];
}

/**
 * 渲染题目列表（处理富文本选项）
 */
const renderedQuestions = computed<RenderedQuestion[]>(() => {
  if (!questionnaireData.value?.questions) return [];

  return questionnaireData.value.questions.map(q => {
    const options: QuestionOption[] = [];

    // 处理选项内容
    if (q.options && q.options.length > 0) {
      q.options.forEach(opt => {
        options.push({
          id: opt.id,
          content: opt.optionContent || '',
          percent: opt.selectCount
            ? Math.round((opt.selectCount / (questionnaireData.value?.submittedCount || 1)) * 100)
            : 0
        });
      });
    }

    return {
      id: q.id,
      questionContent: q.questionContent,
      questionType: q.questionType,
      required: q.required ?? false,
      options,
      arrList: options
    };
  });
});

/**
 * 获取当前用户答案
 */
function getUserAnswer(questionId: string | number) {
  return userAnswers.value.get(questionId);
}

/**
 * 设置单选题答案
 */
function setRadioAnswer(questionId: string | number, value: number) {
  userAnswers.value.set(questionId, value);
}

/**
 * 设置多选题答案
 */
function setCheckboxAnswer(questionId: string | number, values: (string | number)[]) {
  userAnswers.value.set(questionId, values);
}

/**
 * 检查是否已回答所有必填题
 */
const canSubmit = computed(() => {
  if (!questionnaireData.value?.questions) return false;

  return questionnaireData.value.questions.every(q => {
    if (!q.required) return true;
    const answer = userAnswers.value.get(q.id);
    if (q.questionType === 'checkbox') {
      return Array.isArray(answer) && answer.length > 0;
    }
    return answer !== undefined && answer !== null && answer !== '';
  });
});

/**
 * 加载问卷详情
 */
async function loadQuestionnaireDetail() {
  if (!props.questionnaireId) return;

  loading.value = true;
  try {
    const data = await fetchQuestionnaireDetail(props.questionnaireId);
    questionnaireData.value = data;

    // 初始化答案
    if (data.questions) {
      data.questions.forEach(q => {
        if (q.questionType === 'checkbox') {
          userAnswers.value.set(q.id, []);
        } else {
          userAnswers.value.set(q.id, undefined);
        }
      });
    }
  } catch (error) {
    console.error('加载问卷详情失败:', error);
    window.$message.error('加载问卷详情失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 加载问卷统计
 */
async function loadStatistics() {
  if (!props.questionnaireId) return;

  try {
    const stats = await fetchQuestionnaireStatistics(props.questionnaireId);
    if (stats && questionnaireData.value?.questions) {
      stats.forEach(stat => {
        const question = questionnaireData.value!.questions!.find(q => q.id === stat.questionId);
        if (question && question.options) {
          stat.optionStats.forEach(optStat => {
            const option = question.options!.find(o => o.id === optStat.optionId);
            if (option) {
              option.selectCount = optStat.selectCount;
            }
          });
        }
      });
    }
  } catch (error) {
    console.error('加载统计数据失败:', error);
  }
}

/**
 * 提交问卷答案
 */
async function submitAnswer() {
  if (!questionnaireData.value) return;

  if (!canSubmit.value) {
    window.$message.warning('请完成所有必填题目');
    return;
  }

  submitting.value = true;
  try {
    const answers: CommunityQuestionnaireAnswerDTO[] = [];

    questionnaireData.value.questions?.forEach(q => {
      const answer = userAnswers.value.get(q.id);
      answers.push({
        questionId: q.id,
        answerContent: Array.isArray(answer) ? answer.join(',') : String(answer ?? '')
      });
    });

    const submitData: CommunityQuestionnaireSubmitDTO = {
      questionnaireId: questionnaireData.value.id,
      answers
    };

    await fetchQuestionnaireSubmit(submitData);

    showSuccess.value = true;
    emit('success');
    window.$message.success('提交成功');

    // 延迟关闭弹窗
    setTimeout(() => {
      handleClose();
    }, 1500);
  } catch (error) {
    console.error('提交答案失败:', error);
    window.$message.error('提交失败，请重试');
  } finally {
    submitting.value = false;
  }
}

/**
 * 关闭弹窗
 */
function handleClose() {
  emit('update:show', false);
  emit('close');
}

/**
 * 获取单选题选中样式
 */
function getRadioLabelStyle(questionId: string | number, optionId: string | number | undefined) {
  const answer = getUserAnswer(questionId);
  if (answer === optionId) {
    return { borderColor: '#1890ff', backgroundColor: '#e6f7ff' };
  }
  return {};
}

/**
 * 获取复选框选中样式
 */
function getCheckboxLabelStyle(questionId: string | number, optionId: string | number | undefined) {
  const answer = getUserAnswer(questionId);
  if (answer && Array.isArray(answer) && answer.includes(optionId)) {
    return { borderColor: '#1890ff', backgroundColor: '#e6f7ff' };
  }
  return {};
}

/**
 * 获取选项百分比
 */
function getOptionPercent(questionId: string | number, optionId: string | number | undefined): number {
  const question = renderedQuestions.value.find(q => q.id === questionId);
  if (!question) return 0;

  const option = question.options.find(o => o.id === optionId);
  return option?.percent || 0;
}

/**
 * 初始化数据
 */
watch(
  () => props.show,
  newVal => {
    if (newVal) {
      showSuccess.value = false;
      userAnswers.value.clear();
      loadQuestionnaireDetail().then(() => {
        if (!props.previewMode) {
          loadStatistics();
        }
      });
    }
  }
);

/**
 * 格式化时间
 */
function formatTime(time?: string) {
  if (!time) return '-';
  return new Date(time).toLocaleString(getLocale());
}
</script>

<template>
  <NModal
    :show="show"
    :mask-closable="false"
    preset="card"
    :title="previewMode ? '问卷预览' : '问卷详情'"
    style="width: 900px; max-width: 100%"
    :bordered="false"
    size="huge"
    :segmented="{ content: true, footer: 'soft' }"
    @update:show="val => emit('update:show', val)"
  >
    <!-- 加载状态 -->
    <NSpin :show="loading">
      <!-- 提交成功 -->
      <NResult v-if="showSuccess" status="success" title="提交成功" description="感谢您的参与" class="success-result">
        <template #footer>
          <NButton @click="handleClose">关闭</NButton>
        </template>
      </NResult>

      <!-- 问卷内容 -->
      <div v-else-if="questionnaireData" class="preview-content">
        <!-- 问卷头部 -->
        <div
          class="questionnaire-header"
          :style="{
            backgroundImage: questionnaireData.description ? `url(${questionnaireData.description})` : undefined,
            background: questionnaireData.description ? undefined : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
          }"
        >
          <h1 class="questionnaire-title">{{ questionnaireData.title }}</h1>
          <div class="questionnaire-meta">
            <span class="meta-item">
              <NAvatar :size="24" round />
              <span>{{ questionnaireData.createUser || '匿名用户' }}</span>
            </span>
            <span class="meta-item">
              {{ formatTime(questionnaireData.startTime) }} - {{ formatTime(questionnaireData.endTime) }}
            </span>
            <span class="meta-item highlight">已有 {{ questionnaireData.submittedCount || 0 }} 人参与</span>
          </div>
        </div>

        <!-- 问卷说明 -->
        <div v-if="questionnaireData.description" class="questionnaire-description">
          <p>{{ questionnaireData.description }}</p>
        </div>

        <!-- 题目列表 -->
        <div class="questions-list">
          <div v-for="(question, index) in renderedQuestions" :key="question.id" class="question-item">
            <div class="question-header">
              <span class="question-number">{{ index + 1 }}</span>
              <span class="question-content">{{ question.questionContent }}</span>
              <span v-if="question.required" class="required-tag">必填</span>
            </div>

            <!-- 单选题 -->
            <div v-if="question.questionType === 'radio'" class="options-list">
              <div
                v-for="option in question.options"
                :key="option.id"
                class="option-item radio-option"
                :style="getRadioLabelStyle(question.id, option.id)"
              >
                <NRadio
                  :value="option.id"
                  :disabled="previewMode && questionnaireData.state !== 'published'"
                  @update:checked="val => setRadioAnswer(question.id, val)"
                >
                  <span class="option-content" v-html="sanitizeRichTextHtml(option.content)"></span>
                </NRadio>
                <!-- 统计进度条 -->
                <NProgress
                  v-if="option.percent !== undefined && option.percent > 0"
                  type="line"
                  :percentage="option.percent"
                  :show-indicator="false"
                  :height="4"
                  color="#1890ff"
                  rail-color="#f0f0f0"
                  class="option-progress"
                />
              </div>
            </div>

            <!-- 多选题 -->
            <div v-else-if="question.questionType === 'checkbox'" class="options-list">
              <div
                v-for="option in question.options"
                :key="option.id"
                class="option-item checkbox-option"
                :style="getCheckboxLabelStyle(question.id, option.id)"
              >
                <NCheckbox
                  :value="option.id"
                  :disabled="previewMode && questionnaireData.state !== 'published'"
                  @update:checked="
                    val =>
                      setCheckboxAnswer(
                        question.id,
                        val
                          ? [...(getUserAnswer(question.id) || []), option.id]
                          : (getUserAnswer(question.id) || []).filter((v: any) => v !== option.id)
                      )
                  "
                >
                  <span class="option-content" v-html="sanitizeRichTextHtml(option.content)"></span>
                </NCheckbox>
                <!-- 统计进度条 -->
                <NProgress
                  v-if="option.percent !== undefined && option.percent > 0"
                  type="line"
                  :percentage="option.percent"
                  :show-indicator="false"
                  :height="4"
                  color="#52c41a"
                  rail-color="#f0f0f0"
                  class="option-progress"
                />
              </div>
            </div>

            <!-- 文本题 -->
            <div v-else-if="question.questionType === 'textarea'" class="options-list">
              <NInput
                type="textarea"
                :rows="4"
                placeholder="请输入您的回答"
                :disabled="previewMode && questionnaireData.state !== 'published'"
                @update:value="val => userAnswers.set(question.id, val)"
              />
            </div>

            <!-- 填空题 -->
            <div v-else-if="question.questionType === 'input'" class="options-list">
              <NInput
                placeholder="请输入您的回答"
                :disabled="previewMode && questionnaireData.state !== 'published'"
                @update:value="val => userAnswers.set(question.id, val)"
              />
            </div>
          </div>
        </div>

        <!-- 底部操作 -->
        <div v-if="!previewMode && questionnaireData.state === 'published'" class="footer-actions">
          <NSpace justify="end">
            <NButton @click="handleClose">取消</NButton>
            <NButton type="primary" :loading="submitting" :disabled="!canSubmit" @click="submitAnswer">
              提交问卷
            </NButton>
          </NSpace>
        </div>
      </div>
    </NSpin>
  </NModal>
</template>

<style scoped>
.preview-content {
  max-height: 70vh;
  overflow-y: auto;
}

/* 问卷头部 */
.questionnaire-header {
  padding: 40px 30px;
  border-radius: 12px;
  color: white;
  background-size: cover;
  background-position: center;
  margin-bottom: 20px;
  position: relative;
}

.questionnaire-header::before {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(135deg, rgba(102, 126, 234, 0.9) 0%, rgba(118, 75, 162, 0.9) 100%);
  border-radius: 12px;
  z-index: 0;
}

.questionnaire-header > * {
  position: relative;
  z-index: 1;
}

.questionnaire-title {
  font-size: 28px;
  font-weight: 600;
  margin: 0 0 16px;
  text-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
}

.questionnaire-meta {
  display: flex;
  align-items: center;
  gap: 24px;
  font-size: 14px;
  opacity: 0.9;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.meta-item.highlight {
  background: rgba(255, 255, 255, 0.2);
  padding: 4px 12px;
  border-radius: 20px;
}

/* 问卷说明 */
.questionnaire-description {
  padding: 16px 20px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  margin-bottom: 20px;
}

.questionnaire-description p {
  margin: 0;
  line-height: 1.6;
  color: var(--text-2);
}

/* 题目列表 */
.questions-list {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.question-item {
  padding: 24px;
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--n-border-color);
  border-radius: 12px;
  transition: box-shadow 0.2s;
}

.question-item:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
}

.question-header {
  display: flex;
  align-items: flex-start;
  margin-bottom: 16px;
}

.question-number {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border-radius: 50%;
  font-weight: 600;
  font-size: 14px;
  margin-right: 12px;
  flex-shrink: 0;
}

.question-content {
  font-size: 16px;
  font-weight: 500;
  color: var(--text-1);
  line-height: 1.5;
  flex: 1;
}

.required-tag {
  color: #ff4d4f;
  font-size: 12px;
  margin-left: 8px;
}

/* 选项列表 */
.options-list {
  padding-left: 40px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.option-item {
  padding: 12px 16px;
  border: 1px solid var(--n-border-color);
  border-radius: 8px;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.option-item:hover {
  border-color: rgb(var(--primary-color));
}

.radio-option,
.checkbox-option {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.option-content {
  line-height: 1.5;
}

.option-content :deep(img) {
  max-width: 100%;
  height: auto;
  border-radius: 4px;
  margin-top: 8px;
}

.option-progress {
  width: 200px;
  margin-left: 24px;
}

/* 底部操作 */
.footer-actions {
  padding: 20px 0;
  border-top: 1px solid var(--n-border-color);
  margin-top: 24px;
}

/* 成功结果 */
.success-result {
  padding: 60px 0;
}

/* 滚动条样式 */
.preview-content::-webkit-scrollbar {
  width: 6px;
}

.preview-content::-webkit-scrollbar-track {
  background: #f1f1f1;
  border-radius: 3px;
}

.preview-content::-webkit-scrollbar-thumb {
  background: #c1c1c1;
  border-radius: 3px;
}

.preview-content::-webkit-scrollbar-thumb:hover {
  background: #a8a8a8;
}
</style>
