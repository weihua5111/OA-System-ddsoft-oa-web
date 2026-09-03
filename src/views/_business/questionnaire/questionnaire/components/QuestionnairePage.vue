<template>
  <n-modal
    :show="show"
    preset="card"
    :title="questionnaireData?.title || '问卷答题'"
    :style="{ width: '100%', maxWidth: '800px' }"
    :mask-closable="false"
    @update:show="handleClose"
  >
    <div class="questionnaire-page" v-if="questionnaireData">
      <!-- 倒计时 -->
      <div v-if="remainingTime > 0 && questionnaireData.usageTime > 0" class="countdown">
        <n-icon size="20" aria-hidden="true"><time-outline /></n-icon>
        <span>剩余时间：{{ formatTime(remainingTime) }}</span>
      </div>

      <!-- 问卷说明 -->
      <div class="questionnaire-intro">
        <p>{{ questionnaireData.explain }}</p>
      </div>

      <!-- 答题区域 -->
      <div class="questions-area">
        <div
          v-for="(question, index) in currentQuestions"
          :key="index"
          class="question-item"
        >
          <div class="question-header">
            <span class="question-num">{{ index + 1 }}.</span>
            <span class="question-content">{{ question.problem }}</span>
            <n-tag v-if="question.choiceType === '1'" type="info" size="small">单选</n-tag>
            <n-tag v-else type="warning" size="small">多选</n-tag>
          </div>

          <div class="options-list">
            <!-- 单选题 -->
            <n-radio-group
              v-if="question.choiceType === '1'"
              v-model:value="answers[question.sort - 1]"
              class="radio-group"
            >
              <n-space vertical>
                <n-radio
                  v-for="(option, optIndex) in question.choiceValue"
                  :key="optIndex"
                  :value="optIndex"
                  :label="formatOption(option)"
                  class="option-item"
                />
              </n-space>
            </n-radio-group>

            <!-- 多选题 -->
            <n-checkbox-group
              v-else
              v-model:value="multiAnswers[question.sort - 1]"
              class="checkbox-group"
            >
              <n-space vertical>
                <n-checkbox
                  v-for="(option, optIndex) in question.choiceValue"
                  :key="optIndex"
                  :value="optIndex"
                  :label="formatOption(option)"
                  class="option-item"
                />
              </n-space>
            </n-checkbox-group>
          </div>

          <!-- 提示选择数量 -->
          <div v-if="question.choiceType === '2'" class="choice-hint">
            请选择 {{ question.minChoiceNum || 1 }}
            <span v-if="question.maxChoiceNum !== question.choiceValue.length">
              ~{{ question.maxChoiceNum || question.choiceValue.length }}
            </span>
            项
          </div>
        </div>
      </div>

      <!-- 提交按钮 -->
      <div class="submit-area">
        <n-button
          type="primary"
          size="large"
          :loading="submitting"
          @click="handleSubmit"
        >
          提交答卷
        </n-button>
      </div>

      <!-- 提交结果 -->
      <div v-if="showResult" class="result-area">
        <n-result
          :status="submitSuccess ? 'success' : 'error'"
          :title="submitSuccess ? '提交成功' : '提交失败'"
          :description="submitSuccess ? (questionnaireData.showContent || '感谢您的参与！') : '请稍后重试'"
        >
          <template #footer>
            <n-button @click="handleClose">关闭</n-button>
          </template>
        </n-result>
      </div>
    </div>

    <div v-else class="loading">
      <n-spin size="large" description="加载问卷中..." />
    </div>
  </n-modal>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import {
  NModal, NButton, NIcon, NTag, NRadio, NRadioGroup,
  NCheckbox, NCheckboxGroup, NSpace, NResult, NSpin, NAlert,
  useMessage
} from 'naive-ui'
import { previewQuestionnaire, submitAnswer } from '../api'

const props = defineProps<{
  show: boolean
  questionnaireId?: string | null
}>()

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void
  (e: 'submit-success'): void
}>()

const message = useMessage()

const questionnaireData = ref<any>(null)
const currentQuestions = ref<any[]>([])
const answers = ref<(number | null)[]>([])
const multiAnswers = ref<(number[])[]>([])
const submitting = ref(false)
const submitSuccess = ref(false)
const showResult = ref(false)
const remainingTime = ref(0)
let timer: ReturnType<typeof setInterval> | null = null

watch(() => props.show, async (val) => {
  if (val && props.questionnaireId) {
    await loadQuestionnaire()
  }
})

watch(() => props.questionnaireId, async (val) => {
  if (val && props.show) {
    await loadQuestionnaire()
  }
})

const loadQuestionnaire = async () => {
  if (!props.questionnaireId) return
  
  try {
    const res = await previewQuestionnaire({ id: props.questionnaireId })
    if (res.code === 0) {
      questionnaireData.value = res.data
      currentQuestions.value = res.data.questionList || []
      
      // 初始化答案数组
      answers.value = new Array(currentQuestions.value.length).fill(null)
      multiAnswers.value = currentQuestions.value.map(() => [])
      
      // 启动倒计时
      if (res.data.usageTime > 0) {
        remainingTime.value = res.data.usageTime * 60
        startTimer()
      }
    }
  } catch (error) {
    message.error('加载问卷失败')
  }
}

const startTimer = () => {
  if (timer) clearInterval(timer)
  timer = setInterval(() => {
    if (remainingTime.value > 0) {
      remainingTime.value--
    } else {
      handleSubmit()
    }
  }, 1000)
}

const stopTimer = () => {
  if (timer) {
    clearInterval(timer)
    timer = null
  }
}

const formatTime = (seconds: number): string => {
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
}

const formatOption = (option: string): string => {
  return option.replace(/<[^>]+>/g, '')
}

const handleSubmit = async () => {
  stopTimer()
  submitting.value = true
  
  try {
    // 构建提交数据
    const submitData: any = {
      questionnaireId: props.questionnaireId,
      answers: []
    }
    
    currentQuestions.value.forEach((question, index) => {
      if (question.choiceType === '1') {
        // 单选题
        if (answers.value[index] !== null) {
          submitData.answers.push({
            questionIndex: index,
            answer: String(answers.value[index])
          })
        }
      } else {
        // 多选题
        if (multiAnswers.value[index]?.length > 0) {
          submitData.answers.push({
            questionIndex: index,
            answer: multiAnswers.value[index].sort().join(',')
          })
        }
      }
    })
    
    const res = await submitAnswer(submitData)
    if (res.code === 0) {
      submitSuccess.value = true
      showResult.value = true
      emit('submit-success')
      message.success('提交成功')
    } else {
      submitSuccess.value = false
      showResult.value = true
      message.error(res.message || '提交失败')
    }
  } catch (error) {
    submitSuccess.value = false
    showResult.value = true
    message.error('提交失败')
  } finally {
    submitting.value = false
  }
}

const handleClose = () => {
  stopTimer()
  showResult.value = false
  emit('update:show', false)
}

onUnmounted(() => {
  stopTimer()
})
</script>

<style scoped>
.questionnaire-page {
  padding: 16px;
}

.countdown {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  background: #fff7e6;
  border: 1px solid #ffd591;
  border-radius: 8px;
  margin-bottom: 16px;
  color: #fa8c16;
  font-weight: 500;
}

.questionnaire-intro {
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  margin-bottom: 24px;
  color: #666;
  line-height: 1.6;
}

.questions-area {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.question-item {
  padding: 20px;
  background: rgb(var(--container-bg-color));
  border: 1px solid #f0f0f0;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}

.question-header {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-bottom: 16px;
}

.question-num {
  font-weight: 600;
  color: #1890ff;
  font-size: 16px;
}

.question-content {
  flex: 1;
  font-size: 16px;
  color: #333;
  line-height: 1.6;
}

.options-list {
  padding-left: 24px;
}

.option-item {
  padding: 12px 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  margin-bottom: 8px;
  border: 1px solid transparent;
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
}

.option-item:hover {
  background: #f0f7ff;
  border-color: #1890ff;
}

.radio-group,
.checkbox-group {
  width: 100%;
}

.choice-hint {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px dashed #eee;
  font-size: 12px;
  color: #999;
}

.submit-area {
  margin-top: 32px;
  text-align: center;
  padding-top: 24px;
  border-top: 1px solid #f0f0f0;
}

.result-area {
  margin-top: 24px;
  padding: 32px;
  text-align: center;
}

.loading {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 300px;
}
</style>
