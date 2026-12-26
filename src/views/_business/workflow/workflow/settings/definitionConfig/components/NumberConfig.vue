<script setup lang="ts">
/**
 * NumberConfig - 编号设置组件
 *
 * 功能：
 * 1. 自动编号计数器设置
 * 2. 自动编号显示长度设置
 * 3. 自动编号表达式设置
 * 4. 表达式说明（可插入各种变量）
 */
import { defineOptions } from 'vue';
import { computed, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NInputNumber,
  NSelect,
  NSpace,
  useMessage
} from 'naive-ui';
import {
  fetchFormFieldList,
  fetchSaveWorkNameExpression,
  fetchStepFormList,
  fetchWorkNameExpression
} from '@/service/api/workflow';
import type { WorkNameExpressionConfig } from '@/service/api/workflow/types';
import Icon from '@/components/common/Icon.vue';
import type { StepInfo } from '../types';

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'success', data: any): void;
}>();

defineOptions({ name: 'NumberConfig' });

interface Props {
  flowId: string;
  modelId: string;
}

const message = useMessage();

// 状态

/** 加载状态 */
const loading = ref(false);

/** 保存状态 */
const saveLoading = ref(false);

/** 自动编号起始值 */
const autoBeginNumber = ref(1);

/** 自动编号显示长度 */
const autoNumberLength = ref(0);

/** 编号表达式 */
const workNameExpression = ref('');

/** 选择的步骤 */
const stepVal = ref('');

/** 选择的表单 */
const formVal = ref('');

/** 选择的表单字段 */
const formFieldVal = ref('');

// 选项数据

/** 步骤列表 */
const allSteps = ref<StepInfo[]>([
  { key: 'step1', value: 'step1', label: '开始' },
  { key: 'step2', value: 'step2', label: '部门审批' },
  { key: 'step3', value: 'step3', label: '领导审批' }
]);

/** 表单列表 */
const formList = ref<Array<{ key: string; value: string; label: string }>>([]);

/** 表单字段列表 */
const formFieldList = ref<Array<{ key: string; value: string; label: string }>>([]);

/** 表达式变量列表 */
const expressionVariables = [
  { key: 'Y', label: '{Y}表示年', insertValue: '{Y}', example: '如：2024' },
  { key: 'M', label: '{M}表示月', insertValue: '{M}', example: '如：06' },
  { key: 'D', label: '{D}表示日', insertValue: '{D}', example: '如：15' },
  { key: 'H', label: '{H}表示时', insertValue: '{H}', example: '如：14' },
  { key: 'I', label: '{I}表示分', insertValue: '{I}', example: '如：30' },
  { key: 'S', label: '{S}表示秒', insertValue: '{S}', example: '如：45' },
  { key: 'U', label: '{U}表示用户姓名', insertValue: '{U}', example: '如：张三' },
  { key: 'R', label: '{R}表示角色', insertValue: '{R}', example: '如：经理' },
  { key: 'SD', label: '{SD}表示短部门', insertValue: '{SD}', example: '如：研发部' },
  { key: 'LD', label: '{LD}表示长部门', insertValue: '{LD}', example: '如：研发部-前端组' },
  { key: 'F', label: '{F}表示业务名', insertValue: '{F}', example: '如：请假申请' },
  { key: 'FS', label: '{FS}表示业务分类', insertValue: '{FS}', example: '如：人事类' },
  { key: 'FTN', label: '{FTN}表示步骤名称', insertValue: '{FTN}', example: '如：部门审批' },
  { key: 'N', label: '{N}表示编号', insertValue: '{N}', example: '如：0001' }
];

// 计算属性

/** 过滤后的表达式变量 */
const filteredVariables = computed(() => expressionVariables);

// 方法

/**
 * 编号配置运行时结构：共享 WorkNameExpressionConfig 仅声明 expression 等基础字段，
 * 后端实际还返回起始编号/编号长度/工作名称表达式；组件内补充本地运行时类型（共享 types 只读不改）。
 */
interface WorkNameExpressionRuntime extends WorkNameExpressionConfig {
  autoBeginNumber?: number;
  autoNumberLength?: number;
  workNameExpression?: string;
}

/** 加载配置 */
async function loadConfig() {
  loading.value = true;

  try {
    // 调用API加载配置（flatRequest  resolve { data, error }，transform 后 data 为配置本体）
    const res = await fetchWorkNameExpression(props.modelId || props.flowId || '');
    const config = res?.data as WorkNameExpressionRuntime | null | undefined;

    if (config) {
      autoBeginNumber.value = config.autoBeginNumber || 1;
      autoNumberLength.value = config.autoNumberLength || 4;
      workNameExpression.value = config.expression || config.workNameExpression || '';
    }
  } catch {
    message.error('加载配置失败');
  } finally {
    loading.value = false;
  }
}

/** 插入表达式 */
function insertExpression(value: string) {
  workNameExpression.value += value;
}

/** 步骤变更 */
async function onStepChange(value: string) {
  formVal.value = '';
  formFieldVal.value = '';
  formFieldList.value = [];

  try {
    // 调用API获取步骤对应的表单列表
    const forms = await fetchStepFormList(props.modelId || props.flowId || '', value);
    if (forms && Array.isArray(forms)) {
      // NSelect 取值为 valueField='value'，同时 generateExpression 按 key 查字段，
      // 因此 { key, value, label } 三个字段都要给全。
      formList.value = forms.map((f: any) => {
        const key = f.formId || f.id;
        return { key, value: key, label: f.formName || f.name };
      });
    } else {
      formList.value = [];
    }
  } catch {
    formList.value = [];
  }
}

/** 表单变更 */
async function onFormChange(value: string) {
  formFieldVal.value = '';

  if (!value) {
    formFieldList.value = [];
    return;
  }

  try {
    // 调用API获取表单字段列表
    const fields = await fetchFormFieldList(value);
    if (fields && Array.isArray(fields)) {
      // generateExpression() 用 `find(f => f.key === formFieldVal.value)` 取字段，
      // 必须同时给出 key 与 value，否则下拉选不中、表达式也拼不出。
      formFieldList.value = fields.map((f: any) => {
        const key = f.fieldId || f.id || f.fieldName;
        return { key, value: key, label: f.fieldLabel || f.fieldName || f.label };
      });
    } else {
      formFieldList.value = [];
    }
  } catch {
    formFieldList.value = [];
  }
}

/**
 * 选择字段后仅同步一次（占位）。
 * 字段列表已由 onFormChange 填好，无需再拉。
 */
/**
 * 字段层 NSelect 占位函数
 * - 字段列表已由 selectForm 填好
 * - v-model 已自动写 formFieldVal.value
 */
function onFieldChange() {
  // 占位：选字段本身不触发额外数据加载
}

/** 插入表单字段 */
function insertFormField() {
  if (!formFieldVal.value) {
    message.warning('请先选择表单字段');
    return;
  }

  const field = formFieldList.value.find(f => f.key === formFieldVal.value);
  if (!field) {
    return;
  }

  const fieldExpression = `{${stepVal.value}#${formVal.value}#${field.key}}`;

  if (workNameExpression.value.includes(fieldExpression)) {
    message.warning('表单字段已存在，请选择其它表单字段');
    return;
  }

  workNameExpression.value += fieldExpression;
}

/** 保存配置 */
async function saveConfig() {
  saveLoading.value = true;

  try {
    // 构建保存数据
    const config = {
      modelId: props.modelId || props.flowId,
      expression: workNameExpression.value,
      autoBeginNumber: autoBeginNumber.value,
      autoNumberLength: autoNumberLength.value
    };

    // 调用API保存配置；后端事务 + 同事务反查校验后才返回 data.saved===true。
    // 前端严格依据此标志判断"数据真存到数据库了"，避免无脑弹"保存成功"。
    // 失败链路：flatRequest onError 全局已弹过一次具体 msg；这里不再 message.error，避免双 toast。
    let res;
    try {
      res = await fetchSaveWorkNameExpression(config);
    } catch (err) {
      console.error('[NumberConfig] 保存异常(请求级):', err);
      return;
    }
    if (res?.error) {
      // 全局 onError 已弹错，这里不再重复弹
      console.error('[NumberConfig] 保存失败(请求级):', res.error);
      return;
    }
    // 保存接口类型声明 data 为 string|number，但后端在 data 为空时 transform 会透传整个 R 对象，
    // 历史代码同时兼容 res.data.saved / res.saved 与 res.data.msg，按真实联合形状局部断言
    const saveResult = res as unknown as {
      data?: { saved?: boolean; msg?: string } | string | number | null;
      saved?: boolean;
    };
    const dataSaved =
      saveResult.data && typeof saveResult.data === 'object' && 'saved' in saveResult.data
        ? (saveResult.data as { saved?: boolean }).saved
        : undefined;
    const saved = dataSaved ?? saveResult.saved;
    if (saved !== true) {
      // 即便后端透回 R.fail，全局 onError 也已弹过具体 msg；这里只 console 留痕。
      console.error('[NumberConfig] 保存未确认入库:', res);
      return;
    }

    emit('success', config);
    const dataMsg =
      saveResult.data && typeof saveResult.data === 'object' && 'msg' in saveResult.data
        ? (saveResult.data as { msg?: string }).msg
        : undefined;
    message.success(dataMsg || '保存成功');
  } catch (error) {
    console.error('[NumberConfig] 保存失败(本地异常):', error);
    // 本地异常（非 flatRequest 报错）才自己弹提示。
  } finally {
    saveLoading.value = false;
  }
}

// 初始化加载
loadConfig();
</script>

<template>
  <div class="number-config">
    <NCard title="编号设置" size="small" :bordered="false">
      <NAlert type="info" :show-icon="true" class="mb-4">
        <template #header>
          <span>说明</span>
        </template>
        <p>配置自动生成的编号格式，支持多种变量组合。</p>
        <p class="example">例如：表达式为"成建委发[{Y}]{N}号"，同时设置显示长度为4</p>
        <p class="example">则自动生成的编号如下：成建委发[2024]0001号</p>
      </NAlert>

      <NForm label-placement="left" :label-width="140">
        <!-- 自动编号计数器 -->
        <NFormItem label="自动编号计数器">
          <NInputNumber v-model:value="autoBeginNumber" :min="1" :max="100" style="width: 120px" />
          <span class="tip">表示从什么数值开始计数</span>
        </NFormItem>

        <!-- 自动编号显示长度 -->
        <NFormItem label="自动编号显示长度">
          <NInputNumber v-model:value="autoNumberLength" :min="0" :max="100" style="width: 120px" />
          <span class="tip">为0表示按实际编号位数显示</span>
        </NFormItem>

        <!-- 自动编号表达式 -->
        <NFormItem label="自动编号表达式">
          <NInput
            v-model:value="workNameExpression"
            type="textarea"
            placeholder="手动填写或从自动编号表达式说明中选择表达式"
            :autosize="{ minRows: 2, maxRows: 4 }"
            style="width: 400px"
          />
        </NFormItem>
      </NForm>

      <!-- 表达式说明 -->
      <div class="expression-section">
        <div class="section-title">自动编号表达式说明</div>

        <!-- 时间变量 -->
        <div class="var-group">
          <span class="group-label">时间变量：</span>
          <div class="var-buttons">
            <NButton
              v-for="item in expressionVariables.filter(v => ['Y', 'M', 'D', 'H', 'I', 'S'].includes(v.key))"
              :key="item.key"
              text
              @click="insertExpression(item.insertValue)"
            >
              {{ item.label }}
            </NButton>
          </div>
        </div>

        <!-- 用户变量 -->
        <div class="var-group">
          <span class="group-label">用户变量：</span>
          <div class="var-buttons">
            <NButton
              v-for="item in expressionVariables.filter(v => ['U', 'R', 'SD', 'LD'].includes(v.key))"
              :key="item.key"
              text
              @click="insertExpression(item.insertValue)"
            >
              {{ item.label }}
            </NButton>
          </div>
        </div>

        <!-- 业务变量 -->
        <div class="var-group">
          <span class="group-label">业务变量：</span>
          <div class="var-buttons">
            <NButton
              v-for="item in expressionVariables.filter(v => ['F', 'FS', 'FTN'].includes(v.key))"
              :key="item.key"
              text
              @click="insertExpression(item.insertValue)"
            >
              {{ item.label }}
            </NButton>
          </div>
        </div>

        <!-- 编号变量 -->
        <div class="var-group">
          <span class="group-label">编号变量：</span>
          <NButton text @click="insertExpression('{N}')">{N}表示编号，通过编号计数器取值并自动增加计数值</NButton>
        </div>

        <!-- 表单字段 -->
        <div class="var-group">
          <span class="group-label">表单字段：</span>
          <NSpace align="center">
            <NSelect
              v-model:value="stepVal"
              :options="allSteps"
              placeholder="选择步骤"
              style="width: 140px"
              clearable
              @update:value="onStepChange"
            />
            <NSelect
              v-model:value="formVal"
              :options="formList"
              placeholder="选择表单"
              style="width: 140px"
              clearable
              :disabled="!stepVal"
              @update:value="onFormChange"
            />
            <NSelect
              v-model:value="formFieldVal"
              :options="formFieldList"
              placeholder="选择字段"
              style="width: 160px"
              clearable
              :disabled="!formVal"
              @update:value="onFieldChange"
            />
            <NButton type="primary" :disabled="!formFieldVal" @click="insertFormField">插入表单字段</NButton>
          </NSpace>
        </div>
      </div>

      <!-- 保存按钮 -->
      <div class="save-section">
        <NButton type="primary" :loading="saveLoading" @click="saveConfig">
          <template #icon>
            <Icon icon="material-symbols:save" aria-hidden="true" />
          </template>
          保存配置
        </NButton>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.number-config {
  padding: 8px 0;
}

.mb-4 {
  margin-bottom: 16px;
}

.example {
  margin: 4px 0 0 0;
  font-size: 13px;
  color: var(--n-text-color-3);
}

.tip {
  margin-left: 12px;
  color: var(--n-text-color-3);
  font-size: 13px;
}

.expression-section {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--n-border-color);
}

.section-title {
  font-weight: 500;
  color: var(--n-text-color-1);
  margin-bottom: 16px;
}

.var-group {
  display: flex;
  align-items: flex-start;
  margin-bottom: 12px;
}

.group-label {
  min-width: 80px;
  color: var(--n-text-color-2);
  flex-shrink: 0;
}

.var-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
}

.var-buttons :deep(.n-button__content) {
  white-space: nowrap;
}

.save-section {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--n-border-color);
  text-align: center;
}
</style>
