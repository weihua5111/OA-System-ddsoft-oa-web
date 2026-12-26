<script setup lang="ts">
/**
 * 指标在线动态监测 — 指标监测列表（FR-QUERY / FR-IND-01）
 * 依赖：data/service、lamp、components/*
 * 被依赖：路由 /indicator/monitor
 */
import { computed, h, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { AlertResult, IndicatorRow, QualityRow } from '@/types/api/indicator';
import ImFreshnessTag from '@/views/indicator/components/ImFreshnessTag.vue';
import ImLamp from '@/views/indicator/components/ImLamp.vue';
import ImState from '@/views/indicator/components/ImState.vue';
import ImPage from '@/views/indicator/components/ImPage.vue';
import ImYoy from '@/views/indicator/components/ImYoy.vue';
import AnomalyDetectPanel from '@/views/indicator/components/AnomalyDetectPanel.vue';
import { DOMAINS } from './constants';
import { DS } from './data/service';
import { alertLampOf, qualityLampOf } from './lamp';
import { useIndicatorStore } from './store';
import { errText, fmtNum } from './utils';

defineOptions({ name: 'IndicatorMonitor' });

const route = useRoute();
const router = useRouter();
const store = useIndicatorStore();

const loading = ref(true);
const error = ref('');
const list = ref<IndicatorRow[]>([]);
const total = ref(0);
const alerts = ref<AlertResult[]>([]);
const quality = ref<QualityRow[]>([]);

const domain = ref('全部');
const status = ref('');
const search = ref(route.query.q ? String(route.query.q) : store.keyword);
const page = ref(1);
const pageSize = ref(15);
const showAnomaly = ref(false);
const anomalyModalStyle = { width: '720px' };

/** 取数序号与搜索防抖定时器 */
let reqSeq = 0;
let searchTimer: number | undefined;

const tabs = [{ key: '全部', label: '全部' }, ...DOMAINS.map(d => ({ key: d, label: d }))];

const statusOptions = [
  { label: '指标状态：全部', value: '' },
  { label: '启用', value: '启用' },
  { label: '停用', value: '停用' }
];

/* 20261115：列表改为服务端分页，筛选与翻页不再全量取回 */
const rows = computed(() => list.value);

const pagination = computed(() => ({
  page: page.value,
  pageSize: pageSize.value,
  itemCount: total.value,
  showSizePicker: true,
  pageSizes: [15, 30, 50],
  onUpdatePage: (p: number) => {
    page.value = p;
    load();
  },
  onUpdatePageSize: (s: number) => {
    pageSize.value = s;
    page.value = 1;
    load();
  }
}));

const columns: DataTableColumns<IndicatorRow> = [
  { title: '指标名称', key: 'name', minWidth: 180, render: row => h('span', { class: 'im-mon__name' }, row.name) },
  { title: '编码', key: 'code', width: 120, render: row => h('span', { class: 'im-mon__num' }, row.code) },
  {
    title: '指标域',
    key: 'domain',
    width: 110,
    render: row => h(NTag, { size: 'small', type: 'info', bordered: false }, { default: () => row.domain })
  },
  { title: '单位', key: 'unit', width: 80 },
  {
    title: '本期值',
    key: 'cur',
    width: 110,
    align: 'right',
    render: row => h('span', { class: 'im-mon__num' }, fmtNum(row.derive.cur, row.precision))
  },
  {
    title: '本年累计',
    key: 'cum',
    width: 120,
    align: 'right',
    render: row => h('span', { class: 'im-mon__num' }, fmtNum(row.derive.cum, row.precision))
  },
  {
    title: '同比',
    key: 'yoy',
    width: 100,
    align: 'right',
    render: row => h(ImYoy, { value: row.derive.yoy, dir: row.dir, suffix: row.kind === 'rate' ? 'pp' : '%' })
  },
  {
    title: '监控灯',
    key: 'lamp',
    width: 80,
    align: 'center',
    render: row => h(ImLamp, { level: alertLampOf(alerts.value, row.id), showLabel: false })
  },
  {
    title: '质量灯',
    key: 'quality',
    width: 80,
    align: 'center',
    render: row => h(ImLamp, { level: qualityLampOf(quality.value, row.id), showLabel: false })
  },
  { title: '数据来源', key: 'source', width: 110 },
  {
    title: '数据新鲜度',
    key: 'freshness',
    width: 140,
    render: row => h(ImFreshnessTag, { updatedAt: row.dataUpdatedAt, cycle: row.cycle })
  },
  { title: '管理部门', key: 'dept', width: 130 },
  {
    title: '状态',
    key: 'status',
    width: 80,
    render: row =>
      h(
        NTag,
        { size: 'small', type: row.status === '启用' ? 'success' : 'default', bordered: false },
        { default: () => row.status }
      )
  }
];

function rowProps(row: IndicatorRow) {
  return {
    style: 'cursor: pointer',
    onClick: () => {
      router.push(`/indicator/detail/${row.id}`);
    }
  };
}

function setDomain(key: string) {
  domain.value = key;
}

function setStatus(value: string) {
  status.value = value;
}

function setSearch(value: string) {
  search.value = value;
}

function goDict() {
  router.push('/indicator/dict');
}

async function load() {
  loading.value = true;
  error.value = '';
  // 请求序号：并发取数时只认最后一次，避免慢响应覆盖新结果（列表页高频筛选必踩）
  reqSeq += 1;
  const seq = reqSeq;
  try {
    const [ind, al, qs] = await Promise.all([
      DS.get('indicators', {
        domain: domain.value === '全部' ? '' : domain.value,
        status: status.value,
        q: search.value.trim(),
        page: page.value,
        pageSize: pageSize.value
      }),
      DS.get('alertResults'),
      DS.get('qualitySummary')
    ]);
    if (seq !== reqSeq) return;
    list.value = ind.list;
    total.value = ind.total;
    alerts.value = al.list;
    quality.value = qs.matrix;
  } catch (err) {
    if (seq !== reqSeq) return;
    error.value = errText(err);
  } finally {
    if (seq === reqSeq) {
      loading.value = false;
      store.touch();
    }
  }
}

onMounted(load);
watch(() => store.version, load);
// 搜索防抖：逐字触发接口会把后端打穿，250ms 内只发最后一次
watch([domain, status, search], () => {
  page.value = 1;
  if (searchTimer) window.clearTimeout(searchTimer);
  searchTimer = window.setTimeout(load, 250);
});
onUnmounted(() => {
  if (searchTimer) window.clearTimeout(searchTimer);
});
</script>

<template>
  <ImPage title="指标监测" :subtitle="`指标全景 · 共 ${total} 个指标 · 点击行进入单指标页`">
    <NCard size="small" :bordered="false">
      <div class="im-mon__filter">
        <NInput
          :value="search"
          placeholder="搜索指标名称 / 编码 / 部门"
          clearable
          class="im-mon__search"
          @update:value="setSearch"
        />
        <NSelect :value="status" :options="statusOptions" class="im-mon__status" @update:value="setStatus" />
        <span class="im-mon__spacer" />
        <NButton size="small" @click="showAnomaly = true">异常检测与归因</NButton>
        <NButton size="small" @click="goDict">指标字典 →</NButton>
      </div>
    </NCard>

    <NModal v-model:show="showAnomaly" preset="card" title="异常检测与归因" :style="anomalyModalStyle">
      <AnomalyDetectPanel v-if="showAnomaly" />
    </NModal>

    <NCard size="small" :bordered="false" class="im-mon__table-card">
      <NTabs :value="domain" type="line" animated @update:value="setDomain">
        <NTabPane v-for="t in tabs" :key="t.key" :name="t.key" :tab="t.label">
          <ImState v-if="loading" status="loading" :rows="6" />
          <ImState
            v-else-if="error"
            status="error"
            text="指标列表加载失败"
            :hint="`${error}。可点击右上角「刷新」重试，或切换到演示数据继续查看。`"
          />
          <NDataTable
            v-else
            :columns="columns"
            :data="rows"
            :pagination="pagination"
            :row-props="rowProps"
            :bordered="false"
            size="small"
            remote
            :scroll-x="1360"
          >
            <template #empty>
              <ImState status="empty" text="没有匹配的指标" hint="可清空筛选条件重试，或到指标字典新建指标" />
            </template>
          </NDataTable>
        </NTabPane>
      </NTabs>
    </NCard>
  </ImPage>
</template>

<style scoped>
.im-mon__filter {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
}

.im-mon__search {
  width: 260px;
}

.im-mon__status {
  width: 160px;
}

.im-mon__spacer {
  flex: 1 1 auto;
}

.im-mon__table-card {
  flex: 1 1 auto;
  min-height: 0;
}

.im-mon__empty {
  padding: 32px 0;
}

:deep(.im-mon__name) {
  font-weight: 600;
}

:deep(.im-mon__num) {
  font-variant-numeric: tabular-nums;
}
</style>
