<script setup lang="ts">
/**
 * 问卷预览页面
 * FlowEngine 社区问卷模块
 * 功能：预览问卷效果，包括手机端和PC端预览
 */
import { defineOptions } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ref, computed, onMounted } from 'vue';
import {
  NCard,
  NButton,
  NSpace,
  NTabs,
  NTabPane,
  NTag,
  NIcon,
  useMessage
} from 'naive-ui';
import { fetchQuestionnaireDetail } from '@/service/api/community';
import type { CommunityQuestionnaire } from '@/service/api/community/types';
import { getLocale } from '@/utils/format';

defineOptions({ name: 'CommunityQuestionnairePreview' });

const route = useRoute();
const router = useRouter();
const message = useMessage();

const loading = ref(false);
const previewMode = ref<'pc' | 'phone'>('pc');
const questionnaire = ref<CommunityQuestionnaire>({
  id: '',
  title: '',
  description: '',
  state: 'draft',
  startTime: '',
  endTime: '',
  anonymous: false,
  submittedCount: 0,
  questions: []
});

const questionnaireId = computed(() => route.query.id as string);

function formatTime(time?: string) {
  if (!time) return '无限制';
  return new Date(time).toLocaleString(getLocale());
}

async function loadDetail() {
  if (!questionnaireId.value) {
    message.warning('缺少问卷ID');
    return;
  }

  loading.value = true;
  try {
    const res = await fetchQuestionnaireDetail(questionnaireId.value);
    questionnaire.value = res.data || res;
  } catch (error) {
    console.error('加载问卷详情失败:', error);
    message.error('加载失败');
  } finally {
    loading.value = false;
  }
}

function handleBack() {
  router.back();
}

function isChoiceType(type: string) {
  return type === 'radio' || type === 'checkbox';
}

onMounted(() => {
  loadDetail();
});
</script>

<template>
  <div class="preview-container">
    <!-- 工具栏 -->
    <div class="toolbar">
      <NSpace>
        <NButton @click="handleBack">
          <template #icon>
            <Icon icon="material-symbols:arrow-back" aria-hidden="true" />
          </template>
          返回
        </NButton>
        <span class="toolbar-title">问卷预览</span>
      </NSpace>

      <NSpace>
        <NTabs v-model:value="previewMode" type="segment">
          <NTabPane name="pc" tab="PC端预览">
            <template #tab>
              <Icon icon="material-symbols:desktop-windows" aria-hidden="true" />
              PC端
            </template>
          </NTabPane>
          <NTabPane name="phone" tab="手机端预览">
            <template #tab>
              <Icon icon="material-symbols:phone-android" aria-hidden="true" />
              手机端
            </template>
          </NTabPane>
        </NTabs>
      </NSpace>

      <NSpace>
        <NTag type="info">{{ questionnaire.state === 'published' ? '收集中' : '草稿' }}</NTag>
      </NSpace>
    </div>

    <!-- 预览内容 -->
    <div class="preview-content" :class="{ 'phone-mode': previewMode === 'phone' }">
      <div class="preview-frame" :class="{ 'phone-frame': previewMode === 'phone' }">
        <!-- 问卷头部 -->
        <div class="questionnaire-header">
          <h1 class="questionnaire-title">{{ questionnaire.title || '问卷标题' }}</h1>
          <div class="questionnaire-meta">
            <span v-if="questionnaire.description">{{ questionnaire.description }}</span>
          </div>
          <div class="questionnaire-info">
            <span class="info-item">
              <Icon icon="material-symbols:schedule" aria-hidden="true" />
              {{ formatTime(questionnaire.endTime) }}
            </span>
            <span class="info-item">
              <Icon icon="material-symbols:people" aria-hidden="true" />
              {{ questionnaire.submittedCount || 0 }} 人已填写
            </span>
            <span v-if="questionnaire.anonymous" class="info-item anonymous">
              <Icon icon="material-symbols:visibility-off" aria-hidden="true" />
              匿名参与
            </span>
          </div>
        </div>

        <!-- 问卷题目 -->
        <div class="questionnaire-questions">
          <div
            v-for="(question, index) in questionnaire.questions"
            :key="question.id"
            class="question-item"
          >
            <div class="question-title">
              <span class="question-number">{{ index + 1 }}.</span>
              <span v-html="question.questionContent"></span>
              <span v-if="question.required" class="required">*</span>
            </div>

            <div class="question-content">
              <!-- 单选题 -->
              <template v-if="question.questionType === 'radio'">
                <div
                  v-for="option in question.options"
                  :key="option.id"
                  class="option-item radio"
                >
                  <span class="option-radio">○</span>
                  <span class="option-text">{{ option.optionContent }}</span>
                </div>
              </template>

              <!-- 多选题 -->
              <template v-else-if="question.questionType === 'checkbox'">
                <div
                  v-for="option in question.options"
                  :key="option.id"
                  class="option-item checkbox"
                >
                  <span class="option-checkbox">□</span>
                  <span class="option-text">{{ option.optionContent }}</span>
                </div>
              </template>

              <!-- 问答题 -->
              <template v-else-if="question.questionType === 'textarea'">
                <div class="textarea-placeholder">
                  请输入您的回答...
                </div>
              </template>

              <!-- 填空题 -->
              <template v-else-if="question.questionType === 'input'">
                <div class="input-placeholder">
                  请输入您的回答
                </div>
              </template>
            </div>
          </div>
        </div>

        <!-- 底部提示 -->
        <div class="questionnaire-footer">
          <div class="submit-hint">问卷共 {{ questionnaire.questions?.length || 0 }} 题</div>
          <div class="submit-button">提交问卷</div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.preview-container {
  padding: 16px;
  min-height: calc(100vh - 120px);
}

.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  margin-bottom: 16px;
}

.toolbar-title {
  font-size: 16px;
  font-weight: 600;
  color: #333;
}

.preview-content {
  display: flex;
  justify-content: center;
}

.preview-content.phone-mode {
  background: #1a1a1a;
  padding: 40px 20px;
  min-height: calc(100vh - 200px);
}

.preview-frame {
  width: 100%;
  max-width: 800px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 24px;
  min-height: 600px;
}

.preview-frame.phone-frame {
  max-width: 375px;
  padding: 16px;
  border-radius: 20px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
}

.questionnaire-header {
  text-align: center;
  padding-bottom: 20px;
  border-bottom: 1px solid #f0f0f0;
  margin-bottom: 20px;
}

.questionnaire-title {
  font-size: 22px;
  font-weight: 600;
  color: #333;
  margin: 0 0 12px 0;
}

.questionnaire-meta {
  color: #666;
  font-size: 14px;
  margin-bottom: 12px;
}

.questionnaire-info {
  display: flex;
  justify-content: center;
  gap: 20px;
  font-size: 13px;
  color: #999;
  flex-wrap: wrap;
}

.info-item {
  display: flex;
  align-items: center;
  gap: 4px;
}

.info-item.anonymous {
  color: #667eea;
}

.questionnaire-questions {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.question-item {
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.question-title {
  font-size: 16px;
  font-weight: 500;
  margin-bottom: 12px;
  line-height: 1.6;
}

.question-number {
  color: #667eea;
  margin-right: 8px;
}

.required {
  color: #f00;
  margin-left: 4px;
}

.question-content {
  padding-left: 24px;
}

.option-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid #eee;
}

.option-item:last-child {
  border-bottom: none;
}

.option-radio {
  font-size: 18px;
  color: #999;
}

.option-checkbox {
  font-size: 16px;
  color: #999;
}

.option-text {
  font-size: 14px;
  color: #333;
}

.textarea-placeholder,
.input-placeholder {
  padding: 12px;
  background: rgb(var(--container-bg-color));
  border: 1px solid #e0e0e0;
  border-radius: 4px;
  color: #999;
  font-size: 14px;
}

.textarea-placeholder {
  min-height: 80px;
}

.questionnaire-footer {
  margin-top: 24px;
  padding-top: 20px;
  border-top: 1px solid #f0f0f0;
  text-align: center;
}

.submit-hint {
  font-size: 13px;
  color: #999;
  margin-bottom: 12px;
}

.submit-button {
  display: inline-block;
  padding: 12px 48px;
  background: #667eea;
  color: #fff;
  border-radius: 24px;
  font-size: 16px;
  font-weight: 500;
}
</style>
