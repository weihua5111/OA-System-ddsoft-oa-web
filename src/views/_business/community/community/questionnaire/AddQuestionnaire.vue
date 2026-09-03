<script setup lang="ts">
/**
 * 新增/编辑问卷页面
 * FlowEngine 社区问卷模块
 * 功能：创建或编辑问卷，包含问卷标题、说明、时间设置、题目编辑
 */
import { defineOptions } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ref, reactive, computed, onMounted } from 'vue';
import {
  NCard,
  NForm,
  NFormItem,
  NInput,
  NButton,
  NSpace,
  NGrid,
  NGi,
  NDatePicker,
  NSwitch,
  NDivider,
  NIcon,
  NCheckbox,
  NSelect,
  useMessage
} from 'naive-ui';
import {
  fetchQuestionnaireDetail,
  fetchQuestionnaireCreate,
  fetchQuestionnaireUpdate
} from '@/service/api/community';
import type { CommunityQuestionnaireQuestionDTO, QuestionnaireQuestionType } from '@/service/api/community/types';

defineOptions({ name: 'CommunityAddQuestionnaire' });

const route = useRoute();
const router = useRouter();
const message = useMessage();

const loading = ref(false);
const submitting = ref(false);
const isEdit = computed(() => !!route.query.id);
const questionnaireId = computed(() => route.query.id as string);

interface OptionItem {
  optionContent: string;
  sort: number;
}

interface QuestionForm {
  id?: string | number;
  questionContent: string;
  questionType: QuestionnaireQuestionType;
  options: OptionItem[];
  required: boolean;
  sort: number;
}

const formData = reactive({
  title: '',
  description: '',
  startTime: null as number | null,
  endTime: null as number | null,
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
      { optionContent: '', sort: 1 },
      { optionContent: '', sort: 2 }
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
  formData.questions[questionIndex].options.push({
    optionContent: '',
    sort: formData.questions[questionIndex].options.length + 1
  });
}

function removeOption(questionIndex: number, optionIndex: number) {
  if (formData.questions[questionIndex].options.length > 2) {
    formData.questions[questionIndex].options.splice(optionIndex, 1);
    formData.questions[questionIndex].options.forEach((o, i) => {
      o.sort = i + 1;
    });
  }
}

function isChoiceType(type: QuestionnaireQuestionType) {
  return type === 'radio' || type === 'checkbox';
}

async function loadDetail() {
  if (!questionnaireId.value) return;

  loading.value = true;
  try {
    const res = await fetchQuestionnaireDetail(questionnaireId.value);
    const data = res.data || res;

    formData.title = data.title || '';
    formData.description = data.description || '';
    formData.startTime = data.startTime ? new Date(data.startTime).getTime() : null;
    formData.endTime = data.endTime ? new Date(data.endTime).getTime() : null;
    formData.anonymous = data.anonymous || false;
    formData.questions = (data.questions || []).map((q: any) => ({
      id: q.id,
      questionContent: q.questionContent,
      questionType: q.questionType,
      options: (q.options || []).map((o: any, i: number) => ({
        optionContent: o.optionContent,
        sort: i + 1
      })),
      required: q.required ?? true,
      sort: q.sort || 1
    }));
  } catch (error) {
    message.error('加载问卷详情失败');
  } finally {
    loading.value = false;
  }
}

async function handleSubmit() {
  if (!formData.title.trim()) {
    message.warning('请输入问卷标题');
    return;
  }

  if (formData.questions.length === 0) {
    message.warning('请至少添加一道题目');
    return;
  }

  const invalidQuestion = formData.questions.some(
    q => !q.questionContent.trim() ||
      (isChoiceType(q.questionType) && q.options.some(o => !o.optionContent.trim()))
  );

  if (invalidQuestion) {
    message.warning('请完善所有题目信息');
    return;
  }

  submitting.value = true;
  try {
    const questions: CommunityQuestionnaireQuestionDTO[] = formData.questions.map((q, index) => ({
      id: q.id,
      questionContent: q.questionContent,
      questionType: q.questionType,
      options: isChoiceType(q.questionType)
        ? q.options.filter(o => o.optionContent.trim()).map((o, i) => ({
            optionContent: o.optionContent,
            sort: i + 1
          }))
        : undefined,
      required: q.required,
      sort: index + 1
    }));

    const submitData = {
      title: formData.title,
      description: formData.description,
      startTime: formData.startTime ? new Date(formData.startTime).toISOString() : undefined,
      endTime: formData.endTime ? new Date(formData.endTime).toISOString() : undefined,
      anonymous: formData.anonymous,
      questions
    };

    if (isEdit.value) {
      await fetchQuestionnaireUpdate(questionnaireId.value, submitData);
      message.success('问卷更新成功');
    } else {
      await fetchQuestionnaireCreate(submitData);
      message.success('问卷创建成功');
    }

    router.push('/community/questionnaire');
  } catch (error) {
    message.error(isEdit.value ? '更新失败' : '创建失败');
  } finally {
    submitting.value = false;
  }
}

function handleCancel() {
  router.back();
}

onMounted(() => {
  if (isEdit.value) {
    loadDetail();
  }
});
</script>

<template>
  <div class="add-questionnaire-container">
    <NCard :bordered="false" class="form-card">
      <template #header>
        <div class="card-header">
          <NSpace>
            <NButton @click="handleCancel">
              <template #icon>
                <Icon icon="material-symbols:arrow-back" aria-hidden="true" />
              </template>
              返回
            </NButton>
            <span class="header-title">{{ isEdit ? '编辑问卷' : '创建问卷' }}</span>
          </NSpace>
        </div>
      </template>

      <NForm :model="formData" label-placement="top">
        <!-- 基本信息 -->
        <NCard title="基本信息" class="section-card">
          <NGrid :cols="2" :x-gap="16">
            <NGi>
              <NFormItem label="问卷标题" required>
                <NInput
                  v-model:value="formData.title"
                  placeholder="请输入问卷标题"
                  maxlength="100"
                  show-count
                />
              </NFormItem>
            </NGi>
          </NGrid>

          <NFormItem label="问卷说明">
            <NInput
              v-model:value="formData.description"
              type="textarea"
              placeholder="请输入问卷说明（可选）"
              :rows="3"
              maxlength="500"
              show-count
            />
          </NFormItem>

          <NGrid :cols="3" :x-gap="16">
            <NGi>
              <NFormItem label="开始时间">
                <NDatePicker
                  v-model:value="formData.startTime"
                  type="datetime"
                  clearable
                  style="width: 100%"
                  placeholder="选择开始时间"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="结束时间">
                <NDatePicker
                  v-model:value="formData.endTime"
                  type="datetime"
                  clearable
                  style="width: 100%"
                  placeholder="选择结束时间"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="匿名参与">
                <NSwitch v-model:value="formData.anonymous" />
              </NFormItem>
            </NGi>
          </NGrid>
        </NCard>

        <!-- 题目设置 -->
        <NCard title="问卷题目" class="section-card">
          <div class="questions">
            <div
              v-for="(question, qIndex) in formData.questions"
              :key="qIndex"
              class="question-item"
            >
              <div class="question-header">
                <span class="question-label">题目 {{ qIndex + 1 }}</span>
                <NSpace>
                  <NSelect
                    v-model:value="question.questionType"
                    :options="questionTypeOptions"
                    style="width: 120px"
                  />
                  <NCheckbox v-model:checked="question.required">必填</NCheckbox>
                  <NButton
                    quaternary
                    circle
                    type="error"
                    size="small"
                    @click="removeQuestion(qIndex)"
                    :disabled="formData.questions.length <= 1"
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

              <!-- 选择题选项 -->
              <div v-if="isChoiceType(question.questionType)" class="options">
                <div
                  v-for="(option, oIndex) in question.options"
                  :key="oIndex"
                  class="option-item"
                >
                  <span class="option-prefix">{{ question.questionType === 'radio' ? '○' : '□' }}</span>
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
            </div>

            <NButton dashed block @click="addQuestion">
              <template #icon>
                <Icon icon="material-symbols:add" aria-hidden="true" />
              </template>
              添加题目
            </NButton>
          </div>
        </NCard>

        <!-- 操作按钮 -->
        <div class="form-actions">
          <NSpace justify="end">
            <NButton @click="handleCancel">取消</NButton>
            <NButton type="primary" :loading="submitting" @click="handleSubmit">
              {{ isEdit ? '保存修改' : '创建问卷' }}
            </NButton>
          </NSpace>
        </div>
      </NForm>
    </NCard>
  </div>
</template>

<style scoped>
.add-questionnaire-container {
  padding: 16px;
}

.form-card {
  border-radius: 8px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.header-title {
  font-size: 18px;
  font-weight: 600;
}

.section-card {
  margin-bottom: 16px;
  border-radius: 8px;
}

.questions {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.question-item {
  padding: 16px;
  background: var(--hover-bg-color);
  border: 1px solid #f0f0f0;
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
  color: #667eea;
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
  color: #999;
  font-size: 16px;
  width: 20px;
}

.form-actions {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid #f0f0f0;
}
</style>
