<script setup lang="ts">
/**
 * LinkExpression - 筛选值表达式弹窗
 *
 * 功能：
 * 1. 手动填写或从表达式说明中选择表达式
 * 2. 支持插入年/月/日/时/分/秒/用户姓名/角色/部门等占位符
 * 3. 支持插入表单字段
 */
import { defineOptions } from 'vue';
import { reactive, ref, watch } from 'vue';
import { NButton, NInput, NModal, NSelect, NSpace, NText, useMessage } from 'naive-ui';
import { fetchGetStepSetting } from '@/service/api/workflow';
import {
  extractFormListFromStepSet,
  loadFormFieldsForForm,
  normalizeFormList
} from '@/composables/useStepFormFieldCascade';
import { getModelSteps } from '@/api-legacy/flow';

const props = withDefaults(defineProps<Props>(), {
  visible: false
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'ok', value: { index: number; linkExpression: string }): void;
}>();

defineOptions({ name: 'LinkExpression' });

const message = useMessage();

// ==================== Props定义 ====================

interface Props {
  visible?: boolean;
}

// ==================== 状态定义 ====================

const visible = ref(false);
const confirmLoading = ref(false);

// 表达式
const linkExpression = ref('');
const processId = ref('');
const _index = ref(0);

// 步骤/表单/字段选项
const allSteps = ref<any[]>([]);
const stepVal = ref<string>('');
const formList = ref<any[]>([]);
const formVal = ref<string>('');
const formFieldList = ref<any[]>([]);
const formFieldVal = ref<string>('');
const stepAllFormFieldList = ref<Record<string, any[]>>({});
const allStepSeting = ref<Record<string, any>>({});
// 20260805-P0-fix：步骤配置三元组隔离必需的 procVersion
const procVersionVal = ref<number>(1);

// ==================== 方法定义 ====================

/**
 * 初始化数据

 */
function initData(_processId: string, index: number, expression: string, procVersion?: number) {
  visible.value = true;
  confirmLoading.value = false;
  processId.value = _processId;
  _index.value = index;
  linkExpression.value = expression || '';
  // 20260805-P0-fix：必传 procVersion 才能按三元组正常查 step 配置
  procVersionVal.value = procVersion && procVersion >= 1 ? procVersion : 1;

  // 加载步骤列表
  loadSteps();
}

/**
 * 加载流程步骤列表

 * getModelSteps 返回 { code, data: { steps: [...] } }
 */
async function loadSteps() {
  if (!processId.value) {
    allSteps.value = [];
    return;
  }
  try {
    const rst: any = await getModelSteps(processId.value);
    if (rst && (rst.code === 0 || rst.success) && Array.isArray(rst.data?.steps)) {
      allSteps.value = rst.data.steps.map((s: any) => {
        const key = s.stepId ?? s.stepid;
        // value = key：NSelect 默认取值字段是 'value'，只有 key 会让所有选项取值
        // 变成 undefined，导致"选任何一项都回显成最后一项（结束）"。
        return { key, value: key, label: s.stepName ?? s.stepname ?? s.stepId ?? s.stepid };
      });
    } else if (Array.isArray(rst?.data)) {
      // 兜底：有时 data 直接是数组
      allSteps.value = rst.data.map((s: any) => {
        const key = s.stepId ?? s.stepid;
        return { key, value: key, label: s.stepName ?? s.stepname ?? s.stepId ?? s.stepid };
      });
    }
  } catch (e) {
    console.error('[LinkExpression] loadSteps 失败', e);
  }
}

/**
 * 步骤选择变化

 * 选定步骤后加载该步骤的默认表单及其字段列表
 * 【重构】使用 useStepFormFieldCascade 工具函数
 */
async function selectStep() {
  formVal.value = '';
  formFieldVal.value = '';
  formList.value = [];
  formFieldList.value = [];

  if (!processId.value || !stepVal.value) return;

  let formListData: any[] = [];

  // 1) 父级缓存
  const cached: any = allStepSeting.value[stepVal.value];
  if (cached?.stepSet) {
    formListData = extractFormListFromStepSet(cached.stepSet);
  } else if (cached?.form?.formList) {
    formListData = cached.form.formList;
  }

  // 2) 重新拉一次 getModelSteps（带完整 formList）
  if (formListData.length === 0) {
    try {
      const rst: any = await getModelSteps(processId.value);
      if (rst && (rst.code === 0 || rst.success)) {
        const steps: any[] = rst.data?.steps ?? rst.data ?? [];
        const stepData = steps.find((s: any) => (s.stepId ?? s.stepid) === stepVal.value);
        if (stepData?.form?.formList) formListData = stepData.form.formList;
        if (stepData) allStepSeting.value[stepVal.value] = stepData;
      }
    } catch (e) {
      console.warn('[LinkExpression] getModelSteps fallback failed:', e);
    }
  }

  // 3) API 单步兜底
  if (formListData.length === 0) {
    try {
      const r: any = await fetchGetStepSetting(String(processId.value), procVersionVal.value, String(stepVal.value));
      const dto = (r as any)?.data;
      if (dto?.stepSet) formListData = extractFormListFromStepSet(dto.stepSet);
    } catch (e) {
      console.warn('[LinkExpression] fetchGetStepSetting fallback failed:', e);
    }
  }

  const normalized = normalizeFormList(formListData);

  // 取默认表单（defaultForm=true），找不到则取第一个
  const target = normalized.find(f => f.fields.length > 0) || normalized[0];

  if (target) {
    // 统一补 value：normalizeFormList 产出的是 { value, label }，
    // 这里转成 { key, value, label }，既兼容按 key 查找的既有代码，
    // 又能让 NSelect 用默认的 valueField='value' 正确取值。
    formList.value = normalized.map(f => ({ key: f.value, value: f.value, label: f.label }));
    // 当前默认 form 用作字段展示
    const targetValue = `${target.formId}#${target.formVersion}`;
    formVal.value = targetValue;

    if (target.fields.length > 0) {
      const fieldOpts = target.fields.map(f => ({ key: f.value, value: f.value, label: f.label }));
      formFieldList.value = fieldOpts;
      stepAllFormFieldList.value[targetValue] = fieldOpts;
    } else if (target.formId) {
      // 兜底：fields 为空时主动拉
      const list = await loadFormFieldsForForm(String(processId.value), target.formId);
      if (list.length) {
        const fieldOpts = list.map(f => ({ key: f.value, value: f.value, label: f.label }));
        formFieldList.value = fieldOpts;
        stepAllFormFieldList.value[targetValue] = fieldOpts;
      }
    }
  }
}

/**
 * 表单选择变化

 * 【增强】fields 为空时主动调 getFormFields 兜底
 */
async function selectForm() {
  formFieldVal.value = '';
  const cachedFields = stepAllFormFieldList.value[formVal.value] || stepAllFormFieldList.value[stepVal.value];
  if (cachedFields && cachedFields.length) {
    formFieldList.value = cachedFields;
    return;
  }
  if (!formVal.value) return;
  const [formId] = String(formVal.value).split('#');
  if (!formId) return;
  const list = await loadFormFieldsForForm(String(processId.value), formId);
  if (list.length) {
    // 与 selectStep() 保持同一形状 { key, value, label }：
    // generateExpression() 里用 `find(f => f.key === formFieldVal.value)` 取字段，
    // 只写 value 会让该查找恒为 undefined、表达式拼接丢字段。
    const fieldOpts = list.map(f => ({ key: f.value, value: f.value, label: f.label }));
    stepAllFormFieldList.value[formVal.value] = fieldOpts;
    formFieldList.value = fieldOpts;
  }
}

/**
 * 选择字段后仅同步一次（占位）。
 * 字段列表已由 selectForm 填好，无需再拉。
 */
/**
 * 字段层 NSelect 占位函数
 * - 字段列表已由 selectForm 填好（详见 onStepChange/onFormChange 链）
 * - 这里不需要做任何数据加载，只是一个标识事件绑定
 * - v-model 已自动写 formFieldVal.value
 */
function onFieldChange() {
  // 占位：选字段本身不触发额外数据加载
}

/**
 * 设置表达式

 */
function setLinkExpression(expr: string) {
  linkExpression.value += expr;
}

/**
 * 设置表单字段表达式

 */
function setLinkExpressionFormFormField() {
  if (!stepVal.value || !formVal.value || !formFieldVal.value) {
    message.warning('请先选择步骤、表单和字段');
    return;
  }

  const stepItem = allSteps.value.find(s => s.key === stepVal.value);
  const stepLabel = stepItem?.label || stepVal.value;

  const formItem = formList.value.find(f => f.key === formVal.value);
  const formLabel = formItem?.label || formVal.value;

  const fieldItem = formFieldList.value.find(f => f.key === formFieldVal.value);
  const fieldLabel = fieldItem?.label || formFieldVal.value;

  linkExpression.value += `{${stepLabel}.${formLabel}.${fieldLabel}}`;
}

/**
 * 提交

 */
function handleSubmit() {
  const values = {
    index: _index.value,
    linkExpression: linkExpression.value
  };

  visible.value = false;
  emit('ok', values);
}

/**
 * 取消

 */
function handleCancel() {
  visible.value = false;
}

// 监听visible变化
watch(
  () => props.visible,
  val => {
    visible.value = val;
  }
);

watch(visible, val => {
  emit('update:visible', val);
});

// 暴露方法
defineExpose({
  initData
});
</script>

<template>
  <NModal
    v-model:show="visible"
    title="筛选值表达式"
    :width="820"
    preset="card"
    :mask-closable="false"
    positive-text="确定"
    negative-text="取消"
    @positive-click="handleSubmit"
    @negative-click="handleCancel"
  >
    <NSpace vertical :size="20">
      <!-- 表达式输入 -->
      <div>
        <NText depth="3" style="margin-bottom: 8px; display: block">表达式:</NText>
        <NInput
          v-model:value="linkExpression"
          type="textarea"
          placeholder="手动填写或从表达式说明中选择表达式"
          :autosize="{ minRows: 3, maxRows: 6 }"
        />
      </div>

      <!-- 表达式说明 -->
      <div>
        <NText depth="3" style="margin-bottom: 12px; display: block">表达式说明:</NText>

        <!-- 第一行 -->
        <div style="padding-left: 50px; margin-bottom: 8px">
          <NButton text type="primary" @click="setLinkExpression('{Y}')">插入年</NButton>
          <NText depth="3" style="margin: 0 8px">{Y}：表示年</NText>

          <NButton text type="primary" style="margin-left: 60px" @click="setLinkExpression('{M}')">插入月</NButton>
          <NText depth="3" style="margin: 0 8px">{M}：表示月</NText>
        </div>

        <!-- 第二行 -->
        <div style="padding-left: 50px; margin-bottom: 8px">
          <NButton text type="primary" @click="setLinkExpression('{D}')">插入日</NButton>
          <NText depth="3" style="margin: 0 8px">{D}：表示日</NText>

          <NButton text type="primary" style="margin-left: 60px" @click="setLinkExpression('{H}')">插入时</NButton>
          <NText depth="3" style="margin: 0 8px">{H}：表示时</NText>
        </div>

        <!-- 第三行 -->
        <div style="padding-left: 50px; margin-bottom: 8px">
          <NButton text type="primary" @click="setLinkExpression('{I}')">插入分</NButton>
          <NText depth="3" style="margin: 0 8px">{I}：表示分</NText>

          <NButton text type="primary" style="margin-left: 60px" @click="setLinkExpression('{S}')">插入秒</NButton>
          <NText depth="3" style="margin: 0 8px">{S}：表示秒</NText>
        </div>

        <!-- 第四行 -->
        <div style="padding-left: 50px; margin-bottom: 8px">
          <NButton text type="primary" @click="setLinkExpression('{U}')">插入用户姓名</NButton>
          <NText depth="3" style="margin: 0 8px">{U}：表示用户姓名</NText>

          <NButton text type="primary" style="margin-left: 30px" @click="setLinkExpression('{R}')">插入角色</NButton>
          <NText depth="3" style="margin: 0 8px">{R}：表示角色</NText>
        </div>

        <!-- 第五行 -->
        <div style="padding-left: 50px; margin-bottom: 8px">
          <NButton text type="primary" @click="setLinkExpression('{SD}')">插入短部门</NButton>
          <NText depth="3" style="margin: 0 8px">{SD}：表示短部门</NText>

          <NButton text type="primary" style="margin-left: 30px" @click="setLinkExpression('{LD}')">插入长部门</NButton>
          <NText depth="3" style="margin: 0 8px">{LD}：表示长部门</NText>
        </div>

        <!-- 第六行 -->
        <div style="padding-left: 50px; margin-bottom: 8px">
          <NButton text type="primary" @click="setLinkExpression('{F}')">插入业务名</NButton>
          <NText depth="3" style="margin: 0 8px">{F}：表示业务名</NText>

          <NButton text type="primary" style="margin-left: 30px" @click="setLinkExpression('{FS}')">
            插入业务分类名称
          </NButton>
          <NText depth="3" style="margin: 0 8px">{FS}：表示业务分类名称</NText>
        </div>

        <!-- 第七行 -->
        <div style="padding-left: 50px; margin-bottom: 8px">
          <NButton text type="primary" @click="setLinkExpression('{RUN}')">插入流水号</NButton>
          <NText depth="3" style="margin: 0 8px">{RUN}：表示流水号</NText>

          <NButton text type="primary" style="margin-left: 30px" @click="setLinkExpression('{FTN}')">
            插入步骤名称
          </NButton>
          <NText depth="3" style="margin: 0 8px">{FTN}：表示步骤名称</NText>
        </div>

        <!-- 第八行 -->
        <div style="padding-left: 50px; margin-bottom: 8px">
          <NButton text type="primary" @click="setLinkExpression('{N}')">插入编号</NButton>
          <NText depth="3" style="margin: 0 8px">{N}：表示编号，通过编号计数器取值并自动增加计数值</NText>
        </div>

        <!-- 表单字段选择 -->
        <div style="padding-left: 50px; margin-top: 16px">
          <NText depth="3">表单字段：</NText>
          <NSelect
            v-model:value="stepVal"
            placeholder="选择步骤"
            style="width: 120px; margin-left: 8px"
            :options="allSteps"
            filterable
            clearable
            @update:value="selectStep"
          />
          <NSelect
            v-model:value="formVal"
            placeholder="选择表单"
            style="width: 120px; margin-left: 8px"
            :options="formList"
            filterable
            clearable
            @update:value="selectForm"
          />
          <NSelect
            v-model:value="formFieldVal"
            placeholder="选择字段"
            style="width: 100px; margin-left: 8px"
            :options="formFieldList"
            filterable
            clearable
            @update:value="onFieldChange"
          />
          <NButton type="primary" style="margin-left: 8px" @click="setLinkExpressionFormFormField">
            插入表单字段
          </NButton>
        </div>
      </div>
    </NSpace>
  </NModal>
</template>

<style scoped></style>
