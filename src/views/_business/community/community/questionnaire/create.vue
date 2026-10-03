<script setup lang="ts">
/**
 * 创建问卷页面
 * @author chenweihua
 */
import { reactive, ref } from 'vue';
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
    options: [{ optionContent: '' }, { optionContent: '' }],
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
    <NCard title="创建问卷">
      <NForm ref="formRef" :model="formData" label-placement="top">
        <NFormItem label="问卷标题" required>
          <NInput v-model:value="formData.title" placeholder="请输入问卷标题" maxlength="100" show-count />
        </NFormItem>

        <NFormItem label="问卷说明">
          <NInput v-model:value="formData.description" type="textarea" placeholder="请输入问卷说明（可选）" :rows="3" />
        </NFormItem>

        <NGrid :cols="2" :x-gap="16">
          <NGi>
            <NFormItem label="开始时间">
              <NDatePicker v-model:value="formData.startTime" type="datetime" clearable style="width: 100%" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="结束时间">
              <NDatePicker v-model:value="formData.endTime" type="datetime" clearable style="width: 100%" />
            </NFormItem>
          </NGi>
        </NGrid>

        <NFormItem label="是否匿名">
          <NSwitch v-model:value="formData.anonymous" />
        </NFormItem>

        <NDivider title-text="问卷题目" />

        <div class="questions">
          <div v-for="(question, qIndex) in formData.questions" :key="qIndex" class="question-item">
            <div class="question-header">
              <span class="question-label">题目 {{ qIndex + 1 }}</span>
              <NSpace>
                <NSelect v-model:value="question.questionType" :options="questionTypeOptions" style="width: 120px" />
                <NCheckbox v-model:checked="question.required">必填</NCheckbox>
                <NButton
                  quaternary
                  circle
                  type="error"
                  :disabled="formData.questions.length <= 1"
                  @click="removeQuestion(qIndex)"
                >
                  <icon-park-outline-delete />
                </NButton>
              </NSpace>
            </div>

            <NInput v-model:value="question.questionContent" placeholder="请输入题目内容" style="margin-bottom: 12px" />

            <!-- 选择题选项 -->
            <div v-if="isChoiceType(question.questionType)" class="options">
              <div v-for="(option, oIndex) in question.options" :key="oIndex" class="option-item">
                <NInput v-model:value="option.optionContent" :placeholder="`选项${oIndex + 1}`" />
                <NButton
                  quaternary
                  circle
                  :disabled="question.options.length <= 2"
                  @click="removeOption(qIndex, oIndex)"
                >
                  <icon-park-outline-close />
                </NButton>
              </div>
              <NButton dashed @click="addOption(qIndex)">
                <icon-park-outline-add />
                添加选项
              </NButton>
            </div>
          </div>

          <NButton dashed block @click="addQuestion">
            <icon-park-outline-add />
            添加题目
          </NButton>
        </div>

        <NSpace style="margin-top: 24px">
          <NButton type="primary" :loading="submitting" @click="handleSubmit">创建问卷</NButton>
          <NButton @click="handleCancel">取消</NButton>
        </NSpace>
      </NForm>
    </NCard>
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
