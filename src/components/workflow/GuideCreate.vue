/**
 * GuideCreate - 流程创建向导组件
 *
 * 功能:
 * 1. 多步骤引导流程创建向导
 * 2. 表单验证
 * 3. 步骤管理
 * 4. 完成回调
 */
<script setup lang="ts">
import { ref, computed, watch, provide } from 'vue';
import {
  NSteps,
  NStep,
  NForm,
  NFormItem,
  NInput,
  NSelect,
  NInputNumber,
  NButton,
  NSpace,
  NCard,
  NGrid,
  NGi,
  NAlert,
  NSpin,
  useMessage
} from 'naive-ui';
import type { FormItemRule } from 'naive-ui';
import { fetchOneProcess, fetchSaveModel, fetchDeployModel } from '@/service/api/workflow';

defineOptions({ name: 'GuideCreate' });

interface GuideStep {
  /** 步骤key */
  key: string;
  /** 步骤标题 */
  title: string;
  /** 步骤描述 */
  description?: string;
  /** 是否完成 */
  finished?: boolean;
}

interface Props {
  /** 流程定义ID（流程定义） */
  procId?: string;
  /** 步骤列表 */
  steps?: GuideStep[];
  /** 是否显示步骤条 */
  showSteps?: boolean;
  /** 是否显示完成提示 */
  showSuccessAlert?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  procId: '',
  steps: () => [
    { key: 'basic', title: '基本信息', description: '设置流程名称和分类' },
    { key: 'form', title: '表单设计', description: '设计流程表单字段' },
    { key: 'steps', title: '步骤设置', description: '配置审批节点' },
    { key: 'settings', title: '流程设置', description: '设置权限和规则' }
  ],
  showSteps: true,
  showSuccessAlert: true
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: any): void;
  (e: 'complete', data: CreateProcessData): void;
  (e: 'cancel'): void;
  (e: 'stepChange', step: GuideStep, index: number): void;
}>();

const message = useMessage();

// 状态
const loading = ref(false);
const submitting = ref(false);
const currentStep = ref(0);
const formRef = ref<any>(null);

// 表单数据
const formData = ref<CreateProcessData>({
  // 基本信息
  name: '',
  key: '',
  categoryId: '',
  description: '',
  icon: '',
  color: '#1890ff',

  // 表单配置
  formName: '',
  formFields: [],

  // 步骤配置
  stepList: [],

  // 权限设置
  authorities: [],

  // 高级设置
  urgencyOptions: ['general', 'urgent', 'very_urgent'],
  allowWithdraw: true,
  allowUrge: true,
  allowCc: true,
  dueDateType: 'none',
  dueDateDays: 7
});

// 验证规则
const rules: Record<string, FormItemRule[]> = {
  name: [
    { required: true, message: '请输入流程名称', trigger: 'blur' }
  ],
  key: [
    { required: true, message: '请输入流程标识', trigger: 'blur' },
    { pattern: /^[a-z][a-z0-9_]*$/, message: '流程标识以小写字母开头，只能包含小写字母、数字和下划线', trigger: 'blur' }
  ],
  categoryId: [
    { required: true, message: '请选择流程分类', trigger: 'change' }
  ]
};

// 分类选项
const categoryOptions = ref<Array<{ label: string; value: string }>>([
  { label: '行政办公', value: 'admin' },
  { label: '人事管理', value: 'hr' },
  { label: '财务报销', value: 'finance' },
  { label: '采购审批', value: 'purchase' },
  { label: '其他', value: 'other' }
]);

// 紧急程度选项
const urgencyOptions = [
  { label: '一般', value: 'general' },
  { label: '紧急', value: 'urgent' },
  { label: '非常紧急', value: 'very_urgent' }
];

// 到期时间类型选项
const dueDateOptions = [
  { label: '不设置', value: 'none' },
  { label: '按工作日', value: 'workday' },
  { label: '按自然日', value: 'calendarday' }
];

// 当前步骤信息
const currentStepInfo = computed(() => props.steps[currentStep.value]);

// 是否是最后一步
const isLastStep = computed(() => currentStep.value === props.steps.length - 1);

// 是否是第一步
const isFirstStep = computed(() => currentStep.value === 0);

// 总步骤数
const totalSteps = computed(() => props.steps.length);

// 步骤状态
const stepStatus = computed(() => {
  return props.steps.map((step, index) => {
    if (index < currentStep.value) return 'finish';
    if (index === currentStep.value) return 'process';
    return 'wait';
  });
});

// 加载流程数据
async function loadProcessData() {
  if (!props.procId) return;

  loading.value = true;
  try {
    const data = await fetchOneProcess(props.procId);
    if (data) {
      formData.value = {
        ...formData.value,
        name: data.name || '',
        key: data.key || '',
        categoryId: data.categoryId || '',
        description: data.description || '',
        icon: data.icon || '',
        color: data.color || '#1890ff'
      };
    }
  } catch (error) {
    console.error('加载流程数据失败:', error);
    message.error('加载流程数据失败');
  } finally {
    loading.value = false;
  }
}

// 验证当前步骤
async function validateCurrentStep(): Promise<boolean> {
  if (!formRef.value) return true;

  try {
    await formRef.value.validate();
    return true;
  } catch {
    return false;
  }
}

// 下一步
async function nextStep() {
  const valid = await validateCurrentStep();
  if (!valid) return;

  if (isLastStep.value) {
    await submit();
  } else {
    currentStep.value++;
    emit('stepChange', currentStepInfo.value, currentStep.value);
  }
}

// 上一步
function prevStep() {
  if (!isFirstStep.value) {
    currentStep.value--;
    emit('stepChange', currentStepInfo.value, currentStep.value);
  }
}

// 提交创建
async function submit() {
  submitting.value = true;
  try {
    // 保存流程
    const result = await fetchSaveModel({
      id: props.procId,
      name: formData.value.name,
      key: formData.value.key,
      categoryId: formData.value.categoryId,
      description: formData.value.description,
      icon: formData.value.icon,
      color: formData.value.color
    });

    if (result) {
      // 部署流程
      if (props.procId) {
        await fetchDeployModel(props.procId);
      }

      message.success('流程创建成功');
      emit('complete', formData.value);
    }
  } catch (error) {
    console.error('创建流程失败:', error);
    message.error('创建流程失败');
  } finally {
    submitting.value = false;
  }
}

// 取消
function cancel() {
  emit('cancel');
}

// 跳转到指定步骤
function goToStep(index: number) {
  if (index < currentStep.value) {
    currentStep.value = index;
    emit('stepChange', currentStepInfo.value, currentStep.value);
  }
}

// 重置表单
function reset() {
  formData.value = {
    name: '',
    key: '',
    categoryId: '',
    description: '',
    icon: '',
    color: '#1890ff',
    formName: '',
    formFields: [],
    stepList: [],
    authorities: [],
    urgencyOptions: ['general', 'urgent', 'very_urgent'],
    allowWithdraw: true,
    allowUrge: true,
    allowCc: true,
    dueDateType: 'none',
    dueDateDays: 7
  };
  currentStep.value = 0;
}

// 生成流程标识
watch(() => formData.value.name, (val) => {
  if (val && !formData.value.key) {
    formData.value.key = val
      .toLowerCase()
      .replace(/[^a-z0-9\u4e00-\u9fa5]/g, '')
      .replace(/([a-z])([A-Z])/g, '$1_$2')
      .replace(/[\u4e00-\u9fa5]/g, '')
      .substring(0, 20);
  }
});

// 暴露给子组件
provide('guideFormData', formData);
provide('guideCurrentStep', currentStep);

// 暴露方法
defineExpose({
  nextStep,
  prevStep,
  submit,
  reset,
  goToStep,
  validateCurrentStep,
  formData
});

// 类型定义
interface CreateProcessData {
  name: string;
  key: string;
  categoryId: string;
  description: string;
  icon: string;
  color: string;
  formName: string;
  formFields: any[];
  stepList: any[];
  authorities: any[];
  urgencyOptions: string[];
  allowWithdraw: boolean;
  allowUrge: boolean;
  allowCc: boolean;
  dueDateType: string;
  dueDateDays: number;
}
</script>

<template>
  <div class="guide-create">
    <NSpin :show="loading">
      <!-- 步骤条 -->
      <div v-if="showSteps" class="guide-steps">
        <NSteps
          :current="currentStep"
          :status="stepStatus"
          @update:current="goToStep"
        >
          <NStep
            v-for="step in steps"
            :key="step.key"
            :title="step.title"
            :description="step.description"
          />
        </NSteps>
      </div>

      <!-- 步骤内容 -->
      <div class="guide-content">
        <NCard :title="currentStepInfo.title" size="small">
          <template #header-extra>
            <span class="step-indicator">
              第{{ currentStep + 1 }} / {{ totalSteps }}步
            </span>
          </template>

          <!-- 基本信息步骤 -->
          <NForm
            v-if="currentStepInfo.key === 'basic'"
            ref="formRef"
            :model="formData"
            :rules="rules"
            label-placement="left"
            label-width="100"
          >
            <NGrid :cols="2" :x-gap="24">
              <NGi>
                <NFormItem label="流程名称" path="name" required>
                  <NInput
                    v-model:value="formData.name"
                    placeholder="请输入流程名称"
                    maxlength="50"
                  />
                </NFormItem>
              </NGi>

              <NGi>
                <NFormItem label="流程标识" path="key" required>
                  <NInput
                    v-model:value="formData.key"
                    placeholder="请输入流程标识"
                    :disabled="!!procId"
                    maxlength="30"
                  />
                </NFormItem>
              </NGi>

              <NGi>
                <NFormItem label="流程分类" path="categoryId" required>
                  <NSelect
                    v-model:value="formData.categoryId"
                    :options="categoryOptions"
                    placeholder="请选择流程分类"
                  />
                </NFormItem>
              </NGi>

              <NGi>
                <NFormItem label="流程颜色">
                  <NInput
                    v-model:value="formData.color"
                    type="color"
                    style="width: 100px;"
                  />
                </NFormItem>
              </NGi>

              <NGi :span="2">
                <NFormItem label="流程描述">
                  <NInput
                    v-model:value="formData.description"
                    type="textarea"
                    placeholder="请输入流程描述"
                    :rows="3"
                    maxlength="200"
                  />
                </NFormItem>
              </NGi>
            </NGrid>
          </NForm>

          <!-- 表单设计步骤 -->
          <div v-else-if="currentStepInfo.key === 'form'" class="form-design">
            <NAlert type="info" :show-icon="false" style="margin-bottom: 16px;">
              <template #default>
                表单设计功能正在开发中，可使用动态表单组件设计表单。
              </template>
            </NAlert>
            <NGrid :cols="1">
              <NGi>
                <NFormItem label="表单名称">
                  <NInput
                    v-model:value="formData.formName"
                    placeholder="请输入表单名称"
                  />
                </NFormItem>
              </NGi>
            </NGrid>
          </div>

          <!-- 步骤设置步骤 -->
          <div v-else-if="currentStepInfo.key === 'steps'" class="steps-design">
            <NAlert type="info" :show-icon="false" style="margin-bottom: 16px;">
              <template #default>
                步骤设置功能正在开发中，可使用BPMN编辑器设计流程步骤。
              </template>
            </NAlert>
          </div>

          <!-- 流程设置步骤 -->
          <NForm
            v-else-if="currentStepInfo.key === 'settings'"
            :model="formData"
            label-placement="left"
            label-width="120"
          >
            <NGrid :cols="2" :x-gap="24">
              <NGi>
                <NFormItem label="允许紧急程度">
                  <NSelect
                    v-model:value="formData.urgencyOptions"
                    :options="urgencyOptions"
                    multiple
                    placeholder="请选择允许的紧急程度"
                  />
                </NFormItem>
              </NGi>

              <NGi>
                <NFormItem label="到期时间">
                  <NSelect
                    v-model:value="formData.dueDateType"
                    :options="dueDateOptions"
                    placeholder="请选择到期时间类型"
                  />
                </NFormItem>
              </NGi>

              <NGi v-if="formData.dueDateType !== 'none'">
                <NFormItem label="处理时限(天)">
                  <NInputNumber
                    v-model:value="formData.dueDateDays"
                    :min="1"
                    :max="365"
                  />
                </NFormItem>
              </NGi>

              <NGi :span="2">
                <NFormItem label="权限设置">
                  <NSpace vertical>
                    <NSelect
                      v-model:value="formData.authorities"
                      multiple
                      placeholder="请选择有权发起该流程的用户"
                      disabled
                    />
                  </NSpace>
                </NFormItem>
              </NGi>
            </NGrid>
          </NForm>
        </NCard>
      </div>

      <!-- 底部操作栏 -->
      <div class="guide-footer">
        <NSpace justify="space-between">
          <NSpace>
            <NButton @click="cancel">取消</NButton>
          </NSpace>

          <NSpace>
            <NButton
              v-if="!isFirstStep"
              @click="prevStep"
            >
              <template #icon>
                <Icon icon="material-symbols:chevron-left" aria-hidden="true" />
              </template>
              上一步
            </NButton>

            <NButton
              v-if="isLastStep"
              type="primary"
              :loading="submitting"
              @click="submit"
            >
              <template #icon>
                <Icon icon="material-symbols:check" aria-hidden="true" />
              </template>
              完成创建
            </NButton>

            <NButton
              v-else
              type="primary"
              @click="nextStep"
            >
              下一步
              <template #icon>
                <Icon icon="material-symbols:chevron-right" aria-hidden="true" />
              </template>
            </NButton>
          </NSpace>
        </NSpace>
      </div>

      <!-- 成功提示 -->
      <NAlert
        v-if="showSuccessAlert"
        type="success"
        title="流程创建成功"
        :show-icon="false"
        style="margin-top: 16px; display: none;"
      >
        <template #default>
          流程已成功创建，您可以在流程管理中查看和编辑。
        </template>
      </NAlert>
    </NSpin>
  </div>
</template>

<style scoped>
.guide-create {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.guide-steps {
  padding: 16px 24px;
  background: var(--n-color);
  border-radius: 8px;
}

.step-indicator {
  font-size: 13px;
  color: var(--n-text-color-3);
}

.guide-content {
  min-height: 300px;
}

.guide-footer {
  padding: 16px 24px;
  background: var(--n-color);
  border-radius: 8px;
}

.form-design,
.steps-design {
  min-height: 200px;
}
</style>
