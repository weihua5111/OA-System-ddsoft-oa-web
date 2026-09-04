<script setup lang="ts">
/**
 * 问卷内容编辑组件
 * FlowEngine 社区问卷模块
 * 功能：问卷题目编辑组件，支持单选题、多选题、问答题、填空题
 */
import { defineOptions } from 'vue';
import { ref, reactive, computed } from 'vue';
import { NCard, NInput, NButton, NSpace, NSelect, NCheckbox, NIcon, NDivider, NGrid, NGi } from 'naive-ui';
import type { QuestionnaireQuestionType } from 'naive-ui';


;;;

defineOptions({ name: 'CommunityQuestionnaireContent' });

interface OptionItem {
  optionContent: string;
  sort: number;
}

interface QuestionItem {
  id?: string | number;
  questionContent: string;
  questionType: QuestionnaireQuestionType;
  options: OptionItem[];
  required: boolean;
  sort: number;
}

const props = defineProps<{
  modelValue: QuestionItem[];
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: QuestionItem[]): void;
}>();

const questionTypeOptions = [
  { label: '单选题', value: 'radio' },
  { label: '多选题', value: 'checkbox' },
  { label: '问答题', value: 'textarea' },
  { label: '填空题', value: 'input' }
];

const questions = computed({
  get: () => props.modelValue,
  set: (val) => emit('update:modelValue', val)
});

function addQuestion() {
  questions.value.push({
    questionContent: '',
    questionType: 'radio',
    options: [
      { optionContent: '', sort: 1 },
      { optionContent: '', sort: 2 }
    ],
    required: true,
    sort: questions.value.length + 1
  });
}

function removeQuestion(index: number) {
  questions.value.splice(index, 1);
  questions.value.forEach((q, i) => {
    q.sort = i + 1;
  });
}

function addOption(questionIndex: number) {
  questions.value[questionIndex].options.push({
    optionContent: '',
    sort: questions.value[questionIndex].options.length + 1
  });
}

function removeOption(questionIndex: number, optionIndex: number) {
  if (questions.value[questionIndex].options.length > 2) {
    questions.value[questionIndex].options.splice(optionIndex, 1);
    questions.value[questionIndex].options.forEach((o, i) => {
      o.sort = i + 1;
    });
  }
}

function moveQuestion(index: number, direction: 'up' | 'down') {
  const newIndex = direction === 'up' ? index - 1 : index + 1;
  if (newIndex < 0 || newIndex >= questions.value.length) return;

  const temp = questions.value[index];
  questions.value[index] = questions.value[newIndex];
  questions.value[newIndex] = temp;

  questions.value[index].sort = index + 1;
  questions.value[newIndex].sort = newIndex + 1;
}

function isChoiceType(type: QuestionnaireQuestionType) {
  return type === 'radio' || type === 'checkbox';
}

/** 获取问题类型标签 */
function getQuestionTypeLabel(type: QuestionnaireQuestionType) {
  const labelMap: Record<QuestionnaireQuestionType, string> = {
    radio: '单选题',
    checkbox: '多选题',
    textarea: '问答题',
    input: '填空题'
  };
  return labelMap[type] || type;
}

/** 获取选项前缀 */
function getOptionPrefix(type: QuestionnaireQuestionType) {
  return type === 'radio' ? '○' : '□';
}

/** 复制题目 */
function copyQuestion(question: QuestionItem) {
  const newQuestion: QuestionItem = {
    questionContent: question.questionContent + ' (副本)',
    questionType: question.questionType,
    options: question.options.map(o => ({ ...o })),
    required: question.required,
    sort: questions.value.length + 1
  };
  questions.value.push(newQuestion);
}

defineExpose({
  addQuestion,
  removeQuestion,
  addOption,
  removeOption,
  moveQuestion,
  copyQuestion
});
</script>

<template>
  <div class="questionnaire-content">
    <div
      v-for="(question, qIndex) in questions"
      :key="qIndex"
      class="question-item"
    >
      <div class="question-header">
        <div class="header-left">
          <span class="question-number">Q{{ qIndex + 1 }}</span>
          <NTag size="small" type="info">{{ getQuestionTypeLabel(question.questionType) }}</NTag>
          <NCheckbox v-model:checked="question.required">必填</NCheckbox>
        </div>
        <NSpace>
          <NButton
            quaternary
            circle
            size="tiny"
            @click="moveQuestion(qIndex, 'up')"
            :disabled="qIndex === 0"
           :aria-label="$t('common.ariaLabel.collapse')">
            <template #icon>
              <Icon icon="material-symbols:keyboard-arrow-up" aria-hidden="true" />
            </template>
          </NButton>
          <NButton
            quaternary
            circle
            size="tiny"
            @click="moveQuestion(qIndex, 'down')"
            :disabled="qIndex === questions.length - 1"
           :aria-label="$t('common.ariaLabel.expand')">
            <template #icon>
              <Icon icon="material-symbols:keyboard-arrow-down" aria-hidden="true" />
            </template>
          </NButton>
          <NButton quaternary circle size="tiny" @click="copyQuestion(question)" :aria-label="$t('common.ariaLabel.copy')">
            <template #icon>
              <Icon icon="material-symbols:content-copy" aria-hidden="true" />
            </template>
          </NButton>
          <NButton
            quaternary
            circle
            type="error"
            size="tiny"
            @click="removeQuestion(qIndex)"
            :disabled="questions.length <= 1"
           :aria-label="$t('common.ariaLabel.delete')">
            <template #icon>
              <Icon icon="material-symbols:delete" aria-hidden="true" />
            </template>
          </NButton>
        </NSpace>
      </div>

      <NInput
        v-model:value="question.questionContent"
        placeholder="请输入题目内容"
        style="margin-bottom: 12px"
      />

      <!-- 题目类型选择 -->
      <div class="type-selector">
        <NSelect
          v-model:value="question.questionType"
          :options="questionTypeOptions"
          style="width: 140px"
        />
      </div>

      <!-- 选择题选项 -->
      <div v-if="isChoiceType(question.questionType)" class="options">
        <div
          v-for="(option, oIndex) in question.options"
          :key="oIndex"
          class="option-item"
        >
          <span class="option-prefix" :class="{ 'checkbox': question.questionType === 'checkbox' }">
            {{ getOptionPrefix(question.questionType) }}
          </span>
          <NInput
            v-model:value="option.optionContent"
            :placeholder="`选项${oIndex + 1}`"
            style="flex: 1"
          />
          <NButton
            quaternary
            circle
            size="small"
            @click="removeOption(qIndex, oIndex)"
            :disabled="question.options.length <= 2"
           :aria-label="$t('common.ariaLabel.close')">
            <template #icon>
              <Icon icon="material-symbols:close" aria-hidden="true" />
            </template>
          </NButton>
        </div>
        <NButton dashed size="small" @click="addOption(qIndex)">
          <template #icon>
            <Icon icon="material-symbols:add" aria-hidden="true" />
          </template>
          添加选项
        </NButton>
      </div>

      <!-- 问答题/填空题提示 -->
      <div v-else class="text-hint">
        <span v-if="question.questionType === 'textarea'">
          <Icon icon="material-symbols:text-fields" aria-hidden="true" />
          参与者将输入文本回答
        </span>
        <span v-else-if="question.questionType === 'input'">
          <Icon icon="material-symbols:short-text" aria-hidden="true" />
          参与者将输入简短文字
        </span>
      </div>
    </div>

    <NButton dashed block @click="addQuestion">
      <template #icon>
        <Icon icon="material-symbols:add" aria-hidden="true" />
      </template>
      添加题目
    </NButton>
  </div>
</template>

<style scoped>
.questionnaire-content {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.question-item {
  padding: 16px;
  background: var(--hover-bg-color);
  border: 1px solid #f0f0f0;
  border-radius: 8px;
  transition: border-color 0.2s;
}

.question-item:hover {
  border-color: #667eea50;
}

.question-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.question-number {
  font-weight: 700;
  color: #667eea;
  font-size: 16px;
}

.type-selector {
  margin-bottom: 12px;
}

.options {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-left: 24px;
}

.option-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.option-prefix {
  width: 20px;
  color: #999;
  font-size: 16px;
  text-align: center;
}

.option-prefix.checkbox {
  font-size: 14px;
}

.text-hint {
  padding-left: 24px;
  color: #999;
  font-size: 13px;
  display: flex;
  align-items: center;
  gap: 6px;
}
</style>
