<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { ElMessage, type UploadFile } from 'element-plus';
import { flowInstApi } from '@/service/api/flowInstApi';
import { useAuthStore } from '@/store/modules/auth';
import { getFileType } from '@/utils/common';
import { type FormCreateFileInfo, createElUploadRequest } from '../form-create-upload';
import ScanUploadEntry from '../scan-upload/ScanUploadEntry.vue';
import type { ScanUploadedFile } from '../scan-upload/api';

interface Column {
  type?: string;
  prop?: string;
  dynamicRowDo?: string;
  disabled?: boolean;
  showSummary?: boolean;
  showPage?: boolean;
  page?: Record<string, any>;
  children?: { column: any[] };
  operationRow?: boolean;
  rowOperationFormulas?: Record<string, any>;
  judgeRow?: boolean;
  rowJudgeData?: Record<string, any>;
  sumColumnList?: any[];
  rowClick?: (rowData: any) => void;
  getWidgetModels?: () => Record<string, any>;
}

const props = defineProps<{
  column: Column;
  value: any[];
}>();

const emit = defineEmits<{
  (e: 'update:value', val: any[]): void;
}>();

const authStore = useAuthStore();
const tableRef = ref();
const isAdd = ref(true);
const tableData = ref<any[]>([]);
const dataWidgetModels = ref<Record<string, any>>({});
const clickRowData = ref<Record<string, any>>({});

const option = reactive({
  align: 'center' as const,
  headerAlign: 'center' as const,
  header: false,
  border: true,
  menu: false,
  disabled: false,
  showSummary: false,
  column: [] as any[]
});

const page = reactive<Record<string, any>>({});

const handleUploadRequest = createElUploadRequest();

/**
 * 20261109-chenweihua-ElUpload 不派发 @change，原实现上传成功后 row[col.prop] 一直是空。
 * 这里在 on-success 里显式回写 fileHref 并触发行公式。
 */
interface UploadCell {
  row: any;
  col: any;
}

function handleUploadSuccess(info: FormCreateFileInfo, file: UploadFile, cell: UploadCell) {
  const { row, col } = cell;
  const list: any[] = Array.isArray(row[col.prop]) ? row[col.prop] : [];
  const next = list.filter((item: any) => item.uid !== file.uid);
  next.push({
    uid: file.uid,
    name: info.fileName,
    url: info.fileHref,
    fileHref: info.fileHref,
    size: info.fileSize,
    status: 'success'
  });
  row[col.prop] = next;
  handleCellChange(next, row, getValueIndex(row), col);
}

function handleUploadError(error: Error) {
  ElMessage.error(`上传失败: ${error.message}`);
}

/**
 * 20261215-chenweihua：扫码上传收到的文件并入该行单元格，结构与 handleUploadSuccess 完全一致。
 */
function handleScanReceived(files: ScanUploadedFile[], cell: UploadCell) {
  const { row, col } = cell;
  const list: any[] = Array.isArray(row[col.prop]) ? [...row[col.prop]] : [];
  files.forEach((item, index) => {
    list.push({
      uid: Date.now() + index,
      name: item.fileName,
      url: item.fileHref,
      fileHref: item.fileHref,
      size: item.fileSize,
      status: 'success'
    });
  });
  row[col.prop] = list;
  handleCellChange(list, row, getValueIndex(row), col);
}

/** 同上：:file-list 是单向绑定，删除后也要显式回写，否则已删文件仍在提交值里 */
function handleUploadRemove(_file: UploadFile, fileList: UploadFile[], cell: UploadCell) {
  const { row, col } = cell;
  row[col.prop] = fileList.map(item => ({
    uid: item.uid,
    name: item.name,
    url: item.url,
    fileHref: (item as UploadFile & { fileHref?: string }).fileHref || item.url || '',
    size: item.size,
    status: item.status
  }));
  handleCellChange(row[col.prop], row, getValueIndex(row), col);
}

// 动态列（排除第一列序号列）
const dynamicColumns = computed(() => {
  return option.column.filter((col: any) => col.prop !== 'index');
});

function userInfo() {
  return authStore.userInfo;
}

function initialize() {
  if (props.column.dynamicRowDo == 'readOnlyRow' || props.column.disabled) {
    isAdd.value = false;
    if (!props.column.showSummary) {
      option.column[0].hide = true;
    }
  } else {
    isAdd.value = true;
  }

  const keyArr = ['disabled', 'showSummary', 'sumColumnList'];
  keyArr.forEach(key => {
    if (props.column[key] !== undefined) {
      (option as any)[key] = props.column[key];
    }
  });

  // 初始化分页配置
  if (props.column.page) {
    Object.keys(props.column.page).forEach(key => {
      page[key] = props.column.page[key];
    });
  }

  // 添加子表单列
  if (props.column.children?.column) {
    props.column.children.column.forEach((c: any) => {
      const column = deepClone(c);
      if (props.column.disabled) {
        column.cell = false;
      } else {
        column.cell = true;
      }

      if (column.readonly && !['userSelector', 'deptSelector'].includes(column.type)) {
        column.cell = false;
      }

      if (column.secret) {
        column.type = 'password';
        column.cell = false;
      }

      column.hide = !column.display;

      if (props.column.operationRow && props.column.rowOperationFormulas?.[column.prop]) {
        column.cell = false;
      }
      if (props.column.judgeRow && props.column.rowJudgeData?.[column.prop]) {
        column.cell = false;
      }

      option.column.push(column);
    });
  }

  page.currentPage = 1;
  getTableData();
}

function getTableData() {
  if (!props.value || props.value.length === 0) {
    tableData.value = [];
    return;
  }
  if (props.column.showPage && page.pageSize) {
    const start = page.pageSize * (page.currentPage - 1);
    const end = page.pageSize * page.currentPage;
    tableData.value = props.value.slice(start, end);
    page.total = props.value.length;
  } else {
    tableData.value = props.value;
  }
}

function isCellEdit(row: any, col: any): boolean {
  if (col.cell === false || props.column.disabled) {
    return false;
  }
  return true;
}

function handleDynamicAdd() {
  const data = { $cellEdit: true, $userId: userInfo().id };
  props.value.push(data);
  ElMessage.success('添加成功');
}

function isDel(row: any): boolean {
  const rdo = props.column.dynamicRowDo;
  if (rdo == 'readOnlyRow' || (rdo == 'delSelfRow' && row.$userId != userInfo().id) || props.column.disabled) {
    return false;
  }
  return true;
}

function handleDynamicDelete(row: any) {
  const valIndex = getValueIndex(row);
  props.value.splice(valIndex, 1);
  ElMessage.success('删除成功');
}

function getValueIndex(row: any): number {
  if (page.pageSize && page.currentPage) {
    return page.pageSize * (page.currentPage - 1) + row.$index;
  }
  return 0;
}

function handleRowClick(row: any, event: Event) {
  const valIndex = getValueIndex(row);
  clickRowData.value = {
    dynamicProp: props.column.prop,
    rowIndex: valIndex,
    rowData: JSON.parse(JSON.stringify(row))
  };
  if (props.column.rowClick) {
    props.column.rowClick({ prop: props.column.prop, valIndex, row });
  }
}

function handleCellMouseLeave() {
  dataWidgetModels.value = props.column.getWidgetModels?.() || {};
  clickRowData.value = {};
}

function handleCellBlur(row: any, index: number, col: any) {
  // 单元格失焦处理
  handleCellChange(row[col.prop], row, index, col);
}

function handleCellChange(value: any, row: any, index: number, col: any) {
  // 触发值更新
  const valIndex = getValueIndex(row);
  if (props.column.operationRow && props.column.rowOperationFormulas?.[col.prop]) {
    editRowOperation(props.value);
  }
  if (props.column.judgeRow && props.column.rowJudgeData?.[col.prop]) {
    editRowJudge(props.value);
  }
}

function getDicOptions(col: any) {
  if (col.dicData && Array.isArray(col.dicData)) {
    return col.dicData.map((item: any) => {
      if (typeof item === 'object') {
        return {
          label: item.label,
          value: item.value
        };
      }
      return { label: item, value: item };
    });
  }
  return [];
}

function editRowOperation(dynamicData: any[]) {
  if (!props.column.operationRow || !Array.isArray(dynamicData)) return;
  dynamicData.forEach(data => {
    for (const key in props.column.rowOperationFormulas) {
      const formula = deepClone(props.column.rowOperationFormulas[key]);
      data[key] = getFormulaResults(formula, data);
    }
  });
}

function getFormulaResults(formula: any[], _data: any) {
  for (let i = 1; i < formula.length; i += 2) {
    if (['*', '/'].includes(formula[i].value)) {
      const num1 = getFormulaNum(_data, formula[i - 1]);
      const num2 = getFormulaNum(_data, formula[i + 1]);
      formula[i - 1].type = 'constant';
      if (formula[i].value == '*') {
        formula[i - 1].value = num1 * num2;
      }
      if (formula[i].value == '/') {
        formula[i - 1].value = num1 / num2;
      }
      formula.splice(i, 2);
      i -= 2;
    }
  }
  let num = getFormulaNum(_data, formula[0]);
  for (let i = 1; i < formula.length; i += 2) {
    const num2 = getFormulaNum(_data, formula[i + 1]);
    if (formula[i].value == '+') {
      num += num2;
    }
    if (formula[i].value == '-') {
      num -= num2;
    }
  }
  return num.toFixed(2);
}

function getFormulaNum(_data: any, formula: any) {
  let num = 0;
  if (formula.type == 'column') {
    num = Number.parseFloat(_data[formula.value]);
  } else {
    num = Number.parseFloat(formula.value);
  }
  if (isNaN(num)) {
    num = 0;
  }
  return num;
}

function editRowJudge(dynamicData: any[]) {
  if (!props.column.judgeRow || !Array.isArray(dynamicData)) return;
  dynamicData.forEach(data => {
    for (const key in props.column.rowJudgeData) {
      const judge = props.column.rowJudgeData[key];
      const cArr = judge.conditions.map((c: any) => {
        const value1 = getJudgeValue(data, c.value1);
        const value2 = getJudgeValue(data, c.value2);
        return getJudgeResults(c.operator, value1, value2);
      });

      let flag = cArr[0];
      for (let i = 0; i < judge.conditionLogics.length; i++) {
        if (judge.conditionLogics[i] == '&&') {
          flag &&= cArr[i + 1];
        } else {
          flag ||= cArr[i + 1];
        }
      }

      if (flag) {
        data[key] = getJudgeValue(data, judge.trueData);
      } else {
        data[key] = getJudgeValue(data, judge.falseData);
      }
    }
  });
}

function getJudgeValue(_data: any, judge: any) {
  if (judge.type == 'column') {
    return _data[judge.value];
  } else if (judge.type == 'formula') {
    const formula = deepClone(judge.formulas);
    return getFormulaResults(formula, _data);
  }
  return judge.value;
}

function getJudgeResults(type: string, value1: any, value2: any) {
  let flag = false;
  switch (type) {
    case '==':
      flag = value1 == value2;
      break;
    case '===':
      flag = value1 === value2;
      break;
    case '!=':
      flag = value1 != value2;
      break;
    case '!==':
      flag = value1 !== value2;
      break;
    case '>':
      flag = value1 > value2;
      break;
    case '<':
      flag = value1 < value2;
      break;
    case '>=':
      flag = value1 >= value2;
      break;
    case '<=':
      flag = value1 <= value2;
      break;
  }
  return flag;
}

function deepClone(obj: any) {
  return JSON.parse(JSON.stringify(obj));
}

watch(
  () => props.value,
  val => {
    if (val.length === 0) {
      tableData.value = [];
      return;
    }
    getTableData();
    editRowOperation(val);
    editRowJudge(val);
  },
  { deep: true, immediate: true }
);

onMounted(() => {
  initialize();
});
</script>

<template>
  <div class="element-dynamic-table">
    <ElTable
      ref="tableRef"
      :data="tableData"
      border
      :header-align="option.headerAlign || 'center'"
      :align="option.align || 'center'"
      style="width: 100%"
      @cell-mouse-leave="handleCellMouseLeave"
      @row-click="handleRowClick"
    >
      <!-- 序号列 -->
      <ElTableColumn :width="option.column[0]?.width || 60" align="center">
        <template #header>
          <ElButton v-if="isAdd" type="primary" icon="Plus" size="small" circle @click="handleDynamicAdd" />
        </template>
        <template #default="{ row, $index }">
          <div class="index-cell">
            <ElButton
              v-if="isDel(row)"
              type="danger"
              icon="Delete"
              size="small"
              circle
              class="delete-btn"
              @click.stop="handleDynamicDelete(row)"
            />
            <span>{{ $index + 1 }}</span>
          </div>
        </template>
      </ElTableColumn>

      <!-- 动态列 -->
      <ElTableColumn
        v-for="col in dynamicColumns"
        :key="col.prop"
        :prop="col.prop"
        :label="col.label"
        :width="col.width"
        :min-width="col.minWidth"
        :hidden="col.hide"
      >
        <template #default="{ row, $index }">
          <!-- 渲染单元格编辑模式 -->
          <div
            v-if="isCellEdit(row, col)"
            class="cell-edit-wrapper"
            :class="{ 'fc-scan-row': col.type === 'upload' && col.scanUpload === true }"
          >
            <!-- 输入框 -->
            <ElInput
              v-if="col.type === 'input' || !col.type"
              v-model="row[col.prop]"
              size="small"
              @blur="handleCellBlur(row, $index, col)"
            />

            <!-- 数字输入 -->
            <ElInputNumber
              v-else-if="col.type === 'number'"
              v-model="row[col.prop]"
              size="small"
              :min="col.min"
              :max="col.max"
              :step="col.step || 1"
              :precision="col.precision"
              controls-position="right"
              @blur="handleCellBlur(row, $index, col)"
            />

            <!-- 下拉选择 -->
            <ElSelect
              v-else-if="col.type === 'select'"
              v-model="row[col.prop]"
              size="small"
              :clearable="true"
              @change="val => handleCellChange(val, row, $index, col)"
            >
              <ElOption v-for="opt in getDicOptions(col)" :key="opt.value" :label="opt.label" :value="opt.value" />
            </ElSelect>

            <!-- 日期选择 -->
            <ElDatePicker
              v-else-if="col.type === 'date'"
              v-model="row[col.prop]"
              type="date"
              size="small"
              placeholder="选择日期"
              format="YYYY-MM-DD"
              value-format="YYYY-MM-DD"
              @change="val => handleCellChange(val, row, $index, col)"
            />

            <!-- 开关 -->
            <ElSwitch
              v-else-if="col.type === 'switch'"
              v-model="row[col.prop]"
              size="small"
              @change="val => handleCellChange(val, row, $index, col)"
            />

            <!-- 20261109-chenweihua-上传走统一接口，成功回调把 fileHref 回写行数据 -->
            <ElUpload
              v-else-if="col.type === 'upload'"
              :file-list="row[col.prop] || []"
              action="#"
              :http-request="handleUploadRequest"
              :show-file-list="true"
              size="small"
              :on-success="(info, file) => handleUploadSuccess(info, file, { row, col })"
              :on-error="handleUploadError"
              :on-remove="(file, list) => handleUploadRemove(file, list, { row, col })"
            >
              <ElButton size="small" type="primary">上传</ElButton>
            </ElUpload>

            <!-- 只读显示 -->
            <span v-else>{{ row[col.prop] }}</span>

            <!--
              20261215-chenweihua：扫码上传入口（列配置 scanUpload 为 true 才出现，默认关闭）。
              放在内层 v-if / v-else-if 链末尾之后，插在链中间会打断后面的分支。
            -->
            <ScanUploadEntry
              v-if="col.type === 'upload' && col.scanUpload === true"
              size="small"
              @received="files => handleScanReceived(files, { row, col })"
            />
          </div>
          <!-- 只读模式 -->
          <span v-else class="cell-readonly">{{ row[col.prop] }}</span>
        </template>
      </ElTableColumn>
    </ElTable>

    <!-- 分页 -->
    <!-- 20261120-Vue3 修正：Vue2 的 :xxx.sync 在 Vue3 已被移除（编译后不产生 onUpdate:xxx）， -->
    <ElPagination
      v-if="column.showPage"
      v-model:page-size="page.pageSize"
      v-model:current-page="page.currentPage"
      style="text-align: right; margin: 15px 0px 10px"
      :background="page.background"
      :layout="page.layout"
      :page-sizes="page.pageSizes"
      :pager-count="page.pagerCount"
      :total="page.total"
      @size-change="getTableData"
      @current-change="getTableData"
    />
  </div>
</template>

<style lang="scss" scoped>
.element-dynamic-table {
  width: 100%;
}

.index-cell {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  position: relative;
}

.delete-btn {
  opacity: 0;
  transition: opacity 0.3s;
}

.index-cell:hover .delete-btn {
  opacity: 1;
}

.cell-edit-wrapper {
  width: 100%;
  /* 20261201-chenweihua：ElTable 的 td 里 content 容器 flex 居中，
     否则 td 高度 > 内容高度时，输入框/按钮会贴顶部。
     display:flex + align-items:center 让里面的 ElInput/ElUpload/ElDatePicker
     等所有组件在单元格内垂直居中。 */
  display: flex;
  align-items: center;
}

/*
 * 20261215-chenweihua：扫码上传与上传按钮同一行。
 * 左侧上传控件自适应，右侧扫码按钮贴顶（文件列表多时按钮不被拉到中间）。
 */
.cell-edit-wrapper.fc-scan-row {
  align-items: flex-start;
  gap: 8px;
}

.cell-edit-wrapper.fc-scan-row > :first-child {
  flex: 1 1 0;
  min-width: 0;
}

.cell-readonly {
  display: block;
  width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
