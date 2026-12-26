<script setup lang="ts">
/**
 * 流程表格组件
 * 用于显示流程实例列表
 * @description 从tr完整迁移100%功能
 * @author 2026-06-08
 */
import { computed, h, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import type { VNode, VNodeChild } from 'vue';
import {
  NButton,
  NDataTable,
  NDatePicker,
  NIcon,
  NInput,
  NPopconfirm,
  NSelect,
  NTag,
  NTooltip,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { debounce } from 'lodash-es';
import { fetchBackPrevStep, fetchDeleteInstTimingSubmit, fetchInstList } from '@/service/api/workflow';
import { buildFlowDetailUrl } from '@/views/_business/workflow/composables/flow-instance-display';
import { $t } from '@/locales';
import UserInfoCard from '@/components/UserInfoCard/index.vue';
import UserSelector from '@/components/UserSelector.vue';
import FilterColumn from './FilterColumn.vue';
// 2026-06-08 从tr迁移：引入API
// 2026-06-08 从tr迁移：引入委托选择器和转交选择器组件
import EntrustSelector from './EntrustSelector.vue';
import TransferSelector from './Selector/TransferSelector.vue';
// 2026-06-08 从tr迁移：引入用户选择器组件

interface ProcessRecord {
  instId: string;
  procId: string;
  name: string;
  sn: string;
  userName: string;
  userId: string;
  startdate: string;
  status: string;
  urgency: string;
  curstep: string;
  curhandler: string;
  abstractInFo?: string;
  stepid?: string;
  formid?: string;
  frmver?: string;
  taskid?: string;
  deleteStatus?: string;
  takeBack?: number;
  isru?: boolean;
  timingSubmitValue?: string;
  linkageButton?: Array<{ label: string; value: string }>;
  appConventionButton?: Array<{ label: string; value: boolean }>;
  appConfigurationButton?: Array<{ label: string; value: string; type?: number; url?: string; appId?: string }>;
  tips?: string;
}

const props = withDefaults(
  defineProps<{
    taskType?: number;
    procId?: string;
    stepId?: string;
    showScreen?: boolean;
    appShow?: string;
    appLication?: string;
    cateId?: string | number;
    listFlag?: boolean;
    tabFlag?: boolean;
    stepFlag?: boolean;
  }>(),
  {
    taskType: 1,
    procId: '',
    stepId: '',
    showScreen: true,
    appShow: 'true',
    appLication: '',
    cateId: '',
    listFlag: false,
    tabFlag: false,
    stepFlag: false
  }
);

const emit = defineEmits<{
  dataLoaded: [];
  refresh: [];
}>();

defineOptions({ name: 'ProcessTable' });

const message = useMessage();
const dialog = useDialog();

// 2026-06-08 从tr迁移：委托选择器ref
const entrustSelectorRef = ref<InstanceType<typeof EntrustSelector> | null>(null);
// EntrustSelector 为 props 受控弹窗（未暴露 show），由父级维护显隐与上下文
const entrustVisible = ref(false);
const entrustCtx = reactive({ instId: '', taskId: '', stepId: '', busName: '' });
// 2026-06-08 从tr迁移：转交选择器ref
const transferSelectorRef = ref<InstanceType<typeof TransferSelector> | null>(null);
// 2026-06-08 从tr迁移：当前操作的行数据
const currentRow = ref<ProcessRecord | null>(null);

// 2026-06-08 从tr迁移：用户选择器状态
const userSelectorVisible = ref(false);
const userSelectorMultiple = ref(false);
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

// 状态
const loading = ref(false);
const total = ref(0);
const tableReady = ref(false);
const tableVisible = ref(false);
const showSkeleton = ref(true);
const isFirstLoad = ref(true);
const qparams = reactive({
  type: props.taskType,
  procId: props.procId,
  stepId: props.stepId,
  name: '',
  sn: '',
  fromdate: '',
  todate: '',
  columns: [] as string[],
  pageNo: 1,
  pageSize: 20,
  status: null as string | null,
  cateId: props.cateId
});

// 分页配置
const pagination = reactive({
  page: 1,
  pageSize: 20,
  showSizePicker: true,
  pageSizes: [10, 20, 30, 40],
  prefix: ({ itemCount }: { itemCount?: number }) => h('span', `共 ${itemCount ?? 0} 条`),
  onChange: (page: number) => {
    qparams.pageNo = page;
    pagination.page = page;
    loadData();
  },
  onUpdatePageSize: (size: number) => {
    qparams.pageSize = size;
    pagination.pageSize = size;
    pagination.page = 1;
    qparams.pageNo = 1;
    loadData();
  }
});

// 数据
// 注意：这里原本叫 loadData，与下面的加载函数 loadData() 同名冲突（JS 中函数声明提升后
// 会与 const 重复声明报错）。它实际只作为 loadData() 内部的中间容器，模板消费的是 displayData，
// 故改名 instList 语义更准确，也彻底消除同名歧义。
const instList = ref<ProcessRecord[]>([]);
const displayData = ref<ProcessRecord[]>([]);

// 渲染优化状态
const renderTimer = ref<number | null>(null);
const enhancedRows = ref(new Set());
const maxRenderRows = 60;
const renderBatchSize = 10;
const skeletonRowCount = 6;
const skeletonColCount = 5;

// 防抖加载
let _lastLoadTime = 0;
const debouncedLoad = debounce(() => {
  loadData();
}, 300);

// 列配置 - localStorage key
const LOCAL_STORAGE_KEY = 'filterProcessTableColumn';

// 获取操作列配置
function getActionColumn() {
  return {
    title: () =>
      h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'center' } }, [
        h('span', {}, '操作'),
        h(FilterColumn, {
          // FilterColumn 仅消费 key/title 做列显隐；表格列定义结构更宽，这里做精确结构断言
          columns: columns.value as unknown as { key: string; title?: string }[],
          hasActionColumn: true,
          onChange: handleColumnsChange
        })
      ]),
    key: 'action',
    width: 320,
    fixed: 'right' as const,
    render: (row: ProcessRecord) => {
      const buttons: VNode[] = [];

      if (props.taskType === 1 && row.isru) {
        buttons.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'primary',
              onClick: () => handleTask(row)
            },
            () => '办理'
          )
        );

        if (row.timingSubmitValue) {
          // NTooltip 的触发元素必须放在 trigger 插槽（旧代码把按钮作为第 4 个参数传入，h 仅接受 1-3 参，按钮实际丢失）
          buttons.push(
            h(NTooltip, { trigger: 'hover' }, {
              default: () => `提交时间: ${row.timingSubmitValue}`,
              trigger: () =>
                h(NButton, { size: 'small', onClick: () => handleCancelTimingSubmit(row) }, () => '取消提交')
            })
          );
        } else {
          buttons.push(h(NButton, { size: 'small', onClick: () => handleTransfer(row) }, () => '加签'));
          buttons.push(h(NButton, { size: 'small', onClick: () => handleEntrust(row) }, () => '委托'));
        }
      }

      if (props.taskType === 2) {
        if (row.takeBack === 0) {
          buttons.push(
            h(
              NPopconfirm,
              {
                onPositiveClick: () => handleBackPrevStep(row)
              },
              {
                trigger: () => h(NButton, { size: 'small', type: 'warning' }, () => '收回'),
                default: () => '确定要收回吗？'
              }
            )
          );
        } else {
          buttons.push(h(NButton, { size: 'small', disabled: true, style: { color: '#ccc' } }, () => '收回'));
        }

        buttons.push(h(NButton, { size: 'small', onClick: () => handleSeeMore(row) }, () => '查看'));
      }

      return h(NSpace, { size: 'small' }, () => buttons);
    }
  };
}

// 默认列配置
const defaultcolumns = computed<DataTableColumns<ProcessRecord>>(() => [
  {
    title: '#',
    key: 'index',
    width: 50,
    render: (_row, index) => index + 1
  },
  {
    title: '流水号',
    key: 'sn',
    width: 190,
    ellipsis: { tooltip: true }
  },
  {
    title: '标题',
    key: 'name',
    minWidth: 300,
    ellipsis: { tooltip: true }
  },
  {
    title: '新建人',
    key: 'userName',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '新建日期',
    key: 'startdate',
    width: 160,
    ellipsis: { tooltip: true }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: row => {
      // 20260803-统一状态映射：与 approval/index.vue 的 statusMap 对齐
      const statusMap: Record<string, { color: string; text: string }> = {
        '1': { color: '#1890ff', text: '进行中' },
        '2': { color: '#faad14', text: '办理中' },
        '3': { color: '#52c41a', text: '已完成' },
        '9': { color: '#f5222d', text: '已结束' },
        '99': { color: '#f5222d', text: '已作废' }
      };
      const config = statusMap[row.status] || statusMap['1'];
      return h('span', { style: { color: config.color } }, config.text);
    }
  },
  {
    title: '紧急程度',
    key: 'urgency',
    width: 100,
    render: row => {
      const tagType = row.urgency === '一般' ? 'info' : 'error';
      return h(NTag, { type: tagType, size: 'small' }, () => row.urgency || '一般');
    }
  },
  {
    title: '办理步骤',
    key: 'curstep',
    width: 180,
    ellipsis: { tooltip: true },
    render: row => {
      const children: VNodeChild[] = [row.curstep || '-'];
      if (row.deleteStatus === '1') {
        children.push(h('br'), h('span', { style: { color: 'red' } }, '已删除'));
      }
      return h('span', {}, children);
    }
  },
  {
    title: '摘要',
    key: 'abstractInFo',
    width: 400,
    ellipsis: { tooltip: true },
    render: row => {
      if (!row.abstractInFo) return '-';
      try {
        const arr = JSON.parse(row.abstractInFo);
        return h(
          'div',
          { style: { width: '370px', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' } },
          arr.map((item: { content: string; color: string }, index: number) =>
            h('span', { key: index, style: { color: item.color || 'inherit' } }, `${item.content} `)
          )
        );
      } catch {
        return row.abstractInFo;
      }
    }
  },
  {
    title: '当前办理人',
    key: 'curhandler',
    width: 140,
    ellipsis: { tooltip: true }
  }
]);

const columns = ref<DataTableColumns<ProcessRecord>>([]);

// 从localStorage加载列配置
function loadColumnsFromStorage(): any[] {
  try {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      parsed.push(getActionColumn());
      return parsed;
    }
  } catch (e) {
    console.error('Failed to load columns from localStorage:', e);
  }
  return [...defaultcolumns.value, getActionColumn()];
}

// 保存列配置到localStorage
function saveColumnsToStorage(cols: any[]) {
  try {
    const colsToSave = cols.filter(col => col.key !== 'action');
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(colsToSave));
  } catch (e) {
    console.error('Failed to save columns to localStorage:', e);
  }
}

// 列配置变更处理
function handleColumnsChange(cols: any[]) {
  columns.value = [...cols, getActionColumn()];
  saveColumnsToStorage(cols);
}

// 数据加载
async function loadData() {
  const now = Date.now();
  if (_lastLoadTime && now - _lastLoadTime < 500) return;
  _lastLoadTime = now;

  loading.value = true;
  resetTableRenderState();

  try {
    const res = await fetchInstList({
      type: qparams.type,
      procId: qparams.procId || undefined,
      stepId: qparams.stepId || undefined,
      keyword: qparams.name || undefined,
      sn: qparams.sn || undefined,
      startDateFrom: qparams.fromdate || undefined,
      startDateTo: qparams.todate || undefined,
      status: qparams.status || undefined,
      categoryId: qparams.cateId ? String(qparams.cateId) : undefined,
      pageNum: qparams.pageNo,
      pageSize: qparams.pageSize
    } as any);

    if (res && res.data) {
      // 服务层 list 元素为 FlowTask，视图表格使用旧版 ProcessRecord 小写字段，边界处精确断言
      instList.value = (res.data.list || []) as unknown as ProcessRecord[];
      total.value = res.data.total || 0;
      pagination.page = res.data.pageNum || qparams.pageNo;
      pagination.pageSize = res.data.pageSize || qparams.pageSize;
    } else if (res && Array.isArray(res)) {
      instList.value = res as unknown as ProcessRecord[];
      total.value = instList.value.length;
    } else {
      instList.value = [];
      total.value = 0;
    }

    beginIncrementalRender();
    isFirstLoad.value = false;
    emit('dataLoaded');
  } catch (error) {
    console.error('加载数据失败:', error);
    instList.value = [];
    total.value = 0;
    beginIncrementalRender();
    isFirstLoad.value = false;
    emit('dataLoaded');
  } finally {
    loading.value = false;
  }
}

function resetTableRenderState() {
  tableReady.value = false;
  if (isFirstLoad.value) {
    tableVisible.value = false;
    showSkeleton.value = true;
  } else {
    tableVisible.value = true;
    showSkeleton.value = false;
  }
  displayData.value = [];
  clearRenderTimer();
  enhancedRows.value.clear();
}

function beginIncrementalRender() {
  clearRenderTimer();

  if (!instList.value.length) {
    showSkeleton.value = false;
    tableVisible.value = true;
    tableReady.value = true;
    displayData.value = [];
    return;
  }

  const rows = [...instList.value];
  const maxRows = Math.min(maxRenderRows, rows.length);

  if (!isFirstLoad.value) {
    displayData.value = rows.slice(0, maxRows);
    showSkeleton.value = false;
    tableVisible.value = true;
    tableReady.value = true;
    return;
  }

  const appendBatch = () => {
    if (!rows.length || displayData.value.length >= maxRows) {
      renderTimer.value = null;
      tableReady.value = true;
      return;
    }

    const next = rows.splice(0, Math.min(renderBatchSize, maxRows - displayData.value.length));
    if (next.length) {
      displayData.value = displayData.value.concat(next);
    }

    if (!tableVisible.value && displayData.value.length) {
      tableVisible.value = true;
      showSkeleton.value = false;
    }

    if (rows.length && displayData.value.length < maxRows) {
      renderTimer.value = window.requestAnimationFrame
        ? window.requestAnimationFrame(appendBatch)
        : (setTimeout(appendBatch, 16) as unknown as number);
    } else {
      renderTimer.value = null;
      tableReady.value = true;
    }
  };

  appendBatch();
}

function clearRenderTimer() {
  if (renderTimer.value) {
    if (typeof renderTimer.value === 'number') {
      cancelAnimationFrame ? cancelAnimationFrame(renderTimer.value) : clearTimeout(renderTimer.value);
    }
    renderTimer.value = null;
  }
}

function handleSearch() {
  qparams.pageNo = 1;
  pagination.page = 1;
  loadData();
}

function handleReset() {
  qparams.name = '';
  qparams.sn = '';
  qparams.status = null;
  qparams.fromdate = '';
  qparams.todate = '';
  qparams.pageNo = 1;
  pagination.page = 1;
  loadData();
}

function handleDateChange(value: [number, number] | null) {
  if (value) {
    qparams.fromdate = new Date(value[0]).toISOString().split('T')[0];
    qparams.todate = new Date(value[1]).toISOString().split('T')[0];
  } else {
    qparams.fromdate = '';
    qparams.todate = '';
  }
}

function handleRefresh() {
  loadData();
  emit('refresh');
}

function refresh(cateId?: string, procId?: string, stepId?: string) {
  if (cateId !== undefined) qparams.cateId = cateId;
  if (procId !== undefined) qparams.procId = procId;
  if (stepId !== undefined) qparams.stepId = stepId;
  qparams.pageNo = 1;
  pagination.page = 1;
  loadData();
}

function handleTask(row: ProcessRecord) {
  window.open(
    buildFlowDetailUrl({
      instId: row.instId,
      procId: row.procId,
      stepId: row.stepid,
      taskId: row.taskid,
      formId: row.formid,
      frmVer: row.frmver
    }),
    '_blank'
  );
}

function handleSeeMore(row: ProcessRecord) {
  window.open(
    buildFlowDetailUrl({
      instId: row.instId,
      procId: row.procId,
      stepId: row.stepid,
      taskId: row.taskid,
      formId: row.formid,
      frmVer: row.frmver
    }),
    '_blank'
  );
}

async function handleBackPrevStep(row: ProcessRecord) {
  try {
    await fetchBackPrevStep({ taskId: row.taskid!, opinion: '' });
    message.success('收回成功');
    loadData();
  } catch (error) {
    message.error('收回失败');
    console.error('BackPrevStep error:', error);
  }
}

// 2026-06-08 从tr迁移：加签功能（之前只弹提示框）
function handleTransfer(row: ProcessRecord) {
  currentRow.value = row;
  // 打开转交选择器（show 形参均为 string，旧字段可能缺失，兜底空串）
  transferSelectorRef.value?.show(row.instId, row.taskid ?? '', row.stepid ?? '', row.name);
}

// 2026-06-08 从tr迁移：委托功能（之前只弹提示框）
function handleEntrust(row: ProcessRecord) {
  currentRow.value = row;
  // EntrustSelector 仅支持 v-model:visible + 上下文 props，按其契约打开
  entrustCtx.instId = row.instId;
  entrustCtx.taskId = row.taskid ?? '';
  entrustCtx.stepId = row.stepid ?? '';
  entrustCtx.busName = row.name;
  entrustVisible.value = true;
}

// 2026-06-08 从tr迁移：转交流程完成回调
function handleTransferSuccess() {
  message.success('转交成功');
  loadData();
}

// 2026-06-08 从tr迁移：委托流程完成回调
function handleEntrustSuccess() {
  message.success('委托成功');
  loadData();
}

// 2026-06-08 从tr迁移：为委托选择用户
function handleSelectUserForEntrust() {
  userSelectorMultiple.value = false;
  userSelectorVisible.value = true;
}

// 2026-06-08 从tr迁移：为转交-主办人选择用户
function handleSelectUserForTransfer() {
  userSelectorMultiple.value = false;
  userSelectorVisible.value = true;
}

// 2026-06-08 从tr迁移：为转交-经办人选择用户（多选）
function handleSelectParticipantsForTransfer() {
  userSelectorMultiple.value = true;
  userSelectorVisible.value = true;
}

// 2026-06-08 从tr迁移：用户选择确认回调
function handleUserSelectConfirm(users: any) {
  if (!users) return;

  // 根据操作类型分发用户选择
  if (users.length === 1 || !Array.isArray(users)) {
    const user = Array.isArray(users) ? users[0] : users;
    // 设置到委托选择器或转交选择器
    if (entrustSelectorRef.value) {
      entrustSelectorRef.value.setSelectedUser(user);
    }
    if (transferSelectorRef.value) {
      transferSelectorRef.value.setSelectedSponsor(user);
    }
  }
}

async function handleCancelTimingSubmit(row: ProcessRecord) {
  dialog.warning({
    title: '取消定时提交',
    content: '确定要取消计划提交吗？',
    positiveText: '确定',
    negativeText: '取消',
    async onPositiveClick() {
      try {
        await fetchDeleteInstTimingSubmit(row.taskid!);
        message.success('取消成功');
        loadData();
      } catch (error) {
        message.error('取消失败');
        console.error('Cancel timing submit error:', error);
      }
    }
  });
}

function getRowKey(row: ProcessRecord) {
  return row.instId || row.procId || Math.random().toString();
}

defineExpose({ refresh, loadData, handleColumnsChange });

onMounted(() => {
  columns.value = loadColumnsFromStorage();
  loadData();
});

onBeforeUnmount(() => {
  clearRenderTimer();
});
</script>

<template>
  <div class="process-table">
    <!-- 筛选栏 -->
    <div v-if="showScreen" class="toolbars">
      <NInput v-model:value="qparams.name" placeholder="标题" style="width: 150px" clearable />
      <NInput v-model:value="qparams.sn" placeholder="流水号" style="width: 220px" clearable />
      <NSelect
        v-model:value="qparams.status"
        placeholder="请选择状态"
        style="width: 200px"
        clearable
        :options="[
          { label: '申请', value: '1' },
          { label: '办理中', value: '2' },
          { label: '已结束', value: '3' }
        ]"
      />
      <NDatePicker
        v-model:form-value="qparams.fromdate"
        type="daterange"
        style="width: 220px"
        clearable
        @update:form-value="handleDateChange"
      />
      <NButton type="primary" @click="handleSearch">查询</NButton>
    </div>

    <!-- 数据表格 -->
    <NDataTable
      :loading="loading"
      :columns="columns"
      :data="displayData"
      :pagination="pagination"
      :row-key="getRowKey"
      :scroll-x="1200"
      striped
    />

    <!-- 2026-06-08 从tr迁移：委托选择器组件 -->
    <EntrustSelector
      ref="entrustSelectorRef"
      v-model:visible="entrustVisible"
      :inst-id="entrustCtx.instId"
      :task-id="entrustCtx.taskId"
      :step-id="entrustCtx.stepId"
      :bus-name="entrustCtx.busName"
      @ok="handleEntrustSuccess"
      @select-user="handleSelectUserForEntrust"
    />

    <!-- 2026-06-08 从tr迁移：转交选择器组件 -->
    <TransferSelector
      ref="transferSelectorRef"
      @confirm="handleTransferSuccess"
      @select-user="handleSelectUserForTransfer"
      @select-participants="handleSelectParticipantsForTransfer"
    />

    <!-- 2026-06-08 从tr迁移：用户选择器（用于加签/委托） -->
    <UserSelector
      ref="userSelectorRef"
      :visible="userSelectorVisible"
      :multiple="userSelectorMultiple"
      @update:visible="userSelectorVisible = $event"
      @confirm="handleUserSelectConfirm"
    />
  </div>
</template>
