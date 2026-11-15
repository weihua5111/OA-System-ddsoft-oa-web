<script setup lang="ts">
/**
 * 流程业务表格独立页（新窗口打开）
 *
 * 2026-11-09 chenweihua：
 * 从「流程定义 → 应用配置」点「预览业务表格」以新浏览器窗口打开本页面，
 * 按已保存的应用配置渲染该流程的增删改标准业务表格：
 * 1. 是否启用（应用配置第一行）未勾选时不可访问，页面只展示未启用提示；
 * 2. 标题展示应用配置里的「业务名称」，为空时回退流程名称；
 * 3. 动态数据卡片：只有开了「动态数据」的字段才展示，名称优先自定义，数值按统计方式；
 * 4. 步骤条：按应用配置勾选的步骤展示，位置（上/左）与样式（默认/迷你/菜单/tab）可配，
 *    每项显示 "步骤名(实例数)"，点击后按该步骤过滤数据；已办结按流程结束过滤；
 *    位置=上时与筛选/新建同一行，位置=左时占左侧整列并铺满内容区高度；
 * 5. 搜索项与漏斗、新建同处工具栏一行：标题、新建人、时间段、分类、步骤及「设为搜索」的表单字段；
 *    文本输入停顿 300ms 自动查询，下拉/日期/人员选择后立即查询（不设搜索、重置按钮）；
 * 6. 表格列 = 固定流程属性 + 开启的表单字段，计算列在底部做合计；
 * 7. 右上角「新建」复用流程原发起逻辑：开启「使用帮助」先进入帮助页，否则直接发起并打开办理详情。
 *
 * 数据的分页、合计、动态统计、步骤计数全部由后端数据库侧完成，前端只渲染当前页。
 */
import { type VNode, computed, h, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { NButton, NDataTable, NDatePicker, NIcon, NInput, NPagination, NSelect, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { AddOutline, CloseCircleOutline } from '@vicons/ionicons5';
import { fetchStartProcess } from '@/service/api/workflow';
import {
  type AppBusinessColumn,
  type AppBusinessFilterOptions,
  type AppBusinessPageQuery,
  type AppBusinessPageResult,
  type AppBusinessRow,
  fetchAppBusinessFilters,
  fetchAppBusinessPage,
  fetchGetAppConfig
} from '@/service/api/workflow/model';
import SvgIcon from '@/components/custom/svg-icon.vue';
// 人员选择器：新建人筛选用项目统一的人员选择器（与设计器/项目页一致）
import UserSelector from '@/components/UserSelector.vue';
// 复用发起页「使用帮助」判定：开启时先进入帮助页，由帮助页的「立即在线办理」发起
import { isHelpEnabled } from '../hall-config/config';

const route = useRoute();
const message = useMessage();

/** 流程定义 ID（fe_wf_model 主键），来自路由参数 */
const modelId = computed(() => String(route.params.modelId || ''));

// ==================== 应用配置 ====================

/** 配置加载中 */
const booting = ref(true);
/** 已保存的应用配置（kanban 结构） */
const appConfig = ref<Record<string, any>>({});
/** 是否启用（应用配置第一行）：未启用则整页不可访问 */
const enabled = ref(false);

/** 字段清单配置 */
const columnConfig = computed<Record<string, any>>(() => appConfig.value?.columnConfig || {});
/** 固定流程属性行 */
const fixedList = computed<any[]>(() => {
  const list = columnConfig.value.fixedList;
  return Array.isArray(list) ? list : [];
});
/** 表单字段行 */
const fieldList = computed<any[]>(() => {
  const list = columnConfig.value.fieldList;
  return Array.isArray(list) ? list : [];
});
/** 表格展示的表单字段（开关打开） */
const visibleFields = computed<any[]>(() => fieldList.value.filter(field => field?.show !== false && field?.fieldId));
/** 搜索项字段（设为搜索开关打开） */
const searchFields = computed<any[]>(() => fieldList.value.filter(field => field?.searchable && field?.fieldId));
/** 计算列字段 */
const computedFields = computed<any[]>(() => visibleFields.value.filter(field => field?.computed));
/** 动态数据字段 */
const dynamicFields = computed<any[]>(() => fieldList.value.filter(field => field?.dynamic && field?.fieldId));
/** 配置是否已选定步骤/表单（没选就没有数据源） */
const configured = computed(() => Boolean(columnConfig.value.stepId && columnConfig.value.formId));

// ==================== 步骤条 ====================

/** 勾选的步骤（tab 步骤条配置：全部/流程步骤/已完成） */
const stepItems = computed<any[]>(() => {
  const list = appConfig.value?.tabStep?.tabStepIdList;
  if (!Array.isArray(list)) return [];
  const items = list.filter((item: any) => item?.key);
  // 2026-11-09：固定「全部」在第一位、「已完成」在最后（历史配置里顺序可能相反），
  // 中间步骤保持配置中的顺序，不依赖保存时的拖拽结果。
  const head = items.filter((item: any) => String(item.key) === 'null');
  const tail = items.filter((item: any) => String(item.key) === 'finish');
  const middle = items.filter((item: any) => String(item.key) !== 'null' && String(item.key) !== 'finish');
  return [...head, ...middle, ...tail];
});

/** 步骤条样式：1 默认步骤条（标准）/ 2 迷你步骤条（迷你）/ 3 菜单样式 / 4 tab 样式 */
const stepStyle = computed(() => String(appConfig.value?.tabStep?.tabStepStyle || '1'));

/** 步骤条位置：top 表格上方 / left 表格左侧 */
const stepPosition = computed(() => (appConfig.value?.listStep?.listPosition === 'left' ? 'left' : 'top'));

/** 当前选中的步骤：null 全部 / finish 已办结 / 其它为步骤 ID */
const activeStep = ref('null');

/** 各步骤实例数：步骤 ID -> 数量；null=全部，finish=已办结 */
const stepCounts = ref<Record<string, number>>({});

/** 步骤实例数（后端未返回时按 0 展示） */
function stepCount(key: string) {
  const value = Number(stepCounts.value?.[key] ?? 0);
  return Number.isFinite(value) ? value : 0;
}

/** 步骤显示文本：实例数为 0 时不带括号，避免出现「部门审核(0)」 */
function stepLabel(item: any) {
  const count = stepCount(item.key);
  return count > 0 ? `${item.label}(${count})` : String(item.label || '');
}

// ==================== 列定义 ====================

/** 操作列宽度（估算表格总宽用） */
const ACTION_COLUMN_WIDTH = 110;

/** 固定列定义：key 与应用配置固定项一致，dataKey 对应后端返回字段 */
const FIXED_COLUMNS: Array<{ key: string; dataKey: string; title: string; width: number }> = [
  // 2026-11-09：流程标题排在新建时间之前（与应用配置面板固定项顺序一致）
  { key: 'title', dataKey: 'title', title: '流程标题', width: 220 },
  { key: 'startime', dataKey: 'startTime', title: '新建时间', width: 165 },
  { key: 'creator', dataKey: 'creatorName', title: '新建人', width: 110 },
  { key: 'department', dataKey: 'deptName', title: '所属部门', width: 150 },
  { key: 'businessCate', dataKey: 'businessType', title: '业务分类', width: 120 },
  { key: 'businessStatus', dataKey: 'status', title: '业务状态', width: 100 },
  { key: 'businessStep', dataKey: 'currentStepName', title: '业务步骤', width: 130 }
];

/** 当前展示的固定列（按配置开关过滤，老配置缺 fixedList 时默认全显） */
const visibleFixedColumns = computed(() =>
  FIXED_COLUMNS.filter(column => {
    const hit = fixedList.value.find((item: any) => item?.key === column.key);
    return hit ? hit.show !== false : true;
  })
);

/** 列名：自定义列名优先，为空用字段默认名 */
function fieldTitle(field: any) {
  const custom = String(field?.customName ?? '').trim();
  return custom || field?.fieldName || field?.fieldId || '';
}

/** 状态标签颜色 */
function statusTagType(status: AppBusinessRow['status']) {
  const code = Number(status);
  if (code === 3) return 'success';
  if (code === 2) return 'warning';
  if (code === 9) return 'error';
  return 'info';
}

/** 表格列：固定属性在前，表单字段在后 */
const tableColumns = computed<DataTableColumns<any>>(() => {
  const columns: DataTableColumns<any> = visibleFixedColumns.value.map(column => {
    const base: any = {
      key: column.key,
      title: column.title,
      width: column.width,
      ellipsis: { tooltip: true }
    };
    if (column.key === 'businessStatus') {
      base.render = (row: AppBusinessRow) =>
        h(NTag, { size: 'small', bordered: false, type: statusTagType(row.status) }, () => row.statusText || '-');
    } else {
      base.render = (row: any) => row[column.dataKey] ?? '';
    }
    return base;
  });

  visibleFields.value.forEach(field => {
    columns.push({
      key: String(field.fieldId),
      title: fieldTitle(field),
      width: 150,
      ellipsis: { tooltip: true },
      render: (row: AppBusinessRow) => row.formData?.[field.fieldId] ?? ''
    });
  });

  // 操作列固定在最右：横向滚动时始终可见；查看常显，当前用户有待办任务时额外显示「办理」
  columns.push({
    key: 'actions',
    title: '操作',
    width: ACTION_COLUMN_WIDTH,
    fixed: 'right',
    render: (row: AppBusinessRow) => renderActions(row)
  });
  return columns;
});

/**
 * 操作列按钮：
 * 1. 查看：所有行都显示，只读打开详情；
 * 2. 办理：仅当后端返回 myTaskId（当前用户在该实例上有进行中的待办任务）时显示。
 */
function renderActions(row: AppBusinessRow) {
  const buttons: VNode[] = [];
  if (row.myTaskId) {
    buttons.push(
      h(
        NButton,
        { text: true, size: 'small', type: 'primary', onClick: () => openDetail(row, false) },
        { default: () => '办理' }
      )
    );
  }
  buttons.push(
    h(
      NButton,
      { text: true, size: 'small', type: 'primary', onClick: () => openDetail(row, true) },
      { default: () => '查看' }
    )
  );
  return h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, buttons);
}

/** 表格总宽度（用于横向滚动） */
const totalWidth = computed(() => {
  const fixedWidth = visibleFixedColumns.value.reduce((sum, column) => sum + column.width, 0);
  return fixedWidth + visibleFields.value.length * 150 + ACTION_COLUMN_WIDTH;
});

/** 行主键用流程实例 ID */
function rowKey(row: AppBusinessRow) {
  return row.instId;
}

// ==================== 查询状态 ====================

const loading = ref(false);
const rows = ref<AppBusinessRow[]>([]);
const total = ref(0);
const page = ref(1);
const pageSize = ref(10);
/** 计算列底部合计：fieldId -> 数值 */
const computedTotals = ref<Record<string, number>>({});
/** 动态数据卡片统计值：fieldId -> 数值 */
const dynamicValues = ref<Record<string, number>>({});
/** 筛选下拉选项 + 流程定义 key（新建用） */
const filterOptions = ref<AppBusinessFilterOptions | null>(null);

// 筛选条件
const keyword = ref('');
const starter = ref<string | null>(null);
const dateRange = ref<[number, number] | null>(null);
const businessType = ref<string | null>(null);
const currentStepName = ref<string | null>(null);
const fieldFilters = ref<Record<string, string>>({});
/** 筛选区是否展开，默认收起 */
const filtersOpen = ref(false);

/**
 * 打开流程详情页（新窗口）。
 * procId 用流程 modelKey（与审批列表页一致，详情页按 key 解析模型定义）；
 * 办理带 taskId + stepId，查看带 view=true 进入只读。
 */
function openDetail(row: AppBusinessRow, readonly: boolean) {
  const instanceId = String(row.instId || '');
  const procId = filterOptions.value?.procKey || '';
  if (!instanceId || !procId) {
    message.error('缺少流程实例信息，无法打开详情');
    return;
  }
  const query = new URLSearchParams({
    instanceId,
    procId,
    stepId: readonly ? '' : row.myStepId || '',
    taskId: readonly ? '' : row.myTaskId || ''
  });
  if (readonly) query.set('view', 'true');
  window.open(
    `/workflow/form-detail/${encodeURIComponent(instanceId)}/${encodeURIComponent(procId)}?${query.toString()}`,
    '_blank'
  );
}

/** 收起态是否仍有条件生效（展开按钮提示点） */
const filtersActive = computed(
  () =>
    // 标题搜索、筛选字段都已收进折叠区：收起时任意一项有值都要亮圆点提示
    Boolean(String(keyword.value || '').trim()) ||
    Boolean(starter.value) ||
    dateRange.value !== null ||
    Boolean(businessType.value) ||
    Boolean(currentStepName.value) ||
    Object.values(fieldFilters.value).some(value => Boolean(String(value ?? '').trim()))
);

/** 下拉选项 */
const businessTypeOptions = computed(() =>
  (filterOptions.value?.businessTypes || []).map(value => ({ label: value, value }))
);
const stepNameOptions = computed(() => (filterOptions.value?.stepNames || []).map(value => ({ label: value, value })));

/** 新建人：人员选择器选中后展示的名称（值为 starter，如 sys_user:1） */
const starterName = ref('');
/** 人员选择器实例（项目统一组件，ref.show() 打开） */
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

/** 页面标题：业务名称优先，为空用流程名称 */
const businessTitle = computed(() => {
  const name = String(appConfig.value?.businessName ?? '').trim();
  return name || filterOptions.value?.modelName || '业务表格';
});

/** 配置是否已读取完成：筛选项可能先返回，此时不要抢先写标题造成标签页闪一下 */
const configLoaded = ref(false);

/** 标签页标题统一出口：配置与筛选项谁后到都由它收敛，不依赖请求顺序 */
function applyTitle() {
  if (!configLoaded.value) return;
  document.title = businessTitle.value;
}

/** 接口返回兼容：request 层多数情况已解包，这里再兜一层 */
function unwrap<T>(res: any): T | undefined {
  if (!res) return undefined;
  const body = res.data !== null && res.data !== undefined ? res.data : res;
  if (body && body.data !== undefined && body.rows === undefined && body.starters === undefined) {
    return body.data as T;
  }
  return body as T;
}

/** 本地日期格式化（不用 toISOString，避免时区把日期减一天） */
function toDateString(timestamp: number) {
  const date = new Date(timestamp);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** 数字展示：千分位 + 最多两位小数 */
function formatNumber(value: unknown) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '0';
  return num.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
}

/** 动态卡片统计值（次数按整数展示） */
function formatStat(value: unknown, statType?: string) {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return '0';
  return statType === 'count' ? String(Math.round(num)) : formatNumber(num);
}

/** 图标地址归一化：与 kanban.vue 保持一致（后端存相对路径） */
function normalizeFileHref(href: string) {
  const value = String(href || '').trim();
  if (!value) return '';
  if (/^(https?:|data:|blob:)/i.test(value)) return value;
  return `/${value.replace(/^\/+/, '').replace(/\s/g, '%20')}`;
}

/** 请求载荷中的字段列配置 */
function buildColumns(): AppBusinessColumn[] {
  return fieldList.value
    .filter(field => field?.fieldId)
    .map(field => ({
      fieldId: String(field.fieldId),
      fieldName: field.fieldName,
      customName: field.customName,
      show: field.show !== false,
      searchable: Boolean(field.searchable),
      computed: Boolean(field.computed),
      computeType: field.computeType,
      dynamic: Boolean(field.dynamic),
      dynamicName: field.dynamicName,
      statType: field.statType
    }));
}

/** 组装查询参数 */
function buildQuery(): AppBusinessPageQuery {
  const filters: Record<string, string> = {};
  Object.entries(fieldFilters.value).forEach(([key, value]) => {
    const text = String(value ?? '').trim();
    if (text) filters[key] = text;
  });
  const [start, end] = dateRange.value || [];
  return {
    pageNum: page.value,
    pageSize: pageSize.value,
    title: keyword.value.trim() || undefined,
    starter: starter.value || undefined,
    startDateFrom: start ? toDateString(start) : undefined,
    startDateTo: end ? toDateString(end) : undefined,
    businessType: businessType.value || undefined,
    currentStepName: currentStepName.value || undefined,
    fieldFilters: Object.keys(filters).length > 0 ? filters : undefined,
    formId: columnConfig.value.formId || undefined,
    stepId: columnConfig.value.stepId || undefined,
    stepKey: activeStep.value || 'null',
    // 只让后端返回步骤条上真正展示的步骤计数
    stepKeys: stepItems.value.map((item: any) => String(item.key)),
    columns: buildColumns()
  };
}

/**
 * 请求序号：只接受「最后一次」请求的响应。
 * 快速连点步骤/搜索/翻页时，先发出的请求可能后返回，不加序号会让旧数据覆盖新数据。
 */
let requestSeq = 0;

/** 加载分页数据（未配置步骤/表单时不请求） */
async function loadPage() {
  if (!configured.value) {
    rows.value = [];
    total.value = 0;
    computedTotals.value = {};
    dynamicValues.value = {};
    return;
  }
  requestSeq += 1;
  const seq = requestSeq;
  loading.value = true;
  try {
    const data = unwrap<AppBusinessPageResult>(await fetchAppBusinessPage(modelId.value, buildQuery()));
    // 已有更新的请求发出，本次响应作废
    if (seq !== requestSeq || !data) return;
    rows.value = Array.isArray(data.rows) ? data.rows : [];
    total.value = Number(data.total) || 0;
    computedTotals.value = data.computedTotals || {};
    dynamicValues.value = data.dynamicValues || {};
    stepCounts.value = data.stepCounts || stepCounts.value;
  } catch (error: any) {
    if (seq === requestSeq) {
      message.error(error?.msg || error?.message || '业务数据加载失败');
    }
  } finally {
    if (seq === requestSeq) {
      loading.value = false;
    }
  }
}

/** 加载筛选下拉（新建人/分类/步骤 + 流程定义 key） */
async function loadFilters() {
  try {
    const data = unwrap<AppBusinessFilterOptions>(await fetchAppBusinessFilters(modelId.value));
    if (data) {
      filterOptions.value = data;
      // 新窗口标签页标题同步业务名称（未配业务名称时由流程名称补正）
      applyTitle();
    }
  } catch {
    // 下拉失败不影响表格主体，保持为空即可
  }
}

/** 输入类筛选的自动查询防抖时长（毫秒）：停顿后再请求，避免每敲一个字都查库 */
const FILTER_DEBOUNCE = 300;
/** 防抖定时器句柄：同时只允许一个待执行的自动查询 */
let filterTimer: ReturnType<typeof setTimeout> | null = null;

/** 搜索：立即查询并回到第一页，同时取消待执行的防抖任务 */
function handleSearch() {
  if (filterTimer) {
    clearTimeout(filterTimer);
    filterTimer = null;
  }
  page.value = 1;
  loadPage();
}

/** 输入类筛选（标题、表单字段）：输入停顿 FILTER_DEBOUNCE 后自动查询 */
function scheduleSearch() {
  if (filterTimer) clearTimeout(filterTimer);
  filterTimer = setTimeout(() => {
    filterTimer = null;
    handleSearch();
  }, FILTER_DEBOUNCE);
}

/** 页面卸载时清理未执行的防抖任务，避免组件销毁后仍发起请求 */
onBeforeUnmount(() => {
  if (filterTimer) clearTimeout(filterTimer);
});

/** 切换步骤：回到第一页重新查询（点当前项不重复请求） */
function handleStepClick(key: string) {
  if (activeStep.value === key) return;
  activeStep.value = key;
  handleSearch();
}

/** 分页 */
function handlePageChange(value: number) {
  page.value = value;
  loadPage();
}

function handlePageSizeChange(value: number) {
  pageSize.value = value;
  page.value = 1;
  loadPage();
}

/** 表单字段搜索输入：防抖后自动查询 */
function setFieldFilter(fieldId: string, value: string) {
  fieldFilters.value = { ...fieldFilters.value, [fieldId]: value };
  scheduleSearch();
}

/** 标题关键词输入：防抖后自动查询 */
function handleKeywordChange(value: string) {
  keyword.value = value;
  scheduleSearch();
}

/**
 * 新建人确认：后端 starter 存的是 `sys_user:{id}`，这里按同一格式回填；
 * 只取第一个人员（单选），并记录展示名称；选完立即查询。
 */
function handleStarterConfirm(users: any[]) {
  const user = users?.[0];
  if (!user) return;
  starter.value = `sys_user:${user.id}`;
  starterName.value = String(user.name || '');
  handleSearch();
}

/** 清空新建人筛选：选中后点按钮右侧的 ×，清空后立即查询 */
function handleStarterClear() {
  starter.value = null;
  starterName.value = '';
  handleSearch();
}

/** 业务分类：选择/清空后立即查询 */
function handleBusinessTypeChange(value: string | number | null) {
  businessType.value = value === null || value === undefined ? null : String(value);
  handleSearch();
}

/** 业务步骤：选择/清空后立即查询 */
function handleStepNameChange(value: string | number | null) {
  currentStepName.value = value === null || value === undefined ? null : String(value);
  handleSearch();
}

/** 新建时间范围：选择/清空后立即查询 */
function handleDateRangeChange(value: [number, number] | null) {
  dateRange.value = value;
  handleSearch();
}

/**
 * 计算列合计行：首列显示「合计」，计算列显示后端返回的合计值。
 * 注意 Naive UI 的 summary 行每个单元格必须是 `{ value }` 结构（SummaryCell），
 * 直接给字符串/数字组件会取到 undefined，合计行会显示为空白。
 * 只在存在计算列时启用（无计算列时不显示空合计行）。
 */
function summaryRow(): Record<string, any> {
  const row: Record<string, any> = {};
  const firstColumn = tableColumns.value[0];
  if (firstColumn?.key) {
    row[String(firstColumn.key)] = { value: '合计' };
  }
  computedFields.value.forEach(field => {
    row[String(field.fieldId)] = { value: formatStat(computedTotals.value[field.fieldId], field.computeType) };
  });
  return row;
}

// ==================== 新建（复用流程原发起逻辑） ====================

const creating = ref(false);

/**
 * 新建业务：完全复用流程原发起逻辑。
 * 1. 流程开启了「使用帮助」时先进入帮助详情页，由帮助页的「立即在线办理」发起（与发起页一致）；
 * 2. 未开启时按原逻辑直接发起：fetchStartProcess 拿实例 ID，再打开办理详情页。
 * 2026-11-09：不再先开 about:blank 占位窗（会多出一个空白窗口），
 * 与发起页一致：拿到真实地址后用 window.open 直接打开。
 */
async function handleCreate() {
  if (creating.value) return;
  const procKey = filterOptions.value?.procKey;
  if (!procKey) {
    message.error('未获取到流程定义标识，请刷新页面重试');
    return;
  }
  creating.value = true;
  try {
    // 使用帮助开关：查询失败按未开启处理，不能因配置服务抖动堵住发起入口
    let helpEnabled = false;
    try {
      helpEnabled = await isHelpEnabled(modelId.value);
    } catch {
      helpEnabled = false;
    }
    if (helpEnabled) {
      // 参数与发起页跳转帮助页完全一致：procKey 供「立即在线办理」发起时使用，_full 保证全屏
      const query = new URLSearchParams({
        definitionId: modelId.value,
        name: filterOptions.value?.modelName || '',
        procKey,
        _full: '1'
      });
      window.open(`/workflow/workflow/hall-config/preview?${query.toString()}`, '_blank');
      return;
    }
    const res = await fetchStartProcess({
      procId: modelId.value,
      procKey,
      title: filterOptions.value?.modelName || '',
      urgency: 'general'
    });
    const data = unwrap<{ instId?: string; procId?: string }>(res);
    if (!data?.instId) {
      message.error('流程发起失败，请重试');
      return;
    }
    const instanceId = data.instId;
    const procId = data.procId || modelId.value;
    message.success('流程已发起');
    const url =
      `/workflow/form-detail/${encodeURIComponent(instanceId)}/${encodeURIComponent(String(procId))}` +
      `?instanceId=${encodeURIComponent(instanceId)}` +
      `&procId=${encodeURIComponent(String(procId))}` +
      `&stepId=&taskId=&view=true`;
    window.open(url, '_blank');
  } catch {
    message.error('流程发起失败，请重试');
  } finally {
    creating.value = false;
  }
}

// ==================== 初始化 ====================

/**
 * 打开页面时读取「已保存」的应用配置：
 * 未勾选「是否启用」直接停在未启用提示，避免无权限的业务数据被访问；
 * 启用后并行加载筛选选项与第一页数据。
 */
onMounted(async () => {
  if (!modelId.value) {
    booting.value = false;
    return;
  }
  // 筛选下拉只依赖 modelId，与应用配置互不依赖；先发出去与配置请求并行，
  // 避免「配置回来才开始取筛选项」白等一轮 RTT。未启用时该请求由后端门禁拦下，
  // loadFilters 内部已吞异常，页面仍停在未启用提示，行为不变。
  const filtersPromise = loadFilters();
  try {
    const config = unwrap<Record<string, any>>(await fetchGetAppConfig(modelId.value));
    appConfig.value = config || {};
    enabled.value = Boolean(appConfig.value?.tabStep?.tabFlag);
    // 2026-11-09：位置=左时筛选条件平铺展示，默认展开；位置=上保持默认收起（点漏斗才出浮层）
    filtersOpen.value = stepPosition.value === 'left';
    configLoaded.value = true;
    // 新窗口标签页标题先落到业务名称（流程名称要等筛选选项返回后再补正）
    applyTitle();
    if (enabled.value) {
      await Promise.all([filtersPromise, loadPage()]);
    }
  } catch (error: any) {
    message.error(error?.msg || error?.message || '加载应用配置失败');
  } finally {
    booting.value = false;
  }
});
</script>

<template>
  <div class="bt-page">
    <!-- 配置加载中 -->
    <div v-if="booting" class="bt-state">加载中…</div>

    <!-- 未启用：应用配置第一行「是否启用」未勾选 -->
    <div v-else-if="!enabled" class="bt-state">
      <div class="bt-state__title">业务表格未启用</div>
      <div class="bt-state__desc">请先在流程「应用配置」中勾选「是否启用」并保存，再重新打开本页面。</div>
    </div>

    <template v-else>
      <!--
        业务名称标题：按需求不显示（如需恢复，取消下面注释即可）
        <div class="bt-head">
          <h1 class="bt-title">{{ businessTitle }}</h1>
        </div>
      -->

      <!-- 动态数据卡片：只有开了「动态数据」的字段才展示 -->
      <div v-if="dynamicFields.length > 0" class="bt-dynamic">
        <div
          v-for="field in dynamicFields"
          :key="field.fieldId"
          class="bt-dynamic__card"
          :style="{ backgroundColor: field.backgroundColor || '#fff' }"
        >
          <img
            v-if="field.icon"
            class="bt-dynamic__icon"
            :src="normalizeFileHref(field.icon)"
            :alt="fieldTitle(field)"
          />
          <div class="bt-dynamic__info">
            <div class="bt-dynamic__value">{{ formatStat(dynamicValues[field.fieldId], field.statType) }}</div>
            <div class="bt-dynamic__label">{{ String(field.dynamicName || '').trim() || fieldTitle(field) }}</div>
          </div>
        </div>
      </div>

      <!-- 步骤条 + 表格：步骤条按配置在表格上方或左侧 -->
      <div class="bt-layout" :class="[`pos-${stepPosition}`, `style-${stepStyle}`]">
        <div class="bt-content">
          <!-- 工具栏：位置=上时步骤条与筛选/新建同一行；位置=左时步骤条绝对定位成左侧整列 -->
          <div class="bt-toolbar">
            <!-- 步骤条：勾选启用后才渲染（是否启用本身就是整页门禁） -->
            <div v-if="stepItems.length > 0" class="bt-stepbar">
              <button
                v-for="(item, index) in stepItems"
                :key="item.key"
                type="button"
                class="bt-step"
                :class="{ 'is-active': activeStep === item.key }"
                :title="stepLabel(item)"
                @click="handleStepClick(item.key)"
              >
                <!-- 默认/迷你样式：编号圆点；点击步骤只切换高亮，不把前面的步骤标成已完成 -->
                <span v-if="stepStyle === '1' || stepStyle === '2'" class="bt-step__icon">{{ index + 1 }}</span>
                <!-- 步骤名与实例数：实例数为 0 时只显示步骤名 -->
                <span class="bt-step__label">{{ stepLabel(item) }}</span>
                <!-- 步骤间箭头：仅位置=上且迷你样式时渲染（默认样式改为箭头分段，不需要连线；位置=左纵向排列也不需要） -->
                <span
                  v-if="stepPosition === 'top' && stepStyle === '2' && index < stepItems.length - 1"
                  class="bt-step__line"
                  aria-hidden="true"
                ></span>
              </button>
            </div>

            <div class="bt-toolbar__left">
              <!-- 展开/收起：收起只是移出渲染树，条件仍然生效 -->
              <button
                type="button"
                class="bt-toggle"
                :class="{ 'is-open': filtersOpen, 'is-active': !filtersOpen && filtersActive }"
                :aria-expanded="filtersOpen"
                :aria-label="filtersOpen ? '收起筛选' : '展开筛选'"
                :title="filtersOpen ? '收起筛选' : '展开筛选'"
                @click="filtersOpen = !filtersOpen"
              >
                <SvgIcon icon="mdi:filter-variant" class="bt-icon" />
                <SvgIcon icon="mdi:chevron-down" class="bt-icon bt-toggle__arrow" />
              </button>

              <!-- 筛选条件内联在工具栏同一行：输入/选择后自动查询，不再需要搜索、重置按钮 -->
              <div v-if="filtersOpen" class="bt-filter-panel">
                <!-- 标题搜索：输入停顿后自动搜索 -->
                <NInput
                  :value="keyword"
                  class="bt-filter-input"
                  placeholder="请输入流程标题"
                  clearable
                  @update:value="handleKeywordChange"
                  @keyup.enter="handleSearch"
                >
                  <template #prefix>
                    <SvgIcon icon="mdi:magnify" class="bt-icon" />
                  </template>
                </NInput>
                <!-- 新建人：使用项目统一的人员选择器（单选），值为 sys_user:{id}；选中后可点右侧 × 清空 -->
                <NButton class="bt-filter-user" @click="userSelectorRef?.show()">
                  <span class="bt-filter-user__text">{{ starterName || '选择新建人' }}</span>
                  <NIcon
                    v-if="starterName"
                    class="bt-filter-user__clear"
                    :component="CloseCircleOutline"
                    aria-label="清空新建人"
                    @click.stop="handleStarterClear"
                  />
                </NButton>
                <NDatePicker
                  :value="dateRange"
                  class="bt-filter-date"
                  type="daterange"
                  clearable
                  @update:value="handleDateRangeChange"
                />
                <NSelect
                  :value="businessType"
                  class="bt-filter-select"
                  :options="businessTypeOptions"
                  placeholder="业务分类"
                  clearable
                  @update:value="handleBusinessTypeChange"
                />
                <NSelect
                  :value="currentStepName"
                  class="bt-filter-select"
                  :options="stepNameOptions"
                  placeholder="业务步骤"
                  clearable
                  @update:value="handleStepNameChange"
                />
                <!-- 表单字段搜索项：只渲染「设为搜索」打开的字段，输入停顿后自动搜索 -->
                <NInput
                  v-for="field in searchFields"
                  :key="field.fieldId"
                  :value="fieldFilters[field.fieldId] || ''"
                  class="bt-filter-input"
                  :placeholder="`请输入${fieldTitle(field)}`"
                  clearable
                  @update:value="value => setFieldFilter(field.fieldId, value)"
                  @keyup.enter="handleSearch"
                />
              </div>
            </div>

            <div class="bt-toolbar__right">
              <NButton type="primary" :loading="creating" @click="handleCreate">
                <template #icon>
                  <NIcon :component="AddOutline" aria-hidden="true" />
                </template>
                新建
              </NButton>
            </div>
          </div>

          <!-- 未选择步骤/表单时没有数据源 -->
          <div v-if="!configured" class="bt-state">请先在应用配置中选择「步骤」和「表单」，再打开业务表格</div>

          <template v-else>
            <div class="bt-table">
              <NDataTable
                :columns="tableColumns"
                :data="rows"
                :loading="loading"
                :row-key="rowKey"
                :scroll-x="Math.max(totalWidth, 900)"
                :summary="computedFields.length > 0 ? summaryRow : undefined"
                summary-placement="bottom"
                size="small"
                striped
                remote
              />
            </div>

            <!-- 分页条常显：数据为 0 时也允许调整每页条数 -->
            <div class="bt-pagination">
              <NPagination
                :page="page"
                :page-size="pageSize"
                :page-sizes="[10, 20, 30, 50]"
                :item-count="total"
                show-size-picker
                show-quick-jumper
                @update:page="handlePageChange"
                @update:page-size="handlePageSizeChange"
              />
            </div>
          </template>
        </div>
      </div>
    </template>

    <!-- 新建人筛选：项目统一人员选择器（单选） -->
    <UserSelector ref="userSelectorRef" :limit="1" @confirm="handleStarterConfirm" />
  </div>
</template>

<style scoped>
/* 页面本身占满可视区，滚动交给内部容器；纵向 flex 让内容区能撑到页面底部 */
.bt-page {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: auto;
  padding: 16px 18px 24px;
  box-sizing: border-box;
  background-color: var(--surface-bg-color);
  border-radius: 8px;
}

/* 加载中 / 未启用 等状态提示 */
.bt-state {
  padding: 80px 0;
  font-size: 14px;
  color: var(--text-3);
  text-align: center;
}

.bt-state__title {
  margin-bottom: 8px;
  font-size: 16px;
  font-weight: 600;
  color: #1f2329;
}

.bt-state__desc {
  font-size: 13px;
  color: var(--text-3);
}

/* 动态数据卡片 */
.bt-dynamic {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
  gap: 12px;
  margin-bottom: 16px;
}

.bt-dynamic__card {
  display: flex;
  gap: 12px;
  align-items: center;
  min-width: 0;
  padding: 14px 16px;
  border: 1px solid rgba(0, 0, 0, 0.06);
  border-radius: 10px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}

.bt-dynamic__icon {
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  object-fit: cover;
  border-radius: 8px;
}

.bt-dynamic__info {
  min-width: 0;
}

.bt-dynamic__value {
  overflow: hidden;
  font-size: 22px;
  font-weight: 600;
  line-height: 1.2;
  color: #1f2329;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.bt-dynamic__label {
  margin-top: 4px;
  overflow: hidden;
  font-size: 13px;
  color: var(--text-2);
  white-space: nowrap;
  text-overflow: ellipsis;
}

/*
步骤条 + 内容区：
位置=上 -> 步骤条与筛选/新建同一行（工具栏在动态数据下方）；
位置=左 -> 步骤条绝对定位成左侧整列，内容区自适应。
*/
.bt-layout {
  position: relative;
  display: flex;
  gap: 16px;
  align-items: flex-start;
}

.bt-layout.pos-top {
  flex-direction: column;
  gap: 12px;
}

/* 位置=左：左侧预留 180px 步骤条 + 16px 间距；内容区不足一屏时也铺到页面底部 */
.bt-layout.pos-left {
  flex: 1 0 auto;
  padding-left: 196px;
}

.bt-layout.pos-left .bt-content {
  flex: 1 1 auto;
  min-width: 0;
}

.bt-layout.pos-top .bt-content {
  width: 100%;
}

/* 步骤条：默认横向；位置=上时占满工具栏剩余宽度 */
.bt-stepbar {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
  padding: 4px 0;
}

.bt-toolbar .bt-stepbar {
  flex: 1 1 auto;
  min-width: 0;
  /* 去掉上下内边距，工具栏高度与步骤条自身高度对齐 */
  padding: 0;
}

/*
位置=左：绝对定位到 .bt-layout 左侧，top/bottom 同时为 0，
因此高度始终等于内容区高度，内容再短也铺到底部；步骤过多时列内滚动。
*/
.bt-layout.pos-left .bt-stepbar {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  z-index: 1;
  flex-direction: column;
  flex-wrap: nowrap;
  gap: 2px;
  align-items: stretch;
  width: 180px;
  padding: 6px;
  overflow-y: auto;
  background-color: #fafbfc;
  border-radius: 8px;
}

.bt-step {
  display: inline-flex;
  flex-shrink: 0;
  gap: 6px;
  align-items: center;
  padding: 6px 10px;
  font-size: 14px;
  color: #4e5969;
  cursor: pointer;
  background: none;
  border: none;
  border-radius: 6px;
  transition:
    color 0.15s ease,
    background-color 0.15s ease;
}

.bt-step:hover {
  color: #007aff;
  background-color: rgba(0, 122, 255, 0.06);
}

.bt-step.is-active {
  font-weight: 600;
  color: #007aff;
}

.bt-layout.pos-left .bt-step {
  justify-content: flex-start;
  width: 100%;
  text-align: left;
}

/*
样式 1「默认步骤条」：编号圆点 + 文字（步骤名(实例数)） + 步骤间箭头。
状态色：
  当前   = 蓝底白字 + 深色加粗文字；
  未选中 = 灰底灰字、灰色文字与灰色箭头。
*/
.bt-stepbar.style-1 {
  flex-wrap: nowrap;
  gap: 0;
  overflow-x: auto;
}

.bt-stepbar.style-1 .bt-step {
  flex: 1 1 auto;
  gap: 8px;
  padding: 4px 0;
  color: #1d2129;
}

/* 最后一步不再拉伸，避免末尾留出一大段空白 */
.bt-stepbar.style-1 .bt-step:last-child {
  flex: 0 0 auto;
}

/* hover 只变文字颜色，不铺底色（整行含连接线，铺底色会断开视觉连续性） */
.bt-stepbar.style-1 .bt-step:hover,
.bt-stepbar.style-2 .bt-step:hover {
  color: #007aff;
  background-color: transparent;
}

/* 步骤圆点（默认与迷你样式共用）：默认未开始态 */
.bt-step__icon {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-3);
  background-color: #f2f3f5;
  border-radius: 50%;
  transition:
    color 0.15s ease,
    background-color 0.15s ease;
}

/* 步骤间箭头：横向连接线 + 右端箭头头部 */
.bt-step__line {
  position: relative;
  flex: 1 1 auto;
  min-width: 24px;
  height: 2px;
  margin: 0 8px;
  background-color: #e5e6eb;
}

.bt-step__line::after {
  position: absolute;
  top: 50%;
  right: 0;
  width: 6px;
  height: 6px;
  content: '';
  border-top: 1.5px solid #e5e6eb;
  border-right: 1.5px solid #e5e6eb;
  transform: translateY(-50%) rotate(45deg);
}

.bt-stepbar.style-1 .bt-step.is-active .bt-step__icon {
  color: #fff;
  background-color: #007aff;
}

.bt-stepbar.style-1 .bt-step__label {
  color: #c9cdd4;
  white-space: nowrap;
}

.bt-stepbar.style-1 .bt-step.is-active .bt-step__label {
  color: #1d2129;
  font-weight: 600;
}

/*
位置=上、默认步骤条：参考图的「描边箭头分段」样式（不打勾、不带头像）
- 用 border-image 一次性画出 1px 描边的箭头轮廓：四角圆角、右侧尖角、左侧内凹；
- 左右各 18px 边框区承载两端图形（按 1:1 绘制不变形），中间区域横向拉伸；
  元素高度固定 32px，保证图形不被纵向拉伸；
- 段宽按文字自适应（不拉伸铺满整行）、段间 10px、整体左对齐；
- 当前步骤描边与文字变主色（白底不变）。
*/
.bt-layout.pos-top .bt-stepbar.style-1 {
  gap: 10px;
  padding: 0;
}

.bt-layout.pos-top .bt-stepbar.style-1 .bt-step {
  flex: 0 0 auto;
  gap: 6px;
  justify-content: center;
  height: 32px;
  padding: 0 6px;
  color: #4e5969;
  background-color: var(--surface-bg-color);
  border-style: solid;
  border-color: transparent;
  border-width: 0 18px;
  border-radius: 0;
  border-image: url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='100' height='32'><path d='M4 .5H86.5L98 13.2Q100 16 98 18.8L86.5 31.5H4Q.5 31.5 .5 28L12 16 .5 4Q.5 .5 4 .5Z' fill='none' stroke='%23ccd4e0' stroke-width='1' stroke-linejoin='round'/></svg>")
    0 18 0 18 stretch;
}

/* 未选中段 hover：描边加深（选中段保持不变） */
.bt-layout.pos-top .bt-stepbar.style-1 .bt-step:not(.is-active):hover {
  border-image-source: url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='100' height='32'><path d='M4 .5H86.5L98 13.2Q100 16 98 18.8L86.5 31.5H4Q.5 31.5 .5 28L12 16 .5 4Q.5 .5 4 .5Z' fill='none' stroke='%23b7bfcc' stroke-width='1' stroke-linejoin='round'/></svg>");
}

/* 当前步骤：描边与文字用主色，底色仍为白色 */
.bt-layout.pos-top .bt-stepbar.style-1 .bt-step.is-active {
  border-image-source: url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='100' height='32'><path d='M4 .5H86.5L98 13.2Q100 16 98 18.8L86.5 31.5H4Q.5 31.5 .5 28L12 16 .5 4Q.5 .5 4 .5Z' fill='none' stroke='%23007aff' stroke-width='1' stroke-linejoin='round'/></svg>");
}

.bt-layout.pos-top .bt-stepbar.style-1 .bt-step__icon {
  width: 20px;
  height: 20px;
  font-size: 12px;
  color: #4e5969;
  background-color: #f2f3f5;
}

.bt-layout.pos-top .bt-stepbar.style-1 .bt-step__label {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  color: #4e5969;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.bt-layout.pos-top .bt-stepbar.style-1 .bt-step.is-active .bt-step__icon {
  color: #007aff;
  background-color: #e8f1ff;
}

.bt-layout.pos-top .bt-stepbar.style-1 .bt-step.is-active .bt-step__label {
  color: #007aff;
  font-weight: 600;
}

/*
样式 2「迷你步骤条」：小圆点 + 圆点右侧的步骤名/实例数 + 步骤间箭头。
不使用对勾（始终显示编号），当前步骤圆点外加一圈浅蓝光环。
*/
.bt-stepbar.style-2 {
  flex-wrap: nowrap;
  gap: 0;
  overflow-x: auto;
}

.bt-stepbar.style-2 .bt-step {
  flex: 1 1 auto;
  gap: 6px;
  padding: 6px 0;
}

.bt-stepbar.style-2 .bt-step:last-child {
  flex: 0 0 auto;
}

.bt-stepbar.style-2 .bt-step__icon {
  width: 20px;
  height: 20px;
  font-size: 12px;
}

/* 迷你样式的文字比默认样式小一档 */
.bt-stepbar.style-2 .bt-step__label {
  font-size: 13px;
  color: var(--text-3);
  white-space: nowrap;
}

.bt-stepbar.style-2 .bt-step.is-active .bt-step__label {
  color: #1d2129;
  font-weight: 600;
}

.bt-stepbar.style-2 .bt-step.is-active .bt-step__icon {
  color: #fff;
  background-color: #007aff;
  box-shadow: 0 0 0 3px #e8f3ff;
}

/*
位置=左：默认/迷你样式改为纵向排列，圆点与文字仍在同一行。
纵向模式不需要步骤间箭头，模板里已按 stepPosition 不渲染 .bt-step__line。
*/
.bt-layout.pos-left .bt-stepbar.style-1,
.bt-layout.pos-left .bt-stepbar.style-2 {
  flex-direction: column;
  align-items: stretch;
  gap: 0;
  overflow-x: visible;
}

.bt-layout.pos-left .bt-stepbar.style-1 .bt-step,
.bt-layout.pos-left .bt-stepbar.style-2 .bt-step {
  position: relative;
  flex: 0 0 auto;
  width: 100%;
}

/* 样式 3「菜单样式」：菜单项选中态为浅色块 */
.bt-stepbar.style-3 {
  gap: 2px;
  padding: 5px;
  background-color: #fafbfc;
  border-radius: 8px;
}

.bt-stepbar.style-3 .bt-step.is-active {
  background-color: rgba(0, 122, 255, 0.1);
}

/* 样式 4「tab 样式」：选中项底部（左侧）高亮线 */
.bt-layout.pos-top .bt-stepbar.style-4 {
  gap: 0;
  border-bottom: 1px solid #e5e6eb;
}

.bt-layout.pos-top .bt-stepbar.style-4 .bt-step {
  border-bottom: 2px solid transparent;
  border-radius: 0;
}

.bt-layout.pos-top .bt-stepbar.style-4 .bt-step.is-active {
  border-bottom-color: #007aff;
}

.bt-layout.pos-left .bt-stepbar.style-4 {
  padding: 0;
  background-color: transparent;
  border-right: 1px solid #e5e6eb;
}

.bt-layout.pos-left .bt-stepbar.style-4 .bt-step {
  border-left: 2px solid transparent;
  border-radius: 0;
}

.bt-layout.pos-left .bt-stepbar.style-4 .bt-step.is-active {
  background-color: rgba(0, 122, 255, 0.06);
  border-left-color: #007aff;
}

/* 工具栏：筛选条与「新建」一起靠右，新建在最右 */
.bt-content {
  min-width: 0;
}

.bt-toolbar {
  display: flex;
  /* 步骤条、漏斗按钮、新建按钮永远保持同一行（步骤条内部横向滚动） */
  flex-wrap: nowrap;
  gap: 12px;
  /* 步骤条、筛选按钮、新建按钮统一在工具栏内垂直居中 */
  align-items: center;
  justify-content: flex-end;
  /* 高度与步骤条/按钮一致，不再额外撑高 */
  min-height: 32px;
  padding-bottom: 8px;
}

/* 漏斗按钮与筛选区直接作为工具栏子项，保证与新建按钮在同一行 */
.bt-toolbar__left {
  display: contents;
}

/*
筛选区：位置=左时内联在工具栏里（与新建同一行，控件过多在内部换行）
- flex: 1 1 auto + min-width: 0 让它占据剩余宽度，不会把新建按钮挤到下一行；
- order: 2 把筛选区排在漏斗按钮左侧，展开/收起时漏斗位置保持不动。
*/
.bt-filter-panel {
  order: 2;
  display: flex;
  flex: 1 1 auto;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  justify-content: flex-end;
  min-width: 0;
  padding: 0;
}

/*
位置=上时单独处理：筛选区改为悬浮浮层
- 浮层绝对定位在工具栏下方、右对齐，不占工具栏布局，漏斗按钮位置不受影响；
- 白底圆角 + 阴影，宽度按内容自适应，超宽时最多到 1100px（窄屏留边）。
*/
.bt-layout.pos-top .bt-toolbar {
  position: relative;
}

.bt-layout.pos-top .bt-filter-panel {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  z-index: 20;
  flex: 0 0 auto;
  width: max-content;
  max-width: min(1100px, calc(100vw - 48px));
  padding: 12px;
  background-color: var(--surface-bg-color);
  border-radius: 8px;
  box-shadow: 0 6px 24px rgb(0 0 0 / 12%);
}

/*
位置=上时显式放宽各筛选项宽度（浮层宽度按内容自适应，控件更宽浮层才会更宽）；
- 仅作用于 pos-top，位置=左的内联筛选区保持原宽度，避免挤占表格区域。
*/
.bt-layout.pos-top .bt-filter-panel .bt-filter-input {
  width: 200px;
}

.bt-layout.pos-top .bt-filter-panel .bt-filter-user {
  width: 170px;
}

.bt-layout.pos-top .bt-filter-panel .bt-filter-date {
  width: 260px;
}

.bt-layout.pos-top .bt-filter-panel .bt-filter-select {
  width: 150px;
}

/* 新建人按钮：宽度与其它筛选项一致 */
.bt-filter-user {
  width: 150px;
}

/* 新建人按钮内容：名称左对齐占满，选中后右侧显示清空图标 */
.bt-filter-user :deep(.n-button__content) {
  display: flex;
  gap: 4px;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  min-width: 0;
}

.bt-filter-user__text {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.bt-filter-user__clear {
  flex-shrink: 0;
  color: #c9cdd4;
  cursor: pointer;
}

.bt-filter-user__clear:hover {
  color: var(--text-3);
}

.bt-toolbar__right {
  /* 新建按钮排在最右，漏斗按钮固定在它左侧（筛选区收起/展开都不移动） */
  order: 4;
  display: flex;
  flex-shrink: 0;
  gap: 8px;
  align-items: center;
}

.bt-filter-input {
  width: 160px;
}

.bt-filter-select {
  width: 130px;
}

.bt-filter-date {
  width: 230px;
}

/* 展开/收起按钮：与同排控件同高同圆角；order: 3 固定在新建按钮左侧，不随筛选区显隐移动 */
.bt-toggle {
  order: 3;
  display: flex;
  flex-shrink: 0;
  gap: 2px;
  align-items: center;
  height: 34px;
  padding: 0 8px;
  color: inherit;
  cursor: pointer;
  background-color: var(--surface-bg-color);
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 6px;
  box-sizing: border-box;
}

.bt-toggle:hover {
  color: #007aff;
  border-color: rgba(0, 122, 255, 0.35);
}

.bt-toggle.is-open {
  color: #007aff;
}

.bt-toggle.is-active::after {
  width: 5px;
  height: 5px;
  content: '';
  background-color: #007aff;
  border-radius: 50%;
}

.bt-toggle :deep(.bt-toggle__arrow) {
  transition: transform 0.15s ease;
}

.bt-toggle.is-open :deep(.bt-toggle__arrow) {
  transform: rotate(180deg);
}

/* SvgIcon 的根 <svg> 不挂本组件的 scope，必须走 :deep() */
:deep(.bt-icon) {
  font-size: 16px;
}

.bt-table {
  min-height: 200px;
}

.bt-pagination {
  display: flex;
  justify-content: flex-end;
  padding-top: 12px;
}

/* ==========================================================================
   20261112-chenweihua：深色主题（<html class="dark">）适配。
   白底根因：页面根 .bt-page 自设 background-color: #fff，与框架透传到同一元素上的
   bg-layout（src/theme/vars.ts 里 layout = rgb(var(--layout-bg-color))，暗色为 28 28 30）
   权重相同、且本页 scoped 样式在其之后，于是 #fff 胜出：NDataTable 本体走 naive 自带暗色
   主题正常，表格以下到视口底部的整片区域却被页面根刷成纯白。
   做法：亮色字面量一律不动，只追加 html.dark 覆盖（浅色主题零视觉回归）。
   注意：scoped 下不能写 :global(html.dark)（会被编译成裸 html.dark 把样式挂到 <html> 上），
   直接写 html.dark .xxx 时 Vue 只把 data-v-xxx 附加到最后一段复合选择器。
   ========================================================================== */

/* 20261112-chenweihua：页面底色交回系统布局色，消除表格下方整片纯白 */
html.dark .bt-page {
  background-color: rgb(var(--layout-bg-color));
}

/* 20261112-chenweihua：状态提示标题 #1f2329 近黑，暗底上几乎不可见 */
html.dark .bt-state__title {
  color: var(--text-1);
}

/* 20261112-chenweihua：卡片描边/阴影为亮色专用（黑 6% 描边、黑 4% 阴影在暗底上看不出边界）；
   卡片底色由配置内联（field.backgroundColor || '#fff'）决定，样式层不覆盖，避免顶掉用户自定义色 */
html.dark .bt-dynamic__card {
  border-color: var(--line-color);
  box-shadow: var(--shadow-1);
}

/* 20261112-chenweihua：步骤条容器写死 #fafbfc（位置=左整列、样式 3 菜单样式），暗色下换成次级填充 */
html.dark .bt-layout.pos-left .bt-stepbar,
html.dark .bt-stepbar.style-3 {
  background-color: var(--fill-2);
}

/* 20261112-chenweihua：位置=左 + tab 样式原本就是透明底 + 右侧浅灰分隔线，暗色下只换线色 */
html.dark .bt-layout.pos-left .bt-stepbar.style-4 {
  background-color: transparent;
  border-right-color: var(--line-color);
}

/* 20261112-chenweihua：步骤默认文字 #4e5969 为亮色专用深灰 */
html.dark .bt-step {
  color: var(--text-2);
}

/* 20261112-chenweihua：必须补这一条，否则上面的通用暗色文字（html.dark .bt-step 多带一个 html 元素，
   权重高于亮色 .bt-step.is-active）会把菜单/tab 样式选中项的蓝字顶成灰色 */
html.dark .bt-step.is-active {
  color: #007aff;
}

/* 20261112-chenweihua：hover 底色 rgba(0,122,255,0.06) 在暗底上看不出反馈，改用主题 hover 色 */
html.dark .bt-step:hover {
  background-color: var(--hover-bg-color);
}

/* 20261112-chenweihua：未选中步骤圆点 #f2f3f5 比暗色页面更亮，会被误读成选中态 */
html.dark .bt-step__icon {
  color: var(--text-3);
  background-color: var(--fill-3);
}

/* 20261112-chenweihua：步骤间连接线 + 箭头头部 #e5e6eb 浅灰线在暗底上过亮 */
html.dark .bt-step__line {
  background-color: var(--fill-3);
}

html.dark .bt-step__line::after {
  border-top-color: var(--fill-3);
  border-right-color: var(--fill-3);
}

/* 20261112-chenweihua：默认步骤条（样式 1）文字 #1d2129/#c9cdd4 换暗色层级，选中项用最高亮度 */
html.dark .bt-stepbar.style-1 .bt-step {
  color: var(--text-1);
}

html.dark .bt-stepbar.style-1 .bt-step__label {
  color: var(--text-3);
}

html.dark .bt-stepbar.style-1 .bt-step.is-active .bt-step__label {
  color: var(--text-1);
}

/* 20261112-chenweihua：样式 1/2 的 hover 变蓝需保持在上面几条暗色文字规则之后（权重相同靠顺序胜出） */
html.dark .bt-stepbar.style-1 .bt-step:hover,
html.dark .bt-stepbar.style-2 .bt-step:hover {
  color: #007aff;
  background-color: transparent;
}

/* 20261112-chenweihua：迷你步骤条选中项 —— 文字 #1d2129 换亮，圆点外 #e8f3ff 浅蓝光环在暗底上过亮 */
html.dark .bt-stepbar.style-2 .bt-step.is-active .bt-step__label {
  color: var(--text-1);
}

html.dark .bt-stepbar.style-2 .bt-step.is-active .bt-step__icon {
  box-shadow: 0 0 0 3px rgb(10 132 255 / 28%);
}

/* 20261112-chenweihua：菜单/tab 样式的选中浅蓝底（黑 6%~10% 透明度）在暗底上看不出选中 */
html.dark .bt-stepbar.style-3 .bt-step.is-active {
  background-color: var(--active-bg-color);
}

html.dark .bt-layout.pos-left .bt-stepbar.style-4 .bt-step.is-active {
  background-color: var(--active-bg-color);
}

/* 20261112-chenweihua：tab 样式（位置=上）底部分隔线 #e5e6eb 为亮色浅灰 */
html.dark .bt-layout.pos-top .bt-stepbar.style-4 {
  border-bottom-color: var(--line-color);
}

/*
20261112-chenweihua：位置=上 + 默认步骤条「描边箭头分段」。
段内白底 #fff + 描边画在 data-URI SVG 里（stroke=%23ccd4e0），暗色下必须整体换一张
更暗描边的图（只改 border-color 无效，因为 border-color 是 transparent）；
段内文字 #4e5969 在换成暗色段底后必须同时提亮，否则深灰压深底不可读。
当前步骤的蓝色描边沿用（%23007aff 在暗底上对比足够）。
顺序说明：下面三条权重依次覆盖前一条（与亮色原逻辑一致），故保持 默认 → hover → 选中 的顺序。
*/
html.dark .bt-layout.pos-top .bt-stepbar.style-1 .bt-step {
  background-color: var(--surface-bg-color);
  color: var(--text-2);
  border-image-source: url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='100' height='32'><path d='M4 .5H86.5L98 13.2Q100 16 98 18.8L86.5 31.5H4Q.5 31.5 .5 28L12 16 .5 4Q.5 .5 4 .5Z' fill='none' stroke='%2354545a' stroke-width='1' stroke-linejoin='round'/></svg>");
}

/* 20261112-chenweihua：未选中段 hover 描边加深（原 %23b7bfcc 为亮色专用） */
html.dark .bt-layout.pos-top .bt-stepbar.style-1 .bt-step:not(.is-active):hover {
  border-image-source: url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='100' height='32'><path d='M4 .5H86.5L98 13.2Q100 16 98 18.8L86.5 31.5H4Q.5 31.5 .5 28L12 16 .5 4Q.5 .5 4 .5Z' fill='none' stroke='%236a6a70' stroke-width='1' stroke-linejoin='round'/></svg>");
}

/* 20261112-chenweihua：当前步骤保持主色蓝描边（必须写在上面默认段之后才能盖住灰描边） */
html.dark .bt-layout.pos-top .bt-stepbar.style-1 .bt-step.is-active {
  border-image-source: url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='100' height='32'><path d='M4 .5H86.5L98 13.2Q100 16 98 18.8L86.5 31.5H4Q.5 31.5 .5 28L12 16 .5 4Q.5 .5 4 .5Z' fill='none' stroke='%23007aff' stroke-width='1' stroke-linejoin='round'/></svg>");
}

/* 20261112-chenweihua：段内小圆点 #f2f3f5 浅灰底 + 深灰字（同上，暗色下换次级填充） */
html.dark .bt-layout.pos-top .bt-stepbar.style-1 .bt-step__icon {
  color: var(--text-2);
  background-color: var(--fill-3);
}

/* 20261112-chenweihua：段内步骤名 #4e5969 深灰，压在暗色段底上不可读 */
html.dark .bt-layout.pos-top .bt-stepbar.style-1 .bt-step__label {
  color: var(--text-2);
}

/* 20261112-chenweihua：当前步骤圆点 #e8f1ff 浅蓝底（亮色专用）换成暗色语义选中底，蓝字保留 */
html.dark .bt-layout.pos-top .bt-stepbar.style-1 .bt-step.is-active .bt-step__icon {
  color: #007aff;
  background-color: var(--active-bg-color);
}

/* 20261112-chenweihua：筛选浮层写死白底；亮色阴影（黑 12%）在暗底上几乎不可见，需加深 */
html.dark .bt-layout.pos-top .bt-filter-panel {
  background-color: var(--surface-bg-color);
  box-shadow: 0 6px 24px rgb(0 0 0 / 45%);
}

/* 20261112-chenweihua：漏斗按钮白底 + 黑 8% 描边，暗色下换成面板色与主题描边 */
html.dark .bt-toggle {
  background-color: var(--surface-bg-color);
  border-color: var(--line-color);
}

/* 20261112-chenweihua：必须补这一条，否则上面的通用暗色描边（多带一个 html 元素，权重高于
   亮色 .bt-toggle:hover）会让悬停时描边不变蓝，失去反馈 */
html.dark .bt-toggle:hover {
  border-color: rgba(0, 122, 255, 0.35);
}
</style>
