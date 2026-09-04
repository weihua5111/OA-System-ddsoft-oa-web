/**
 * ContentExpressionModal - 内容表达式配置弹窗
 *
 * 【对齐旧tr workNameExpression.vue: 内容表达式 100%】
 *
 * 功能：
 * 1. 自动编号计数器设置
 * 2. 自动编号显示长度设置
 * 3. 内容表达式配置
 * 4. 表达式变量插入（年、月、日、时、分、秒、用户、角色等）
 * 5. 表单字段插入
 */
<script setup lang="ts">
import { defineOptions } from 'vue';
import { ref, computed, watch } from 'vue';
import { NModal, NForm, NFormItem, NInputNumber, NInput, NButton, NSelect, NSpin, NSpace, NIcon, useMessage } from 'naive-ui';
import type { SelectOption } from 'naive-ui';


;;;
import Icon from '@/components/common/Icon.vue';
import {
  extractFormListFromStepSet,
  normalizeFormList,
  loadFormFieldsForForm
} from '@/composables/useStepFormFieldCascade';
import { fetchGetStepSetting } from '@/service/api/workflow';

defineOptions({ name: 'ContentExpressionModal' });

// ==================== Props & Emits ====================
interface Props {
  visible: boolean;
  /** 流程定义ID */
  definitionId?: string;
  /** 步骤列表 */
  steps?: any[];
  /** 步骤设置列表 */
  stepSets?: any[];
  /** 20260805-P0-fix：步骤配置三元组隔离必需的 procVersion */
  procVersion?: number;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  definitionId: '',
  procVersion: 1,
  steps: () => [],
  stepSets: () => []
});

interface Emits {
  (e: 'update:visible', value: boolean): void;
  (e: 'ok', data: {
    autoBeginNumber: number;
    autoNumberLength: number;
    workNameExpression: string;
  }): void;
}

const emit = defineEmits<Emits>();

// ==================== 状态 ====================
const message = useMessage();
const loading = ref(false);

// 表单数据 - 与j前端完全一致
const autoBeginNumber = ref(1);
const autoNumberLength = ref(0);
const workNameExpression = ref('');

// 步骤列表 - 对应j前端 allSteps
const allSteps = ref<any[]>([]);

// 步骤设置 - 对应j前端 allStepSeting
const allStepSeting: Record<string, any> = {};

// 选中的步骤 - 对应j前端 stepVal
const stepVal = ref('');

// 表单列表 - 对应j前端 formList
const formList = ref<any[]>([]);

// 选中的表单 - 对应j前端 formVal
const formVal = ref('');

// 表单字段列表 - 对应j前端 formFieldList
const formFieldList = ref<any[]>([]);

// 选中的表单字段 - 对应j前端 formFieldVal
const formFieldVal = ref('');

// 所有步骤的表单字段 - 对应j前端 stepAllFormFieldList
const stepAllFormFieldList: Record<string, any[]> = {};

// ==================== 计算属性 ====================

// 步骤选项
const stepOptions = computed(() => {
  return allSteps.value.map(step => ({
    label: step.label || step.name,
    value: step.key || step.stepId
  }));
});

// 表单选项
const formOptions = computed(() => {
  return formList.value.map(form => ({
    label: form.label,
    value: form.key
  }));
});

// 表单字段选项
const formFieldOptions = computed(() => {
  return formFieldList.value.map(field => ({
    label: field.label,
    value: field.value
  }));
});

// ==================== 方法 ====================

/**
 * 初始化数据
 * 对应j前端 init 方法
 */
function initData(expression?: any) {
  // 重置状态
  stepVal.value = '';
  formList.value = [];
  formVal.value = '';
  formFieldList.value = [];
  formFieldVal.value = '';
  autoBeginNumber.value = 1;
  autoNumberLength.value = 0;
  workNameExpression.value = '';

  // 从props加载步骤
  allSteps.value = props.steps || [];

  // 加载步骤设置
  const sets = props.stepSets || [];
  for (let i = 0; i < sets.length; i++) {
    allStepSeting[sets[i].stepId] = sets[i];
  }

  // 如果有传入表达式，加载数据
  if (expression && typeof expression === 'object') {
    autoBeginNumber.value = expression.autoBeginNumber ?? 1;
    autoNumberLength.value = expression.autoNumberLength ?? 0;
    workNameExpression.value = expression.workNameExpression || '';
  }
}

/**
 * 监听 visible 变化
 */
watch(() => props.visible, (val) => {
  if (val) {
    initData();
  }
});

/**
 * 提交表单
 * 对应j前端 handleSubmit 方法
 */
function handleSubmit() {
  const values = {
    autoBeginNumber: autoBeginNumber.value,
    autoNumberLength: autoNumberLength.value,
    workNameExpression: workNameExpression.value
  };
  emit('ok', values);
  emit('update:visible', false);
}

/**
 * 关闭弹窗
 * 对应j前端 handleCancel 方法
 */
function handleCancel() {
  emit('update:visible', false);
}

/**
 * 插入表达式变量
 * 对应j前端 setWorkNameExpression 方法
 */
function setWorkNameExpression(val: string) {
  if (!workNameExpression.value || workNameExpression.value === 'null') {
    workNameExpression.value = '';
  }
  workNameExpression.value = workNameExpression.value + val;
}

/**
 * 选择步骤
 * 对应j前端 selectStep 方法
 * 【重构】使用 useStepFormFieldCascade 工具函数
 */
async function selectStep() {
  formList.value = [];
  formFieldList.value = [];
  formVal.value = '';
  formFieldVal.value = '';

  if (!stepVal.value) return;

  let formListData: any[] = [];

  // 1) 父级缓存
  const jsonData: any = allStepSeting[stepVal.value];
  if (jsonData) {
    const stepSetText = typeof jsonData === 'string'
      ? jsonData
      : (jsonData.stepSet || (typeof jsonData === 'object' ? JSON.stringify(jsonData) : ''));
    formListData = extractFormListFromStepSet(stepSetText);
  }

  // 2) API 单步兜底
  if (formListData.length === 0 && props.definitionId) {
    try {
      const r = await fetchGetStepSetting(String(props.definitionId), props.procVersion || 1, String(stepVal.value));
      const dto = (r as any)?.data;
      if (dto?.stepSet) {
        allStepSeting[stepVal.value] = { ...jsonData, ...dto };
        formListData = extractFormListFromStepSet(dto.stepSet);
      }
    } catch (e) {
      console.warn('[ContentExpr] fetchGetStepSetting fallback failed:', e);
    }
  }

  const normalized = normalizeFormList(formListData);

  for (const form of normalized) {
    formList.value.push({ label: form.label, value: form.value });

    if (form.fields.length > 0) {
      stepAllFormFieldList[form.value] = form.fields.map(f => ({ label: f.label, value: f.value }));
    } else if (form.formId) {
      // 兜底：fields 为空时主动拉
      const fieldsList = await loadFormFieldsForForm(String(props.definitionId || ''), form.formId);
      if (fieldsList.length) {
        stepAllFormFieldList[form.value] = fieldsList.map(f => ({ label: f.label, value: f.value }));
      }
    }
  }
}

/**
 * 选择表单
 * 对应j前端 selectForm 方法
 * 【增强】fields 为空时主动调 getFormFields 兜底
 */
async function selectForm() {
  let fieldsList = stepAllFormFieldList[formVal.value] || [];
  formFieldVal.value = '';
  if (fieldsList.length === 0 && formVal.value) {
    const [formId] = String(formVal.value).split('#');
    if (formId) {
      const list = await loadFormFieldsForForm(String(props.definitionId || ''), formId);
      if (list.length) {
        fieldsList = list.map(f => ({ label: f.label, value: f.value }));
        stepAllFormFieldList[formVal.value] = fieldsList;
      }
    }
  }
  formFieldList.value = fieldsList;
}

/**
 * 插入表单字段
 * 对应j前端 setWorkNameExpressionFormFormField 方法
 */
function setWorkNameExpressionFormFormField() {
  if (!formFieldVal.value) {
    message.error('请先选择表单字段');
    return;
  }
  const field = formFieldList.value.find(f => f.value === formFieldVal.value);
  if (!field) return;
  workNameExpression.value += `{formField.${field.value}}`;

  if (!workNameExpression.value || workNameExpression.value === 'null') {
    workNameExpression.value = '';
  }

  const newFormFieldVal = stepVal.value + '#' + formVal.value + '#' + formFieldVal.value;
  const upperFieldVal = newFormFieldVal.toUpperCase();

  if (workNameExpression.value.indexOf(upperFieldVal) >= 0) {
    message.error('表单字段已存在，请选择其它表单字段');
    return;
  }

  workNameExpression.value = workNameExpression.value + '{' + upperFieldVal + '}';
}

/**
 * 选择字段后仅同步一次（占位）。
 * 字段列表已由 selectForm 填好，无需再拉。
 */
/**
 * 字段层 NSelect 占位函数
 * - 字段列表已由 selectForm 填好
 * - v-model 已自动写 formFieldVal.value，无需重复赋值
 */
function onFieldChange() {
  // 占位：选字段本身不触发额外数据加载
}

// ==================== 表达式定义 ====================
const expressionButtons = [
  { key: '{Y}', label: '年', text: '插入年' },
  { key: '{M}', label: '月', text: '插入月' },
  { key: '{D}', label: '日', text: '插入日' },
  { key: '{H}', label: '时', text: '插入时' },
  { key: '{I}', label: '分', text: '插入分' },
  { key: '{S}', label: '秒', text: '插入秒' },
  { key: '{U}', label: '用户姓名', text: '插入用户姓名' },
  { key: '{R}', label: '角色', text: '插入角色' },
  { key: '{SD}', label: '短部门', text: '插入短部门' },
  { key: '{LD}', label: '长部门', text: '插入长部门' },
  { key: '{F}', label: '业务名', text: '插入业务名' },
  { key: '{FS}', label: '业务分类名称', text: '插入业务分类名称' },
  { key: '{RUN}', label: '流水号', text: '插入流水号' },
  { key: '{FTN}', label: '步骤名称', text: '插入步骤名称' },
  { key: '{N}', label: '编号', text: '插入编号' }
];
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="内容表达式"
    :style="{ width: '920px' }"
    :bordered="false"
    :segmented="{ content: true, footer: true }"
    @update:show="(val) => emit('update:visible', val)"
  >
    <NSpin :show="loading">
      <NForm :label-col="{ span: 6 }" :wrapper-col="{ span: 18 }">
        <!-- 自动编号计数器 -->
        <NFormItem label="自动编号计数器: ">
          <NSpace align="center">
            <NInputNumber
              v-model:value="autoBeginNumber"
              :min="1"
              :max="100"
              style="width: 120px"
            />
            <span style="color: red; padding-left: 5px">表示从什么数值开始计数</span>
          </NSpace>
        </NFormItem>

        <!-- 自动编号显示长度 -->
        <NFormItem label="自动编号显示长度: ">
          <NSpace align="center">
            <NInputNumber
              v-model:value="autoNumberLength"
              :min="0"
              :max="100"
              style="width: 120px"
            />
            <span style="color: red; padding-left: 5px">为0表示按实际编号位数显示</span>
          </NSpace>
        </NFormItem>

        <!-- 自动工作名称表达式 -->
        <NFormItem label="自动工作名称表达式: ">
          <NInput
            v-model:value="workNameExpression"
            type="textarea"
            :autosize="{ minRows: 2, maxRows: 4 }"
            placeholder="手动填写或从自动工作名称表达式说明中选择表达式"
          />
        </NFormItem>

        <!-- 表达式说明 -->
        <NFormItem label="表达式说明: ">
          <div style="width: 100%; padding-left: 50px;">
            <!-- 第一行：年、月 -->
            <div style="margin-bottom: 8px;">
              <span style="margin-right: 10px;">{Y}：表示年</span>
              <NButton text type="primary" @click="setWorkNameExpression('{Y}')">插入年</NButton>
              <span style="margin-left: 60px; margin-right: 10px;">{M}：表示月</span>
              <NButton text type="primary" @click="setWorkNameExpression('{M}')">插入月</NButton>
            </div>

            <!-- 第二行：日、时 -->
            <div style="margin-bottom: 8px;">
              <span style="margin-right: 10px;">{D}：表示日</span>
              <NButton text type="primary" @click="setWorkNameExpression('{D}')">插入日</NButton>
              <span style="margin-left: 60px; margin-right: 10px;">{H}：表示时</span>
              <NButton text type="primary" @click="setWorkNameExpression('{H}')">插入时</NButton>
            </div>

            <!-- 第三行：分、秒 -->
            <div style="margin-bottom: 8px;">
              <span style="margin-right: 10px;">{I}：表示分</span>
              <NButton text type="primary" @click="setWorkNameExpression('{I}')">插入分</NButton>
              <span style="margin-left: 60px; margin-right: 10px;">{S}：表示秒</span>
              <NButton text type="primary" @click="setWorkNameExpression('{S}')">插入秒</NButton>
            </div>

            <!-- 第四行：用户、角色 -->
            <div style="margin-bottom: 8px;">
              <span style="margin-right: 10px;">{U}：表示用户姓名</span>
              <NButton text type="primary" @click="setWorkNameExpression('{U}')">插入用户姓名</NButton>
              <span style="margin-left: 40px; margin-right: 10px;">{R}：表示角色</span>
              <NButton text type="primary" @click="setWorkNameExpression('{R}')">插入角色</NButton>
            </div>

            <!-- 第五行：短部门、长部门 -->
            <div style="margin-bottom: 8px;">
              <span style="margin-right: 10px;">{SD}：表示短部门</span>
              <NButton text type="primary" @click="setWorkNameExpression('{SD}')">插入短部门</NButton>
              <span style="margin-left: 40px; margin-right: 10px;">{LD}：表示长部门</span>
              <NButton text type="primary" @click="setWorkNameExpression('{LD}')">插入长部门</NButton>
            </div>

            <!-- 第六行：业务名、业务分类名称 -->
            <div style="margin-bottom: 8px;">
              <span style="margin-right: 10px;">{F}：表示业务名</span>
              <NButton text type="primary" @click="setWorkNameExpression('{F}')">插入业务名</NButton>
              <span style="margin-left: 40px; margin-right: 10px;">{FS}：表示业务分类名称</span>
              <NButton text type="primary" @click="setWorkNameExpression('{FS}')">插入业务分类名称</NButton>
            </div>

            <!-- 第七行：流水号、步骤名称 -->
            <div style="margin-bottom: 8px;">
              <span style="margin-right: 10px;">{RUN}：表示流水号</span>
              <NButton text type="primary" @click="setWorkNameExpression('{RUN}')">插入流水号</NButton>
              <span style="margin-left: 40px; margin-right: 10px;">{FTN}：表示步骤名称</span>
              <NButton text type="primary" @click="setWorkNameExpression('{FTN}')">插入步骤名称</NButton>
            </div>

            <!-- 第八行：编号 -->
            <div style="margin-bottom: 8px;">
              <span style="margin-right: 10px;">{N}：表示编号，通过编号计数器取值并自动增加计数值</span>
              <NButton text type="primary" @click="setWorkNameExpression('{N}')">插入编号</NButton>
            </div>

            <!-- 表单字段选择 -->
            <div style="display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-top: 10px;">
              <span style="margin-right: 10px;">表单字段：</span>
              <NSelect
                v-model:value="stepVal"
                :options="stepOptions"
                placeholder="选择步骤"
                style="width: 120px;"
                @update:value="selectStep"
              />
              <NSelect
                v-model:value="formVal"
                :options="formOptions"
                placeholder="选择表单"
                style="width: 120px;"
                @update:value="selectForm"
              />
              <NSelect
                v-model:value="formFieldVal"
                :options="formFieldOptions"
                placeholder="选择字段"
                style="width: 200px;"
                @update:value="onFieldChange"
              />
              <NButton text type="primary" @click="setWorkNameExpressionFormFormField">插入表单字段</NButton>
            </div>

            <!-- 示例 -->
            <div style="margin-top: 15px; color: #666;">
              <p>例如</p>
              <p style="padding-left: 20px;">表达式为：成建委发[{Y}]{N}号；同时设置自动编号显示长度为4</p>
              <p style="padding-left: 20px;">则自动生成的文号如下：成建委发[2006]0001号</p>
            </div>
          </div>
        </NFormItem>
      </NForm>
    </NSpin>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">取消</NButton>
        <NButton type="primary" @click="handleSubmit">确定</NButton>
      </NSpace>
    </template>
  </NModal>
</template>
