<script setup lang="ts">
/**
 * 慢接口 / 慢SQL 监控页
 * 20261117-chenweihua
 *
 * 设计要点：
 *   1. 列表默认就是"最慢的在最上面"——后端固定 total_ms 倒序，页面不需要再点一次排序；
 *   2. 每行直接给出总耗时 / SQL耗时 / 其余耗时 / SQL条数 / 最慢语句，几秒内判断慢在哪一层；
 *   3. 点开详情能看到后端推定的根因 + 逐条 SQL 明细（耗时、行数、Mapper、SQL 文本）；
 *   4. 导出走 POST + CSV，Excel 直接可开，字段与列表一致，便于贴给 DBA 或开发。
 */
import { computed, h, nextTick, onMounted, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NDescriptions,
  NDescriptionsItem,
  NDrawer,
  NDrawerContent,
  NForm,
  NFormItem,
  NGrid,
  NGridItem,
  NInput,
  NInputNumber,
  NSelect,
  NSpace,
  NSpin,
  NStatistic,
  NTag,
  useMessage
} from 'naive-ui';
import type { SlowLogQuery, SlowLogRecord, SlowLogSummary, SlowLogType } from '@/service/api/monitor/slow';
import { fetchSlowLogDetail, fetchSlowLogList, fetchSlowLogSummary } from '@/service/api/monitor/slow';
import { useAppStore } from '@/store/modules/app';
import { defaultTransform, useNaivePaginatedTable } from '@/hooks/common/table';
import { useDownload } from '@/hooks/business/download';

defineOptions({ name: 'MonitorSlowLog' });

const appStore = useAppStore();
const message = useMessage();
const { download } = useDownload();

const LOG_TYPE_OPTIONS = [
  { label: '全部类型', value: 'ALL' },
  { label: '接口整体', value: 'REQUEST' },
  { label: '单条SQL', value: 'SQL' },
  { label: '客户端超时', value: 'CLIENT_TIMEOUT' }
];

/**
 * 20261128-chenweihua：默认只看「接口整体」。
 * 实测库里 8817 条记录有 8516 条是浏览器超时上报（后端重启期间同一接口 30s 超时会刷几百条），
 * 默认展示全部时第一页几乎全是超时噪声，真正的慢接口被挤到后面，看不到。
 * 客户端超时仍然保留在「客户端超时」筛选项与汇总卡片里，随时可以切过去看。
 */
const DEFAULT_LOG_TYPE: 'REQUEST' = 'REQUEST';

/** 类型筛选（用 ALL 占位，避免把 null 塞给 NSelect 的选项值） */
const logType = ref<'ALL' | SlowLogType>(DEFAULT_LOG_TYPE);

/** 日期范围（毫秒时间戳数组） */
const dateRange = ref<[number, number] | null>(null);

function formatDateTime(timestamp: number) {
  const d = new Date(timestamp);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

const searchParams = ref<SlowLogQuery>({
  pageNum: 1,
  pageSize: 10,
  minMs: 1000,
  sqlCount: null,
  keyword: '',
  username: '',
  traceId: ''
});

/** 把日期范围与类型筛选并入查询参数（后端只认 yyyy-MM-dd HH:mm:ss 与 REQUEST/SQL） */
function buildQuery(): SlowLogQuery {
  const query: SlowLogQuery = { ...searchParams.value };
  query.logType = logType.value === 'ALL' ? null : logType.value;
  if (dateRange.value && dateRange.value.length === 2) {
    query.beginTime = formatDateTime(dateRange.value[0]);
    query.endTime = formatDateTime(dateRange.value[1]);
  } else {
    query.beginTime = null;
    query.endTime = null;
  }
  return query;
}

/** 耗时分级配色：越慢越红 */
function durationTagType(ms: number) {
  if (ms >= 5000) return 'error';
  if (ms >= 3000) return 'warning';
  return 'info';
}

function logTypeLabel(type?: SlowLogType) {
  if (type === 'CLIENT_TIMEOUT') return '客户端超时';
  if (type === 'SQL') return '单条SQL';
  return '接口';
}

function logTypeTagType(type?: SlowLogType) {
  if (type === 'CLIENT_TIMEOUT') return 'error';
  if (type === 'SQL') return 'warning';
  return 'default';
}

function detailAlertType(row: SlowLogRecord) {
  if (row.logType === 'CLIENT_TIMEOUT') return 'error';
  return row.statusCode && row.statusCode >= 500 ? 'error' : 'warning';
}

// 用全局命名空间 NaiveUI.TableColumn（singular）：useNaivePaginatedTable 的列参数就是
// TableColumn<ApiData>[]，写成 DataTableColumns（readonly）会报 TS2322；
// naive-ui 顶层也不导出 TableColumn 类型，只能走 NaiveUI 命名空间。
const columns: NaiveUI.TableColumn<SlowLogRecord>[] = [
  {
    title: '时间',
    key: 'createTime',
    width: 165,
    align: 'center',
    render: (row: SlowLogRecord) => (row.createTime ?? '').replace('T', ' ') || '-'
  },
  {
    title: '类型',
    key: 'logType',
    width: 90,
    align: 'center',
    render: (row: SlowLogRecord) =>
      h(NTag, { size: 'small', type: logTypeTagType(row.logType), bordered: false }, () => logTypeLabel(row.logType))
  },
  {
    title: '接口 / 方法',
    key: 'uri',
    minWidth: 260,
    render: (row: SlowLogRecord) =>
      h('div', { class: 'flex flex-col' }, [
        h('span', { class: 'text-13px font-medium' }, row.uri ?? '-'),
        h(
          'span',
          { class: 'text-11px opacity-60' },
          `${row.httpMethod ?? ''} ${row.statusCode ?? ''} ${row.handler ?? ''}`
        )
      ])
  },
  {
    title: '总耗时',
    key: 'totalMs',
    width: 110,
    align: 'right',
    render: (row: SlowLogRecord) =>
      h(NTag, { type: durationTagType(row.totalMs ?? 0), size: 'small' }, () => `${row.totalMs ?? 0} ms`)
  },
  {
    title: 'SQL耗时 / 占比',
    key: 'sqlMs',
    width: 140,
    align: 'right',
    render: (row: SlowLogRecord) => {
      const total = row.totalMs || 0;
      const sqlMs = row.sqlMs || 0;
      const ratio = total > 0 ? Math.round((sqlMs / total) * 100) : 0;
      return `${sqlMs} ms / ${ratio}%`;
    }
  },
  {
    title: 'SQL条数',
    key: 'sqlCount',
    width: 90,
    align: 'right',
    render: (row: SlowLogRecord) => `${row.sqlCount ?? 0}`
  },
  {
    title: '最慢语句',
    key: 'slowestMapper',
    minWidth: 220,
    render: (row: SlowLogRecord) =>
      h('div', { class: 'flex flex-col' }, [
        h('span', { class: 'text-12px' }, `${row.slowestSqlMs ?? 0} ms`),
        h('span', { class: 'text-11px opacity-60' }, row.slowestMapper ?? '-')
      ])
  },
  {
    title: '根因（后端推定）',
    key: 'rootCause',
    minWidth: 340,
    ellipsis: { tooltip: true },
    render: (row: SlowLogRecord) => row.rootCause ?? '-'
  },
  {
    title: '用户',
    key: 'username',
    width: 110,
    align: 'center',
    render: (row: SlowLogRecord) => row.username ?? '-'
  },
  {
    title: '操作',
    key: 'operate',
    width: 90,
    align: 'center',
    fixed: 'right',
    render: (row: SlowLogRecord) =>
      h(NButton, { size: 'tiny', type: 'primary', ghost: true, onClick: () => openDetail(row) }, () => '详情')
  }
];

const { data, getData, getDataByPage, loading, mobilePagination, scrollX } = useNaivePaginatedTable({
  api: () => fetchSlowLogList(buildQuery()),
  transform: response => defaultTransform(response),
  onPaginationParamsChange: params => {
    searchParams.value.pageNum = params.page;
    searchParams.value.pageSize = params.pageSize;
  },
  columns: () => columns
});

/** 汇总卡片 */
const summary = ref<SlowLogSummary>({
  total: 0,
  maxMs: 0,
  requestCount: 0,
  sqlCount: 0,
  noSqlRequestCount: 0,
  clientTimeoutCount: 0
});
const summaryLoading = ref(false);

async function loadSummary() {
  summaryLoading.value = true;
  const { data: res, error } = await fetchSlowLogSummary();
  summaryLoading.value = false;
  if (error || !res) return;

  // 后端 Long 以字符串序列化（避免 JS 精度丢失），汇总卡片与筛选条件都按数字使用
  const toNumber = (value: unknown) => {
    const num = Number(value);
    return Number.isFinite(num) ? num : 0;
  };

  summary.value = {
    total: toNumber(res.total),
    maxMs: toNumber(res.maxMs),
    requestCount: toNumber(res.requestCount),
    sqlCount: toNumber(res.sqlCount),
    noSqlRequestCount: toNumber(res.noSqlRequestCount),
    clientTimeoutCount: toNumber(res.clientTimeoutCount)
  };
}

/** 汇总卡片下钻：把卡片口径翻译成列表筛选条件，而不是另起一套弹窗数据 */
type SummaryKey = 'total' | 'max' | 'request' | 'sql' | 'noSql' | 'clientTimeout';
const summaryActive = ref<SummaryKey | null>(null);

function clearQueryFilters() {
  const pageSize = searchParams.value.pageSize || 10;
  dateRange.value = null;
  logType.value = DEFAULT_LOG_TYPE;
  searchParams.value = {
    pageNum: 1,
    pageSize,
    minMs: null,
    sqlCount: null,
    keyword: '',
    username: '',
    traceId: ''
  };
}

function drillSummary(key: SummaryKey) {
  clearQueryFilters();
  summaryActive.value = key;

  if (key === 'total') {
    // 「慢记录总数」是全部类型（含客户端超时），显式覆盖默认的「接口整体」
    logType.value = 'ALL';
  } else if (key === 'max') {
    // 列表固定按总耗时倒序，取 maxMs 作为下限即可让最慢记录排在最上面
    searchParams.value.minMs = summary.value.maxMs;
  } else if (key === 'request') {
    logType.value = 'REQUEST';
  } else if (key === 'sql') {
    logType.value = 'SQL';
  } else if (key === 'noSql') {
    logType.value = 'REQUEST';
    searchParams.value.sqlCount = 0;
  } else if (key === 'clientTimeout') {
    logType.value = 'CLIENT_TIMEOUT';
  }

  getDataByPage();
  nextTick(() => document.getElementById('slow-log-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
}

/** 详情抽屉 */
const detailVisible = ref(false);
const detailLoading = ref(false);
const detail = ref<SlowLogRecord | null>(null);

async function openDetail(row: SlowLogRecord) {
  if (!row.id) return;
  detailVisible.value = true;
  detailLoading.value = true;
  detail.value = row;
  const { data: res, error } = await fetchSlowLogDetail(row.id);
  detailLoading.value = false;
  if (error) {
    message.error('加载详情失败');
    return;
  }
  detail.value = res;
}

const detailDrawerWidth = computed(() => (appStore.isMobile ? '100%' : 780));

function handleSearch() {
  summaryActive.value = null;
  // sqlCount 只由“零SQL慢接口”卡片下钻时写入，用户手动查询时清掉，避免隐藏条件残留
  searchParams.value.sqlCount = null;
  getDataByPage();
  loadSummary();
}

function handleReset() {
  summaryActive.value = null;
  clearQueryFilters();
  searchParams.value.minMs = 1000;
  getDataByPage();
  loadSummary();
}

/** 导出：POST 表单参数，文件名优先取后端 Download-Filename 头，这里给个兜底名 */
function handleExport() {
  const params: Record<string, any> = { ...buildQuery() };
  delete params.pageNum;
  delete params.pageSize;
  download('/monitor/slow/export', params, `慢请求日志_${Date.now()}.csv`);
}

onMounted(() => {
  getData();
  loadSummary();
});
</script>

<template>
  <div class="flex-col-stretch gap-16px overflow-hidden">
    <!-- 汇总卡片：先给结论，再给明细 -->
    <NCard :bordered="false" size="small">
      <NSpin :show="summaryLoading">
        <NGrid :cols="appStore.isMobile ? 2 : 6" :x-gap="12">
          <NGridItem>
            <div
              class="summary-card"
              :class="{ 'is-active': summaryActive === 'total' }"
              title="点击查看全部慢记录"
              @click="drillSummary('total')"
            >
              <NStatistic label="慢记录总数" :value="summary.total" />
            </div>
          </NGridItem>
          <NGridItem>
            <div
              class="summary-card"
              :class="{ 'is-active': summaryActive === 'max' }"
              title="点击查看最慢记录"
              @click="drillSummary('max')"
            >
              <NStatistic label="最慢耗时(ms)" :value="summary.maxMs" />
            </div>
          </NGridItem>
          <NGridItem>
            <div
              class="summary-card"
              :class="{ 'is-active': summaryActive === 'request' }"
              title="点击只看接口记录"
              @click="drillSummary('request')"
            >
              <NStatistic label="慢接口次数" :value="summary.requestCount" />
            </div>
          </NGridItem>
          <NGridItem>
            <div
              class="summary-card"
              :class="{ 'is-active': summaryActive === 'sql' }"
              title="点击只看无接口的慢 SQL"
              @click="drillSummary('sql')"
            >
              <NStatistic label="慢SQL次数(无接口)" :value="summary.sqlCount" />
            </div>
          </NGridItem>
          <NGridItem>
            <div
              class="summary-card"
              :class="{ 'is-active': summaryActive === 'noSql' }"
              title="点击只看零 SQL 的慢接口"
              @click="drillSummary('noSql')"
            >
              <NStatistic label="零SQL慢接口" :value="summary.noSqlRequestCount" />
            </div>
          </NGridItem>
          <NGridItem>
            <div
              class="summary-card"
              :class="{ 'is-active': summaryActive === 'clientTimeout' }"
              title="点击只看浏览器超时上报"
              @click="drillSummary('clientTimeout')"
            >
              <NStatistic label="客户端超时" :value="summary.clientTimeoutCount" />
            </div>
          </NGridItem>
        </NGrid>
      </NSpin>
    </NCard>

    <!-- 搜索区 -->
    <NCard :bordered="false" size="small">
      <NForm :model="searchParams" :show-feedback="false" inline label-placement="left" class="flex flex-wrap gap-y-3">
        <NFormItem label="类型">
          <NSelect v-model:value="logType" :options="LOG_TYPE_OPTIONS" class="w-130px" placeholder="全部类型" />
        </NFormItem>
        <NFormItem label="最小耗时(ms)">
          <NInputNumber v-model:value="searchParams.minMs" :min="0" :step="500" class="w-130px" />
        </NFormItem>
        <NFormItem label="接口/方法">
          <NInput
            v-model:value="searchParams.keyword"
            placeholder="URI 或 Mapper 关键字"
            clearable
            class="w-200px"
            @keyup.enter="handleSearch"
          />
        </NFormItem>
        <NFormItem label="用户">
          <NInput v-model:value="searchParams.username" placeholder="账号/姓名" clearable class="w-140px" />
        </NFormItem>
        <NFormItem label="traceId">
          <NInput v-model:value="searchParams.traceId" placeholder="精确匹配" clearable class="w-180px" />
        </NFormItem>
        <NFormItem label="时间范围">
          <NDatePicker
            v-model:value="dateRange"
            type="datetimerange"
            clearable
            class="w-360px"
            start-placeholder="开始时间"
            end-placeholder="结束时间"
          />
        </NFormItem>
        <NFormItem>
          <NSpace>
            <NButton type="primary" @click="handleSearch">
              <Icon class="mr-4px" icon="material-symbols:search" />
              查询
            </NButton>
            <NButton @click="handleReset">
              <Icon class="mr-4px" icon="material-symbols:refresh" />
              重置
            </NButton>
          </NSpace>
        </NFormItem>
      </NForm>
    </NCard>

    <!-- 列表：默认按总耗时倒序（服务端排序） -->
    <NCard id="slow-log-list" :bordered="false" size="small" class="flex-1-hidden">
      <template #header>
        <div class="flex items-center gap-8px">
          <span class="font-medium">慢请求列表</span>
          <span class="text-12px opacity-60">按总耗时倒序，最慢的在最上面</span>
        </div>
      </template>
      <template #header-extra>
        <NSpace>
          <NButton size="small" :loading="loading" @click="getData">
            <Icon class="mr-4px" icon="material-symbols:refresh" />
            刷新
          </NButton>
          <NButton size="small" type="primary" @click="handleExport">
            <Icon class="mr-4px" icon="material-symbols:download" />
            导出 CSV
          </NButton>
        </NSpace>
      </template>

      <NDataTable
        :columns="columns"
        :data="data"
        :flex-height="!appStore.isMobile"
        :loading="loading"
        :pagination="mobilePagination"
        :remote="true"
        :row-key="(row: SlowLogRecord) => row.id ?? row.traceId ?? ''"
        :scroll-x="scrollX"
        class="sm:h-full"
      />
    </NCard>

    <!-- 详情抽屉：根因 + 三段耗时 + SQL 明细 -->
    <NDrawer v-model:show="detailVisible" :width="detailDrawerWidth" display-directive="if">
      <NDrawerContent title="慢请求详情" closable>
        <NSpin :show="detailLoading">
          <div v-if="detail" class="flex flex-col gap-16px">
            <NAlert
              v-if="detail.rootCause"
              :type="detailAlertType(detail)"
              :title="detail.rootCause"
              :bordered="false"
            />

            <NDescriptions :column="2" label-placement="left" bordered size="small">
              <NDescriptionsItem label="接口">{{ detail.uri }}</NDescriptionsItem>
              <NDescriptionsItem label="命中方法">{{ detail.handler || '-' }}</NDescriptionsItem>
              <NDescriptionsItem label="耗时构成">
                <template v-if="detail.logType === 'CLIENT_TIMEOUT'">
                  浏览器等待 {{ detail.totalMs }} ms（没有收到任何响应）
                </template>
                <template v-else>
                  总 {{ detail.totalMs }} ms / SQL {{ detail.sqlMs }} ms / 其余 {{ detail.otherMs }} ms
                </template>
              </NDescriptionsItem>
              <NDescriptionsItem v-if="detail.logType !== 'CLIENT_TIMEOUT'" label="SQL 条数">
                {{ detail.sqlCount }}
              </NDescriptionsItem>
              <NDescriptionsItem v-if="detail.logType === 'CLIENT_TIMEOUT'" label="页面路径">
                {{ detail.slowestMapper || '-' }}
              </NDescriptionsItem>
              <NDescriptionsItem v-if="detail.logType === 'CLIENT_TIMEOUT'" label="浏览器分段">
                {{ detail.slowestSql || '-' }}
              </NDescriptionsItem>
              <NDescriptionsItem v-if="detail.logType !== 'CLIENT_TIMEOUT'" label="最慢语句耗时">
                {{ detail.slowestSqlMs }} ms
              </NDescriptionsItem>
              <NDescriptionsItem v-if="detail.logType !== 'CLIENT_TIMEOUT'" label="最慢 Mapper">
                {{ detail.slowestMapper || '-' }}
              </NDescriptionsItem>
              <NDescriptionsItem label="用户">{{ detail.username || '-' }}</NDescriptionsItem>
              <NDescriptionsItem label="IP / 状态码">
                {{ detail.clientIp || '-' }} / {{ detail.statusCode || '-' }}
              </NDescriptionsItem>
              <NDescriptionsItem label="traceId" :span="2">{{ detail.traceId || '-' }}</NDescriptionsItem>
              <NDescriptionsItem label="发生时间" :span="2">
                {{ (detail.createTime || '').replace('T', ' ') }}
              </NDescriptionsItem>
            </NDescriptions>

            <div v-if="detail.logType === 'CLIENT_TIMEOUT'" class="flex flex-col gap-8px">
              <div class="font-medium">浏览器侧证据（发生时刻 / 页面 / 设备 / 分段）</div>
              <pre class="whitespace-pre-wrap break-all rounded-6px bg-gray-50 p-8px text-12px opacity-80">{{
                detail.sqlDetail || '-'
              }}</pre>
            </div>

            <div v-else class="flex flex-col gap-8px">
              <div class="font-medium">SQL 明细（按耗时倒序）</div>
              <div v-if="!detail.details || detail.details.length === 0" class="text-13px opacity-60">
                该请求没有超过阈值（默认 500ms）的 SQL；若总耗时仍然很高，说明慢在业务计算、远程调用、锁等待或序列化。
              </div>
              <div
                v-for="(item, index) in detail.details"
                :key="index"
                class="flex flex-col gap-4px rounded-6px bg-gray-50 p-8px text-12px dark:bg-gray-800"
              >
                <div class="flex items-center gap-8px">
                  <NTag :type="item.failed ? 'error' : 'warning'" size="small">{{ item.durationMs }} ms</NTag>
                  <span class="opacity-70">行数 {{ item.rows }}</span>
                  <span class="opacity-70">{{ item.mapper }}</span>
                  <NTag v-if="item.failed" type="error" size="small">执行失败</NTag>
                </div>
                <code class="whitespace-pre-wrap break-all text-11px opacity-80">{{ item.sql }}</code>
              </div>

              <div v-if="detail.slowestSql" class="flex flex-col gap-4px">
                <div class="text-13px font-medium opacity-80">最慢语句原文</div>
                <code
                  class="whitespace-pre-wrap break-all rounded-6px bg-gray-50 p-8px text-11px opacity-80 dark:bg-gray-800"
                >
                  {{ detail.slowestSql }}
                </code>
              </div>
            </div>
          </div>
        </NSpin>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped>
.summary-card {
  padding: 8px 12px;
  border-radius: 8px;
  cursor: pointer;
  transition:
    background-color 0.2s ease,
    box-shadow 0.2s ease;
}

.summary-card:hover {
  background-color: rgba(128, 128, 128, 0.08);
}

.summary-card.is-active {
  background-color: rgba(128, 128, 128, 0.12);
  box-shadow: inset 0 0 0 1px rgba(128, 128, 128, 0.25);
}
</style>
