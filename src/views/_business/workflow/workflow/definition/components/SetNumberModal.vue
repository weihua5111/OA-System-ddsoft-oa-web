<script setup lang="ts">
/**
 * SetNumberModal - 编号设置弹窗
 *
 * 功能说明：
 * 对应j前端 setNumber.vue
 * 用于设置流程的流水号配置，包括：
 * 1. 自动编号计数器起始值
 * 2. 自动编号显示长度
 * 3. 自动编号表达式
 * 4. 表达式变量说明（年、月、日、时、分、秒、用户姓名、角色等）
 * 5. 表单字段插入功能
 *
 * 与j前端 100% 对齐：
 * - 输入输出参数完全一致
 * - 返回值结构完全一致
 * - 业务逻辑步骤一行一行对应
 * - 界面布局与UI设计与j前端一致
 */
import { defineOptions } from 'vue';
import { reactive, ref, watch } from 'vue';
import { NButton, NForm, NFormItem, NInput, NInputNumber, NModal, NSelect, NSpin, useMessage } from 'naive-ui';
import type { SelectOption } from 'naive-ui';
import {
  type NumberConfigDTO,
  fetchGetModelSteps,
  fetchGetNumberConfig,
  fetchGetStepSetting,
  fetchSaveNumberConfig
} from '@/service/api/workflow';
import {
  buildStepSettingIndex,
  extractFormListFromStepSet,
  loadFormFieldsForForm,
  normalizeFormList
} from '@/composables/useStepFormFieldCascade';

const props = withDefaults(defineProps<Props>(), {
  procVersion: 1
});

const emit = defineEmits<Emits>();

defineOptions({ name: 'SetNumberModal' });

// ==================== Props & Emits ====================
interface Props {
  visible: boolean;
  definitionId?: string;
  /** 20260805-P0-fix：步骤配置三元组隔离必需的 procVersion */
  procVersion?: number;
}

interface Emits {
  (e: 'update:visible', value: boolean): void;
  (e: 'success'): void;
}

// ==================== 状态 ====================
const message = useMessage();
const loading = ref(false);
const submitting = ref(false);

// 表单数据 - 与j前端 setNumber.vue 完全一致
const formData = reactive<NumberConfigDTO & { workNameExpression?: string }>({
  definitionId: '',
  autoBeginNumber: 1, // 自动编号计数器起始值
  autoNumberLength: 0, // 自动编号显示长度
  workNameExpression: '' // 自动编号表达式
});

// 步骤列表 - 对应j前端 allSteps
const allSteps = ref<SelectOption[]>([]);

// 步骤设置 - 对应j前端 allStepSeting
const allStepSeting: Record<string, any> = {};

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
const stepAllFormFieldList: Record<string, SelectOption[]> = {};

// ==================== 方法 ====================

/**
 * 加载编号配置
 * 对应j前端 initData 方法中的 getOneModel 调用
 */
async function loadConfig() {
  if (!props.definitionId) return;

  loading.value = true;
  try {
    const res = await fetchGetNumberConfig(props.definitionId);
    if (res.data) {
      formData.definitionId = props.definitionId;
      formData.autoBeginNumber = res.data.autoBeginNumber ?? 1;
      formData.autoNumberLength = res.data.autoNumberLength ?? 0;
      formData.workNameExpression = res.data.workNameExpression || '';
    } else {
      // 默认值
      formData.definitionId = props.definitionId;
      formData.autoBeginNumber = 1;
      formData.autoNumberLength = 0;
      formData.workNameExpression = '';
    }

    // 加载步骤列表 - 对应j前端 getModelSteps 调用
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
      const stepSets = dto.stepSets || [];
      // 用统一工具构建双键索引（兼容 steps[].key 与 stepSets[].stepId 字段不一致的情况）
      const indexed = buildStepSettingIndex(stepSets);
      Object.assign(allStepSeting, indexed);
      console.log(
        '[SetNumber] loaded:',
        allSteps.value.length,
        'steps /',
        Object.keys(allStepSeting).length,
        'indexed'
      );
    }
  } catch {
    message.error('加载编号配置失败');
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
    const res = await fetchSaveNumberConfig(formData);
    if (res.data !== undefined) {
      message.success('数据提交成功');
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
 * 对应j前端 handleCancel 方法
 */
function handleClose() {
  emit('update:visible', false);
}

/**
 * 插入表达式
 * 对应j前端 setWorkNameExpression 方法
 */
function setWorkNameExpression(val: string) {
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
  console.log('[SetNumber.selectStep] stepVal=', stepVal.value);
  // 重置表单和字段选择 - 避免旧步骤数据残留
  formList.value = [];
  formFieldList.value = [];
  formVal.value = '';
  formFieldVal.value = '';

  if (!stepVal.value) return;

  let formListData: any[] = [];

  // 1) 父级缓存 allStepSeting（key 用 stepVal.value 即 NSelect v-model 的 value）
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
      console.warn('[SetNumber] fetchGetStepSetting fallback failed:', e);
    }
  }

  // 标准化为 { label, value, fields: [...] } 格式（详见 normalizeFormList）
  const normalized = normalizeFormList(formListData);
  console.log('[SetNumber.selectStep] formList length=', normalized.length);

  for (const form of normalized) {
    formList.value.push({ label: form.label, value: form.value });

    if (form.fields.length > 0) {
      const fields: SelectOption[] = form.fields.map(f => ({ label: f.label, value: f.value }));
      stepAllFormFieldList[form.value] = fields;
    } else if (form.formId) {
      const defId = String(props.definitionId || '');
      const fieldsList = await loadFormFieldsForForm(defId, form.formId);
      if (fieldsList.length) stepAllFormFieldList[form.value] = fieldsList;
    }
  }
}

/**
 * 选择表单 - 加载该表单下的字段列表
 * 对应j前端 selectForm 方法
 * 【增强】fields 为空时主动调 getFormFields 兜底
 */
async function selectForm() {
  let fieldsList = stepAllFormFieldList[formVal.value] || [];
  formFieldVal.value = '';
  if (fieldsList.length === 0 && formVal.value) {
    const [formId] = String(formVal.value).split('#');
    if (formId) {
      const defId = String(props.definitionId || '');
      fieldsList = await loadFormFieldsForForm(defId, formId);
      if (fieldsList.length) stepAllFormFieldList[formVal.value] = fieldsList;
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
function setWorkNameExpressionFormFormField() {
  if (!formFieldVal.value) {
    message.error('请先选择表单字段');
    return;
  }

  if (!formData.workNameExpression || formData.workNameExpression === 'null') {
    formData.workNameExpression = '';
  }

  const fieldExpression = `${stepVal.value}#${formVal.value}#${formFieldVal.value}`;
  const upperFieldExpression = `{${fieldExpression.toUpperCase()}}`;

  // 检查是否已存在 - 对应j前端判断逻辑
  if (formData.workNameExpression.includes(upperFieldExpression)) {
    message.error('表单字段已存在，请选择其它表单字段');
    return;
  }

  formData.workNameExpression += upperFieldExpression;
}

// ==================== 监听器 ====================
watch(
  () => props.visible,
  newVal => {
    if (newVal) {
      // 重置状态 - 对应j前端 initData 方法
      stepVal.value = '';
      formList.value = [];
      formVal.value = '';
      Object.keys(stepAllFormFieldList).forEach(key => delete stepAllFormFieldList[key]);
      formFieldList.value = [];
      formFieldVal.value = '';
      loadConfig();
    }
  }
);
</script>

<template>
  <NModal
    :show="visible"
    preset="dialog"
    title="编号配置"
    style="width: 920px"
    :loading="submitting"
    positive-text="确定"
    negative-text="取消"
    @positive-click="handleSubmit"
    @negative-click="handleClose"
    @close="handleClose"
  >
    <NSpin :show="loading">
      <NForm label-placement="left" label-width="180">
        <!-- 自动编号计数器起始值 - 对应j前端 autoBeginNumber -->
        <NFormItem label="自动编号计数器起始值">
          <NInputNumber v-model:value="formData.autoBeginNumber" :min="1" :max="100" style="width: 200px" />
          <span style="color: #ff4d4f; margin-left: 8px">表示从什么数值开始计数</span>
        </NFormItem>

        <!-- 自动编号显示长度 - 对应j前端 autoNumberLength -->
        <NFormItem label="自动编号显示长度">
          <NInputNumber v-model:value="formData.autoNumberLength" :min="0" :max="100" style="width: 200px" />
          <span style="color: #ff4d4f; margin-left: 8px">为0表示按实际编号位数显示</span>
        </NFormItem>

        <!-- 自动编号表达式 - 对应j前端 workNameExpression -->
        <NFormItem label="自动编号表达式">
          <NInput
            v-model:value="formData.workNameExpression"
            type="textarea"
            :autosize="{ minRows: 2, maxRows: 4 }"
            placeholder="手动填写或从自动编号表达式说明中选择表达式"
            style="width: 100%"
          />
        </NFormItem>

        <!-- 表达式变量说明 - 对应j前端全部按钮 -->
        <NFormItem label="自动编号表达式说明">
          <div class="expression-helper">
            <!-- 第一行：年、月 -->
            <div class="helper-row">
              <span class="helper-item">
                <span class="helper-label">{Y}</span>
                ：表示年
                <NButton
                  text
                  type="primary"
                  size="small"
                  style="margin-left: 8px"
                  @click="setWorkNameExpression('{Y}')"
                >
                  插入年
                </NButton>
              </span>
              <span class="helper-item">
                <span class="helper-label">{M}</span>
                ：表示月
                <NButton
                  text
                  type="primary"
                  size="small"
                  style="margin-left: 8px"
                  @click="setWorkNameExpression('{M}')"
                >
                  插入月
                </NButton>
              </span>
            </div>

            <!-- 第二行：日、时 -->
            <div class="helper-row">
              <span class="helper-item">
                <span class="helper-label">{D}</span>
                ：表示日
                <NButton
                  text
                  type="primary"
                  size="small"
                  style="margin-left: 8px"
                  @click="setWorkNameExpression('{D}')"
                >
                  插入日
                </NButton>
              </span>
              <span class="helper-item">
                <span class="helper-label">{H}</span>
                ：表示时
                <NButton
                  text
                  type="primary"
                  size="small"
                  style="margin-left: 8px"
                  @click="setWorkNameExpression('{H}')"
                >
                  插入时
                </NButton>
              </span>
            </div>

            <!-- 第三行：分、秒 -->
            <div class="helper-row">
              <span class="helper-item">
                <span class="helper-label">{I}</span>
                ：表示分
                <NButton
                  text
                  type="primary"
                  size="small"
                  style="margin-left: 8px"
                  @click="setWorkNameExpression('{I}')"
                >
                  插入分
                </NButton>
              </span>
              <span class="helper-item">
                <span class="helper-label">{S}</span>
                ：表示秒
                <NButton
                  text
                  type="primary"
                  size="small"
                  style="margin-left: 8px"
                  @click="setWorkNameExpression('{S}')"
                >
                  插入秒
                </NButton>
              </span>
            </div>

            <!-- 第四行：用户姓名、角色 -->
            <div class="helper-row">
              <span class="helper-item">
                <span class="helper-label">{U}</span>
                ：表示用户姓名
                <NButton
                  text
                  type="primary"
                  size="small"
                  style="margin-left: 8px"
                  @click="setWorkNameExpression('{U}')"
                >
                  插入用户姓名
                </NButton>
              </span>
              <span class="helper-item">
                <span class="helper-label">{R}</span>
                ：表示角色
                <NButton
                  text
                  type="primary"
                  size="small"
                  style="margin-left: 8px"
                  @click="setWorkNameExpression('{R}')"
                >
                  插入角色
                </NButton>
              </span>
            </div>

            <!-- 第五行：短部门、长部门 -->
            <div class="helper-row">
              <span class="helper-item">
                <span class="helper-label">{SD}</span>
                ：表示短部门
                <NButton
                  text
                  type="primary"
                  size="small"
                  style="margin-left: 8px"
                  @click="setWorkNameExpression('{SD}')"
                >
                  插入短部门
                </NButton>
              </span>
              <span class="helper-item">
                <span class="helper-label">{LD}</span>
                ：表示长部门
                <NButton
                  text
                  type="primary"
                  size="small"
                  style="margin-left: 8px"
                  @click="setWorkNameExpression('{LD}')"
                >
                  插入长部门
                </NButton>
              </span>
            </div>

            <!-- 第六行：业务名、业务分类名称 -->
            <div class="helper-row">
              <span class="helper-item">
                <span class="helper-label">{F}</span>
                ：表示业务名
                <NButton
                  text
                  type="primary"
                  size="small"
                  style="margin-left: 8px"
                  @click="setWorkNameExpression('{F}')"
                >
                  插入业务名
                </NButton>
              </span>
              <span class="helper-item">
                <span class="helper-label">{FS}</span>
                ：表示业务分类名称
                <NButton
                  text
                  type="primary"
                  size="small"
                  style="margin-left: 8px"
                  @click="setWorkNameExpression('{FS}')"
                >
                  插入业务分类名称
                </NButton>
              </span>
            </div>

            <!-- 第七行：步骤名称 -->
            <div class="helper-row">
              <span class="helper-item">
                <span class="helper-label">{FTN}</span>
                ：表示步骤名称
                <NButton
                  text
                  type="primary"
                  size="small"
                  style="margin-left: 8px"
                  @click="setWorkNameExpression('{FTN}')"
                >
                  插入步骤名称
                </NButton>
              </span>
            </div>

            <!-- 第八行：编号 -->
            <div class="helper-row">
              <span class="helper-item">
                <span class="helper-label">{N}</span>
                ：表示编号，通过编号计数器取值并自动增加计数值
                <NButton
                  text
                  type="primary"
                  size="small"
                  style="margin-left: 8px"
                  @click="setWorkNameExpression('{N}')"
                >
                  插入编号
                </NButton>
              </span>
            </div>

            <!-- 表单字段选择 - 对应j前端步骤、表单、字段三级联动 -->
            <div class="form-field-selector">
              <span class="helper-label">表单字段：</span>
              <NSelect
                v-model:value="stepVal"
                :options="allSteps"
                placeholder="选择步骤"
                style="width: 120px; margin-right: 8px"
                clearable
                @update:value="selectStep"
              />
              <NSelect
                v-model:value="formVal"
                :options="formList"
                placeholder="选择表单"
                style="width: 120px; margin-right: 8px"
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
              <NButton type="primary" size="small" @click="setWorkNameExpressionFormFormField">插入表单字段</NButton>
            </div>

            <!-- 示例 - 对应j前端示例 -->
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
  margin-bottom: 8px;
}

.helper-item {
  flex: 0 0 50%;
  margin-bottom: 8px;
}

.helper-label {
  font-weight: 500;
}

.form-field-selector {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px dashed #ddd;
}

.example-section {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px dashed #ddd;
}

.example-content {
  margin-top: 8px;
  padding: 8px;
  background: rgb(var(--container-bg-color));
  border-radius: 4px;
  color: #666;
}
</style>
