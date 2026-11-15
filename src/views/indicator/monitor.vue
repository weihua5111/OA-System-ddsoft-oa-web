<script setup lang="ts">
/**
 * 指标在线动态监测 — 指标监测列表（FR-QUERY / FR-IND-01）
 * 依赖：data/service、lamp、components/*
 * 被依赖：路由 /indicator/monitor
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { AlertResult, IndicatorRow, QualityRow } from '@/types/api/indicator';
import ImLamp from '@/views/indicator/components/ImLamp.vue';
import ImPage from '@/views/indicator/components/ImPage.vue';
import ImYoy from '@/views/indicator/components/ImYoy.vue';
import { DOMAINS } from './constants';
import { DS } from './data/service';
import { alertLampOf, qualityLampOf } from './lamp';
import { useIndicatorStore } from './store';
import { fmtNum } from './utils';

defineOptions({ name: 'IndicatorMonitor' });

const route = useRoute();
const router = useRouter();
const store = useIndicatorStore();

const loading = ref(true);
const list = ref<IndicatorRow[]>([]);
const alerts = ref<AlertResult[]>([]);
const quality = ref<QualityRow[]>([]);

const domain = ref('全部');
const status = ref('');
const search = ref(route.query.q ? String(route.query.q) : store.keyword);
const page = ref(1);
const pageSize = ref(15);

const tabs = [{ key: '全部', label: '全部' }, ...DOMAINS.map(d => ({ key: d, label: d }))];

const statusOptions = [
  { label: '指标状态：全部', value: '' },
  { label: '启用', value: '启用' },
  { label: '停用', value: '停用' }
];

const rows = computed(() => {
  const q = search.value.trim().toLowerCase();
  return list.value.filter(i => {
    if (domain.value !== '全部' && i.domain !== domain.value) return false;
    if (status.value && i.status !== status.value) return false;
    if (q && !`${i.name} ${i.code} ${i.dept}`.toLowerCase().includes(q)) return false;
    return true;
  });
});

const pagination = computed(() => ({
  page: page.value,
  pageSize: pageSize.value,
  showSizePicker: true,
  pageSizes: [15, 30, 50],
  onUpdatePage: (p: number) => {
    page.value = p;
  },
  onUpdatePageSize: (s: number) => {
    pageSize.value = s;
    page.value = 1;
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
  try {
    const [ind, al, qs] = await Promise.all([DS.get('indicators'), DS.get('alertResults'), DS.get('qualitySummary')]);
    list.value = ind.list;
    alerts.value = al.list;
    quality.value = qs.matrix;
  } finally {
    loading.value = false;
    store.touch();
  }
}

onMounted(load);
watch(() => store.version, load);
watch([domain, status, search], () => {
  page.value = 1;
});
</script>

<template>
  <ImPage title="指标监测" :subtitle="`指标全景 · 共 ${list.length} 个指标 · 点击行进入单指标页`">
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
        <NButton size="small" @click="goDict">指标字典 →</NButton>
      </div>
    </NCard>

    <NCard size="small" :bordered="false" class="im-mon__table-card">
      <NTabs :value="domain" type="line" animated @update:value="setDomain">
        <NTabPane v-for="t in tabs" :key="t.key" :name="t.key" :tab="t.label">
          <NSpin :show="loading">
            <NDataTable
              :columns="columns"
              :data="rows"
              :pagination="pagination"
              :row-props="rowProps"
              :bordered="false"
              size="small"
              :scroll-x="1360"
            >
              <template #empty>
                <NEmpty description="未找到匹配的指标" class="im-mon__empty" />
              </template>
            </NDataTable>
          </NSpin>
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
