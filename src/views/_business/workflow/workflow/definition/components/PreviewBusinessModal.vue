<script setup lang="ts">
/**
 * 应用配置「预览业务表格」弹窗
 *
 * 2026-11-09 chenweihua：
 * 在「应用配置」弹窗标题右侧点「预览业务表格」打开，按当前配置（未保存也生效）渲染
 * 该流程的标准业务表格：
 * 1. 搜索项 = 标题 / 新建人 / 新建时间段 / 分类 / 步骤 + 表单字段里「设为搜索」打开的字段；
 * 2. 表格列 = 固定流程属性 + 表单字段（开关打开），列名优先自定义列名，否则字段默认名；
 * 3. 表单字段开了「计算列」的，表格底部按求和/均值做合计；
 * 4. 表单字段开了「动态数据」的，表格上方按统计方式（求和/均值/次数）展示卡片；
 * 5. 右上角「新建」复用流程原来的发起逻辑（fetchStartProcess + 打开办理详情）。
 *
 * 交互对齐 /oa/contract/list：筛选条默认收起，收起只是移出渲染树不清值，
 * 收起态仍有条件生效时在展开按钮上画主色提示点（见 docs/20261108-可折叠筛选条实现指南.md）。
 * 数据由后端在数据库侧完成分页/合计/统计，前端只渲染当前页。
 */
import { computed, h, ref, watch } from 'vue';
import {
  NButton,
  NDataTable,
  NDatePicker,
  NIcon,
  NInput,
  NModal,
  NPagination,
  NSelect,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { AddOutline } from '@vicons/ionicons5';
import { fetchStartProcess } from '@/service/api/workflow';
import {
  type AppBusinessColumn,
  type AppBusinessFilterOptions,
  type AppBusinessPageQuery,
  type AppBusinessPageResult,
  type AppBusinessRow,
  fetchAppBusinessFilters,
  fetchAppBusinessPage
} from '@/service/api/workflow/model';
import SvgIcon from '@/components/custom/svg-icon.vue';

const props = defineProps<{
  /** 弹窗显隐 */
  visible: boolean;
  /** 流程定义 ID（fe_wf_model 主键） */
  definitionId: string | number;
  /** 应用配置（flowkbSet），包含 columnConfig */
  config: Record<string, any>;
}>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
}>();

const message = useMessage();

/** 整屏弹窗，与「应用配置」保持一致 */
const modalStyle = {
  width: '100vw',
  maxWidth: '100vw',
  height: '100vh',
  borderRadius: 0
};

// ==================== 配置解析 ====================

/** 字段清单配置 */
const columnConfig = computed<Record<string, any>>(() => props.config?.columnConfig || {});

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

/**
 * 固定列定义：key 与应用配置固定项一致，dataKey 对应后端返回字段
 */
const FIXED_COLUMNS: Array<{ key: string; dataKey: string; title: string; width: number }> = [
  { key: 'startime', dataKey: 'startTime', title: '新建时间', width: 165 },
  { key: 'title', dataKey: 'title', title: '流程标题', width: 220 },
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
  return columns;
});

/** 表格总宽度（用于横向滚动） */
const totalWidth = computed(() => {
  const fixedWidth = visibleFixedColumns.value.reduce((sum, column) => sum + column.width, 0);
  return fixedWidth + visibleFields.value.length * 150;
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

/** 收起态是否仍有条件生效（提示点） */
const filtersActive = computed(
  () =>
    Boolean(starter.value) ||
    dateRange.value !== null ||
    Boolean(businessType.value) ||
    Boolean(currentStepName.value) ||
    Object.values(fieldFilters.value).some(value => Boolean(String(value ?? '').trim()))
);

/** 下拉选项 */
const starterOptions = computed(() =>
  (filterOptions.value?.starters || []).map(item => ({ label: item.label, value: item.value }))
);
const businessTypeOptions = computed(() =>
  (filterOptions.value?.businessTypes || []).map(value => ({ label: value, value }))
);
const stepNameOptions = computed(() => (filterOptions.value?.stepNames || []).map(value => ({ label: value, value })));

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
    columns: buildColumns()
  };
}

/** 加载分页数据 */
async function loadPage() {
  if (!configured.value) {
    rows.value = [];
    total.value = 0;
    computedTotals.value = {};
    dynamicValues.value = {};
    return;
  }
  loading.value = true;
  try {
    const data = unwrap<AppBusinessPageResult>(await fetchAppBusinessPage(props.definitionId, buildQuery()));
    if (!data) return;
    rows.value = Array.isArray(data.rows) ? data.rows : [];
    total.value = Number(data.total) || 0;
    computedTotals.value = data.computedTotals || {};
    dynamicValues.value = data.dynamicValues || {};
  } finally {
    loading.value = false;
  }
}

/** 加载筛选下拉（新建人/分类/步骤 + 流程定义 key） */
async function loadFilters() {
  try {
    const data = unwrap<AppBusinessFilterOptions>(await fetchAppBusinessFilters(props.definitionId));
    if (data) filterOptions.value = data;
  } catch {
    // 下拉失败不影响表格主体，保持为空即可
  }
}

/** 搜索：回到第一页 */
function handleSearch() {
  page.value = 1;
  loadPage();
}

/** 重置：清空全部条件后重新查询 */
function handleReset() {
  keyword.value = '';
  starter.value = null;
  dateRange.value = null;
  businessType.value = null;
  currentStepName.value = null;
  fieldFilters.value = {};
  page.value = 1;
  loadPage();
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

/** 表单字段搜索输入 */
function setFieldFilter(fieldId: string, value: string) {
  fieldFilters.value = { ...fieldFilters.value, [fieldId]: value };
}

/**
 * 筛选控件变更：NSelect / NDatePicker 的值类型比业务字段宽，
 * 统一在这里收口成 string | [number, number] | null，避免模板里做类型断言。
 */
function handleStarterChange(value: string | number | null) {
  starter.value = value === null || value === undefined ? null : String(value);
}

function handleBusinessTypeChange(value: string | number | null) {
  businessType.value = value === null || value === undefined ? null : String(value);
}

function handleStepNameChange(value: string | number | null) {
  currentStepName.value = value === null || value === undefined ? null : String(value);
}

function handleDateRangeChange(value: [number, number] | null) {
  dateRange.value = value;
}

/**
 * 计算列合计行：首列显示「合计」，计算列显示后端返回的合计值。
 * 只在存在计算列时启用（无计算列时不显示空合计行）。
 */
function summaryRow() {
  const row: Record<string, any> = {};
  const firstColumn = tableColumns.value[0];
  if (firstColumn?.key) {
    row[String(firstColumn.key)] = '合计';
  }
  computedFields.value.forEach(field => {
    row[String(field.fieldId)] = formatStat(computedTotals.value[field.fieldId], field.computeType);
  });
  return row;
}

// ==================== 新建（复用流程原发起逻辑） ====================

const creating = ref(false);

/**
 * 新建业务：与发起流程完全一致 —— fetchStartProcess 拿实例 ID，
 * 再新标签打开办理详情页（参数格式对齐 hall-config/preview 的 applyNow）。
 */
async function handleCreate() {
  if (creating.value) return;
  const procKey = filterOptions.value?.procKey;
  if (!procKey) {
    message.error('未获取到流程定义标识，请关闭弹窗重试');
    return;
  }
  creating.value = true;
  try {
    const res = await fetchStartProcess({
      procId: props.definitionId,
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
    const procId = data.procId || props.definitionId;
    message.success('流程已发起');
    window.open(
      `/workflow/form-detail/${encodeURIComponent(instanceId)}/${encodeURIComponent(String(procId))}` +
        `?instanceId=${encodeURIComponent(instanceId)}` +
        `&procId=${encodeURIComponent(String(procId))}` +
        `&stepId=&taskId=&view=true`,
      '_blank'
    );
  } catch {
    message.error('流程发起失败，请重试');
  } finally {
    creating.value = false;
  }
}

// ==================== 打开/关闭 ====================

/**
 * 每次打开都重置查询状态并重新拉数据，避免看到上一条流程的内容。
 * 筛选下拉与分页数据互不依赖，并行请求。
 */
watch(
  () => props.visible,
  visible => {
    if (!visible) return;
    page.value = 1;
    pageSize.value = 10;
    keyword.value = '';
    starter.value = null;
    dateRange.value = null;
    businessType.value = null;
    currentStepName.value = null;
    fieldFilters.value = {};
    filtersOpen.value = false;
    rows.value = [];
    total.value = 0;
    computedTotals.value = {};
    dynamicValues.value = {};
    filterOptions.value = null;
    loadFilters();
    loadPage();
  },
  { immediate: true }
);
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="业务表格预览"
    :style="modalStyle"
    :mask-closable="false"
    display-directive="if"
    @update:show="value => emit('update:visible', value)"
  >
    <div class="pb-body">
      <!-- 动态数据卡片：只有开了「动态数据」的字段才展示 -->
      <div v-if="dynamicFields.length > 0" class="pb-dynamic">
        <div
          v-for="field in dynamicFields"
          :key="field.fieldId"
          class="pb-dynamic__card"
          :style="{ backgroundColor: field.backgroundColor || '#fff' }"
        >
          <img
            v-if="field.icon"
            class="pb-dynamic__icon"
            :src="normalizeFileHref(field.icon)"
            :alt="fieldTitle(field)"
          />
          <div class="pb-dynamic__info">
            <div class="pb-dynamic__value">{{ formatStat(dynamicValues[field.fieldId], field.statType) }}</div>
            <div class="pb-dynamic__label">{{ String(field.dynamicName || '').trim() || fieldTitle(field) }}</div>
          </div>
        </div>
      </div>

      <!-- 工具栏：左侧折叠筛选条，右侧新建 -->
      <div class="pb-toolbar">
        <div class="pb-toolbar__left">
          <NInput
            :value="keyword"
            class="pb-filter-input"
            placeholder="请输入流程标题"
            clearable
            @update:value="value => (keyword = value)"
            @keyup.enter="handleSearch"
          >
            <template #prefix>
              <SvgIcon icon="mdi:magnify" class="pb-icon" />
            </template>
          </NInput>

          <!-- 展开/收起：收起只是移出渲染树，条件仍然生效 -->
          <button
            type="button"
            class="pb-toggle"
            :class="{ 'is-open': filtersOpen, 'is-active': !filtersOpen && filtersActive }"
            :aria-expanded="filtersOpen"
            :aria-label="filtersOpen ? '收起筛选' : '展开筛选'"
            :title="filtersOpen ? '收起筛选' : '展开筛选'"
            @click="filtersOpen = !filtersOpen"
          >
            <SvgIcon icon="mdi:filter-variant" class="pb-icon" />
            <SvgIcon icon="mdi:chevron-down" class="pb-icon pb-toggle__arrow" />
          </button>

          <template v-if="filtersOpen">
            <NSelect
              :value="starter"
              class="pb-filter-select"
              :options="starterOptions"
              placeholder="新建人"
              clearable
              @update:value="handleStarterChange"
            />
            <NDatePicker
              :value="dateRange"
              class="pb-filter-date"
              type="daterange"
              clearable
              @update:value="handleDateRangeChange"
            />
            <NSelect
              :value="businessType"
              class="pb-filter-select"
              :options="businessTypeOptions"
              placeholder="业务分类"
              clearable
              @update:value="handleBusinessTypeChange"
            />
            <NSelect
              :value="currentStepName"
              class="pb-filter-select"
              :options="stepNameOptions"
              placeholder="业务步骤"
              clearable
              @update:value="handleStepNameChange"
            />
            <!-- 表单字段搜索项：只渲染“设为搜索”打开的字段 -->
            <NInput
              v-for="field in searchFields"
              :key="field.fieldId"
              :value="fieldFilters[field.fieldId] || ''"
              class="pb-filter-input"
              :placeholder="`请输入${fieldTitle(field)}`"
              clearable
              @update:value="value => setFieldFilter(field.fieldId, value)"
              @keyup.enter="handleSearch"
            />
            <NButton @click="handleReset">重置</NButton>
          </template>

          <NButton type="primary" @click="handleSearch">搜索</NButton>
        </div>

        <div class="pb-toolbar__right">
          <NButton type="primary" :loading="creating" @click="handleCreate">
            <template #icon>
              <NIcon :component="AddOutline" aria-hidden="true" />
            </template>
            新建
          </NButton>
        </div>
      </div>

      <!-- 未选择步骤/表单时没有数据源 -->
      <div v-if="!configured" class="pb-empty">请先在应用配置中选择「步骤」和「表单」，再预览业务表格</div>

      <template v-else>
        <div class="pb-table">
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

        <div v-if="total > 0" class="pb-pagination">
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
  </NModal>
</template>

<style scoped>
/* 内容区高度扣掉弹窗标题栏，超出内部滚动 */
.pb-body {
  height: calc(100vh - 110px);
  overflow: auto;
  padding: 0 4px 8px;
  box-sizing: border-box;
}

/* 动态数据卡片 */
.pb-dynamic {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
  gap: 12px;
  margin-bottom: 16px;
}

.pb-dynamic__card {
  display: flex;
  gap: 12px;
  align-items: center;
  min-width: 0;
  padding: 14px 16px;
  border: 1px solid rgba(0, 0, 0, 0.06);
  border-radius: 10px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}

.pb-dynamic__icon {
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  object-fit: cover;
  border-radius: 8px;
}

.pb-dynamic__info {
  min-width: 0;
}

.pb-dynamic__value {
  font-size: 22px;
  font-weight: 600;
  line-height: 1.2;
  color: #1f2329;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.pb-dynamic__label {
  margin-top: 4px;
  font-size: 13px;
  color: #666;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 工具栏：筛选条与「新建」同一行 */
.pb-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  padding: 0 0 12px;
}

.pb-toolbar__left {
  display: flex;
  flex: 1 1 auto;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  min-width: 0;
}

.pb-toolbar__right {
  display: flex;
  flex-shrink: 0;
  gap: 8px;
  align-items: center;
}

.pb-filter-input {
  width: 160px;
}

.pb-filter-select {
  width: 130px;
}

.pb-filter-date {
  width: 230px;
}

/* 展开/收起按钮：与同排控件同高同圆角 */
.pb-toggle {
  display: flex;
  flex-shrink: 0;
  gap: 2px;
  align-items: center;
  height: 34px;
  padding: 0 8px;
  color: inherit;
  cursor: pointer;
  background-color: #fff;
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 6px;
  box-sizing: border-box;
}

.pb-toggle:hover {
  color: #007aff;
  border-color: rgba(0, 122, 255, 0.35);
}

.pb-toggle.is-open {
  color: #007aff;
}

.pb-toggle.is-active::after {
  width: 5px;
  height: 5px;
  content: '';
  background-color: #007aff;
  border-radius: 50%;
}

.pb-toggle :deep(.pb-toggle__arrow) {
  transition: transform 0.15s ease;
}

.pb-toggle.is-open :deep(.pb-toggle__arrow) {
  transform: rotate(180deg);
}

/* SvgIcon 的根 <svg> 不挂本组件的 scope，必须走 :deep() */
:deep(.pb-icon) {
  font-size: 16px;
}

.pb-empty {
  padding: 60px 0;
  font-size: 14px;
  color: #999;
  text-align: center;
}

.pb-table {
  min-height: 200px;
}

.pb-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}
</style>
