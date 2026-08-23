<script setup lang="ts">
/**
 * 创建问卷页面
 * @author chenweihua
 */
import { ref, reactive } from 'vue';
import { useRouter } from 'vue-router';
import { fetchQuestionnaireCreate } from '@/service/api/community';
import type { CommunityQuestionnaireQuestionDTO, QuestionnaireQuestionType } from '@/service/api/community/types';

defineOptions({ name: 'CommunityQuestionnaireCreate' });

const router = useRouter();

const submitting = ref(false);
const formRef = ref();

interface QuestionForm {
  questionContent: string;
  questionType: QuestionnaireQuestionType;
  options: { optionContent: string }[];
  required: boolean;
  sort: number;
}

const formData = reactive({
  title: '',
  description: '',
  startTime: null as Date | null,
  endTime: null as Date | null,
  anonymous: false,
  questions: [] as QuestionForm[]
});

const questionTypeOptions = [
  { label: '单选题', value: 'radio' },
  { label: '多选题', value: 'checkbox' },
  { label: '问答题', value: 'textarea' },
  { label: '填空题', value: 'input' }
];

function addQuestion() {
  formData.questions.push({
    questionContent: '',
    questionType: 'radio',
    options: [
      { optionContent: '' },
      { optionContent: '' }
    ],
    required: true,
    sort: formData.questions.length + 1
  });
}

function removeQuestion(index: number) {
  formData.questions.splice(index, 1);
  formData.questions.forEach((q, i) => {
    q.sort = i + 1;
  });
}

function addOption(questionIndex: number) {
  formData.questions[questionIndex].options.push({ optionContent: '' });
}

function removeOption(questionIndex: number, optionIndex: number) {
  if (formData.questions[questionIndex].options.length > 2) {
    formData.questions[questionIndex].options.splice(optionIndex, 1);
  }
}

function isChoiceType(type: QuestionnaireQuestionType) {
  return type === 'radio' || type === 'checkbox';
}

async function handleSubmit() {
  if (!formData.title.trim()) {
    window.$message.error('请输入问卷标题');
    return;
  }

  if (formData.questions.length === 0) {
    window.$message.error('请至少添加一道题目');
    return;
  }

  const invalidQuestion = formData.questions.some(
    q => !q.questionContent.trim() || (isChoiceType(q.questionType) && q.options.some(o => !o.optionContent.trim()))
  );

  if (invalidQuestion) {
    window.$message.error('请完善所有题目信息');
    return;
  }

  submitting.value = true;
  try {
    const questions: CommunityQuestionnaireQuestionDTO[] = formData.questions.map((q, index) => ({
      questionContent: q.questionContent,
      questionType: q.questionType,
      options: isChoiceType(q.questionType)
        ? q.options.map((o, i) => ({ optionContent: o.optionContent, sort: i + 1 }))
        : undefined,
      required: q.required,
      sort: index + 1
    }));

    const id = await fetchQuestionnaireCreate({
      title: formData.title,
      description: formData.description,
      startTime: formData.startTime?.toISOString(),
      endTime: formData.endTime?.toISOString(),
      anonymous: formData.anonymous,
      questions
    });

    window.$message.success('问卷创建成功');
    router.push(`/community/questionnaire/detail/${id}`);
  } catch {
    window.$message.error('创建失败，请重试');
  } finally {
    submitting.value = false;
  }
}

function handleCancel() {
  router.back();
}
</script>

<template>
  <div class="questionnaire-create">
    <n-card title="创建问卷">
      <n-form
        ref="formRef"
        :model="formData"
        label-placement="top"
      >
        <n-form-item label="问卷标题" required>
          <n-input
            v-model:value="formData.title"
            placeholder="请输入问卷标题"
            maxlength="100"
            show-count
          />
        </n-form-item>

        <n-form-item label="问卷说明">
          <n-input
            v-model:value="formData.description"
            type="textarea"
            placeholder="请输入问卷说明（可选）"
            :rows="3"
          />
        </n-form-item>

        <n-grid :cols="2" :x-gap="16">
          <n-gi>
            <n-form-item label="开始时间">
              <n-date-picker
                v-model:value="formData.startTime"
                type="datetime"
                clearable
                style="width: 100%"
              />
            </n-form-item>
          </n-gi>
          <n-gi>
            <n-form-item label="结束时间">
              <n-date-picker
                v-model:value="formData.endTime"
                type="datetime"
                clearable
                style="width: 100%"
              />
            </n-form-item>
          </n-gi>
        </n-grid>

        <n-form-item label="是否匿名">
          <n-switch v-model:value="formData.anonymous" />
        </n-form-item>

        <n-divider title-text="问卷题目" />

        <div class="questions">
          <div
            v-for="(question, qIndex) in formData.questions"
            :key="qIndex"
            class="question-item"
          >
            <div class="question-header">
              <span class="question-label">题目 {{ qIndex + 1 }}</span>
              <n-space>
                <n-select
                  v-model:value="question.questionType"
                  :options="questionTypeOptions"
                  style="width: 120px"
                />
                <n-checkbox v-model:checked="question.required">必填</n-checkbox>
                <n-button
                  quaternary
                  circle
                  type="error"
                  @click="removeQuestion(qIndex)"
                  :disabled="formData.questions.length <= 1"
                >
                  <icon-park-outline-delete />
                </n-button>
              </n-space>
            </div>

            <n-input
              v-model:value="question.questionContent"
              placeholder="请输入题目内容"
              style="margin-bottom: 12px"
            />

            <!-- 选择题选项 -->
            <div v-if="isChoiceType(question.questionType)" class="options">
              <div
                v-for="(option, oIndex) in question.options"
                :key="oIndex"
                class="option-item"
              >
                <n-input
                  v-model:value="option.optionContent"
                  :placeholder="`选项${oIndex + 1}`"
                />
                <n-button
                  quaternary
                  circle
                  @click="removeOption(qIndex, oIndex)"
                  :disabled="question.options.length <= 2"
                >
                  <icon-park-outline-close />
                </n-button>
              </div>
              <n-button dashed @click="addOption(qIndex)">
                <icon-park-outline-add />
                添加选项
              </n-button>
            </div>
          </div>

          <n-button dashed block @click="addQuestion">
            <icon-park-outline-add />
            添加题目
          </n-button>
        </div>

        <n-space style="margin-top: 24px">
          <n-button type="primary" :loading="submitting" @click="handleSubmit">
            创建问卷
          </n-button>
          <n-button @click="handleCancel">取消</n-button>
        </n-space>
      </n-form>
    </n-card>
  </div>
</template>

<style scoped>
.questionnaire-create {
  padding: 16px;
  max-width: 900px;
  margin: 0 auto;
}

.questions {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.question-item {
  padding: 16px;
  background: var(--n-color);
  border: 1px solid var(--n-border-color);
  border-radius: 8px;
}

.question-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.question-label {
  font-weight: 600;
  color: var(--n-primary-color);
}

.options {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-left: 24px;
}

.option-item {
  display: flex;
  gap: 8px;
  align-items: center;
}
</style>
