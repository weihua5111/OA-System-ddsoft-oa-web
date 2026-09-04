<template>
  <n-modal
    :show="show"
    preset="card"
    title="问卷预览"
    :style="{ width: '100%', maxWidth: '800px' }"
    :mask-closable="false"
    @update:show="handleClose"
  >
    <div class="preview-container" v-if="questionnaireData">
      <div class="preview-header">
        <h1 class="preview-title">{{ questionnaireData.title }}</h1>
        <p class="preview-desc">{{ questionnaireData.explain }}</p>
      </div>

      <div class="preview-questions">
        <div
          v-for="(question, index) in questionnaireData.questionList"
          :key="index"
          class="preview-question"
        >
          <div class="question-text">
            <span class="question-num">{{ index + 1 }}.</span>
            <span class="question-content">{{ question.problem }}</span>
            <span class="question-type">
              ({{ question.choiceType === '1' ? '单选' : '多选' }})
            </span>
          </div>

          <div class="question-options">
            <div
              v-for="(option, optIndex) in question.choiceValue"
              :key="optIndex"
              class="option-preview"
            >
              <span class="option-label">
                {{ String.fromCharCode(65 + optIndex) }}.
              </span>
              <span class="option-content">{{ formatOption(option) }}</span>
            </div>
          </div>

          <div class="question-meta">
            <span>最少选 {{ question.minChoiceNum || 1 }}</span>
            <span v-if="question.choiceType === '2'">，最多选 {{ question.maxChoiceNum || question.choiceValue.length }}</span>
          </div>
        </div>
      </div>

      <div class="preview-footer">
        <p class="submit-hint">提交后显示内容：{{ questionnaireData.showContent || '无' }}</p>
      </div>
    </div>

    <template #footer>
      <div class="modal-footer">
        <n-button @click="handleClose">关闭</n-button>
      </div>
    </template>
  </n-modal>
</template>

<script setup lang="ts">
import { NModal, NButton, NIcon } from 'naive-ui';



const props = defineProps<{
  show: boolean
  questionnaireData?: any
}>()

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void
}>()

const formatOption = (option: string): string => {
  // 移除HTML标签
  const text = option.replace(/<[^>]+>/g, '')
  return text
}

const handleClose = () => {
  emit('update:show', false)
}
</script>

<style scoped>
.preview-container {
  max-height: 70vh;
  overflow-y: auto;
  padding: 16px;
}

.preview-header {
  text-align: center;
  margin-bottom: 32px;
  padding-bottom: 24px;
  border-bottom: 2px solid #f0f0f0;
}

.preview-title {
  font-size: 24px;
  font-weight: 600;
  color: #333;
  margin-bottom: 12px;
}

.preview-desc {
  font-size: 14px;
  color: #666;
  line-height: 1.6;
}

.preview-questions {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.preview-question {
  padding: 20px;
  background: #f9f9f9;
  border-radius: 8px;
}

.question-text {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-bottom: 16px;
}

.question-num {
  font-weight: 600;
  color: #1890ff;
  flex-shrink: 0;
}

.question-content {
  font-size: 16px;
  color: #333;
  line-height: 1.6;
}

.question-type {
  color: #999;
  font-size: 12px;
  flex-shrink: 0;
}

.question-options {
  padding-left: 32px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.option-preview {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.option-label {
  font-weight: 500;
  color: #666;
  flex-shrink: 0;
}

.option-content {
  color: #333;
  line-height: 1.5;
}

.question-meta {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px dashed #ddd;
  font-size: 12px;
  color: #999;
}

.preview-footer {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid #eee;
}

.submit-hint {
  font-size: 14px;
  color: #666;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
}
</style>
