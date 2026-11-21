<script setup lang="ts">
/**
 * WorkNameExpressionModal - 工作名称表达式配置弹窗
 *
 * 功能说明：
 * 对应j前端 workNameExpression.vue
 * 用于设置流程的工作名称表达式，包括：
 * 1. 自动编号计数器起始值
 * 2. 自动编号显示长度
 * 3. 自动工作名称表达式
 * 4. 表达式变量说明（年、月、日、时、分、秒、用户姓名、角色等）
 * 5. 表单字段插入功能
 *
 * 与j前端 100% 对齐：
 * - 输入输出参数完全一致
 * - 返回值结构完全一致
 * - 业务逻辑步骤一行一行对应
 * - 界面布局与UI设计与j前端一致
 */
import { computed, defineOptions, reactive, ref, watch } from 'vue';
import { NButton, NForm, NFormItem, NInput, NInputNumber, NModal, NSelect, NSpin, useMessage } from 'naive-ui';
import type { SelectOption } from 'naive-ui';
import {
  type WorkNameExpressionDTO,
  fetchGetModelSteps,
  fetchGetStepSetting,
  fetchGetWorkNameExpression,
  fetchSaveWorkNameExpressionV2
} from '@/service/api/workflow';
// 20261121-chenweihua：逻辑名称预览需要当前登录用户（姓名/部门）与角色信息
import { useAuthStore } from '@/store/modules/auth';
import {
  buildStepSettingIndex,
  extractFormListFromStepSet,
  loadFormFieldsForForm,
  normalizeFormList
} from '@/composables/useStepFormFieldCascade';
import Icon from '@/components/common/Icon.vue';

const props = withDefaults(defineProps<Props>(), {
  procVersion: 1
});

const emit = defineEmits<Emits>();

// ==================== 监听器 ====================

defineOptions({ name: 'WorkNameExpressionModal' });

// ==================== Props & Emits ====================
interface Props {
  visible: boolean;
  definitionId?: string;
  /** 20260805-P0-fix：步骤配置三元组隔离必需的 procVersion */
  procVersion?: number;
  /** 20261121-chenweihua：流程定义名称，供预览渲染 {F}业务名 占位符 */
  definitionName?: string;
  /** 20261121-chenweihua：流程分类名，供预览渲染 {FS}分类名 占位符；无分类时为空串（不显示） */
  definitionCategoryName?: string;
}

interface Emits {
  (e: 'update:visible', value: boolean): void;
  (e: 'success'): void;
}

// ==================== 状态 ====================
const message = useMessage();
// 20261121-chenweihua：预览 {U}/{R}/{SD}/{LD} 占位符时读取当前登录态
const authStore = useAuthStore();
const loading = ref(false);
const submitting = ref(false);

// 表单数据 - 与j前端完全一致
const formData = reactive<WorkNameExpressionDTO>({
  definitionId: '',
  autoBeginNumber: 1, // 自动编号计数器起始值
  autoNumberLength: 0, // 自动编号显示长度
  workNameExpression: '' // 自动工作名称表达式
});

// 步骤列表 - 对应j前端 allSteps
const allSteps = ref<SelectOption[]>([]);

// 步骤设置 - 对应j前端 allStepSeting
// 20261102-修复（审计项⑥）：改成 let，弹窗每次打开时用 `= {}` 整体换新对象来清空缓存
// （原来的 `xxx.length = 0` 对普通对象是无效写法，且逐键 delete 会触发 no-dynamic-delete 规则）。
let allStepSeting: Record<string, any> = {};

// 选中的步骤 - 对应j前端 stepVal
const stepVal = ref<string>('');

// 表单列表 - 对应j前端 formList
const formList = ref<SelectOption[]>([]);

// 选中的表单 - 对应j前端 formVal
const formVal = ref<string>('');

// 表单字段列表 - 对应j前端 formFieldList
const formFieldList = ref<SelectOption[]>([]);

// 选中的表单字段 - 对应j前端 formFieldVal
const formFieldVal = ref<string>('');

// 所有步骤的表单字段 - 对应j前端 stepAllFormFieldList
// 20261102-修复（审计项⑥）：同上，用 `= {}` 清空而不是无效的 `.length = 0`
let stepAllFormFieldList: Record<string, SelectOption[]> = {};

// ==================== 逻辑名称预览 ====================
/**
 * 20261121-chenweihua：反查表单字段占位符对应的字段名。
 * 占位符形如 {stepId#formId#formVersion#fieldId}（插入时整体被 toUpperCase），
 * 而缓存 key（formId#formVersion）与字段 value 是小写 hex，故匹配一律忽略大小写，
 * 与后端 WorkNameEvaluationService 的求值口径一致。
 * 字段值要等发起后表单保存才产生，这里仅预览〔字段名〕，查不到时显示〔表单字段〕。
 */
function previewFormFieldToken(parts: string[]): string {
  const formKey = `${parts[1]}#${parts[2]}`.toLowerCase();
  const key = Object.keys(stepAllFormFieldList).find(k => k.toLowerCase() === formKey);
  const field = key
    ? stepAllFormFieldList[key].find(f => String(f.value).toLowerCase() === parts[3].toLowerCase())
    : undefined;
  const label = field && typeof field.label === 'string' ? field.label : '';
  return `〔${label || '表单字段'}〕`;
}

/**
 * 20261121-chenweihua：表达式实时预览，占位符语义与后端 WorkNameEvaluationService 一致：
 * - {Y}{M}{D}{H}{I}{S} 按当前时间渲染（实际以发起时刻为准）；
 * - {U}{R}{SD}{LD}{F}{FTN} 用当前登录用户/角色/部门、流程定义名与首步骤名渲染；
 * - {FS} 用当前流程的真实分类名渲染，无分类渲染空串；
 * - {N} 按「计数器起始值 + 显示长度」给出示例编号（实际值在发起时原子取号）；
 * - 配置期可确定值的占位符取不到值一律渲染空串（与后端「取不到值不显示在标题中」一致），
 *   仅 {RUN} 与表单字段保留〔说明〕提示（运行时才产生的值，属预览提示而非标题残留）；
 * - 未知占位符渲染空串；表单字段占位符交给 previewFormFieldToken 反查字段名。
 * stepAllFormFieldList 虽是普通对象（非响应式），但表达式每次插入/编辑都会触发
 * 本 computed 重算，届时读到的即是最新缓存，无需额外响应式包装。
 */
const expressionPreview = computed(() => {
  const expr = formData.workNameExpression;
  if (!expr || expr === 'null') return '';

  const now = new Date();
  const pad2 = (n: number) => String(n).padStart(2, '0');
  const user = authStore.userInfo.user;
  const firstStep = allSteps.value[0]?.label;
  // 上下文占位符 → 预览值映射（查表代替长 switch）；
  // 20261121-chenweihua：配置期可确定值的占位符取不到值渲染空串，不显示在预览标题中
  const contextValues: Record<string, string> = {
    Y: String(now.getFullYear()),
    M: pad2(now.getMonth() + 1),
    D: pad2(now.getDate()),
    H: pad2(now.getHours()),
    I: pad2(now.getMinutes()),
    S: pad2(now.getSeconds()),
    U: user?.nickName || user?.userName || '',
    R: authStore.userInfo.roles.join(',') || '',
    SD: user?.deptName || '',
    LD: user?.deptName || '',
    F: props.definitionName || '',
    FS: props.definitionCategoryName || '',
    // 流水号运行时才取号，预览保留〔说明〕提示
    RUN: '〔流水号〕',
    FTN: typeof firstStep === 'string' && firstStep ? firstStep : '',
    N: String(formData.autoBeginNumber ?? 1).padStart(formData.autoNumberLength || 0, '0')
  };

  return expr.replace(/\{([^{}]+)\}/g, (_raw, token: string) => {
    const parts = token.split('#');
    // 表单字段占位符：固定 4 段 stepId#formId#formVersion#fieldId
    if (parts.length === 4) return previewFormFieldToken(parts);
    // 20261121-chenweihua：未知占位符取不到值渲染空串，与后端口径一致
    return contextValues[token.toUpperCase()] ?? '';
  });
});

// ==================== 方法 ====================

/**
 * 加载数据
 * 对应j前端 created 生命周期和 initData 方法
 */
async function loadData() {
  if (!props.definitionId) return;

  loading.value = true;
  try {
    // 加载工作名称表达式配置
    const exprRes = await fetchGetWorkNameExpression(props.definitionId);
    if (exprRes.data) {
      formData.definitionId = props.definitionId;
      formData.autoBeginNumber = exprRes.data.autoBeginNumber ?? 1;
      formData.autoNumberLength = exprRes.data.autoNumberLength ?? 0;
      formData.workNameExpression = exprRes.data.workNameExpression || '';
    } else {
      // 默认值
      formData.definitionId = props.definitionId;
      formData.autoBeginNumber = 1;
      formData.autoNumberLength = 0;
      formData.workNameExpression = '';
    }

    // 加载步骤列表
    const stepsRes: any = await fetchGetModelSteps(props.definitionId);
    // request() 的 transform 已解包 R.data（return response.data.data），
    // 再取 .data 会拿到 undefined；两种形态都兼容。
    const dto = stepsRes?.steps ? stepsRes : stepsRes?.data;
    if (dto) {
      // 字段映射：后端返回的是 { key, stepName, ... }，NSelect 需要 { label, value }
      allSteps.value = (dto.steps || []).map((s: any) => ({
        label: s.label || s.stepName || s.name || '',
        value: String(s.key || s.stepId || s.id || '')
      }));
      // 用统一工具构建双键索引（兼容 steps[].key 与 stepSets[].stepId 字段不一致的情况）
      const stepSets = dto.stepSets || [];
      const indexed = buildStepSettingIndex(stepSets);
      Object.assign(allStepSeting, indexed);
    }
  } catch (e) {
    console.error('[WorkName] loadData error:', e);
    message.error('加载数据失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 提交表单
 * 对应j前端 handleSubmit 方法
 */
async function handleSubmit() {
  submitting.value = true;
  try {
    const submitData: WorkNameExpressionDTO = {
      definitionId: props.definitionId,
      autoBeginNumber: formData.autoBeginNumber,
      autoNumberLength: formData.autoNumberLength,
      workNameExpression: formData.workNameExpression
    };

    const res = await fetchSaveWorkNameExpressionV2(submitData);
    if (res.data !== undefined) {
      message.success('保存成功');
      emit('success');
      handleClose();
    } else {
      message.error('保存失败');
    }
  } catch {
    message.error('保存失败');
  } finally {
    submitting.value = false;
  }
}

/**
 * 关闭弹窗
 */
function handleClose() {
  emit('update:visible', false);
}

/**
 * 插入表达式
 * 对应j前端 setWorkNameExpression 方法
 */
function insertExpression(val: string) {
  if (!formData.workNameExpression || formData.workNameExpression === 'null') {
    formData.workNameExpression = '';
  }
  formData.workNameExpression += val;
}

/**
 * 选择步骤 - 加载该步骤下的表单列表
 * 对应j前端 selectStep 方法
 *
 * 5 级兜底策略（详见 useStepFormFieldCascade.ts）：
 * 1. allSteps 内嵌表单（getModelSteps 一次返回所有步骤与表单）
 * 2. 父级缓存 allStepSeting[stepVal]
 * 3. API 单步 fetchGetStepSetting（独立请求）
 * 4. fetchListFormFieldsByIds（按 formId 列表批量拉字段）
 * 5. 内置字段兜底（9 个内置组件类型：滑块/日期/颜色等）
 *
 * 注意：每次切换步骤都会重置 formList/formFieldList，避免旧数据残留
 */
async function selectStep() {
  // 重置表单和字段选择 - 避免旧步骤数据残留
  formList.value = [];
  formFieldList.value = [];
  formVal.value = '';
  formFieldVal.value = '';

  if (!stepVal.value) return;

  let formListData: any[] = [];

  // 1) 父级缓存 allStepSeting（key 是 stepVal.value，即 NSelect 的 v-model 值）
  let stepSetting = allStepSeting[stepVal.value];
  if (stepSetting?.stepSet && stepSetting.stepSet !== '{}') {
    formListData = extractFormListFromStepSet(stepSetting.stepSet);
  }

  // 2) API 单步兜底：缓存未命中时独立请求
  if (formListData.length === 0) {
    try {
      const r = await fetchGetStepSetting(String(props.definitionId), props.procVersion || 1, String(stepVal.value));
      const dto = (r as any)?.data;
      if (dto?.stepSet) {
        // 写回缓存，避免下次切换时再次请求
        stepSetting = {
          stepId: stepVal.value,
          stepSet: dto.stepSet,
          flowSet: dto.flowSet || '{}',
          procId: dto.procId || ''
        };
        allStepSeting[stepVal.value] = stepSetting;
        formListData = extractFormListFromStepSet(dto.stepSet);
      }
    } catch (e) {
      console.warn('[WorkName] fetchGetStepSetting fallback failed:', e);
    }
  }

  // 标准化为 { label, value, fields: [...] } 格式（详见 normalizeFormList）
  const normalized = normalizeFormList(formListData);

  // 写入 formList（NSelect 直接消费的格式），同时把所有字段缓存到 stepAllFormFieldList
  for (const form of normalized) {
    formList.value.push({ label: form.label, value: form.value });

    // 解析字段列表
    if (form.fields.length > 0) {
      const fields: SelectOption[] = [];
      for (const field of form.fields) {
        fields.push({ label: field.label, value: field.value });
      }
      stepAllFormFieldList[form.value] = fields;
    } else if (form.formId) {
      // 兜底：fields 为空时主动拉一次（与 hook 内 loadFormsForStep 一致的兜底）
      const defId = String(props.definitionId || '');
      const fieldsList = await loadFormFieldsForForm(defId, form.formId);
      if (fieldsList.length) {
        stepAllFormFieldList[form.value] = fieldsList;
      }
    }
  }
}

/**
 * 选择表单 - 加载该表单下的字段列表
 * 对应j前端 selectForm 方法
 * 【增强】stepAllFormFieldList 为空时主动调 getFormFields 兜底
 */
async function selectForm() {
  let fieldsList = stepAllFormFieldList[formVal.value] || [];
  formFieldVal.value = '';

  if (fieldsList.length === 0 && formVal.value) {
    // 从 formVal 反解 formId（value 是 `${formId}#${formVersion}`）
    const [formId] = String(formVal.value).split('#');
    if (formId) {
      const defId = String(props.definitionId || '');
      fieldsList = await loadFormFieldsForForm(defId, formId);
      if (fieldsList.length) {
        stepAllFormFieldList[formVal.value] = fieldsList;
      }
    }
  }
  formFieldList.value = fieldsList;
}

/**
 * 选择字段后仅同步一次（占位）。
 * 字段列表已由 selectForm 填好，无需再拉。
 */
function onFieldChange() {
  // 占位：选字段本身不触发额外数据加载
}

/**
 * 插入表单字段表达式
 * 对应j前端 setWorkNameExpressionFormFormField 方法
 */
function insertFormFieldExpression() {
  if (!formFieldVal.value) {
    message.error('请先选择表单字段');
    return;
  }

  if (!formData.workNameExpression || formData.workNameExpression === 'null') {
    formData.workNameExpression = '';
  }

  const fieldExpression = `${stepVal.value}#${formVal.value}#${formFieldVal.value}`;
  const upperFieldExpression = `{${fieldExpression.toUpperCase()}}`;

  // 检查是否已存在
  if (formData.workNameExpression.includes(upperFieldExpression)) {
    message.error('表单字段已存在，请选择其它表单字段');
    return;
  }

  formData.workNameExpression += upperFieldExpression;
}

watch(
  () => props.visible,
  newVal => {
    if (newVal) {
      // 重置状态
      stepVal.value = '';
      formList.value = [];
      formVal.value = '';
      // 20261102-修复（审计项⑥）：原写法 `stepAllFormFieldList.length = 0` 是**无效代码**。
      // stepAllFormFieldList 是普通对象（Record<string, SelectOption[]>）不是数组，
      // 给它赋 `length` 只是新增了一个无关属性，既不清空已有 key 也不报错，
      // 于是「步骤 → 表单 → 字段」的级联缓存会**跨流程残留**：
      // 先看 A 流程再开 B 流程时，选中步骤会命中 A 流程留下的字段列表（数据串台）。
      // allStepSeting 同样是缓存，且 loadData 里用 Object.assign 增量合并（只增不减），
      // 所以两个缓存都在这里整体换成空对象。
      allStepSeting = {};
      stepAllFormFieldList = {};
      formFieldList.value = [];
      formFieldVal.value = '';
      loadData();
    }
  }
);
</script>

<template>
  <NModal
    :show="visible"
    preset="dialog"
    title="工作名称配置"
    style="width: 1100px"
    :loading="submitting"
    positive-text="确定"
    negative-text="取消"
    @positive-click="handleSubmit"
    @negative-click="handleClose"
    @close="handleClose"
  >
    <NSpin :show="loading">
      <NForm label-placement="left" label-width="180">
        <!-- 自动编号计数器起始值 -->
        <NFormItem label="自动编号计数器起始值">
          <NInputNumber v-model:value="formData.autoBeginNumber" :min="1" :max="100" style="width: 200px" />
          <span style="color: #ff4d4f; margin-left: 8px">表示从什么数值开始计数</span>
        </NFormItem>

        <!-- 自动编号显示长度 -->
        <NFormItem label="自动编号显示长度">
          <NInputNumber v-model:value="formData.autoNumberLength" :min="0" :max="100" style="width: 200px" />
          <span style="color: #ff4d4f; margin-left: 8px">为0表示按实际编号位数显示</span>
        </NFormItem>

        <!-- 自动工作名称表达式 -->
        <NFormItem label="自动工作名称表达式">
          <NInput
            v-model:value="formData.workNameExpression"
            type="textarea"
            :autosize="{ minRows: 2, maxRows: 4 }"
            placeholder="手动填写或从自动工作名称表达式说明中选择表达式"
            style="width: 100%"
          />
        </NFormItem>

        <!-- 20261121-chenweihua：逻辑名称预览，随表达式实时刷新；运行时占位符以〔说明〕展示 -->
        <NFormItem label="逻辑名称预览" :show-feedback="false">
          <span v-if="expressionPreview" class="work-name-preview">{{ expressionPreview }}</span>
          <span v-else class="work-name-preview-empty">填写表达式后此处实时预览生成的逻辑名称</span>
        </NFormItem>

        <!-- 表达式变量说明 -->
        <NFormItem label="自动工作名称表达式说明">
          <div class="expression-helper">
            <!-- 第一行：年、月 -->
            <div class="helper-row">
              <span class="helper-item">
                <span class="helper-label">{Y}</span>
                ：表示年
                <NButton text type="primary" size="small" style="margin-left: 8px" @click="insertExpression('{Y}')">
                  插入年
                </NButton>
              </span>
              <span class="helper-item">
                <span class="helper-label">{M}</span>
                ：表示月
                <NButton text type="primary" size="small" style="margin-left: 8px" @click="insertExpression('{M}')">
                  插入月
                </NButton>
              </span>
            </div>

            <!-- 第二行：日、时 -->
            <div class="helper-row">
              <span class="helper-item">
                <span class="helper-label">{D}</span>
                ：表示日
                <NButton text type="primary" size="small" style="margin-left: 8px" @click="insertExpression('{D}')">
                  插入日
                </NButton>
              </span>
              <span class="helper-item">
                <span class="helper-label">{H}</span>
                ：表示时
                <NButton text type="primary" size="small" style="margin-left: 8px" @click="insertExpression('{H}')">
                  插入时
                </NButton>
              </span>
            </div>

            <!-- 第三行：分、秒 -->
            <div class="helper-row">
              <span class="helper-item">
                <span class="helper-label">{I}</span>
                ：表示分
                <NButton text type="primary" size="small" style="margin-left: 8px" @click="insertExpression('{I}')">
                  插入分
                </NButton>
              </span>
              <span class="helper-item">
                <span class="helper-label">{S}</span>
                ：表示秒
                <NButton text type="primary" size="small" style="margin-left: 8px" @click="insertExpression('{S}')">
                  插入秒
                </NButton>
              </span>
            </div>

            <!-- 第四行：用户姓名、角色 -->
            <div class="helper-row">
              <span class="helper-item">
                <span class="helper-label">{U}</span>
                ：表示用户姓名
                <NButton text type="primary" size="small" style="margin-left: 8px" @click="insertExpression('{U}')">
                  插入用户姓名
                </NButton>
              </span>
              <span class="helper-item">
                <span class="helper-label">{R}</span>
                ：表示角色
                <NButton text type="primary" size="small" style="margin-left: 8px" @click="insertExpression('{R}')">
                  插入角色
                </NButton>
              </span>
            </div>

            <!-- 第五行：短部门、长部门 -->
            <div class="helper-row">
              <span class="helper-item">
                <span class="helper-label">{SD}</span>
                ：表示短部门
                <NButton text type="primary" size="small" style="margin-left: 8px" @click="insertExpression('{SD}')">
                  插入短部门
                </NButton>
              </span>
              <span class="helper-item">
                <span class="helper-label">{LD}</span>
                ：表示长部门
                <NButton text type="primary" size="small" style="margin-left: 8px" @click="insertExpression('{LD}')">
                  插入长部门
                </NButton>
              </span>
            </div>

            <!-- 第六行：业务名、业务分类名称 -->
            <div class="helper-row">
              <span class="helper-item">
                <span class="helper-label">{F}</span>
                ：表示业务名
                <NButton text type="primary" size="small" style="margin-left: 8px" @click="insertExpression('{F}')">
                  插入业务名
                </NButton>
              </span>
              <span class="helper-item">
                <span class="helper-label">{FS}</span>
                ：表示业务分类名称
                <NButton text type="primary" size="small" style="margin-left: 8px" @click="insertExpression('{FS}')">
                  插入业务分类名称
                </NButton>
              </span>
            </div>

            <!-- 第七行：流水号、步骤名称 -->
            <div class="helper-row">
              <span class="helper-item">
                <span class="helper-label">{RUN}</span>
                ：表示流水号
                <NButton text type="primary" size="small" style="margin-left: 8px" @click="insertExpression('{RUN}')">
                  插入流水号
                </NButton>
              </span>
              <span class="helper-item">
                <span class="helper-label">{FTN}</span>
                ：表示步骤名称
                <NButton text type="primary" size="small" style="margin-left: 8px" @click="insertExpression('{FTN}')">
                  插入步骤名称
                </NButton>
              </span>
            </div>

            <!-- 第八行：编号 -->
            <div class="helper-row">
              <span class="helper-item">
                <span class="helper-label">{N}</span>
                ：表示编号，通过编号计数器取值并自动增加计数值
                <NButton text type="primary" size="small" style="margin-left: 8px" @click="insertExpression('{N}')">
                  插入编号
                </NButton>
              </span>
            </div>

            <!-- 表单字段选择 -->
            <div class="form-field-selector">
              <span class="helper-label">表单字段：</span>
              <NSelect
                v-model:value="stepVal"
                :options="allSteps"
                placeholder="选择步骤"
                style="width: 150px; margin-right: 8px"
                clearable
                @update:value="selectStep"
              />
              <NSelect
                v-model:value="formVal"
                :options="formList"
                placeholder="选择表单"
                style="width: 150px; margin-right: 8px"
                clearable
                @update:value="selectForm"
              />
              <NSelect
                v-model:value="formFieldVal"
                :options="formFieldList"
                placeholder="选择字段"
                style="width: 200px; margin-right: 8px"
                clearable
                @update:value="onFieldChange"
              />
              <NButton type="primary" size="small" @click="insertFormFieldExpression">插入表单字段</NButton>
            </div>

            <!-- 示例 -->
            <div class="example-section">
              <span class="helper-label">例如</span>
              <div class="example-content">
                表达式为：成建委发[{Y}]{N}号；同时设置自动编号显示长度为4
                <br />
                则自动生成的文号如下：成建委发[2006]0001号
              </div>
            </div>
          </div>
        </NFormItem>
      </NForm>
    </NSpin>
  </NModal>
</template>

<style scoped>
.expression-helper {
  width: 100%;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 4px;
}

.helper-row {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 12px;
}

.helper-item {
  display: inline-flex;
  align-items: center;
  min-width: 280px;
}

.helper-label {
  font-weight: bold;
  color: var(--wfd-primary);
  min-width: 60px;
}

.form-field-selector {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px dashed var(--wfd-line-dashed);
}

.example-section {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px dashed var(--wfd-line-dashed);
}

.example-content {
  margin-top: 8px;
  padding: 8px;
  background: rgb(var(--container-bg-color));
  border-radius: 4px;
  font-size: 13px;
  line-height: 1.6;
}

/* 20261121-chenweihua：逻辑名称预览样式（与表达式说明区底色一致，便于对照） */
.work-name-preview {
  width: 100%;
  padding: 8px;
  background: var(--hover-bg-color);
  border-radius: 4px;
  font-size: 13px;
  line-height: 1.6;
  word-break: break-all;
}

.work-name-preview-empty {
  color: var(--wfd-primary);
  opacity: 0.6;
  font-size: 13px;
}
</style>
