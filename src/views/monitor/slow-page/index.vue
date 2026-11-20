<script setup lang="ts">
/**
 * 慢页面监控（页面级耗时）
 * 20261118-chenweihua
 *
 * 与「慢接口监控」的分工：
 *   慢接口 = 单条请求超过 1000ms 才落库，回答「哪个接口慢」；
 *   慢页面 = 一次页面访问总耗时超过 2000ms 才落库，回答「用户等的那几秒到底花在哪」。
 *
 * 列表默认按页面总耗时倒序（服务端排序），打开就是最慢的页面；
 * 详情把时间拆成 排队 / 等待首字节 / 下载 三段，并列出本次访问里最慢的接口，
 * 因此「后端不慢但前端卡」这类问题能在本页定位到具体是哪一段。
 */
import { computed, h, onMounted, ref } from 'vue';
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
  NSpace,
  NSpin,
  NStatistic,
  NTag
} from 'naive-ui';
import type { PageMetricQuery, PageMetricRecord, PageMetricSummary } from '@/service/api/monitor/page';
import { fetchPageMetricList, fetchPageMetricSummary } from '@/service/api/monitor/page';
import { useAppStore } from '@/store/modules/app';
import { defaultTransform, useNaivePaginatedTable } from '@/hooks/common/table';
import { useDownload } from '@/hooks/business/download';

defineOptions({ name: 'MonitorSlowPage' });

const appStore = useAppStore();
const { download: downloadFile } = useDownload();

const dateRange = ref<[number, number] | null>(null);

function formatDateTime(timestamp: number) {
  const d = new Date(timestamp);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

const searchParams = ref<PageMetricQuery>({
  pageNum: 1,
  pageSize: 10,
  minMs: 2000,
  keyword: '',
  username: ''
});

function buildQuery(): PageMetricQuery {
  const query: PageMetricQuery = { ...searchParams.value };
  if (dateRange.value && dateRange.value.length === 2) {
    query.beginTime = formatDateTime(dateRange.value[0]);
    query.endTime = formatDateTime(dateRange.value[1]);
  } else {
    query.beginTime = null;
    query.endTime = null;
  }
  return query;
}

/** 耗时分级：页面级门槛更高，5s / 10s 两档 */
function durationTagType(ms: number) {
  if (ms >= 10000) return 'error';
  if (ms >= 5000) return 'warning';
  return 'info';
}

/** 占比：排队占页面总时长 ≥40% 时高亮——这是「后端不慢、前端卡」的典型指纹 */
function queueRatioTag(row: PageMetricRecord) {
  const total = row.totalMs || 0;
  const ratio = total > 0 ? Math.round(((row.queueMs || 0) / total) * 100) : 0;
  return { ratio, heavy: ratio >= 40 };
}

// 用全局命名空间 NaiveUI.TableColumn（singular）：useNaivePaginatedTable 的列参数是
// TableColumn<ApiData>[]，写 DataTableColumns（readonly）会报 TS2322。
const columns: NaiveUI.TableColumn<PageMetricRecord>[] = [
  {
    title: '时间',
    key: 'createTime',
    width: 165,
    align: 'center',
    render: (row: PageMetricRecord) => (row.createTime ?? '').replace('T', ' ') || '-'
  },
  {
    title: '页面',
    key: 'pagePath',
    minWidth: 240,
    render: (row: PageMetricRecord) =>
      h('div', { class: 'flex flex-col' }, [
        h('span', { class: 'text-13px font-medium' }, row.pageTitle || row.pagePath || '-'),
        h('span', { class: 'text-11px opacity-60' }, row.pagePath || '-')
      ])
  },
  {
    title: '页面总耗时',
    key: 'totalMs',
    width: 120,
    align: 'right',
    render: (row: PageMetricRecord) =>
      h(NTag, { type: durationTagType(row.totalMs ?? 0), size: 'small' }, () => `${row.totalMs ?? 0} ms`)
  },
  {
    title: '请求数',
    key: 'requestCount',
    width: 80,
    align: 'right',
    render: (row: PageMetricRecord) => `${row.requestCount ?? 0}`
  },
  {
    title: '排队占比',
    key: 'queueMs',
    width: 120,
    align: 'right',
    render: (row: PageMetricRecord) => {
      const { ratio, heavy } = queueRatioTag(row);
      return h(
        NTag,
        { size: 'small', type: heavy ? 'error' : 'default', bordered: false },
        () => `排队 ${row.queueMs ?? 0}ms / ${ratio}%`
      );
    }
  },
  {
    title: '等待首字节 / 下载',
    key: 'ttfbMs',
    width: 160,
    align: 'right',
    render: (row: PageMetricRecord) => `${row.ttfbMs ?? 0} ms / ${row.downloadMs ?? 0} ms`
  },
  {
    title: '最慢请求',
    key: 'slowestUri',
    minWidth: 260,
    render: (row: PageMetricRecord) =>
      h('div', { class: 'flex flex-col' }, [
        h('span', { class: 'text-12px' }, `${row.slowestMs ?? 0} ms ${row.slowestUri ?? '-'}`),
        h('span', { class: 'text-11px opacity-60' }, row.slowestBreakdown ?? '-')
      ])
  },
  {
    title: '用户',
    key: 'username',
    width: 110,
    align: 'center',
    render: (row: PageMetricRecord) => row.username ?? '-'
  },
  {
    title: '设备 / 视口',
    key: 'device',
    width: 140,
    align: 'center',
    render: (row: PageMetricRecord) => `${row.device ?? '-'} ${row.viewport ?? ''}`
  },
  {
    title: '操作',
    key: 'operate',
    width: 90,
    align: 'center',
    fixed: 'right',
    render: (row: PageMetricRecord) =>
      h(NButton, { size: 'tiny', type: 'primary', ghost: true, onClick: () => openDetail(row) }, () => '详情')
  }
];

const { data, getData, getDataByPage, loading, mobilePagination, scrollX } = useNaivePaginatedTable({
  api: () => fetchPageMetricList(buildQuery()),
  transform: response => defaultTransform(response),
  onPaginationParamsChange: params => {
    searchParams.value.pageNum = params.page;
    searchParams.value.pageSize = params.pageSize;
  },
  columns: () => columns
});

const summary = ref<PageMetricSummary>({ total: 0, maxMs: 0, avgMs: 0, queueHeavyCount: 0 });
const summaryLoading = ref(false);

async function loadSummary() {
  summaryLoading.value = true;
  const { data: res, error } = await fetchPageMetricSummary();
  summaryLoading.value = false;
  if (error) return;
  summary.value = res ?? summary.value;
}

const detailVisible = ref(false);
const detail = ref<PageMetricRecord | null>(null);

/** 把后端落库的接口明细（耗时\t排队\t等待\t下载\tURI）解析成表格数据 */
const detailRows = computed(() => {
  const text = detail.value?.requestDetail;
  if (!text) return [] as Array<{ total: number; queue: number; ttfb: number; download: number; uri: string }>;
  return text
    .split('\n')
    .map(line => {
      const [total, queue, ttfb, download, ...rest] = line.split('\t');
      return {
        total: Number(total) || 0,
        queue: Number(queue) || 0,
        ttfb: Number(ttfb) || 0,
        download: Number(download) || 0,
        uri: rest.join('\t') || '-'
      };
    })
    .filter(item => item.uri !== '-');
});

/** 结论：一句话说清慢在哪一段，避免看数人自己再算 */
const verdict = computed(() => {
  const row = detail.value;
  if (!row) return '';
  const total = row.totalMs || 0;
  const queue = row.queueMs || 0;
  const ttfb = row.ttfbMs || 0;
  const download = row.downloadMs || 0;
  const sum = queue + ttfb + download;
  const rest = Math.max(0, total - sum);
  if (total > 0 && queue / total >= 0.4) {
    return '排队占了大头：浏览器同域连接被占满（常见于 SSE / 长轮询 / 大文件并行），后端本身不慢，先查长连接数量。';
  }
  if (total > 0 && download / total >= 0.4) {
    return '下载占了大头：响应体过大，先在接口侧减字段 / 上分页，必要时开压缩。';
  }
  if (total > 0 && ttfb / total >= 0.4) {
    return '等待首字节占了大头：时间花在服务端处理或网络往返，对照慢接口监控看具体是哪个接口、哪条 SQL。';
  }
  if (rest / Math.max(total, 1) >= 0.4) {
    return '三段之和尚且不到总时长的一半：主要耗时在前端渲染/解析或组件初始化，不是接口问题。';
  }
  return '各段比较均衡：属于整体偏重，需要结合本次接口明细逐条看。';
});

function openDetail(row: PageMetricRecord) {
  detail.value = row;
  detailVisible.value = true;
}

const detailDrawerWidth = computed(() => (appStore.isMobile ? '100%' : 820));

function handleSearch() {
  getDataByPage();
  loadSummary();
}

function handleReset() {
  dateRange.value = null;
  searchParams.value = { pageNum: 1, pageSize: 10, minMs: 2000, keyword: '', username: '' };
  getDataByPage();
  loadSummary();
}

function handleExport() {
  const params: Record<string, any> = { ...buildQuery() };
  delete params.pageNum;
  delete params.pageSize;
  downloadFile('/monitor/slow/page/export', params, `慢页面日志_${Date.now()}.csv`);
}

onMounted(() => {
  getData();
  loadSummary();
});
</script>

<template>
  <div class="flex-col-stretch gap-16px overflow-hidden">
    <NCard :bordered="false" size="small">
      <NSpin :show="summaryLoading">
        <NGrid :cols="appStore.isMobile ? 2 : 4" :x-gap="12">
          <NGridItem>
            <NStatistic label="慢页面次数" :value="summary.total" />
          </NGridItem>
          <NGridItem>
            <NStatistic label="最慢页面(ms)" :value="summary.maxMs" />
          </NGridItem>
          <NGridItem>
            <NStatistic label="平均页面耗时(ms)" :value="summary.avgMs" />
          </NGridItem>
          <NGridItem>
            <NStatistic label="排队为主（占比≥40%）" :value="summary.queueHeavyCount" />
          </NGridItem>
        </NGrid>
      </NSpin>
    </NCard>

    <NCard :bordered="false" size="small">
      <NForm :model="searchParams" :show-feedback="false" inline label-placement="left">
        <NFormItem label="最小页面耗时(ms)">
          <NInputNumber v-model:value="searchParams.minMs" :min="0" :step="500" class="w-140px" />
        </NFormItem>
        <NFormItem label="页面">
          <NInput
            v-model:value="searchParams.keyword"
            placeholder="路径或标题关键字"
            clearable
            class="w-200px"
            @keyup.enter="handleSearch"
          />
        </NFormItem>
        <NFormItem label="用户">
          <NInput v-model:value="searchParams.username" placeholder="账号/姓名" clearable class="w-140px" />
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

    <NCard :bordered="false" size="small" class="flex-1-hidden">
      <template #header>
        <div class="flex items-center gap-8px">
          <span class="font-medium">慢页面列表</span>
          <span class="text-12px opacity-60">按页面总耗时倒序，最慢的在最上面</span>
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
        :row-key="(row: PageMetricRecord) => row.id ?? `${row.pagePath}-${row.createTime}`"
        :scroll-x="scrollX"
        class="sm:h-full"
      />
    </NCard>

    <NDrawer v-model:show="detailVisible" :width="detailDrawerWidth" display-directive="if">
      <NDrawerContent title="慢页面详情" closable>
        <div v-if="detail" class="flex flex-col gap-16px">
          <NAlert
            v-if="verdict"
            :type="(detail.totalMs ?? 0) >= 10000 ? 'error' : 'warning'"
            :title="verdict"
            :bordered="false"
          />

          <NDescriptions :column="2" label-placement="left" bordered size="small">
            <NDescriptionsItem label="页面">{{ detail.pageTitle || '-' }}</NDescriptionsItem>
            <NDescriptionsItem label="路径">{{ detail.pagePath }}</NDescriptionsItem>
            <NDescriptionsItem label="页面总耗时">{{ detail.totalMs }} ms</NDescriptionsItem>
            <NDescriptionsItem label="请求数">{{ detail.requestCount }}</NDescriptionsItem>
            <NDescriptionsItem label="排队合计">{{ detail.queueMs }} ms</NDescriptionsItem>
            <NDescriptionsItem label="等待首字节合计">{{ detail.ttfbMs }} ms</NDescriptionsItem>
            <NDescriptionsItem label="下载合计">{{ detail.downloadMs }} ms</NDescriptionsItem>
            <NDescriptionsItem label="最慢请求">{{ detail.slowestMs }} ms</NDescriptionsItem>
            <NDescriptionsItem label="最慢请求拆分" :span="2">{{ detail.slowestBreakdown || '-' }}</NDescriptionsItem>
            <NDescriptionsItem label="用户 / IP">
              {{ detail.username || '-' }} / {{ detail.clientIp || '-' }}
            </NDescriptionsItem>
            <NDescriptionsItem label="设备 / 视口">
              {{ detail.device || '-' }} {{ detail.viewport || '' }}
            </NDescriptionsItem>
            <NDescriptionsItem label="发生时间" :span="2">
              {{ (detail.createTime || '').replace('T', ' ') }}
            </NDescriptionsItem>
          </NDescriptions>

          <div class="flex flex-col gap-8px">
            <div class="font-medium">本次页面访问最慢的接口（按耗时倒序，最多 15 条）</div>
            <div v-if="detailRows.length === 0" class="text-13px opacity-60">
              没有可解析的接口明细：可能是首屏资源类请求，或采集时浏览器未提供 Resource Timing。
            </div>
            <div
              v-for="(item, index) in detailRows"
              :key="index"
              class="flex flex-col gap-4px rounded-6px bg-gray-50 p-8px text-12px dark:bg-gray-800"
            >
              <div class="flex items-center gap-8px">
                <NTag :type="item.total >= 1000 ? 'warning' : 'info'" size="small">{{ item.total }} ms</NTag>
                <span class="opacity-70">
                  排队 {{ item.queue }}ms / 等待 {{ item.ttfb }}ms / 下载 {{ item.download }}ms
                </span>
              </div>
              <code class="whitespace-pre-wrap break-all text-11px opacity-80">{{ item.uri }}</code>
            </div>
          </div>
        </div>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>
