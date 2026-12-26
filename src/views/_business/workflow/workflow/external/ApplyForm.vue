<script setup lang="ts">
/**
 * 外部使用 - 外部申请表单页面
 * 对应j前端 external/task.vue
 * 功能：外部用户填写表单发起流程申请
 */
import { defineOptions } from 'vue';
import { computed, h, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NAlert,
  NButton,
  NCard,
  NCheckbox,
  NCheckboxGroup,
  NDatePicker,
  NDivider,
  NEmpty,
  NForm,
  NFormItem,
  NFormItemGi,
  NGi,
  NGrid,
  NIcon,
  NImage,
  NImageGroup,
  NInput,
  NInputGroup,
  NInputNumber,
  NRadio,
  NRadioGroup,
  NRate,
  NResult,
  NScrollbar,
  NSelect,
  NSlider,
  NSpace,
  NSpin,
  NSwitch,
  NTag,
  NText,
  useDialog,
  useMessage
} from 'naive-ui';
import type { SelectOption as NSelectOption } from 'naive-ui';
import {
  ArrowBackOutline,
  CheckmarkCircleOutline,
  CloudUploadOutline,
  RefreshOutline,
  SearchOutline
} from '@vicons/ionicons5';
import { fetchExternalApply, fetchExternalStart } from '@/service/api/workflow';
import type { ExternalApplyResp, ExternalStartDTO, FormField } from '@/service/api/workflow/types';
import { $t } from '@/locales';

/** 视图实际使用、但服务类型尚未声明的表单字段扩展属性 */
type ApplyFormField = FormField & {
  fieldId?: string;
  maxLength?: number;
  min?: number;
  max?: number;
  precision?: number;
};

/** 外部申请详情：后端实际回传步骤/表单/字段与图标，服务类型暂未覆盖 */
type ExternalApplyDetail = ExternalApplyResp & {
  icon?: string;
  stepId?: string;
  taskId?: string;
  formId?: string | number;
  formVersion?: string | number;
  formFields?: ApplyFormField[];
};

// 导入 Icon（用于模板中）

defineOptions({ name: 'WorkflowExternalApplyForm' });

const route = useRoute();
const router = useRouter();
const message = useMessage();
const dialog = useDialog();

// 状态
const loading = ref(false);
const submitting = ref(false);
const submitSuccess = ref(false);
const isPreviewMode = ref(false);

// 申请信息
const applyInfo = ref<ExternalApplyDetail | null>(null);

// 表单数据
const formData = reactive<Record<string, any>>({});

// 表单规则
const formRules = reactive<Record<string, any>>({});

// 必填字段
const requiredFields = ref<string[]>([]);

// 动态表单字段定义
const formFields = ref<ApplyFormField[]>([]);

// 步骤信息
const currentStepInfo = reactive({
  stepId: '',
  taskId: '',
  formId: '',
  formVersion: ''
});

// 提交结果
const submitResult = reactive({
  instId: '',
  taskId: '',
  sn: ''
});

// 计算属性

/** 是否是预览模式 */
const isPreview = computed(() => {
  return route.query.mode === 'preview' || isPreviewMode.value;
});

/** 表单是否有效 */
const isFormValid = computed(() => {
  // 检查必填字段
  for (const field of requiredFields.value) {
    if (!formData[field] || String(formData[field]).trim() === '') {
      return false;
    }
  }
  return true;
});

/** 流程图标 */
const flowIcon = computed(() => {
  if (applyInfo.value?.icon) {
    return applyInfo.value.icon;
  }
  return null;
});

/** 流程名称 */
const flowName = computed(() => {
  return applyInfo.value?.definitionName || '流程申请';
});

/** 流程说明 */
const flowDescription = computed(() => {
  return applyInfo.value?.description || '请填写以下信息提交申请。';
});

// 方法

/**
 * 加载申请信息
 */
async function loadApplyInfo() {
  const procId = route.query.procId as string;
  if (!procId) {
    message.error('缺少流程ID参数');
    return;
  }

  loading.value = true;
  try {
    const res = await fetchExternalApply(procId);
    if (res.data) {
      // 服务类型 ExternalApplyResp 未覆盖后端实际回传的步骤/表单字段，按视图扩展类型收窄
      const detail = res.data as ExternalApplyDetail;
      applyInfo.value = detail;

      // 设置步骤信息
      if (detail.stepId) {
        currentStepInfo.stepId = detail.stepId;
      }
      if (detail.taskId) {
        currentStepInfo.taskId = detail.taskId;
      }
      if (detail.formId) {
        currentStepInfo.formId = String(detail.formId);
      }
      if (detail.formVersion) {
        currentStepInfo.formVersion = String(detail.formVersion);
      }

      // 处理表单字段
      if (detail.formFields) {
        formFields.value = detail.formFields;
        initFormFields(detail.formFields);
      }

      // 处理必填字段
      if (detail.requiredFields) {
        requiredFields.value = detail.requiredFields;
        initFormRules(detail.requiredFields);
      }
    } else {
      message.error('无法加载申请信息');
    }
  } catch (error: any) {
    message.error(error?.message || '加载申请信息失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 初始化表单字段
 */
function initFormFields(fields: any[]) {
  for (const field of fields) {
    // 设置默认值
    if (field.defaultValue !== undefined) {
      formData[field.fieldId] = field.defaultValue;
    } else {
      // 根据字段类型设置默认值
      switch (field.type) {
        case 'number':
        case 'inputNumber':
          formData[field.fieldId] = 0;
          break;
        case 'switch':
          formData[field.fieldId] = false;
          break;
        case 'checkbox':
        case 'multiSelect':
          formData[field.fieldId] = [];
          break;
        default:
          formData[field.fieldId] = '';
      }
    }
  }
}

/**
 * 初始化表单验证规则
 */
function initFormRules(requiredFields: string[]) {
  for (const fieldId of requiredFields) {
    formRules[fieldId] = {
      required: true,
      message: '此字段为必填项',
      trigger: ['blur', 'change']
    };
  }
}

/**
 * 渲染动态表单字段
 */
function renderFormField(field: ApplyFormField) {
  const commonProps = {
    placeholder: field.label + (field.required ? ' (必填)' : ''),
    disabled: isPreview.value,
    clearable: true
  };

  switch (field.type) {
    case 'input':
    case 'text':
      return h(NInput, {
        value: formData[field.id],
        'onUpdate:value': (val: any) => {
          formData[field.id] = val;
        },
        maxlength: field.maxLength || 200,
        showCount: true,
        ...commonProps
      });

    case 'inputNumber':
    case 'number':
      return h(NInputNumber, {
        value: formData[field.id],
        'onUpdate:value': (val: any) => {
          formData[field.id] = val;
        },
        min: field.min,
        max: field.max,
        precision: field.precision || 0,
        ...commonProps
      });

    case 'textarea':
      return h(NInput, {
        value: formData[field.id],
        'onUpdate:value': (val: any) => {
          formData[field.id] = val;
        },
        type: 'textarea',
        rows: 3,
        maxlength: field.maxLength || 500,
        showCount: true,
        ...commonProps
      });

    case 'select':
    case 'multiSelect':
      return h(NSelect, {
        value: formData[field.id],
        'onUpdate:value': (val: any) => {
          formData[field.id] = val;
        },
        options: (field.options || []) as NSelectOption[],
        multiple: field.type === 'multiSelect',
        ...commonProps
      });

    case 'radio':
      return h(
        NRadioGroup,
        {
          value: formData[field.id],
          'onUpdate:value': (val: any) => {
            formData[field.id] = val;
          },
          ...commonProps
        },
        {
          default: () =>
            (field.options || []).map((opt: any) =>
              h(NRadio, { key: opt.value, value: opt.value }, { default: () => opt.label })
            )
        }
      );

    case 'checkbox':
      return h(
        NCheckboxGroup,
        {
          value: formData[field.id] || [],
          'onUpdate:value': (val: any) => {
            formData[field.id] = val;
          },
          ...commonProps
        },
        {
          default: () =>
            (field.options || []).map((opt: any) =>
              h(NCheckbox, { key: opt.value, value: opt.value }, { default: () => opt.label })
            )
        }
      );

    case 'switch':
      return h(NSwitch, {
        value: formData[field.id],
        'onUpdate:value': (val: any) => {
          formData[field.id] = val;
        },
        ...commonProps
      });

    case 'date':
    case 'datePicker':
      return h(NDatePicker, {
        value: formData[field.id],
        'onUpdate:value': (val: any) => {
          formData[field.id] = val;
        },
        type: 'date',
        ...commonProps
      });

    case 'datetime':
      return h(NDatePicker, {
        value: formData[field.id],
        'onUpdate:value': (val: any) => {
          formData[field.id] = val;
        },
        type: 'datetime',
        ...commonProps
      });

    case 'daterange':
      return h(NDatePicker, {
        value: formData[field.id],
        'onUpdate:value': (val: any) => {
          formData[field.id] = val;
        },
        type: 'daterange',
        ...commonProps
      });

    case 'slider':
      return h(NSlider, {
        value: formData[field.id] || 0,
        'onUpdate:value': (val: any) => {
          formData[field.id] = val;
        },
        min: field.min || 0,
        max: field.max || 100,
        ...commonProps
      });

    case 'rate':
      return h(NRate, {
        value: formData[field.id] || 0,
        'onUpdate:value': (val: any) => {
          formData[field.id] = val;
        },
        ...commonProps
      });

    default:
      return h(NInput, {
        value: formData[field.id],
        'onUpdate:value': (val: any) => {
          formData[field.id] = val;
        },
        ...commonProps
      });
  }
}

/**
 * 提交申请
 */
async function handleSubmit() {
  if (!isFormValid.value) {
    message.warning('请填写所有必填项');
    return;
  }

  // 确认提交
  dialog.warning({
    title: '确认提交',
    content: '确定要提交申请吗？提交后将无法修改。',
    positiveText: '确定提交',
    negativeText: '取消',
    onPositiveClick: async () => {
      await submitApplication();
    }
  });
}

/**
 * 执行提交
 */
async function submitApplication() {
  submitting.value = true;
  try {
    const procId = route.query.procId as string;

    // 构建启动数据
    const startData: ExternalStartDTO = {
      definitionId: procId,
      formData: { ...formData }
    };

    // 如果有业务标题
    if (formData.title) {
      startData.title = formData.title;
    }

    // 如果有业务编码
    if (formData.businessKey) {
      startData.businessKey = formData.businessKey;
    }

    // 调用外部启动接口
    const res = await fetchExternalStart(startData);

    if (res.data) {
      // 保存结果
      submitResult.instId = res.data.instId || '';
      submitResult.taskId = res.data.taskId || '';
      submitResult.sn = res.data.sn || res.data.businessKey || '';

      // 显示成功状态
      submitSuccess.value = true;
      message.success('申请提交成功！');
    } else {
      message.error('提交失败，请重试');
    }
  } catch (error: any) {
    message.error(error?.message || '提交申请失败');
  } finally {
    submitting.value = false;
  }
}

/**
 * 重置表单
 */
function handleReset() {
  // 重置表单数据
  for (const key in formData) {
    if (Array.isArray(formData[key])) {
      formData[key] = [];
    } else if (typeof formData[key] === 'number') {
      formData[key] = 0;
    } else if (typeof formData[key] === 'boolean') {
      formData[key] = false;
    } else {
      formData[key] = '';
    }
  }

  // 重新初始化默认值
  if (applyInfo.value?.formFields) {
    initFormFields(applyInfo.value.formFields);
  }

  message.info('表单已重置');
}

/**
 * 返回列表
 */
function handleBack() {
  router.push('/workflow/external');
}

/**
 * 查看查询页面
 */
function handleViewQuery() {
  router.push({
    path: '/workflow/external/query',
    query: { busNo: submitResult.sn }
  });
}

/**
 * 再次申请
 */
function handleApplyAgain() {
  submitSuccess.value = false;
  handleReset();
}

// 生命周期
onMounted(() => {
  loadApplyInfo();
});
</script>

<template>
  <div class="external-apply-page">
    <NSpin :show="loading">
      <!-- 提交成功状态 -->
      <template v-if="submitSuccess">
        <NCard :bordered="false">
          <NResult status="success" title="申请提交成功" :description="`您的流水号是：${submitResult.sn}`">
            <template #icon>
              <NIcon aria-hidden="true"><CheckmarkCircleOutline /></NIcon>
            </template>
            <template #footer>
              <NSpace vertical :size="16">
                <NAlert type="success" :show-icon="true">
                  <template #header>
                    <NText strong>温馨提示</NText>
                  </template>
                  <div>
                    请记住您的流水号
                    <NText strong>{{ submitResult.sn }}</NText>
                    ， 您可以使用此流水号查询流程办理进度。
                  </div>
                </NAlert>
                <NSpace justify="center">
                  <NButton type="primary" @click="handleViewQuery">
                    <template #icon>
                      <NIcon aria-hidden="true"><SearchOutline /></NIcon>
                    </template>
                    查询进度
                  </NButton>
                  <NButton @click="handleApplyAgain">
                    <template #icon>
                      <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
                    </template>
                    再次申请
                  </NButton>
                  <NButton @click="handleBack">
                    <template #icon>
                      <NIcon aria-hidden="true"><ArrowBackOutline /></NIcon>
                    </template>
                    返回首页
                  </NButton>
                </NSpace>
              </NSpace>
            </template>
          </NResult>
        </NCard>
      </template>

      <!-- 正常申请表单 -->
      <template v-else>
        <!-- 页面头部 -->
        <NCard :bordered="false" class="mb-4">
          <div class="page-header">
            <div class="header-content">
              <h1 class="page-title">
                <NIcon aria-hidden="true"><CloudUploadOutline /></NIcon>
                {{ isPreview ? '流程预览' : $t('workflow.external.apply') }}
              </h1>
              <p class="page-desc">
                {{ isPreview ? '以下为流程信息预览' : '请填写以下信息提交申请' }}
              </p>
            </div>
            <NSpace>
              <NButton @click="handleBack">
                <template #icon>
                  <NIcon aria-hidden="true"><ArrowBackOutline /></NIcon>
                </template>
                返回
              </NButton>
              <NButton v-if="!isPreview" @click="handleReset">
                <template #icon>
                  <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
                </template>
                重置
              </NButton>
            </NSpace>
          </div>
        </NCard>

        <!-- 流程信息卡片 -->
        <NCard v-if="applyInfo" :bordered="false" class="mb-4">
          <div class="flow-info">
            <NImageGroup>
              <NImage
                v-if="applyInfo.icon"
                width="64"
                height="64"
                :src="applyInfo.icon"
                :preview-src="applyInfo.icon"
                fallback-src="/placeholder-icon.png"
              />
              <div v-else class="flow-icon-default">
                {{ flowName.charAt(0) }}
              </div>
            </NImageGroup>
            <div class="flow-info-content">
              <div class="flow-name">{{ flowName }}</div>
              <div class="flow-description">{{ flowDescription }}</div>
            </div>
          </div>
        </NCard>

        <!-- 申请表单卡片 -->
        <NCard :bordered="false">
          <NAlert v-if="applyInfo" type="info" :show-icon="true" class="mb-4">
            <template #header>
              <NText strong>填写说明</NText>
            </template>
            <div>
              <ul class="tips-list">
                <li>请认真填写以下信息，提交后将无法修改</li>
                <li>
                  带有
                  <NText type="error">*</NText>
                  标记的字段为必填项
                </li>
                <li>提交后系统会生成唯一的流水号，请妥善保管</li>
              </ul>
            </div>
          </NAlert>

          <!-- 基本信息 -->
          <NDivider>基本信息</NDivider>

          <NGrid :cols="2" :x-gap="24" :y-gap="16">
            <!-- 流程名称（只读） -->
            <NGi>
              <NFormItem label="流程名称">
                <NText strong>{{ flowName }}</NText>
              </NFormItem>
            </NGi>

            <!-- 业务编码 -->
            <NGi>
              <NFormItem label="业务编码" required>
                <NInput
                  v-model:value="formData.businessKey"
                  placeholder="请输入业务编码（选填）"
                  :disabled="isPreview"
                />
              </NFormItem>
            </NGi>

            <!-- 申请标题 -->
            <NGi :span="2">
              <NFormItem label="申请标题" required>
                <NInput
                  v-model:value="formData.title"
                  placeholder="请输入申请标题"
                  maxlength="100"
                  show-count
                  :disabled="isPreview"
                />
              </NFormItem>
            </NGi>
          </NGrid>

          <!-- 动态表单字段 -->
          <template v-if="formFields.length > 0">
            <NDivider>表单信息</NDivider>

            <NGrid :cols="2" :x-gap="24" :y-gap="16">
              <NGi v-for="field in formFields" :key="field.id" :span="field.width === 2 ? 2 : 1">
                <NFormItem :label="field.label" :required="field.required" :path="field.id">
                  <component
                    :is="renderFormField(field)"
                    :field="field"
                    :value="formData[field.id]"
                    @update:value="
                      (val: any) => {
                        formData[field.id] = val;
                      }
                    "
                  />
                </NFormItem>
              </NGi>
            </NGrid>
          </template>

          <!-- 申请说明 -->
          <NDivider>申请说明</NDivider>

          <NFormItem label="说明备注">
            <NInput
              v-model:value="formData.remark"
              type="textarea"
              placeholder="如有其他说明，请在此填写（选填）"
              :rows="4"
              maxlength="500"
              show-count
              :disabled="isPreview"
            />
          </NFormItem>

          <!-- 提交按钮 -->
          <div v-if="!isPreview" class="submit-section">
            <NSpace justify="center">
              <NButton type="primary" size="large" :loading="submitting" :disabled="!isFormValid" @click="handleSubmit">
                <template #icon>
                  <NIcon aria-hidden="true"><CloudUploadOutline /></NIcon>
                </template>
                提交申请
              </NButton>
              <NButton size="large" @click="handleBack">取消</NButton>
            </NSpace>
          </div>

          <!-- 预览模式提示 -->
          <div v-else class="preview-tip">
            <NAlert type="warning" :show-icon="true">当前为预览模式，无法提交申请</NAlert>
          </div>
        </NCard>

        <!-- 空状态 -->
        <NCard v-if="!applyInfo && !loading" :bordered="false">
          <NEmpty description="无法加载申请信息">
            <template #extra>
              <NButton type="primary" @click="handleBack">返回首页</NButton>
            </template>
          </NEmpty>
        </NCard>
      </template>
    </NSpin>
  </div>
</template>

<style scoped>
.external-apply-page {
  padding: 16px;
  min-height: calc(100vh - 120px);
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.header-content {
  flex: 1;
}

.page-title {
  font-size: 24px;
  font-weight: 600;
  margin: 0 0 8px 0;
  display: flex;
  align-items: center;
}

.page-desc {
  color: var(--n-text-color-3);
  margin: 0;
}

.flow-info {
  display: flex;
  align-items: center;
  gap: 16px;
}

.flow-icon-default {
  width: 64px;
  height: 64px;
  border-radius: 12px;
  background: linear-gradient(135deg, #1890ff 0%, #69c0ff 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 28px;
  font-weight: bold;
}

.flow-info-content {
  flex: 1;
}

.flow-name {
  font-size: 20px;
  font-weight: 600;
  color: var(--n-text-color-1);
  margin-bottom: 8px;
}

.flow-description {
  color: var(--n-text-color-3);
  font-size: 14px;
}

.tips-list {
  margin: 0;
  padding-left: 20px;
  line-height: 1.8;
}

.tips-list li {
  color: var(--n-text-color-3);
}

.submit-section {
  margin-top: 32px;
  padding-top: 24px;
  border-top: 1px solid var(--n-border-color);
}

.preview-tip {
  margin-top: 24px;
}

.mb-4 {
  margin-bottom: 16px;
}

.mr-2 {
  margin-right: 8px;
}
</style>
