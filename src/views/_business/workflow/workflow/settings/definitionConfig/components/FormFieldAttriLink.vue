<script setup lang="ts">
/**
 * FormFieldAttriLink - 字段联动配置弹窗
 *
 * 功能：
 * 1. 普通URL - 输入目标URL
 * 2. 筛选表格 - 配置数据文件、sheet表、筛选条件
 * 3. 业务链接 - 配置启动业务、传值组件、接收值组件
 */
import { defineOptions } from 'vue';
import { reactive, ref, watch } from 'vue';
import {
  NButton,
  NForm,
  NFormItem,
  NIcon,
  NInput,
  NModal,
  NPopover,
  NRadioButton,
  NRadioGroup,
  NSelect,
  NSpin,
  useMessage
} from 'naive-ui';
import { AddCircleOutline, HelpCircleOutline, PlayCircleOutline } from '@vicons/ionicons5';
import { request } from '@/service/request';
import { getExcelNameAndSheetList } from '@/service/api/common';
import { getFormFields, getModelSteps } from '@/api-legacy/flow';
import LinkExpression from './LinkExpression.vue';
import FlowModal from './flowModal.vue';

const props = withDefaults(defineProps<Props>(), {
  visible: false
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'ok', value: { fieldId: string; link: any }): void;
}>();

defineOptions({ name: 'FormFieldAttriLink' });

const message = useMessage();

// ==================== Props定义 ====================

// Props定义（用于接收外部传入的visible状态）
interface Props {
  visible?: boolean;
}

// ==================== 状态定义 ====================

// 本地visible状态，用于通过add方法控制弹窗显示
const visible = ref(false);
const confirmLoading = ref(false);

// 链接类型: common=普通URL, file=筛选表格, process=业务链接
const linkType = ref<'common' | 'file' | 'process'>('common');

// 普通URL配置
const commonLinkUrl = ref('');
const fileLinkUrl = ref('/api/admin/OfficeEditor/open');

// 筛选表格配置
const fileId = ref('');
const fileName = ref('');
const sheetList = ref<any[]>([]);
const sheetName = ref<string | undefined>(undefined);
const startColumn = ref('');
const endColumn = ref('');
const openFileType = ref('xlsx');

// 筛选条件
const filters = ref([
  {
    valType: 'fixedVal',
    fileId: '',
    fileName: '',
    sheetName: undefined,
    sheetList: undefined as any[] | undefined,
    cell: '',
    expression: '',
    fixedVal: '',
    filterMode: 'column',
    modeVal: ''
  }
]);

// 业务链接配置
const processLinkUrl = ref('/flow/task/detail');
const processId = ref('');
const processName = ref('');
const processFormId = ref<string | undefined>(undefined);
const processFormVersion = ref<string | undefined>(undefined);
const processFormFields = ref<any[]>([]);
const formFields = ref<any[]>([]);
const processValFilters = ref([
  {
    valType: 'value',
    sourceFieldId: undefined as string | undefined,
    targetFieldId: undefined as string | undefined
  }
]);

// 值类型列表
const valTypeList = ref([
  { label: '单元格数据', value: 'cellVal' },
  { label: '固定值', value: 'fixedVal' },
  { label: '自动表达式', value: 'expression' }
]);

// 筛选模式列表
const filterModeList = ref([
  { label: '列', value: 'column' },
  { label: '单元格', value: 'cell' }
]);

// 流程值类型列表
const processValTypeList = ref([
  { label: '值', value: 'value' },
  { label: '名称', value: 'name' }
]);

// 业务ID和字段ID
const flowId = ref('');
const fieldId = ref('');
// 20260805-P0-fix：步骤配置三元组隔离必需的 procVersion
const procVersionVal = ref<number>(1);

// 子组件引用
const linkExpressionModalRef = ref<any>(null);
const flowModalRef = ref<any>(null);

// ==================== 方法定义 ====================

/**
 * 打开弹窗

 */
function add(_flowId: string, _fieldId: string, _link: any, _fields: any[], procVersion?: number) {
  visible.value = true;
  flowId.value = _flowId;
  fieldId.value = _fieldId;
  procVersionVal.value = procVersion && procVersion >= 1 ? procVersion : 1;
  formFields.value = _fields;
  clearConfig();

  if (_link) {
    const linkTypeVal = _link.linkType;
    if (linkTypeVal) {
      linkType.value = linkTypeVal;
    }

    if (linkType.value === 'common') {
      commonLinkUrl.value = _link.linkUrl || '';
    } else if (linkType.value === 'process') {
      processId.value = _link.processId || '';
      processName.value = _link.processName || '';
      processValFilters.value = _link.columnRelation || [
        {
          valType: 'value',
          sourceFieldId: undefined,
          targetFieldId: undefined
        }
      ];
      processFormId.value = _link.processFormId;
      processFormVersion.value = _link.processFormVersion;
      if (processFormId.value && processFormVersion.value) {
        getFormFieldData(processFormId.value, processFormVersion.value);
      }
    } else {
      // file类型
      const fileObj = _link.file;
      if (fileObj) {
        fileId.value = fileObj.fileId || '';
        fileName.value = fileObj.fileName || '';
        sheetName.value = fileObj.sheetName;
        startColumn.value = fileObj.startColumn || '';
        endColumn.value = fileObj.endColumn || '';
        openFileType.value = fileObj.openFileType || 'xlsx';

        const filterArr = _link.filter;
        if (filterArr && filterArr.length > 0) {
          filters.value = filterArr;
        }
      }
    }
  }
}

/**
 * 清除配置

 */
function clearConfig() {
  linkType.value = 'common';
  commonLinkUrl.value = '';
  fileLinkUrl.value = '/api/admin/OfficeEditor/open';
  fileId.value = '';
  fileName.value = '';
  sheetName.value = undefined;
  sheetList.value = [];
  startColumn.value = '';
  endColumn.value = '';
  openFileType.value = 'xlsx';

  processId.value = '';
  processName.value = '';
  processFormId.value = undefined;
  processFormVersion.value = undefined;
  processFormFields.value = [];
  formFields.value = [];
  processValFilters.value = [
    {
      valType: 'value',
      sourceFieldId: undefined,
      targetFieldId: undefined
    }
  ];

  filters.value = [
    {
      valType: 'fixedVal',
      fileId: '',
      fileName: '',
      sheetName: undefined,
      sheetList: undefined,
      cell: '',
      expression: '',
      fixedVal: '',
      filterMode: 'column',
      modeVal: ''
    }
  ];
}

/**
 * 选择业务

 */
function changeFlowModel() {
  flowModalRef.value?.show();
}

/**
 * 接收 FlowModal 的回调（业务选择）

 *
 * FlowModal 的子组件 emit('confirm', [...selectedFlows.value])，
 * 旧项目里 setFlowModal 接收的是 value 数组。保持兼容。
 */
/**

 * flowModal 返回的 FlowItem 包含 id(=modelId)/name/version，
 * 选中后需要再通过 getModelSteps 获取该流程的默认表单信息。
 */
function setFlowModal(value: any[]) {
  if (!value || value.length === 0) return;
  const flowData = value[0];
  processId.value = flowData.modelid || flowData.id;
  processName.value = flowData.name || '';

  // 先清空业务表单字段，等加载完再填充
  processFormFields.value = [];
  processFormId.value = '';
  processFormVersion.value = '';

  // 从 flowData 直接拿 formid/frmver（若有的话）
  const formId = flowData.formid || flowData.formId;
  const formVer = flowData.frmver || flowData.formVersion;
  if (formId) {
    processFormId.value = formId;
    processFormVersion.value = formVer || '1';
    getFormFieldData(processFormId.value, processFormVersion.value);
    return;
  }

  // 兜底：通过 getModelSteps 获取默认表单信息
  fetchFormFromModel(processId.value);
}

/**
 * 通过流程模型ID获取默认表单信息
 */
async function fetchFormFromModel(modelId: string) {
  if (!modelId) return;
  try {
    const rst: any = await getModelSteps(modelId);
    if (rst && (rst.code === 0 || rst.success) && Array.isArray(rst.data?.steps)) {
      const steps: any[] = rst.data.steps;
      // 遍历步骤找第一个有默认表单的
      for (const step of steps) {
        const formList: any[] = step.form?.formList || step.formList || [];
        const def = formList.find((f: any) => f.defaultForm) || formList[0];
        if (def && def.formId) {
          processFormId.value = def.formId;
          processFormVersion.value = def.formVersion || def.version || '1';
          getFormFieldData(processFormId.value, processFormVersion.value);
          return;
        }
      }
    }
  } catch (e) {
    console.error('[FormFieldAttriLink] fetchFormFromModel 失败', e);
  }
}

/**
 * 获取业务表单字段

 */
async function getFormFieldData(formIdParam: string | undefined, formVersionParam: string | undefined) {
  if (!formIdParam || !formVersionParam) {
    processFormFields.value = [];
    return;
  }
  processFormFields.value = [];
  try {
    const rst: any = await getFormFields(formIdParam);
    if (rst && (rst.code === '0' || rst.code === 0)) {
      const list = rst.data || [];
      processFormFields.value = list.map((f: any) => ({
        key: f.fieldId,
        // 补 value：NSelect 取值字段是 valueField（默认 'value'），只写 key 会让所有选项
        // 取值都是 undefined、naive-ui 的 valOptMap 互相覆盖，表现为"选哪项都回显最后一项"。
        value: f.fieldId,
        label: f.fieldName
      }));
    } else {
      message.error('业务步骤表单组件获取失败');
    }
  } catch (e) {
    console.error('[FormFieldAttriLink] getFormFieldData error', e);
    message.error('业务步骤表单组件获取失败');
  }
}

/**
 * 获取目标Excel名称和sheet列表

 *
 * 解析输入的 fileName 提取 excelId（取第一个 . 之前的部分或第一个匹配到的 F[A-Z0-9]+）
 * 然后请求 /admin/excel/getExcelNameAndSheetList?fileId=xxx，
 * 成功后将 fileName 重写为 "name.excelId"，并把 sheetList 填充到下拉。
 */
/**
 * 获取文件 sheet 列表（目标文件用）

 */
async function getTargetExcelName() {
  const fileNameVal = fileName.value;
  if (!fileNameVal) return;
  const fileId = extractExcelId(fileNameVal);
  if (!fileId) return;
  try {
    const rst: any = await getExcelNameAndSheetList(fileId);
    if (rst && (rst.success || rst.code === '0' || rst.code === 0)) {
      const data = rst.data || {};
      fileId.value = fileId;
      fileName.value = `${data.name || ''}.${fileId}`;
      const sheetListArr = data.sheetList;
      if (Array.isArray(sheetListArr) && sheetListArr.length > 0) {
        // 补 value：NSelect 取值字段是 valueField（默认 'value'），只写 key 会让所有选项
        // 取值都是 undefined、naive-ui 的 valOptMap 互相覆盖，表现为"选哪项都回显最后一项"。
        sheetList.value = sheetListArr.map((name: string) => ({ key: name, value: name, label: name }));
      } else {
        sheetList.value = [];
      }
    } else {
      message.error(rst?.message || '获取 Excel 信息失败');
    }
  } catch (e) {
    console.error('[FormFieldAttriLink] getTargetExcelName error', e);
    message.error('获取 Excel 信息失败');
  }
}

/**
 * 获取筛选条件的Excel名称和sheet列表

 */
/**
 * 获取文件 sheet 列表（筛选条件文件用）

 * 旧API: GET /admin/excel/getExcelNameAndSheetList?fileId=xxx
 * 新API: POST /admin/fileContentReading/findExcelNameAndSheetList?fileFid=xxx
 */
async function getFilterExcelName(index: number) {
  const filter = filters.value[index];
  if (!filter || !filter.fileName) return;
  const fileId = extractExcelId(filter.fileName);
  if (!fileId) return;
  try {
    const rst: any = await getExcelNameAndSheetList(fileId);
    if (rst && (rst.success || rst.code === '0' || rst.code === 0)) {
      const data = rst.data || {};
      filter.fileId = fileId;
      filter.fileName = `${data.name || ''}.${fileId}`;
      const sheetListArr = data.sheetList;
      if (Array.isArray(sheetListArr) && sheetListArr.length > 0) {
        // 补 value：NSelect 取值字段是 valueField（默认 'value'），只写 key 会让所有选项
        // 取值都是 undefined、naive-ui 的 valOptMap 互相覆盖，表现为"选哪项都回显最后一项"。
        filter.sheetList = sheetListArr.map((name: string) => ({ key: name, value: name, label: name }));
      } else {
        filter.sheetList = [];
      }
    }
  } catch (e) {
    console.error('[FormFieldAttriLink] getFilterExcelName error', e);
  }
}

/**
 * 从"名称.文件ID"文本中提取 Excel 文件 ID

 * 规则：取最后一个 . 之后的部分作为 fileId（例如 "考勤统计表.xlsx.F000020" → "F000020"）
 */
function extractExcelId(input: string): string {
  if (!input) return '';
  const text = input.trim();
  const idx = text.lastIndexOf('.');
  if (idx === -1) return text;
  return text.substring(idx + 1);
}

/**
 * 接收 LinkExpression 的回调

 */
function setLinkExp(values: { index: number; linkExpression: string }) {
  const idx = values.index;
  if (filters.value[idx]) {
    filters.value[idx].expression = values.linkExpression;
  }
}

/**
 * 弹出 LinkExpression 子弹窗

 */
function showLinkExpression(index: number) {
  const expression = filters.value[index]?.expression || '';
  linkExpressionModalRef.value?.initData(flowId.value, index, expression, procVersionVal.value);
}

/**
 * 清空筛选值

 */
function clearFilterValue(index: number) {
  const filter = filters.value[index];
  if (filter) {
    filter.fileId = '';
    filter.fileName = '';
    filter.sheetName = undefined;
    filter.sheetList = undefined;
    filter.cell = '';
    filter.expression = '';
    filter.fixedVal = '';
  }
}

/**
 * 复制筛选条件

 */
function copyFilter(index: number) {
  const filterConfig = JSON.parse(JSON.stringify(filters.value[index]));
  filterConfig.valType = 'fixedVal';
  filterConfig.fileId = '';
  filterConfig.fileName = '';
  filterConfig.sheetName = undefined;
  filterConfig.sheetList = undefined;
  filterConfig.cell = '';
  filterConfig.expression = '';
  filterConfig.fixedVal = '';
  filterConfig.filterMode = 'column';
  filterConfig.modeVal = '';
  filters.value.push(filterConfig);
}

/**
 * 删除筛选条件

 */
function removeFilter(index: number) {
  filters.value.splice(index, 1);
}

/**
 * 复制流程值筛选

 */
function copyProcessValFilter() {
  processValFilters.value.push({
    valType: 'value',
    sourceFieldId: undefined,
    targetFieldId: undefined
  });
}

/**
 * 删除流程值筛选

 */
function removeProcessValFilter(index: number) {
  processValFilters.value.splice(index, 1);
}

/**
 * 获取筛选配置

 */
function getFilterConfig(): any[] | null {
  const result: any[] = [];

  for (const filter of filters.value) {
    if (filter.valType === 'cellVal') {
      if (!filter.fileId) {
        message.error('筛选值来源数据文件不能为空');
        return null;
      }
      if (!filter.sheetName) {
        message.error('筛选值来源sheet表不能为空');
        return null;
      }
      if (!filter.cell) {
        message.error('筛选值来源单元格不能为空');
        return null;
      }
    } else if (filter.valType === 'fixedVal') {
      if (!filter.fixedVal) {
        message.error('筛选值来源固定值不能为空');
        return null;
      }
    } else if (filter.valType === 'expression') {
      if (!filter.expression) {
        message.error('筛选值来源自动表达式不能为空');
        return null;
      }
    }

    if (!filter.modeVal) {
      message.error('筛选模式值不能为空');
      return null;
    }

    result.push({ ...filter });
  }

  return result;
}

/**
 * 获取文件配置

 */
function getFileConfig(): any | null {
  if (!fileId.value) {
    message.error('数据文件不能为空');
    return null;
  }

  if (!sheetName.value) {
    message.error('sheet表不能为空');
    return null;
  }

  return {
    fileId: fileId.value,
    fileName: fileName.value,
    sheetName: sheetName.value,
    startColumn: startColumn.value,
    endColumn: endColumn.value,
    openFileType: openFileType.value
  };
}

/**
 * 提交表单

 */
function handleSubmit() {
  const obj: Record<string, any> = {};
  obj.linkType = linkType.value;

  if (linkType.value === 'common') {
    if (!commonLinkUrl.value) {
      message.error('目标URL不能为空');
      return;
    }
    obj.linkUrl = commonLinkUrl.value;
  } else if (linkType.value === 'process') {
    obj.linkUrl = processLinkUrl.value;
    obj.processId = processId.value;
    obj.processName = processName.value;
    obj.processFormId = processFormId.value;
    obj.processFormVersion = processFormVersion.value;
    obj.columnRelation = processValFilters.value;
  } else {
    obj.linkUrl = fileLinkUrl.value;
    const dataFile = getFileConfig();
    if (!dataFile) return;
    obj.file = dataFile;

    const dataFilter = getFilterConfig();
    if (!dataFilter) return;
    obj.filter = dataFilter;
  }

  const values = {
    fieldId: fieldId.value,
    link: obj
  };

  visible.value = false;
  emit('ok', values);
}

/**
 * 取消关闭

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
  add
});
</script>

<template>
  <NModal
    v-model:show="visible"
    title="设置链接"
    :width="1140"
    preset="card"
    :confirm-loading="confirmLoading"
    positive-text="确定"
    negative-text="取消"
    @positive-click="handleSubmit"
    @negative-click="handleCancel"
  >
    <NSpin :show="confirmLoading">
      <!-- 链接类型选择 -->
      <NRadioGroup v-model:value="linkType" style="margin-bottom: 20px">
        <NRadioButton value="common">普通URL</NRadioButton>
        <NRadioButton value="file">筛选表格</NRadioButton>
        <NRadioButton value="process">业务链接</NRadioButton>
      </NRadioGroup>

      <!-- 普通URL配置 -->
      <NForm v-if="linkType === 'common'" label-placement="left" label-width="100">
        <NFormItem label="">
          <div style="margin-left: 20px; width: 100%">
            <div style="margin-left: 10px; margin-top: 10px">
              <span style="color: red">*&nbsp;</span>
              目标URL：
              <NInput
                v-model:value="commonLinkUrl"
                placeholder="请输入链接地址。如:http://www.baidu.com"
                style="width: 650px"
              />
            </div>
          </div>
        </NFormItem>
      </NForm>

      <!-- 筛选表格配置 -->
      <NForm v-if="linkType === 'file'" label-placement="left" label-width="100">
        <NFormItem label="选择筛选数据表">
          <div style="margin-left: 20px; width: 100%">
            <NPopover trigger="hover" placement="top-start">
              <template #trigger>
                <NIcon
                  :component="HelpCircleOutline"
                  style="font-size: 15px; color: #08c; cursor: pointer; margin-left: 5px"
                  aria-hidden="true"
                />
              </template>
              <template #content>
                <div style="max-width: 400px">
                  <p>数据文件：指从哪个Excel文件获取数据，填写文件ID。</p>
                  <p style="margin-left: 20px">如果需要显示文件名称，输入文件ID后，还需要输入"!"号，如：F000030!；</p>
                  <p>sheet表：指从数据文件获取的sheet列表；</p>
                  <p>指定数据区域：指从数据文件中获取指定区域的数据，如：A2:C8；</p>
                  <p>文件格式：打开文件的格式。</p>
                </div>
              </template>
            </NPopover>

            <!-- 数据文件 -->
            <div style="margin-left: 10px; margin-top: 10px">
              <span style="color: red">*&nbsp;</span>
              数据文件：
              <NInput
                v-model:value="fileName"
                placeholder="输入文件ID"
                style="width: 235px; margin-top: 5px"
                @blur="getTargetExcelName"
              />
              <span style="margin-left: 30px; color: red">*&nbsp;</span>
              sheet表：
              <NSelect
                v-model:value="sheetName"
                placeholder="选择sheet表"
                style="width: 200px"
                :options="sheetList"
                filterable
                clearable
              />
            </div>

            <!-- 指定数据区域和文件格式 -->
            <div style="margin-left: 10px; margin-top: 10px">
              指定数据区域：
              <NInput v-model:value="startColumn" placeholder="开始列,如:A2" style="width: 110px" />
              <span style="margin: 0 5px">:</span>
              <NInput v-model:value="endColumn" placeholder="结束列,如:B13" style="width: 110px" />
              <span style="margin-left: 32px">&nbsp;</span>
              文件格式：
              <NRadioGroup v-model:value="openFileType">
                <NRadio value="xlsx">xlsx</NRadio>
                <NRadio value="pdf">pdf</NRadio>
                <NRadio value="html">html</NRadio>
              </NRadioGroup>
            </div>
          </div>
        </NFormItem>

        <!-- 设置筛选条件 -->
        <NFormItem label="设置筛选条件">
          <div style="margin-left: 20px; width: 100%">
            <NPopover trigger="hover" placement="top-start">
              <template #trigger>
                <NIcon
                  :component="HelpCircleOutline"
                  style="font-size: 15px; color: #08c; cursor: pointer; margin-left: 5px"
                  aria-hidden="true"
                />
              </template>
              <template #content>
                <div style="max-width: 500px">
                  <p>筛选值来源：</p>
                  <p style="margin-left: 20px">
                    A、单元格数据：指获取EXCEL文件单元格的值，填写文件ID，选择sheet表，输入单元格，如：C4；
                  </p>
                  <p style="margin-left: 20px">B、固定值：填写一个固定值；</p>
                  <p style="margin-left: 20px">C、自动表达式：系统会在实际运行中将表达式的值替换掉。</p>
                  <p>筛选模式：</p>
                  <p style="margin-left: 20px">A、列：指对sheet表的某列进行数据筛选，如：B（列）；</p>
                  <p style="margin-left: 20px">B、单元格：指对sheet表的某个单元格进行数据设值，如：D5（单元格）。</p>
                </div>
              </template>
            </NPopover>

            <!-- 筛选条件列表 -->
            <div
              v-for="(item, index) in filters"
              :key="index"
              style="
                margin-left: 20px;
                margin-top: 10px;
                width: 1050px;
                padding: 12px;
                background: var(--hover-bg-color);
                border-radius: 4px;
              "
            >
              <span style="color: red">*&nbsp;</span>
              筛选值来源：
              <NSelect
                v-model:value="item.valType"
                placeholder="选择筛选值来源"
                style="width: 100px"
                :options="valTypeList"
                filterable
                clearable
                @update:value="() => clearFilterValue(index)"
              />

              <!-- 单元格数据 -->
              <template v-if="item.valType === 'cellVal'">
                <NInput
                  v-model:value="item.fileName"
                  placeholder="输入文件ID"
                  style="width: 135px; margin-top: 5px"
                  @blur="() => getFilterExcelName(index)"
                />
                <NSelect
                  v-model:value="item.sheetName"
                  placeholder="选择sheet表"
                  style="width: 130px"
                  :options="item.sheetList"
                  filterable
                  clearable
                />
                <NInput v-model:value="item.cell" placeholder="输入单元格" style="width: 100px; margin-top: 5px" />
              </template>

              <!-- 固定值 -->
              <template v-if="item.valType === 'fixedVal'">
                <NInput v-model:value="item.fixedVal" placeholder="输入固定值" style="width: 380px; margin-top: 5px" />
              </template>

              <!-- 自动表达式 -->
              <template v-if="item.valType === 'expression'">
                <NInput
                  v-model:value="item.expression"
                  placeholder="输入表达式"
                  style="width: 380px; margin-top: 5px"
                  readonly
                  @click="showLinkExpression(index)"
                />
              </template>

              <span style="margin-left: 20px; color: red">*&nbsp;</span>
              筛选模式：
              <NSelect
                v-model:value="item.filterMode"
                placeholder="选择筛选模式"
                style="width: 90px"
                :options="filterModeList"
                filterable
                clearable
              />
              <NInput v-model:value="item.modeVal" placeholder="输入值" style="width: 120px; margin-top: 5px" />

              <!-- 添加/删除按钮 -->
              <span
                style="margin-left: 5px; cursor: pointer; color: #18a058; font-size: 16px"
                role="button"
                tabindex="0"
                @click="copyFilter(index)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                +
              </span>
              <span
                v-if="filters.length > 1"
                style="margin-left: 5px; cursor: pointer; color: red; font-size: 16px"
                @click="removeFilter(index)"
              >
                -
              </span>
            </div>
          </div>
        </NFormItem>
      </NForm>

      <!-- 业务链接配置 -->
      <NForm v-if="linkType === 'process'" label-placement="left" label-width="100">
        <NFormItem label="选择需要启动的业务">
          <div style="margin-left: 20px; width: 100%">
            <div style="margin-left: 10px; margin-top: 10px">
              <span style="color: red">*&nbsp;</span>
              启用业务：
              <NInput
                v-model:value="processName"
                readonly
                placeholder="选择启用业务"
                style="width: 270px; margin-left: 5px"
              >
                <template #prefix>
                  <NIcon :component="PlayCircleOutline" aria-hidden="true" />
                </template>
                <template #suffix>
                  <NIcon
                    :component="AddCircleOutline"
                    style="cursor: pointer"
                    aria-hidden="true"
                    @click="changeFlowModel"
                  />
                </template>
              </NInput>
            </div>
          </div>
        </NFormItem>

        <NFormItem label="设置当前步骤与启动业务组件的关系">
          <div style="margin-left: 20px; width: 100%">
            <NPopover trigger="hover" placement="top-start">
              <template #trigger>
                <NIcon
                  :component="HelpCircleOutline"
                  style="font-size: 15px; color: #08c; cursor: pointer; margin-left: 5px"
                  aria-hidden="true"
                />
              </template>
              <template #content>
                <div style="max-width: 400px">
                  <p>传值组件：</p>
                  <p style="margin-left: 20px">指当前步骤的表单字段（组件），传递的值两种类型：组件值和组件名称</p>
                  <p>接收值组件：</p>
                  <p style="margin-left: 20px">指启动业务第一个步骤的表单字段（组件），用于接收传值组件传递过来的值</p>
                </div>
              </template>
            </NPopover>

            <!-- 组件关系列表 -->
            <div
              v-for="(item, index) in processValFilters"
              :key="index"
              style="
                margin-left: 10px;
                margin-top: 10px;
                width: 1050px;
                padding: 12px;
                background: var(--hover-bg-color);
                border-radius: 4px;
              "
            >
              <span style="color: red">*&nbsp;</span>
              传值组件：
              <NSelect
                v-model:value="item.sourceFieldId"
                placeholder="选择传值组件"
                style="width: 290px"
                :options="formFields"
                filterable
                clearable
              />
              <NSelect
                v-model:value="item.valType"
                placeholder="选择值类型"
                style="width: 100px"
                :options="processValTypeList"
                filterable
                clearable
              />

              <span style="margin-left: 20px; color: red">*&nbsp;</span>
              接收值组件：
              <NSelect
                v-model:value="item.targetFieldId"
                placeholder="请选择接收值组件"
                style="width: 290px"
                :options="processFormFields"
                filterable
                clearable
              />

              <!-- 添加/删除按钮 -->
              <span
                style="margin-left: 5px; cursor: pointer; color: #18a058; font-size: 16px"
                role="button"
                tabindex="0"
                @click="copyProcessValFilter"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                +
              </span>
              <span
                v-if="processValFilters.length > 1"
                style="margin-left: 5px; cursor: pointer; color: red; font-size: 16px"
                @click="removeProcessValFilter(index)"
              >
                -
              </span>
            </div>
          </div>
        </NFormItem>
      </NForm>
    </NSpin>

    <!-- 嵌入 LinkExpression 子弹窗（自动表达式） -->
    <LinkExpression ref="linkExpressionModalRef" @ok="setLinkExp" />

    <!-- 嵌入 FlowModal 流程选择弹窗（业务链接） -->
    <FlowModal ref="flowModalRef" @confirm="setFlowModal" />
  </NModal>
</template>

<style scoped></style>
