<script setup lang="ts">
import { computed, h, reactive, ref, watch } from 'vue';
import { NIcon, useDialog } from 'naive-ui';
import {
  ArrowBackOutline,
  ArrowDown,
  ArrowForwardOutline,
  ArrowUp,
  Brush,
  ChevronDown,
  CloseCircle,
  SquareOutline,
  TextOutline
} from '@vicons/ionicons5';
import { getTHStyle } from '../common/common';

interface Props {
  data: Record<string, any>;
}

const props = defineProps<Props>();

// 旧版 @/config/defaultSettings 模块已移除，按项目通用预定义色板本地化（与 workflow 配置页一致）
const predefineColors = ref<any[]>(['#ff4500', '#ff8c00', '#ffd700', '#90ee90', '#1e90ff', '#c71585']);
const modalTitle = ref<string>('表格样式设置');
const visible = ref<boolean>(false);
const customTable = ref<any[]>([]);
const tableAttributes = reactive<any>({
  rows: 0,
  cols: 0,
  thWidth: [] as any[],
  trHeight: [] as any[],
  tableStyle: {
    width: '100%',
    margin: 'auto'
  }
});
const tableAlignTypes = [
  { key: 'margin', icon: TextOutline, title: '左对齐', value: '0' },
  { key: 'margin', icon: TextOutline, title: '居中', value: 'auto' },
  { key: 'margin', icon: TextOutline, title: '右对齐', value: 'auto 0 auto auto' }
];
const bgColor = ref<string>('');
const borderColor = ref<string>('');
const borderWidth = ref<number>(1);
const borderTypes = [
  { key: 'border', icon: SquareOutline, title: '全边框' },
  { key: 'borderInner', icon: SquareOutline, title: '内边框' },
  { key: 'borderTop', icon: SquareOutline, title: '上边框' },
  { key: 'borderBottom', icon: SquareOutline, title: '下边框' },
  { key: 'borderLeft', icon: SquareOutline, title: '左边框' },
  { key: 'borderRight', icon: SquareOutline, title: '右边框' }
];
const alignTypes = [
  { key: 'textAlign', icon: TextOutline, title: '左对齐', value: 'left' },
  { key: 'textAlign', icon: TextOutline, title: '居中', value: 'center' },
  { key: 'textAlign', icon: TextOutline, title: '右对齐', value: 'right' }
];
const editorRowCol = [
  { key: 'row_above', icon: ArrowUp, title: '上方插入行' },
  { key: 'row_below', icon: ArrowDown, title: '下方插入行' },
  { key: 'col_left', icon: ArrowBackOutline, title: '左方插入列' },
  { key: 'col_right', icon: ArrowForwardOutline, title: '右方插入列' },
  { key: 'remove_row', icon: CloseCircle, title: '移除该行' },
  { key: 'remove_col', icon: CloseCircle, title: '移除该列' }
];
const num = ref<number>(0);
const selectCell = ref<any>({});
const mergeCells = ref<any[]>([]);
const thTimer = ref<number>(0);
const dialog = useDialog();

const renderIcon = (icon: any) => () => h(NIcon, null, { default: () => h(icon) });

const tableAlignDropdownOptions = computed(() =>
  tableAlignTypes.map(t => ({
    label: t.title,
    key: `${t.key}_${t.value}`,
    icon: renderIcon(t.icon)
  }))
);
const borderDropdownOptions = computed(() =>
  borderTypes.map(t => ({
    label: t.title,
    key: t.key,
    icon: renderIcon(t.icon)
  }))
);
const alignDropdownOptions = computed(() =>
  alignTypes.map(t => ({
    label: t.title,
    key: `${t.key}_${t.value}`,
    icon: renderIcon(t.icon)
  }))
);
const rowColDropdownOptions = computed(() =>
  editorRowCol.map(t => ({
    label: t.title,
    key: t.key,
    icon: renderIcon(t.icon)
  }))
);

function onTableAlignSelect(key: string) {
  const item = tableAlignTypes.find(t => `${t.key}_${t.value}` === key);
  if (item) editorTableStyleByKey(item.value, item.key);
}

function onBorderSelect(key: string) {
  const item = borderTypes.find(t => t.key === key);
  if (item) editorTdStyleBorder(item);
}

function onAlignSelect(key: string) {
  const item = alignTypes.find(t => `${t.key}_${t.value}` === key);
  if (item) editorTdStyleByKey(item.value, item.key);
}

function onRowColSelect(key: string) {
  const item = editorRowCol.find(t => t.key === key);
  if (item) editorTableRowCol(item);
}

function onRowsChange(v: number) {
  tableAttributes.rows = v;
  setCustomTable();
}

function onColsChange(v: number) {
  tableAttributes.cols = v;
  setCustomTable();
}

function deepClone(obj: any) {
  return JSON.parse(JSON.stringify(obj));
}

function edit() {
  customTable.value = [];
  tableAttributes.rows = 0;
  tableAttributes.cols = 0;
  tableAttributes.thWidth = [];
  tableAttributes.trHeight = [];
  tableAttributes.tableStyle = { width: '100%', margin: 'auto' };
  bgColor.value = '';
  borderColor.value = '';
  borderWidth.value = 1;
  mergeCells.value = [];
  selectCell.value = {};
  num.value = 0;

  visible.value = true;

  if (props.data.tableAttributes) setData(props.data.tableAttributes, tableAttributes);
  setCustomTable(props.data.table);
}

function setData(oldData: any, newData: any) {
  for (const key in oldData) {
    if (typeof oldData[key] === 'object') {
      if (newData[key]) setData(oldData[key], newData[key]);
    } else {
      newData[key] = oldData[key];
    }
  }
}

function setCustomTable(table?: any) {
  const rows = tableAttributes.rows;
  const cols = tableAttributes.cols;

  customTable.value.splice(rows);
  for (let r = 0; r < rows; r++) {
    if (!customTable.value[r]) customTable.value[r] = [];
    customTable.value[r].splice(cols);
    for (let c = customTable.value[r].length; c < cols; c++) {
      const td = { colspan: 1, rowspan: 1, checked: false, hidden: false, style: {} };

      if (table && table[r] && table[r][c]) {
        td.colspan = table[r][c].colspan ? table[r][c].colspan : 1;
        td.rowspan = table[r][c].rowspan ? table[r][c].rowspan : 1;
        td.style = table[r][c].style ? deepClone(table[r][c].style) : {};
        if (td.colspan > 1 || td.rowspan > 1) {
          mergeCells.value.push({ row: r, col: c, rowspan: td.rowspan, colspan: td.colspan });
        }
      }
      customTable.value[r][c] = td;
    }
  }
  handleMergeCells();
}

function handleMergeCells() {
  const rows = tableAttributes.rows;
  const cols = tableAttributes.cols;
  if (rows < 1 || cols < 1) mergeCells.value = [];

  for (let i = 0; i < mergeCells.value.length; i++) {
    const mc = mergeCells.value[i];
    if (mc.row >= rows || mc.col >= cols) {
      mergeCells.value.splice(i, 1);
    } else {
      if (mc.col + mc.colspan > cols) {
        mc.colspan = cols - mc.col;
        customTable.value[mc.row][mc.col].colspan = mc.colspan;
      }
      if (mc.row + mc.rowspan > rows) {
        mc.rowspan = rows - mc.row;
        customTable.value[mc.row][mc.col].rowspan = mc.rowspan;
      }
      setTableValueByKey(mc.row, mc.col, mc.row + mc.rowspan - 1, mc.col + mc.colspan - 1, true, 'hidden');
      customTable.value[mc.row][mc.col].hidden = false;
    }
  }
}

function handleOk() {
  if (tableAttributes.rows == 0 || tableAttributes.cols == 0) {
    dialog.warning({
      title: '提示',
      content: '没有表格单元格，将会删除所有字段，是否继续',
      positiveText: '是',
      negativeText: '否',
      onPositiveClick: () => {
        setTable();
      }
    });
  } else {
    setTable();
  }
}

function setTable() {
  const rows = tableAttributes.rows;
  const cols = tableAttributes.cols;
  const oldRows = props.data.tableAttributes?.rows || 0;
  const oldCols = props.data.tableAttributes?.cols || 0;
  let column: any[] = [];
  if (oldCols > cols) {
    column = column.concat(getTableColume(0, rows, cols, oldCols));
  }
  if (oldRows > rows) {
    column = column.concat(getTableColume(rows, oldRows, 0, oldCols));
  }

  const table: any[] = [];
  for (let r = 0; r < rows; r++) {
    if (!table[r]) table[r] = [];
    for (let c = 0; c < cols; c++) {
      const td = deepClone(customTable.value[r][c]);

      if (td.hidden) {
        td.column = [];
      } else {
        td.column = getTableColume(r, r + td.rowspan, c, c + td.colspan);
        if (r + td.rowspan == rows && c + td.colspan == cols) {
          td.column = td.column.concat(column);
        }
      }

      table[r][c] = td;
    }
  }

  props.data.table = table;
  props.data.tableAttributes = { ...tableAttributes };

  for (let c = 0; c < cols; c++) {
    let thWidth = tableAttributes.thWidth[c];
    if ([null, undefined, ''].includes(thWidth) || typeof thWidth === 'object') thWidth = 'auto';
    props.data.tableAttributes.thWidth[c] = thWidth;
  }
  for (let r = 0; r < rows; r++) {
    let trHeight = tableAttributes.trHeight[r];
    if ([null, undefined, '', 'auto'].includes(trHeight) || typeof trHeight === 'object') trHeight = '35px';
    props.data.tableAttributes.trHeight[r] = trHeight;
  }
  props.data.tableAttributes.thWidth.splice(cols);
  props.data.tableAttributes.trHeight.splice(rows);

  visible.value = false;
}

function getTableColume(row: number, rows: number, col: number, cols: number) {
  let column: any[] = [];
  for (let r = row; r < rows; r++) {
    for (let c = col; c < cols; c++) {
      if (props.data.table[r] && props.data.table[r][c] && props.data.table[r][c].column) {
        column = column.concat(props.data.table[r][c].column);
      }
    }
  }
  return column;
}

function handleCancel() {
  visible.value = false;
}

function onShow(key: string) {
  let flag = false;
  switch (key) {
    case 'addMergeCells':
      flag = tableAttributes.rows && tableAttributes.cols && (tableAttributes.rows > 1 || tableAttributes.cols > 1);
      break;
    case 'delMergeCells':
      mergeCells.value.forEach(mc => {
        if (mc.row == selectCell.value.row && mc.col == selectCell.value.col) {
          flag = true;
        }
      });
      break;
  }

  return flag;
}

function onSelectCell(key: string, row?: number, col?: number, rowspan?: number, colspan?: number) {
  if (key == 'start') {
    selectCell.value = {
      select: true,
      row,
      col,
      rowspan,
      colspan,
      oldRow: row,
      oldCol: col
    };
    setChecked(row!, col!, row!, col!);
  }
  if (key == 'end') selectCell.value.select = false;
  if (selectCell.value.select && (selectCell.value.oldRow != row || selectCell.value.oldCol != col)) {
    const minRow = selectCell.value.row < row! ? selectCell.value.row : row!;
    const minCol = selectCell.value.col < col! ? selectCell.value.col : col!;
    let maxRow = row!;
    let maxCol = col!;

    if (selectCell.value.row > row! || selectCell.value.col > col!) {
      maxRow = selectCell.value.row + selectCell.value.rowspan - 1;
      maxCol = selectCell.value.col + selectCell.value.colspan - 1;
    }
    const endData = getEndRowCol(minRow, maxRow, minCol, maxCol, 0, 0);

    selectCell.value.row = minRow;
    selectCell.value.col = minCol;
    selectCell.value.rowspan = endData.endRow - minRow;
    selectCell.value.colspan = endData.endCol - minCol;

    const eRow = selectCell.value.row + selectCell.value.rowspan - 1;
    const eCol = selectCell.value.col + selectCell.value.colspan - 1;

    setChecked(selectCell.value.row, selectCell.value.col, eRow, eCol);
    selectCell.value.oldRow = row;
    selectCell.value.oldCol = col;
  }
}

function getEndRowCol(minRow: number, maxRow: number, minCol: number, maxCol: number, endRow: number, endCol: number) {
  const endData = { endRow, endCol };
  let flag = true;
  for (let r = minRow; r <= maxRow; r++) {
    for (let c = minCol; c <= maxCol; c++) {
      if (customTable.value[r] && customTable.value[r][c]) {
        const eRow = r + customTable.value[r][c].rowspan;
        const eCol = c + customTable.value[r][c].colspan;
        if (eRow > endData.endRow) {
          endData.endRow = eRow;
          flag = false;
        }
        if (eCol > endData.endCol) {
          endData.endCol = eCol;
          flag = false;
        }
      }
    }
  }
  if (flag) {
    return endData;
  }
  return getEndRowCol(minRow, endData.endRow - 1, minCol, endData.endCol - 1, endData.endRow, endData.endCol);
}

function setChecked(sRow?: number, sCol?: number, eRow?: number, eCol?: number) {
  for (let row = 0; row < tableAttributes.rows; row++) {
    for (let col = 0; col < tableAttributes.cols; col++) {
      if (row >= sRow! && row <= eRow! && col >= sCol! && col <= eCol!) {
        customTable.value[row][col].checked = true;
      } else {
        customTable.value[row][col].checked = false;
      }
    }
  }
  num.value++;
}

function setTableValueByKey(
  sRow: number,
  sCol: number,
  eRow: number,
  eCol: number,
  value: any,
  key1: string,
  key2?: string,
  attr?: any
) {
  for (let row = 0; row < tableAttributes.rows; row++) {
    for (let col = 0; col < tableAttributes.cols; col++) {
      let isSet = row >= sRow && row <= eRow && col >= sCol && col <= eCol;
      if (attr && attr.span) {
        const r = row + customTable.value[row][col].rowspan - 1;
        const c = col + customTable.value[row][col].colspan - 1;
        isSet ||= r >= sRow && r <= eRow && c >= sCol && c <= eCol;
      }

      if (isSet) {
        if (key2) {
          customTable.value[row][col][key1][key2] = value;
        } else {
          customTable.value[row][col][key1] = value;
        }
      }
    }
  }
}

function addMergeCells() {
  const rowspan = selectCell.value.rowspan;
  const colspan = selectCell.value.colspan;
  const sRow = selectCell.value.row;
  const sCol = selectCell.value.col;
  const eRow = sRow + rowspan - 1;
  const eCol = sCol + colspan - 1;
  if (rowspan > 1 || colspan > 1) {
    let isAdd = true;
    mergeCells.value.forEach(mc => {
      if (mc.row == sRow && mc.col == sCol) {
        isAdd = false;
        mc.rowspan = rowspan;
        mc.colspan = colspan;
      }
    });
    if (isAdd) mergeCells.value.push({ row: sRow, col: sCol, rowspan, colspan });

    mergeTableCell();
  } else {
    console.error('合并单元格最少需要选中两个单元格！');
  }
}

function delMergeCells() {
  const sRow = selectCell.value.row;
  const sCol = selectCell.value.col;
  const eRow = sRow + selectCell.value.rowspan - 1;
  const eCol = sCol + selectCell.value.colspan - 1;
  for (let i = 0; i < mergeCells.value.length; i++) {
    const row = mergeCells.value[i].row;
    const col = mergeCells.value[i].col;
    if (row >= sRow && row <= eRow && col >= sCol && col <= eCol) {
      mergeCells.value.splice(i, 1);
    }
  }
  mergeTableCell();
}

function mergeTableCell() {
  const rows = tableAttributes.rows;
  const cols = tableAttributes.cols;

  setTableValueByKey(0, 0, rows, cols, 1, 'rowspan');
  setTableValueByKey(0, 0, rows, cols, 1, 'colspan');
  setTableValueByKey(0, 0, rows, cols, false, 'hidden');

  mergeCells.value.forEach(mc => {
    setTableValueByKey(mc.row, mc.col, mc.row + mc.rowspan - 1, mc.col + mc.colspan - 1, true, 'hidden');
    customTable.value[mc.row][mc.col].hidden = false;
    customTable.value[mc.row][mc.col].rowspan = mc.rowspan;
    customTable.value[mc.row][mc.col].colspan = mc.colspan;
  });
  setChecked();
  selectCell.value = {};
}

function editorTdStyleByKey(val: any, key: string) {
  if (JSON.stringify(selectCell.value) == '{}') return;
  const sRow = selectCell.value.row;
  const sCol = selectCell.value.col;
  const eRow = sRow + selectCell.value.rowspan - 1;
  const eCol = sCol + selectCell.value.colspan - 1;
  setTableValueByKey(sRow, sCol, eRow, eCol, val, 'style', key, true);
  setChecked();
  selectCell.value = {};
}

function editorTdStyleBorder(data: any) {
  if (JSON.stringify(selectCell.value) == '{}') return;
  const val = `${borderWidth.value}px solid ${borderColor.value}`;

  const sRow = selectCell.value.row;
  const sCol = selectCell.value.col;
  const eRow = sRow + selectCell.value.rowspan - 1;
  const eCol = sCol + selectCell.value.colspan - 1;
  const attr = { span: true };

  switch (data.key) {
    case 'border':
      setTableValueByKey(sRow, sCol, eRow + 1, eCol, val, 'style', 'borderTop', attr);
      setTableValueByKey(sRow - 1, sCol, eRow, eCol, val, 'style', 'borderBottom', attr);
      setTableValueByKey(sRow, sCol, eRow, eCol + 1, val, 'style', 'borderLeft', attr);
      setTableValueByKey(sRow, sCol - 1, eRow, eCol, val, 'style', 'borderRight', attr);
      break;
    case 'borderInner':
      setTableValueByKey(sRow + 1, sCol, eRow, eCol, val, 'style', 'borderTop');
      setTableValueByKey(sRow, sCol, eRow - 1, eCol, val, 'style', 'borderBottom');
      setTableValueByKey(sRow, sCol + 1, eRow, eCol, val, 'style', 'borderLeft');
      setTableValueByKey(sRow, sCol, eRow, eCol - 1, val, 'style', 'borderRight');
      break;
    case 'borderTop':
      setTableValueByKey(sRow, sCol, sRow, eCol, val, 'style', 'borderTop', attr);
      setTableValueByKey(sRow - 1, sCol, sRow - 1, eCol, val, 'style', 'borderBottom', attr);
      break;
    case 'borderBottom':
      setTableValueByKey(eRow, sCol, eRow, eCol, val, 'style', 'borderBottom', attr);
      setTableValueByKey(eRow + 1, sCol, eRow + 1, eCol, val, 'style', 'borderTop', attr);
      break;
    case 'borderLeft':
      setTableValueByKey(sRow, sCol, eRow, sCol, val, 'style', 'borderLeft', attr);
      setTableValueByKey(sRow, sCol - 1, eRow, sCol - 1, val, 'style', 'borderRight', attr);
      break;
    case 'borderRight':
      setTableValueByKey(sRow, eCol, eRow, eCol, val, 'style', 'borderRight', attr);
      setTableValueByKey(sRow, eCol + 1, eRow, eCol + 1, val, 'style', 'borderLeft', attr);
      break;
  }

  setChecked();
  selectCell.value = {};
}

function editorTableStyleByKey(val: any, key: string) {
  tableAttributes.tableStyle[key] = val;
}

function editorTableRowCol(data: any) {
  if (JSON.stringify(selectCell.value) == '{}') return;
  const sRow = selectCell.value.row;
  const sCol = selectCell.value.col;
  const eRow = sRow + selectCell.value.rowspan;
  const eCol = sCol + selectCell.value.colspan;

  switch (data.key) {
    case 'row_above':
      insertRow(sRow);
      break;
    case 'row_below':
      insertRow(eRow);
      break;
    case 'col_left':
      insertCol(sCol);
      break;
    case 'col_right':
      insertCol(eCol);
      break;
    case 'remove_row':
      removeRow(sRow, eRow);
      break;
    case 'remove_col':
      removeCol(sCol, eCol);
      break;
  }

  mergeTableCell();
}

function insertRow(row: number) {
  const td: any[] = [];
  for (let c = 0; c < tableAttributes.cols; c++) {
    td[c] = { colspan: 1, rowspan: 1, checked: false, hidden: false, style: {} };
  }
  customTable.value.splice(row, 0, td);
  tableAttributes.trHeight.splice(row, 0, 'auto');
  tableAttributes.rows++;
  mergeCells.value.forEach(mc => {
    if (mc.row >= row) mc.row += 1;
  });
}

function insertCol(col: number) {
  customTable.value.forEach(tr => {
    tr.splice(col, 0, { colspan: 1, rowspan: 1, checked: false, hidden: false, style: {} });
  });
  tableAttributes.thWidth.splice(col, 0, 'auto');
  tableAttributes.cols++;
  mergeCells.value.forEach(mc => {
    if (mc.col >= col) mc.col += 1;
  });
}

function removeRow(sRow: number, eRow: number) {
  const rowspan = eRow - sRow;
  const rows = tableAttributes.rows - rowspan;
  customTable.value.splice(sRow, rowspan);
  tableAttributes.trHeight.splice(sRow, rowspan);
  tableAttributes.rows = rows;

  mergeCells.value.forEach(mc => {
    const r = mc.row + mc.rowspan;
    if (mc.row >= sRow && r <= eRow) {
      mc.rowspan -= rowspan;
    } else if (mc.row <= sRow && r >= eRow) {
      mc.rowspan -= rowspan;
    } else if (mc.row > sRow && mc.row < eRow) {
      mc.rowspan -= eRow - mc.row;
      if (mc.row + mc.rowspan > rows) mc.row = rows - mc.rowspan;
    } else if (r > sRow && r < eRow) {
      mc.rowspan -= r - sRow;
    } else if (mc.row >= eRow) {
      mc.row -= rowspan;
    }
  });

  for (let i = 0; i < mergeCells.value.length; i++) {
    if (mergeCells.value[i].rowspan < 1 || (mergeCells.value[i].rowspan == 1 && mergeCells.value[i].colspan == 1)) {
      mergeCells.value.splice(i, 1);
    }
  }
}

function removeCol(sCol: number, eCol: number) {
  const colspan = eCol - sCol;
  const cols = tableAttributes.cols - colspan;
  customTable.value.forEach(tr => {
    tr.splice(sCol, colspan);
  });
  tableAttributes.thWidth.splice(sCol, colspan);
  tableAttributes.cols = cols;

  mergeCells.value.forEach(mc => {
    const c = mc.col + mc.colspan;
    if (mc.col >= sCol && c <= eCol) {
      mc.colspan -= colspan;
    } else if (mc.col <= sCol && c >= eCol) {
      mc.colspan -= colspan;
    } else if (mc.col > sCol && mc.col < eCol) {
      mc.colspan -= eCol - mc.col;
      if (mc.col + mc.colspan > cols) mc.col = cols - mc.colspan;
    } else if (c > sCol && c < eCol) {
      mc.colspan -= c - sCol;
    } else if (mc.col >= eCol) {
      mc.col -= colspan;
    }
  });

  for (let i = 0; i < mergeCells.value.length; i++) {
    if (mergeCells.value[i].colspan < 1 || (mergeCells.value[i].colspan == 1 && mergeCells.value[i].rowspan == 1)) {
      mergeCells.value.splice(i, 1);
    }
  }
}

watch(
  () => tableAttributes.trHeight,
  val => {
    clearTimeout(thTimer.value);
    thTimer.value = setTimeout(() => {
      for (const i in val) {
        setTableValueByKey(Number(i), 0, Number(i), tableAttributes.cols - 1, val[i], 'style', 'height');
      }
      num.value++;
    }, 500) as unknown as number;
  },
  { deep: true }
);

defineExpose({
  edit
});
</script>

<template>
  <NModal
    v-model:show="visible"
    :title="modalTitle"
    preset="card"
    style="width: 98%; height: 80vh; top: 0"
    :style="{ top: '0px' }"
    @close="handleCancel"
    @positive-click="handleOk"
  >
    <div>
      <NDivider title-placement="left">设置</NDivider>
      <div class="table-editor">
        <span>表格宽度：</span>
        <NInput v-model:value="tableAttributes.tableStyle.width" class="min-width-input" />
        <div class="editor-divider" />

        <NDropdown :options="tableAlignDropdownOptions" @select="(key: string) => onTableAlignSelect(key)">
          <NButton>
            表格对齐
            <NIcon style="margin-left: 4px" aria-hidden="true">
              <ChevronDown />
            </NIcon>
          </NButton>
        </NDropdown>
        <div class="editor-divider" />

        <span>行数：</span>
        <NInputNumber
          class="min-width-input"
          :precision="0"
          :min="0"
          :value="tableAttributes.rows"
          @update:value="(v: number | null) => onRowsChange(v ?? 0)"
        />
        <div class="editor-divider" />

        <span>列数：</span>
        <NInputNumber
          class="min-width-input"
          :precision="0"
          :min="0"
          :value="tableAttributes.cols"
          @update:value="(v: number | null) => onColsChange(v ?? 0)"
        />
        <div class="editor-divider" />

        <NIcon :style="{ color: bgColor, fontSize: '25px' }" style="margin-right: 6px" aria-hidden="true">
          <Brush />
        </NIcon>
        <ElColorPicker
          v-model="bgColor"
          show-alpha
          :predefine="predefineColors"
          size="mini"
          @change="editorTdStyleByKey(bgColor, 'backgroundColor')"
        />
        <div class="editor-divider" />

        <NInputNumber
          class="min-width-input"
          :value="borderWidth"
          :precision="0"
          :min="0"
          :show-button="false"
          :format="(v: number | null) => `${v ?? 0}px`"
          :parse="(v: string) => Number(v.replace('px', ''))"
          @update:value="(v: number | null) => (borderWidth = v ?? 1)"
        />
        <ElColorPicker v-model="borderColor" show-alpha :predefine="predefineColors" size="mini" />
        <NDropdown :options="borderDropdownOptions" @select="(key: string) => onBorderSelect(key)">
          <NButton>
            边框设置
            <NIcon style="margin-left: 4px" aria-hidden="true">
              <ChevronDown />
            </NIcon>
          </NButton>
        </NDropdown>
        <div class="editor-divider" />

        <NDropdown :options="alignDropdownOptions" @select="(key: string) => onAlignSelect(key)">
          <NButton>
            内容对齐
            <NIcon style="margin-left: 4px" aria-hidden="true">
              <ChevronDown />
            </NIcon>
          </NButton>
        </NDropdown>
        <div class="editor-divider" />

        <NDropdown :options="rowColDropdownOptions" @select="(key: string) => onRowColSelect(key)">
          <NButton>
            编辑行列
            <NIcon style="margin-left: 4px" aria-hidden="true">
              <ChevronDown />
            </NIcon>
          </NButton>
        </NDropdown>
        <div class="editor-divider" />

        <NButton v-show="onShow('addMergeCells')" @click="addMergeCells">合并单元格</NButton>
        <NButton v-show="onShow('delMergeCells')" @click="delMergeCells">取消单元格</NButton>
      </div>
      <NDivider title-placement="right">预览</NDivider>
    </div>

    <div class="table-preview">
      <table cellpadding="0" cellspacing="0" border="0" :style="{ margin: tableAttributes.tableStyle.margin }">
        <tr>
          <td :style="{ width: '90px', height: '60px' }">
            <b>设置宽高</b>
          </td>
          <td :rowspan="tableAttributes.rows + 1">
            <table
              cellpadding="0"
              cellspacing="0"
              border="0"
              class="custom-table"
              :style="tableAttributes.tableStyle"
              @mouseleave="onSelectCell('end')"
            >
              <tr>
                <th v-for="i in tableAttributes.cols" :key="i" :style="getTHStyle(i - 1, tableAttributes)">
                  <NInput v-model:value="tableAttributes.thWidth[i - 1]" placeholder="auto" class="min-width-input" />
                </th>
              </tr>
              <tr v-for="(TR, trIndex) in customTable" :key="trIndex">
                <td
                  v-for="(TD, tdIndex) in TR"
                  v-show="!TD.hidden"
                  :key="trIndex + '_' + tdIndex + '_' + num"
                  class="custom-table-td"
                  :class="{ checked: TD.checked }"
                  :colspan="TD.colspan"
                  :rowspan="TD.rowspan"
                  :style="TD.style"
                  @mousedown="onSelectCell('start', Number(trIndex), Number(tdIndex), TD.rowspan, TD.colspan)"
                  @mouseup="onSelectCell('end', Number(trIndex), Number(tdIndex), TD.rowspan, TD.colspan)"
                  @mousemove="onSelectCell('move', Number(trIndex), Number(tdIndex), TD.rowspan, TD.colspan)"
                >
                  <p class="none-select">内容</p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <tr v-for="row in tableAttributes.rows" :key="row" :style="{ height: tableAttributes.trHeight[row - 1] }">
          <td>
            <NInput v-model:value="tableAttributes.trHeight[row - 1]" placeholder="35px" class="min-width-input" />
          </td>
        </tr>
      </table>
    </div>
  </NModal>
</template>

<style lang="scss" scoped>
@import url('../index.scss');
.table-editor {
  display: flex;
  align-items: center;
  flex-flow: row wrap;
}

.table-preview {
  flex: 1;
  overflow: auto;
  padding: 10px;
}

.min-width-input {
  width: 70px;
}

.custom-table {
  width: 100%;
  height: 100%;
  table-layout: fixed;
  cursor: cell;
  th {
    height: 60px;
  }
}
.custom-table-td {
  position: relative;
  border: 1px dashed #e9e9eb93;
  height: 35px;
}
.checked::after {
  content: '';
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  border: 1px solid rgba(13, 125, 245, 1) !important;
  background: rgba(13, 125, 245, 0.3) !important;
}

.editor-divider {
  display: inline-block;
  width: 1px;
  height: 18px;
  background: #e0e0e6;
  margin: 0 10px;
  vertical-align: middle;
}
.none-select {
  -webkit-user-select: none;
  -moz-user-select: none;
  -ms-user-select: none;
  user-select: none;
}
</style>
