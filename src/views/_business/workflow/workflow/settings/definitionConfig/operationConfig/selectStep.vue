<script setup lang="ts">
import { ref } from 'vue';
import { NButton, NIcon, NInput, NModal, NSelect, NSpace } from 'naive-ui';
import { AddOutline, RemoveOutline } from '@vicons/ionicons5';

// emit
const emit = defineEmits<{
  (e: 'confirm', list: ListItem[]): void;
}>();

defineOptions({ name: 'SelectStep' });

interface FormItem {
  label: string;
  key: string;
  /**
   * NSelect 取值字段（= key）。
   * 缺 value 时所有选项取值都是 undefined，naive-ui 的 valOptMap 互相覆盖，
   * 表现为"选哪项都回显成最后一项"。
   */
  value: string;
}

interface FormFieldItem {
  label: string;
  key: string;
  /**
   * NSelect 取值字段（= key）。
   * 缺 value 时所有选项取值都是 undefined，naive-ui 的 valOptMap 互相覆盖，
   * 表现为"选哪项都回显成最后一项"。
   */
  value: string;
}

interface ListItem {
  stepId: string | undefined;
  formId: string | undefined;
  formFieldId: string;
  formList: FormItem[];
  formFieldList: FormFieldItem[];
}

interface StepItem {
  label: string;
  value: string;
}

// 响应式数据
const visible = ref(false);
const list = ref<ListItem[]>([]);
const stepList = ref<StepItem[]>([]);
const allFlowNodeData = ref<Record<string, any>>({});

// 初始化
function init(stepListData: StepItem[], flowNodeData: Record<string, any>, data: ListItem[]) {
  stepList.value = stepListData;
  allFlowNodeData.value = flowNodeData;
  list.value = data;
  visible.value = true;
}

defineExpose({ init });

// 过滤选项
function filterOption(input: string, option: any) {
  return String(option.label || '').toLowerCase().includes(input.toLowerCase());
}

// 选择步骤后填表单 / 默认字段
function changeStep(stepId: string | undefined, index: number) {
  // stepId 未选择时索引为 undefined，按无步骤处理（后续 !step 分支与原逻辑一致）
  const step = stepId ? allFlowNodeData.value[stepId] : undefined;
  const row = list.value[index];
  if (!row) return;
  // 清旧值
  row.formId = '';
  row.formFieldId = '';
  row.formList = [];
  row.formFieldList = [];

  if (!step) return;
  let stepSet: any = {};
  try {
    const raw = (step.stepSet || '{}')
      .replace(/&quot;/g, '"')
      .replace(/&#34;/g, '"')
      .replace(/&amp;/g, '&');
    stepSet = JSON.parse(raw);
  } catch (e) {
    console.warn('[SelectStep] parse stepSet failed:', e);
    return;
  }

  const formArr: any[] = stepSet?.form?.formList || [];
  if (!Array.isArray(formArr) || formArr.length === 0) return;

  // 把所有表单都给到下拉，但默认选中 defaultForm=true 的那一个（只填对应表单里的字段）
  const formList: FormItem[] = formArr
    .filter((f: any) => f && f.formId != null && f.formId !== '')
    .map((f: any) => {
      const key = `${f.formId}.${f.formVersion}`;
      return { label: f.formName || key, key, value: key };
    });

  row.formList = formList;

  // 优先选择默认表单
  const def = formArr.find((f: any) => f.defaultForm) || formArr[0];
  if (def) {
    row.formId = `${def.formId}.${def.formVersion}`;
    const fields: any[] = def.fields || [];
    row.formFieldList = fields.map((fd: any) => ({ label: fd.fieldName, key: fd.fieldId, value: fd.fieldId }));
    if (row.formFieldList.length > 0 && !row.formFieldId) row.formFieldId = row.formFieldList[0].key;
  }
}

// 切表单后同步字段列表
function changeForm(formKey: string | undefined, index: number) {
  const row = list.value[index];
  const step = row?.stepId ? allFlowNodeData.value[row.stepId] : null;
  if (!row || !step) return;
  row.formFieldId = '';
  row.formFieldList = [];

  let stepSet: any = {};
  try {
    const raw = (step.stepSet || '{}')
      .replace(/&quot;/g, '"')
      .replace(/&#34;/g, '"')
      .replace(/&amp;/g, '&');
    stepSet = JSON.parse(raw);
  } catch {
    return;
  }

  const formArr: any[] = stepSet?.form?.formList || [];
  if (!formKey) return;
  // formKey 形如 "formId.formVersion" / 或仅有 formId
  const target = formArr.find(
    (f: any) => `${f.formId}.${f.formVersion}` === formKey || String(f.formId) === String(formKey)
  );
  if (!target) return;
  const fields: any[] = target.fields || [];
  row.formFieldList = fields.map((fd: any) => ({ label: fd.fieldName, key: fd.fieldId, value: fd.fieldId }));
  if (row.formFieldList.length > 0) row.formFieldId = row.formFieldList[0].key;
}

// 提交
function handleSubmit() {
  emit('confirm', list.value);
  visible.value = false;
}

// 取消
function handleCancel() {
  visible.value = false;
}

// 复制
function copy() {
  const obj: ListItem = {
    stepId: undefined,
    formId: undefined,
    formFieldId: '',
    formList: [],
    formFieldList: []
  };
  list.value.push(JSON.parse(JSON.stringify(obj)));
}

// 删除
function deleteList(idx: number) {
  list.value.splice(idx, 1);
}
</script>

<template>
  <NModal
    v-model:show="visible"
    preset="card"
    style="z-index: 9999; width: 600px"
    title="拼接业务"
    :segmented="{ content: true, footer: true }"
  >
    <div v-for="(item, index) in list" :key="index" style="margin-top: 10px; display: flex; align-items: center">
      <NSelect
        v-model:value="item.stepId"
        placeholder="选择步骤"
        style="width: 120px"
        :options="stepList"
        clearable
        filterable
        :filter="filterOption"
        class="mgr10"
        @update:value="changeStep(item.stepId, index)"
      />
      <NSelect
        v-model:value="item.formId"
        placeholder="请选择表单"
        style="width: 120px"
        :options="item.formList"
        clearable
        filterable
        :filter="filterOption"
        class="mgr10"
        @update:value="changeForm(item.formId, index)"
      />
      <NSelect
        v-model:value="item.formFieldId"
        placeholder="请选择字段"
        style="width: 120px"
        :options="item.formFieldList"
        clearable
        filterable
        :filter="filterOption"
        class="mgr10"
      />
      <NIcon aria-hidden="true"><AddOutline /></NIcon>
      <NIcon
        v-if="list.length > 1"
        aria-hidden="true"
        :size="18"
        style="margin-left: 5px; color: red; cursor: pointer"
        @click="deleteList(index)"
      >
        <NIcon aria-hidden="true"><RemoveOutline /></NIcon>
      </NIcon>
    </div>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">取消</NButton>
        <NButton type="primary" @click="handleSubmit">确定</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped lang="less">
.mgr10 {
  margin-right: 10px;
}
</style>
