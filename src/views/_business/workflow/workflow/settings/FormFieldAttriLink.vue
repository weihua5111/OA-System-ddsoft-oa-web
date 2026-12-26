<script setup lang="ts">
import { reactive, ref } from 'vue';
import { NButton, NModal, NRadioButton, NRadioGroup, NSpace, NSpin, useMessage } from 'naive-ui';
import CommonUrlConfig from './components/CommonUrlConfig.vue';
import FileLinkConfig from './components/FileLinkConfig.vue';
import ProcessLinkConfig from './components/ProcessLinkConfig.vue';
import LinkExpression from './definitionConfig/linkExpression.vue';
import FlowSelectModal from './components/FlowSelectModal.vue';

const emit = defineEmits<{
  (e: 'ok', values: { fieldId: string; link: LinkConfig }): void;
}>();

const message = useMessage();

// 状态
const visible = ref(false);
const confirmLoading = ref(false);
const fieldId = ref('');
const flowId = ref('');
const linkType = ref('common');
const showFlowModal = ref(false);

// 子组件引用
const fileLinkRef = ref();
const processLinkRef = ref();
const linkExpressionRef = ref();

// 配置数据
const commonLinkUrl = ref('');
const fileConfig = reactive({
  fileName: '',
  sheetName: undefined as string | undefined,
  sheetList: [] as Array<{ label: string; value: string }>,
  startColumn: '',
  endColumn: '',
  openFileType: 'xlsx'
});

/** 筛选配置接口（与 FileLinkConfig 组件的 Filter 契约保持一致，字段均为必填，空值用空串/undefined 表达） */
interface FilterConfig {
  valType: string;
  fileName: string;
  sheetName: string | undefined;
  sheetList: Array<{ label: string; value: string }>;
  cell: string;
  expression: string;
  fixedVal: string;
  filterMode: string;
  modeVal: string;
}

/** 文件链接配置（与 FileLinkConfig 组件 emit 的 FileConfig 契约一致） */
interface FileConfig {
  fileName: string;
  sheetName: string | undefined;
  sheetList: Array<{ label: string; value: string }>;
  startColumn: string;
  endColumn: string;
  openFileType: string;
}

/** 业务链接字段映射配置 */
interface ValFilter {
  valType: string;
  sourceFieldId?: string;
  targetFieldId?: string;
}

const filters = ref<FilterConfig[]>([
  {
    valType: 'fixedVal',
    fileName: '',
    sheetName: undefined,
    sheetList: [],
    cell: '',
    expression: '',
    fixedVal: '',
    filterMode: 'column',
    modeVal: ''
  }
]);

const processConfig = reactive({
  processId: '',
  processName: '',
  processFormId: '',
  processFormVersion: '',
  processFormFields: [] as Array<{ label: string; value: string }>,
  valFilters: [
    { valType: 'value', sourceFieldId: undefined as string | undefined, targetFieldId: undefined as string | undefined }
  ]
});
const formFields = ref<Array<{ label: string; value: string }>>([]);

/** 链接配置接口 */
interface LinkConfig {
  linkType?: string;
  linkUrl?: string;
  processId?: string;
  processName?: string;
  processFormId?: string;
  processFormVersion?: string;
  columnRelation?: ValFilter[];
  file?: {
    fileName?: string;
    sheetName?: string;
    startColumn?: string;
    endColumn?: string;
    openFileType?: string;
  };
  filter?: FilterConfig[];
}

/** 流程选择项接口 */
interface FlowSelectItem {
  id?: string;
  name?: string;
  formid?: string;
  frmver?: string;
}

// 打开弹窗
function add(_flowId: string, _fieldId: string, _link?: LinkConfig, _fields?: Array<{ label: string; value: string }>) {
  visible.value = true;
  flowId.value = _flowId;
  fieldId.value = _fieldId;
  clearConfig();

  if (_fields) {
    formFields.value = _fields;
  } else {
    formFields.value = [
      { label: '申请人', value: 'field1' },
      { label: '请假类型', value: 'field2' },
      { label: '开始日期', value: 'field3' }
    ];
  }

  if (_link) {
    linkType.value = _link.linkType || 'common';
    if (linkType.value === 'common') {
      commonLinkUrl.value = _link.linkUrl || '';
    } else if (linkType.value === 'process') {
      processConfig.processId = _link.processId || '';
      processConfig.processName = _link.processName || '';
      // ValFilter 的 source/target 为可选，子组件 ProcessLinkConfig 契约要求字段存在（值可为 undefined），仅在边界断言
      processConfig.valFilters = (_link.columnRelation || []) as typeof processConfig.valFilters;
      processConfig.processFormId = _link.processFormId || '';
      processConfig.processFormVersion = _link.processFormVersion || '';
      processConfig.processFormFields = [
        { label: '部门审批人', value: 'tfield1' },
        { label: '审批意见', value: 'tfield2' }
      ];
    } else {
      if (_link.file) {
        fileConfig.fileName = _link.file.fileName || '';
        fileConfig.sheetName = _link.file.sheetName;
        fileConfig.startColumn = _link.file.startColumn || '';
        fileConfig.endColumn = _link.file.endColumn || '';
        fileConfig.openFileType = _link.file.openFileType || 'xlsx';
      }
      if (_link.filter) {
        filters.value = _link.filter;
      }
    }
  }
}

// 清除配置
function clearConfig() {
  linkType.value = 'common';
  commonLinkUrl.value = '';
  fileConfig.fileName = '';
  fileConfig.sheetName = undefined;
  fileConfig.sheetList = [];
  fileConfig.startColumn = '';
  fileConfig.endColumn = '';
  fileConfig.openFileType = 'xlsx';
  processConfig.processId = '';
  processConfig.processName = '';
  processConfig.processFormId = '';
  processConfig.processFormVersion = '';
  processConfig.processFormFields = [];
  processConfig.valFilters = [{ valType: 'value', sourceFieldId: undefined, targetFieldId: undefined }];
  filters.value = [
    {
      valType: 'fixedVal',
      fileName: '',
      sheetName: undefined,
      sheetList: [],
      cell: '',
      expression: '',
      fixedVal: '',
      filterMode: 'column',
      modeVal: ''
    }
  ];
}

// 文件配置更新
function handleFileConfigUpdate(config: FileConfig) {
  Object.assign(fileConfig, config);
}

// 显示表达式弹窗
function showExpressionModal(index: number) {
  const expression = filters.value[index]?.expression || '';
  linkExpressionRef.value?.initData(flowId.value, index, expression);
}

// 表达式确定
function handleExpressionOk(values: { index: number; linkExpression: string }) {
  if (filters.value[values.index]) {
    filters.value[values.index].expression = values.linkExpression;
  }
}

// 选择业务
function handleSelectFlow(flow: FlowSelectItem) {
  processConfig.processId = flow.id || '';
  processConfig.processName = flow.name || '';
  processConfig.processFormId = flow.formid || '';
  processConfig.processFormVersion = flow.frmver || '';
  processConfig.processFormFields = [
    { label: '部门审批人', value: 'tfield1' },
    { label: '审批意见', value: 'tfield2' }
  ];
}

// 提交
function handleSubmit() {
  const obj: Record<string, unknown> = { linkType: linkType.value };

  if (linkType.value === 'common') {
    if (!commonLinkUrl.value) {
      message.error('目标URL不能为空');
      return;
    }
    obj.linkUrl = commonLinkUrl.value;
  } else if (linkType.value === 'process') {
    obj.linkUrl = '/flow/task/detail';
    obj.processId = processConfig.processId;
    obj.processName = processConfig.processName;
    obj.processFormId = processConfig.processFormId;
    obj.processFormVersion = processConfig.processFormVersion;
    obj.columnRelation = processConfig.valFilters;
  } else {
    obj.linkUrl = '/api/flow/OfficeEditor/open';
    obj.file = { ...fileConfig };
    obj.filter = [...filters.value];
  }

  emit('ok', { fieldId: fieldId.value, link: obj });
  visible.value = false;
}

// 取消
function handleCancel() {
  visible.value = false;
}

// 关闭时重置
function handleClose(show: boolean) {
  if (!show) clearConfig();
}

// 暴露方法
defineExpose({ add });
</script>

<template>
  <NModal
    v-model:show="visible"
    preset="card"
    title="设置链接"
    :style="{ width: '1140px' }"
    :mask-closable="false"
    @update:show="handleClose"
  >
    <NSpin :show="confirmLoading">
      <!-- 链接类型选择 -->
      <NRadioGroup v-model:value="linkType" name="linkType" style="margin-bottom: 16px">
        <NRadioButton value="common">普通URL</NRadioButton>
        <NRadioButton value="file">筛选表格</NRadioButton>
        <NRadioButton value="process">业务链接</NRadioButton>
      </NRadioGroup>

      <!-- 普通URL配置 -->
      <CommonUrlConfig v-if="linkType === 'common'" v-model="commonLinkUrl" />

      <!-- 筛选表格配置 -->
      <FileLinkConfig
        v-if="linkType === 'file'"
        ref="fileLinkRef"
        :file-config="fileConfig"
        :filters="filters"
        @update="handleFileConfigUpdate"
        @show-expression="showExpressionModal"
      />

      <!-- 业务链接配置 -->
      <ProcessLinkConfig
        v-if="linkType === 'process'"
        ref="processLinkRef"
        :process-config="processConfig"
        :form-fields="formFields"
        @show-flow-modal="showFlowModal = true"
      />
    </NSpin>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">取消</NButton>
        <NButton type="primary" :loading="confirmLoading" @click="handleSubmit">确定</NButton>
      </NSpace>
    </template>

    <!-- 表达式弹窗 -->
    <LinkExpression ref="linkExpressionRef" @ok="handleExpressionOk" />

    <!-- 业务选择弹窗 -->
    <FlowSelectModal v-model:show="showFlowModal" @select="handleSelectFlow" />
  </NModal>
</template>
