<template>
  <n-modal
    :show="show"
    preset="card"
    :title="isEdit ? '编辑问卷' : '新建问卷'"
    :style="{ width: '100%', maxWidth: '1400px' }"
    :mask-closable="false"
    :body-style="{ padding: '0', backgroundColor: '#f6f6f6' }"
    class="questionnaire-modal"
    @update:show="handleClose"
  >
    <div class="modal-content">
      <div class="left-panel">
        <n-card title="问卷题型" :bordered="false">
          <div class="type-buttons">
            <div class="type-btn" @click="handleAddQuestion(1)" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
              <n-icon size="24" aria-hidden="true"><document-outline /></n-icon>
              <span>单选题</span>
            </div>
            <div class="type-btn" @click="handleAddQuestion(2)" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
              <n-icon size="24" aria-hidden="true"><checkbox-outline /></n-icon>
              <span>多选题</span>
            </div>
          </div>
        </n-card>
      </div>

      <div class="main-panel">
        <div class="questionnaire-header" :style="headerStyle">
          <n-input
            v-model:value="formData.title"
            placeholder="问卷标题"
            size="large"
            class="title-input"
          />
          <n-input
            v-model:value="formData.explain"
            placeholder="问卷说明"
            size="large"
            class="explain-input"
          />
        </div>

        <div v-if="questionList.length === 0" class="empty-questions">
          <n-empty description="请从左边选择题型" />
        </div>

        <div v-else class="questions-list">
          <div
            v-for="(question, index) in questionList"
            :key="index"
            class="question-item"
          >
            <div class="question-header">
              <span class="question-number">{{ index + 1 }}</span>
              <n-button
                size="small"
                text
                type="error"
                @click="handleDeleteQuestion(index)"
              >
                <n-icon aria-hidden="true"><trash-outline /></n-icon>
              </n-button>
            </div>

            <n-input
              v-model:value="question.problem"
              placeholder="请输入题目"
              class="question-title"
            />

            <!-- 单选题选项 -->
            <div v-if="question.choiceType === '1'" class="options-list">
              <div
                v-for="(option, optIndex) in question.choiceValue"
                :key="optIndex"
                class="option-item"
              >
                <n-radio :label="''" />
                <n-input
                  v-model:value="question.choiceValue[optIndex]"
                  placeholder="选项内容"
                  style="flex: 1"
                />
                <n-button
                  size="small"
                  text
                  @click="handleDeleteOption(index, optIndex)"
                >
                  <n-icon aria-hidden="true"><close-outline /></n-icon>
                </n-button>
              </div>
              <n-button
                size="small"
                @click="handleAddOption(index)"
                style="margin-top: 8px"
              >
                <n-icon aria-hidden="true"><add-outline /></n-icon>
                添加选项
              </n-button>
              <div class="answer-setting">
                <span>答案：</span>
                <n-input
                  v-model:value="question.answer"
                  placeholder="如:1/2/3/4"
                  style="width: 100px"
                />
              </div>
            </div>

            <!-- 多选题选项 -->
            <div v-else-if="question.choiceType === '2'" class="options-list">
              <div
                v-for="(option, optIndex) in question.choiceValue"
                :key="optIndex"
                class="option-item"
              >
                <n-checkbox :label="''" />
                <n-input
                  v-model:value="question.choiceValue[optIndex]"
                  placeholder="选项内容"
                  style="flex: 1"
                />
                <n-button
                  size="small"
                  text
                  @click="handleDeleteOption(index, optIndex)"
                >
                  <n-icon aria-hidden="true"><close-outline /></n-icon>
                </n-button>
              </div>
              <n-button
                size="small"
                @click="handleAddOption(index)"
                style="margin-top: 8px"
              >
                <n-icon aria-hidden="true"><add-outline /></n-icon>
                添加选项
              </n-button>
              <div class="multi-settings">
                <span>最少选：</span>
                <n-input-number
                  v-model:value="question.minChoiceNum"
                  :min="1"
                  :max="question.choiceValue.length"
                  style="width: 80px"
                />
                <span>最多选：</span>
                <n-input-number
                  v-model:value="question.maxChoiceNum"
                  :min="1"
                  :max="question.choiceValue.length"
                  style="width: 80px"
                />
                <span>答案：</span>
                <n-input
                  v-model:value="question.answer"
                  placeholder="如:1,2,3,4"
                  style="width: 100px"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="right-panel">
        <n-card title="问卷设置" :bordered="false">
          <n-form label-placement="top" label-width="100px">
            <n-form-item label="问卷提交后">
              <n-input
                v-model:value="formData.showContent"
                placeholder="问卷提交后展示文字内容"
              />
            </n-form-item>

            <n-form-item label="开始时间">
              <n-date-picker
                v-model:value="startTime"
                type="datetime"
                clearable
                style="width: 100%"
              />
            </n-form-item>

            <n-form-item label="结束时间">
              <n-date-picker
                v-model:value="endTime"
                type="datetime"
                clearable
                style="width: 100%"
              />
            </n-form-item>

            <n-form-item label="问卷权限">
              <n-radio-group v-model:value="formData.authAllUser">
                <n-space vertical>
                  <n-radio :value="1">全部人</n-radio>
                  <n-radio :value="0">部分人</n-radio>
                </n-space>
              </n-radio-group>
            </n-form-item>

            <n-form-item v-if="formData.authAllUser === 0" label="选择人员">
              <div class="selected-users">
                <n-tag
                  v-for="user in selectedUsers"
                  :key="user.id"
                  closable
                  @close="handleRemoveUser(user)"
                >
                  {{ user.name }}
                </n-tag>
                <n-button size="small" @click="handleSelectUsers">
                  <n-icon aria-hidden="true"><add-outline /></n-icon>
                  添加
                </n-button>
              </div>
            </n-form-item>

            <n-form-item label="答题时间(分钟)">
              <n-input-number
                v-model:value="formData.usageTime"
                :min="0"
                :precision="0"
                placeholder="0或空为不限时间"
                style="width: 100%"
              />
            </n-form-item>

            <n-form-item label="随机N题">
              <n-input-number
                v-model:value="formData.random"
                :min="0"
                :precision="0"
                placeholder="0为全部题目"
                style="width: 100%"
              />
            </n-form-item>

            <n-form-item label="单选随机N题">
              <n-input-number
                v-model:value="formData.randomSingle"
                :min="0"
                :precision="0"
                placeholder="随机N题=单选N题+多选N题"
                style="width: 100%"
              />
            </n-form-item>

            <n-form-item label="多选随机N题">
              <n-input-number
                v-model:value="formData.randomMultiple"
                :min="0"
                :precision="0"
                placeholder="随机N题=单选N题+多选N题"
                style="width: 100%"
              />
            </n-form-item>

            <n-form-item label="单选每题N分">
              <n-input-number
                v-model:value="formData.singleScore"
                :min="1"
                :precision="0"
                placeholder="必填"
                style="width: 100%"
              />
            </n-form-item>

            <n-form-item label="多选每题N分">
              <n-input-number
                v-model:value="formData.mutipleScore"
                :min="1"
                :precision="0"
                placeholder="必填"
                style="width: 100%"
              />
            </n-form-item>

            <n-form-item label="答案公布">
              <n-select
                v-model:value="formData.publish"
                :options="publishOptions"
                placeholder="请选择"
                style="width: 100%"
              />
            </n-form-item>

            <n-form-item label="分数显示">
              <n-select
                v-model:value="formData.grade"
                :options="gradeOptions"
                placeholder="请选择"
                style="width: 100%"
              />
            </n-form-item>
          </n-form>

          <div class="action-buttons">
            <n-button @click="handlePreview">预览</n-button>
            <n-button type="primary" @click="handleSubmit">保存</n-button>
            <n-button type="primary" @click="handleSubmitAndPublish">保存并发布</n-button>
          </div>
        </n-card>
      </div>
    </div>
  </n-modal>
</template>

<script setup lang="ts">
import { getLocale } from '@/utils/format';
import { ref, computed, watch } from 'vue'
import {
  NModal, NCard, NInput, NButton, NIcon, NForm, NFormItem,
  NRadio, NRadioGroup, NCheckbox, NInputNumber, NDatePicker,
  NSelect, NSpace, NTag, NEmpty, useMessage
} from 'naive-ui'
import { saveQuestion } from '../api'

const props = defineProps<{
  show: boolean
  editData?: any
}>()

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void
  (e: 'success'): void
}>()

const message = useMessage()

const formData = ref({
  id: '',
  title: '',
  explain: '',
  showContent: '',
  backgroundPhoto: '',
  authAllUser: 1,
  authUser: [] as any[],
  usageTime: null as number | null,
  random: null as number | null,
  randomSingle: null as number | null,
  randomMultiple: null as number | null,
  singleScore: null as number | null,
  mutipleScore: null as number | null,
  publish: '0',
  grade: '0'
})

const questionList = ref<any[]>([])
const startTime = ref<number | null>(null)
const endTime = ref<number | null>(null)
const selectedUsers = ref<any[]>([])

const publishOptions = [
  { label: '不公布', value: '0' },
  { label: '提交后公布', value: '1' },
  { label: '问卷结束后公布', value: '2' }
]

const gradeOptions = [
  { label: '不显示', value: '0' },
  { label: '显示', value: '1' }
]

const headerStyle = computed(() => ({
  backgroundImage: formData.value.backgroundPhoto 
    ? `url(${formData.value.backgroundPhoto})` 
    : undefined,
  backgroundSize: '100% 100%'
}))

const isEdit = computed(() => !!props.editData?.id)

watch(() => props.show, (val) => {
  if (val) {
    if (props.editData) {
      initEditData()
    } else {
      resetForm()
    }
  }
})

const initEditData = () => {
  const data = props.editData
  formData.value = {
    id: data.id || '',
    title: data.title || '',
    explain: data.explain || '',
    showContent: data.showContent || '',
    backgroundPhoto: data.backgroundPhoto || '',
    authAllUser: data.authAllUser ?? 1,
    authUser: data.authUser || [],
    usageTime: data.usageTime ?? null,
    random: data.random ?? null,
    randomSingle: data.randomSingle ?? null,
    randomMultiple: data.randomMultiple ?? null,
    singleScore: data.singleScore ?? null,
    mutipleScore: data.mutipleScore ?? null,
    publish: String(data.publish || '0'),
    grade: String(data.grade || '0')
  }
  questionList.value = data.questionList || []
  selectedUsers.value = data.authUser || []
  startTime.value = data.startTime ? new Date(data.startTime).getTime() : null
  endTime.value = data.endTime ? new Date(data.endTime).getTime() : null
}

const resetForm = () => {
  formData.value = {
    id: '',
    title: '',
    explain: '',
    showContent: '',
    backgroundPhoto: '',
    authAllUser: 1,
    authUser: [],
    usageTime: null,
    random: null,
    randomSingle: null,
    randomMultiple: null,
    singleScore: null,
    mutipleScore: null,
    publish: '0',
    grade: '0'
  }
  questionList.value = []
  selectedUsers.value = []
  startTime.value = null
  endTime.value = null
}

const handleAddQuestion = (type: number) => {
  const newQuestion = {
    problem: '',
    choiceValue: ['选项1', '选项2'],
    choiceType: String(type),
    answer: '',
    sort: questionList.value.length + 1,
    minChoiceNum: 1,
    maxChoiceNum: type === 2 ? 99 : 1
  }
  questionList.value.push(newQuestion)
}

const handleDeleteQuestion = (index: number) => {
  questionList.value.splice(index, 1)
}

const handleAddOption = (questionIndex: number) => {
  const question = questionList.value[questionIndex]
  const optIndex = question.choiceValue.length + 1
  question.choiceValue.push(`选项${optIndex}`)
}

const handleDeleteOption = (questionIndex: number, optIndex: number) => {
  const question = questionList.value[questionIndex]
  if (question.choiceValue.length > 2) {
    question.choiceValue.splice(optIndex, 1)
  } else {
    message.warning('至少保留两个选项')
  }
}

const handleSelectUsers = () => {
  // TODO: 调用用户选择器
  selectedUsers.value.push({
    id: Date.now(),
    name: '用户' + Date.now()
  })
}

const handleRemoveUser = (user: any) => {
  selectedUsers.value = selectedUsers.value.filter(u => u.id !== user.id)
}

const validateForm = (): boolean => {
  if (!formData.value.title) {
    message.error('请填写问卷标题')
    return false
  }
  if (!formData.value.explain) {
    message.error('请填写问卷说明')
    return false
  }
  if (questionList.value.length === 0) {
    message.error('请插入题目')
    return false
  }
  if (!formData.value.singleScore) {
    message.error('单选每题N分为必填项')
    return false
  }
  if (!formData.value.mutipleScore) {
    message.error('多选每题N分为必填项')
    return false
  }
  return true
}

const formatDate = (date: number | null): string => {
  if (!date) return ''
  return new Date(date).toLocaleString(getLocale())
}

const handleSubmit = async (publishNow = false) => {
  if (!validateForm()) return

  try {
    const submitData = {
      ...formData.value,
      questionList: questionList.value,
      authUser: selectedUsers.value,
      startTime: formatDate(startTime.value),
      endTime: formatDate(endTime.value),
      usageTime: formData.value.usageTime || 0,
      random: formData.value.random || 0,
      randomSingle: formData.value.randomSingle || null,
      randomMultiple: formData.value.randomMultiple || null
    }

    const res = await saveQuestion(submitData)
    if (res.code === 0) {
      message.success('保存成功')
      emit('success')
      handleClose()
    } else {
      message.error(res.message || '保存失败')
    }
  } catch (error) {
    message.error('保存失败')
  }
}

const handleSubmitAndPublish = () => {
  handleSubmit(true)
}

const handlePreview = () => {
  if (!formData.value.title) {
    message.error('请填写问卷标题')
    return
  }
  if (!formData.value.explain) {
    message.error('请填写问卷说明')
    return
  }
  message.info('预览功能开发中')
}

const handleClose = () => {
  emit('update:show', false)
}
</script>

<style scoped>
.modal-content {
  display: flex;
  min-height: calc(100vh - 120px);
  gap: 16px;
  padding: 16px;
}

.left-panel {
  width: 200px;
  flex-shrink: 0;
}

.left-panel :deep(.n-card) {
  height: fit-content;
}

.type-buttons {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.type-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 6px;
  cursor: pointer;
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
}

.type-btn:hover {
  background: #e6f4ff;
  color: #1890ff;
}

.main-panel {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.questionnaire-header {
  background: rgb(var(--container-bg-color));
  padding: 16px;
  border-radius: 8px;
}

.title-input {
  margin-bottom: 8px;
}

.empty-questions {
  padding: 60px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  border: 2px dashed #1890ff;
}

.questions-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.question-item {
  background: rgb(var(--container-bg-color));
  padding: 16px;
  border-radius: 8px;
}

.question-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.question-number {
  background: #1890ff;
  color: #fff;
  padding: 4px 12px;
  border-radius: 4px;
  font-weight: 600;
}

.question-title {
  margin-bottom: 12px;
}

.options-list {
  padding-left: 24px;
}

.option-item {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.answer-setting,
.multi-settings {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px dashed #eee;
}

.right-panel {
  width: 300px;
  flex-shrink: 0;
}

.right-panel :deep(.n-card) {
  height: fit-content;
}

.selected-users {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.action-buttons {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 16px;
}

.action-buttons :deep(.n-button) {
  width: 100%;
}
</style>
