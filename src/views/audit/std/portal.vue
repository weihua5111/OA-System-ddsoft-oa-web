<script setup lang="ts">
// 20261225-chenweihua：FE-W26-12 业务领域门户。
// 领域卡片网格（条目 / 风险 / 控制 / 缺陷 / 覆盖率 / 负责人 / 归口部门）；搜索 + 部门筛选；
// 进入领域详情后按条目 / 风险 / 控制 / 缺陷分 Tab 查看，条目与风险 / 控制 / 缺陷互链对应列表页。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NInput, NSelect, NSpin, NTabPane, NTabs, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import GapBReadonlyBadge from '../components/gap/gapB-ReadonlyBadge.vue';
import '../demo/ext/depth-advice-C03';
import PanelCard from '../components/PanelCard.vue';
import { stdExtraApi } from '../api/std-extra-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { PortalDomain, PortalEntry } from '../demo/ext/std-extra';
import { c03Csv } from '../demo/ext/depth-C03';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'StdPortal' });

const router = useRouter();
const activeTab = ref<'items' | 'risks' | 'controls' | 'defects'>('items');
const loading = ref(false);
const err = ref('');
const domains = ref<PortalDomain[]>([]);
const depts = ref<string[]>([]);
const current = ref<PortalDomain | null>(null);

const query = reactive({ keyword: '', dept: null as string | null });

const LINK_MAP: Record<'items' | 'risks' | 'controls' | 'defects', string> = {
  items: '/audit/std/handbook',
  risks: '/audit/risk/list',
  controls: '/audit/control/list',
  defects: '/audit/deficiency/list'
};

const tabs = [
  { key: 'items', label: '手册条目', list: (d: PortalDomain) => d.items },
  { key: 'risks', label: '风险', list: (d: PortalDomain) => d.risks },
  { key: 'controls', label: '控制', list: (d: PortalDomain) => d.controls },
  { key: 'defects', label: '缺陷', list: (d: PortalDomain) => d.defects }
] as const;

async function loadList(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [list, deptList] = await Promise.all([
      stdExtraApi.portal.list({ keyword: query.keyword.trim() || undefined, dept: query.dept || undefined }),
      stdExtraApi.portal.depts()
    ]);
    domains.value = list;
    depts.value = deptList;
  } catch (e) {
    err.value = errText(e);
    domains.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(loadList);

async function openDomain(domain: PortalDomain): Promise<void> {
  try {
    current.value = await stdExtraApi.portal.detail(domain.id);
  } catch (e) {
    toastError(e);
  }
}

function backToList(): void {
  current.value = null;
}

function goLink(key: 'items' | 'risks' | 'controls' | 'defects'): void {
  router.push(LINK_MAP[key]);
}

function resetQuery(): void {
  query.keyword = '';
  query.dept = null;
  loadList();
}

/** 门户为聚合浏览页：列表态导出领域汇总，领域详情态导出当前 Tab 明细（真实 CSV） */
function exportData(): void {
  if (current.value) {
    const tab = tabs.find(t => t.key === activeTab.value);
    if (!tab) return;
    const list = tab.list(current.value);
    if (!list.length) {
      toastError(`当前「${tab.label}」Tab 暂无数据可导出`);
      return;
    }
    c03Csv(
      `领域门户-${current.value.code}-${tab.label}`,
      ['编号', '名称', '等级', '状态', '责任人'],
      list.map(e => [e.code, e.name, e.grade, e.status, e.ownerName])
    );
    toastOk(`已导出 ${list.length} 条${tab.label}`);
    return;
  }
  if (!domains.value.length) {
    toastError('当前没有可导出的业务领域');
    return;
  }
  c03Csv(
    '业务领域门户汇总',
    ['领域编码', '领域名称', '归口部门', '负责人', '手册条目', '风险', '控制', '缺陷', '覆盖率(%)'],
    domains.value.map(d => [
      d.code,
      d.name,
      d.dept,
      d.ownerName,
      d.itemCount,
      d.riskCount,
      d.controlCount,
      d.defectCount,
      d.coverageRate
    ])
  );
  toastOk(`已导出 ${domains.value.length} 个业务领域`);
}

const deptOptions = computed(() => depts.value.map(d => ({ label: d, value: d })));

const levelTagType = (grade: string): 'error' | 'warning' | 'success' => {
  if (grade === '高') return 'error';
  if (grade === '中') return 'warning';
  return 'success';
};

type PortalTabKey = 'items' | 'risks' | 'controls' | 'defects';

function buildEntryColumns(key: PortalTabKey) {
  return [
    { title: '编号', key: 'code', width: 150, render: (e: PortalEntry) => h('span', { class: 'mono' }, e.code) },
    { title: '名称', key: 'name', minWidth: 180 },
    {
      title: '等级',
      key: 'grade',
      width: 80,
      render: (e: PortalEntry) => h(NTag, { size: 'tiny', bordered: false, type: levelTagType(e.grade) }, () => e.grade)
    },
    { title: '状态', key: 'status', width: 100 },
    { title: '责任人', key: 'ownerName', width: 100 },
    {
      title: '操作',
      key: 'ops',
      width: 96,
      render: () => h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => goLink(key) }, () => '查看')
    }
  ];
}
</script>

<template>
  <AuditPage title="业务领域门户" desc="按业务领域浏览手册条目、风险、控制与缺陷的覆盖情况">
    <PageAiAdvice page-key="std/portal" />
    <template #actions>
      <GapBReadonlyBadge
        reason="业务领域门户为聚合浏览与导航页，仅支持关键词/部门筛选、领域详情查看与真实 CSV 导出；条目、风险、控制、缺陷的维护请进入对应台账页，本页不提供新增、编辑、删除。"
      />
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="领域编号 / 名称 / 负责人 / 部门"
          clearable
          class="w-260"
          @keyup.enter="loadList"
        />
        <NSelect
          v-model:value="query.dept"
          size="small"
          placeholder="归口部门"
          clearable
          :options="deptOptions"
          class="w-200"
          @update:value="loadList"
        />
        <NButton size="small" type="primary" @click="loadList">查询</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="current ? openDomain(current) : loadList">刷新</NButton>
      <NButton size="small" @click="exportData">导出</NButton>
    </template>

    <!-- 领域列表视图 -->
    <template v-if="!current">
      <div v-if="err" class="err">{{ err }}</div>

      <NSpin :show="loading">
        <div v-if="domains.length" class="card-grid">
          <button v-for="d in domains" :key="d.id" class="domain-card" @click="openDomain(d)">
            <div class="card-head">
              <span class="card-code">{{ d.code }}</span>
              <span class="card-name">{{ d.name }}</span>
            </div>
            <div class="card-metrics">
              <div class="metric">
                <span class="metric-num">{{ d.itemCount }}</span>
                <span class="metric-label">条目</span>
              </div>
              <div class="metric">
                <span class="metric-num">{{ d.riskCount }}</span>
                <span class="metric-label">风险</span>
              </div>
              <div class="metric">
                <span class="metric-num">{{ d.controlCount }}</span>
                <span class="metric-label">控制</span>
              </div>
              <div class="metric">
                <span class="metric-num">{{ d.defectCount }}</span>
                <span class="metric-label">缺陷</span>
              </div>
            </div>
            <div class="bar-row">
              <div class="bar-track">
                <div class="bar-fill" :style="{ width: `${d.coverageRate}%` }"></div>
              </div>
              <span class="bar-num">{{ d.coverageRate }}%</span>
            </div>
            <div class="card-foot">
              <span>{{ d.ownerName }}</span>
              <span class="foot-dept">{{ d.dept }}</span>
            </div>
          </button>
        </div>
        <div v-else-if="!loading" class="empty-wrap">
          <NEmpty description="暂无符合条件的业务领域" size="small">
            <template #extra>
              <NButton size="tiny" @click="resetQuery">清空筛选条件</NButton>
            </template>
          </NEmpty>
        </div>
      </NSpin>
    </template>

    <!-- 领域详情视图 -->
    <template v-else>
      <div class="detail-head">
        <NButton size="small" @click="backToList">← 返回领域列表</NButton>
        <div class="detail-title">
          <span class="card-code">{{ current.code }}</span>
          <span class="d-name">{{ current.name }}</span>
        </div>
        <div class="detail-meta">
          <span>归口部门：{{ current.dept }}</span>
          <span>负责人：{{ current.ownerName }}</span>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <span class="kpi-label">手册条目</span>
          <span class="kpi-num">{{ current.itemCount }}</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">风险数</span>
          <span class="kpi-num">{{ current.riskCount }}</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">控制数</span>
          <span class="kpi-num">{{ current.controlCount }}</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">缺陷数</span>
          <span class="kpi-num">{{ current.defectCount }}</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">覆盖率</span>
          <span class="kpi-num">{{ current.coverageRate }}%</span>
        </div>
      </div>

      <PanelCard :title="`${current.name} · 明细`">
        <NTabs v-model:value="activeTab" type="line" size="small">
          <NTabPane
            v-for="tab in tabs"
            :key="tab.key"
            :name="tab.key"
            :tab="`${tab.label}（${tab.list(current).length}）`"
          >
            <NDataTable
              class="dt"
              :columns="buildEntryColumns(tab.key)"
              :data="tab.list(current)"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(r: PortalEntry) => r.code"
            >
              <template #empty>
                <NEmpty description="暂无明细记录" size="small" />
              </template>
            </NDataTable>
          </NTabPane>
        </NTabs>
      </PanelCard>
    </template>
  </AuditPage>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}
.w-200 {
  width: 200px;
}
.w-260 {
  width: 260px;
}
.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
}
/*
  20261227-chenweihua：业务领域卡片视觉优化——
  右上角淡主色光晕、编号胶囊、名称放大、四项指标分格显示、覆盖率进度条加粗、底部分隔信息行、悬停上浮描边。
*/
.domain-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 18px;
  overflow: hidden;
  background:
    radial-gradient(
      circle 90px at calc(100% + 20px) -6px,
      color-mix(in srgb, var(--pv-primary) 9%, transparent) 99%,
      transparent 100%
    ),
    var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: 10px;
  text-align: left;
  min-width: 0;
  cursor: pointer;
  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease,
    border-color 0.2s ease;
}
.domain-card:hover {
  border-color: color-mix(in srgb, var(--pv-primary) 55%, var(--pv-border-soft));
}
.domain-card:focus-visible {
  outline: 2px solid var(--pv-primary);
  outline-offset: 2px;
}
.card-head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.card-code {
  flex: 0 0 auto;
  padding: 2px 7px;
  border-radius: 4px;
  background: var(--pv-primary-softer);
  color: var(--pv-primary);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.02em;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
.card-name {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.card-metrics {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}
.metric {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: 8px 10px;
  border-radius: 6px;
  background: var(--pv-fill);
}
.metric-num {
  font-size: 18px;
  font-weight: 600;
  line-height: 1.3;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.metric-label {
  font-size: 11px;
  color: var(--pv-muted);
}
.bar-row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.bar-track {
  flex: 1;
  min-width: 0;
  height: 8px;
  border-radius: 4px;
  background: rgb(var(--base-text-color) / 0.08);
  overflow: hidden;
}
.bar-fill {
  height: 100%;
  border-radius: 4px;
  background: var(--pv-primary);
  transition: width 0.3s ease;
}
.bar-num {
  flex: 0 0 auto;
  width: 40px;
  text-align: right;
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
  font-size: 12px;
  color: var(--pv-text-2);
}
.card-foot > span:first-child {
  font-weight: 500;
  color: var(--pv-text);
}
.foot-dept {
  color: var(--pv-muted);
}
.empty-wrap {
  padding: 24px;
}
.detail-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
  margin-bottom: 16px;
}
.detail-title {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.d-name {
  font-size: 18px;
  font-weight: 600;
  color: var(--pv-text);
}
.detail-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  font-size: 12px;
  color: var(--pv-muted);
}
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 16px;
  margin-bottom: 16px;
}
.kpi-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.kpi-label {
  font-size: 13px;
  color: var(--pv-muted);
}
.kpi-num {
  font-size: 28px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
  margin-bottom: 16px;
}
</style>
