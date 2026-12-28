<script setup lang="ts">
// 20261225-chenweihua：FE-W29-03 企业风险画像。组织选择器联动六维雷达 + 画像 Tab（风险/内控/合规/审计/债务指标卡+条目列表）
// + 两期次快照对比表（升降标注）。数据出口：quantAnalyticsApi.profile。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NEmpty,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTabPane,
  NTabs,
  NTag
} from 'naive-ui';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import LightTag from '../components/LightTag.vue';
import { quantAnalyticsApi } from '../api/quant-analytics-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { c08FilterDeleted, c08MarkDeleted, c08Now } from '../demo/ext/depth-C08';
import type { ProfileEntry, ProfileOrg, ProfileSnapshot } from '../demo/ext/quant-analytics';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'QuantProfile' });

const loading = ref(false);
const err = ref('');
const orgs = ref<ProfileOrg[]>([]);
const periods = ref<string[]>([]);
const orgId = ref<string | null>(null);
const period = ref<string | null>(null);
const snapshot = ref<ProfileSnapshot | null>(null);
const snapshotLoading = ref(false);
const compareLoading = ref(false);

const compare = reactive({
  periodA: null as string | null,
  periodB: null as string | null,
  rows: [] as Array<{ code: string; name: string; a: number; b: number; delta: number }>
});

const TABS = [
  { code: 'RISK', label: '风险' },
  { code: 'CONTROL', label: '内控' },
  { code: 'COMPLIANCE', label: '合规' },
  { code: 'AUDIT', label: '审计' },
  { code: 'DEBT', label: '债务' }
];

const LEVEL_META: Record<string, { label: string; tone: 'red' | 'yellow' | 'green' }> = {
  HIGH: { label: '高', tone: 'red' },
  MEDIUM: { label: '中', tone: 'yellow' },
  LOW: { label: '低', tone: 'green' }
};

const orgOptions = computed(() => orgs.value.map(o => ({ label: o.name, value: o.id })));
const periodOptions = computed(() => periods.value.map(p => ({ label: p, value: p })));
const curOrg = computed(() => orgs.value.find(o => o.id === orgId.value));

const activeTab = ref('RISK');

const curEntries = computed<ProfileEntry[]>(() => snapshot.value?.entries[activeTab.value] || []);
const curDim = computed(() => snapshot.value?.dimensions.find(d => d.code === activeTab.value));

/** 本会话手工维护的画像条目（按 组织|期次|维度 隔离，刷新复位） */
const ctxKey = computed(() => `${orgId.value || ''}|${period.value || ''}|${activeTab.value}`);
const addedMap = reactive<Record<string, ProfileEntry[]>>({});
const displayEntries = computed<ProfileEntry[]>(() => [
  ...(addedMap[ctxKey.value] || []),
  ...c08FilterDeleted('quant.profileEntry', curEntries.value)
]);

const entryModal = reactive({ show: false, title: '', level: 'MEDIUM', score: 60, note: '' });
const entryLogs = ref<Array<{ at: string; action: string; note: string }>>([]);

function openEntryModal(): void {
  entryModal.title = '';
  entryModal.level = 'MEDIUM';
  entryModal.score = 60;
  entryModal.note = '';
  entryModal.show = true;
}

function pushEntryLog(action: string, note: string): void {
  entryLogs.value.unshift({ at: c08Now(), action, note });
}

function saveEntry(): void {
  const title = entryModal.title.trim();
  if (!title) {
    toastError('请填写关注事项标题');
    return;
  }
  if (!Number.isFinite(Number(entryModal.score)) || Number(entryModal.score) < 0 || Number(entryModal.score) > 100) {
    toastError('得分须为 0–100 的数字');
    return;
  }
  const entry: ProfileEntry = {
    id: `PE-NEW-${Date.now()}`,
    title,
    level: entryModal.level,
    score: Number(entryModal.score),
    note: entryModal.note.trim() || '本会话手工登记（演示内存态）'
  };
  if (!addedMap[ctxKey.value]) addedMap[ctxKey.value] = [];
  addedMap[ctxKey.value].unshift(entry);
  entryModal.show = false;
  pushEntryLog('新增画像条目', `${title}（${entry.level} / ${entry.score} 分）`);
  toastOk('画像条目已新增（演示内存态，刷新复位）');
}

function removeEntry(e: ProfileEntry): void {
  if (e.id.startsWith('PE-NEW-')) {
    const list = addedMap[ctxKey.value] || [];
    addedMap[ctxKey.value] = list.filter(x => x.id !== e.id);
  } else {
    c08MarkDeleted('quant.profileEntry', e.id);
  }
  pushEntryLog('删除画像条目', e.title);
  toastOk('条目已删除（演示内存态，刷新复位）');
}

async function loadOrgs(): Promise<void> {
  const [o, p] = await Promise.all([quantAnalyticsApi.profile.orgs(), quantAnalyticsApi.profile.periods()]);
  orgs.value = o;
  periods.value = p;
  if (!orgId.value && o.length) orgId.value = o[0].id;
  if (!period.value && p.length) period.value = p[0];
  if (!compare.periodA && p.length) compare.periodA = p[0];
  if (!compare.periodB && p.length > 1) compare.periodB = p[1];
}

async function loadSnapshot(): Promise<void> {
  if (!orgId.value || !period.value) return;
  snapshotLoading.value = true;
  try {
    snapshot.value = await quantAnalyticsApi.profile.snapshot(orgId.value, period.value);
  } catch (e) {
    toastError(e);
  } finally {
    snapshotLoading.value = false;
  }
}

async function loadCompare(): Promise<void> {
  if (!orgId.value || !compare.periodA || !compare.periodB || compare.periodA === compare.periodB) {
    compare.rows = [];
    return;
  }
  compareLoading.value = true;
  try {
    const res = await quantAnalyticsApi.profile.compare(orgId.value, compare.periodA, compare.periodB);
    compare.rows = res.rows;
  } catch (e) {
    toastError(e);
  } finally {
    compareLoading.value = false;
  }
}

async function loadAll(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    await loadOrgs();
    await Promise.all([loadSnapshot(), loadCompare()]);
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(loadAll);

function onOrgChange(): void {
  Promise.all([loadSnapshot(), loadCompare()]).catch(e => toastError(e));
}

function onPeriodChange(): void {
  loadSnapshot();
}

function onCompareChange(): void {
  loadCompare();
}

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 导出当前 Tab 画像条目 CSV（含本会话维护结果） */
function exportEntries(): void {
  if (!displayEntries.value.length) {
    toastError('当前维度暂无画像条目可导出');
    return;
  }
  const lines = [
    ['维度', '关注事项', '等级', '得分', '说明'].map(csvCell).join(','),
    ...displayEntries.value.map(e =>
      [curDim.value?.name || activeTab.value, e.title, e.level, e.score, e.note].map(csvCell).join(',')
    )
  ];
  const blob = new Blob([`${String.fromCharCode(0xfeff)}${lines.join('\n')}`], {
    type: 'text/csv;charset=utf-8'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `企业风险画像-${curOrg.value?.name || 'org'}-${activeTab.value}-${period.value || ''}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toastOk(`已导出 ${curEntries.value.length} 条画像条目`);
}

// 六维雷达：风险/内控/合规/审计/债务/运营
const radar = computed(() => {
  const dims = snapshot.value?.dimensions || [];
  const cx = 100;
  const cy = 100;
  const r = 78;
  const n = Math.max(3, dims.length);
  const angle = (i: number) => (-90 + (i * 360) / n) * (Math.PI / 180);
  const point = (i: number, value: number) => {
    const norm = Math.min(1, Math.max(0, value / 100));
    return { x: cx + r * norm * Math.cos(angle(i)), y: cy + r * norm * Math.sin(angle(i)) };
  };
  const rings = [0.25, 0.5, 0.75, 1].map(f =>
    Array.from({ length: n }, (_, i) => ({ x: cx + r * f * Math.cos(angle(i)), y: cy + r * f * Math.sin(angle(i)) }))
  );
  const dataPoints = dims.map((d, i) => point(i, d.score));
  const axisLabels = dims.map((d, i) => ({
    label: d.name,
    x: cx + (r + 18) * Math.cos(angle(i)),
    y: cy + (r + 18) * Math.sin(angle(i))
  }));
  return { rings, dataPoints, axisLabels, cx, cy };
});

function deltaTag(delta: number): { label: string; type: 'error' | 'success' | 'default' } {
  if (delta > 0) return { label: `▲ ${delta} 上升`, type: 'error' };
  if (delta < 0) return { label: `▼ ${Math.abs(delta)} 下降`, type: 'success' };
  return { label: '持平', type: 'default' };
}

type CompareRow = { code: string; name: string; a: number; b: number; delta: number };

const compareColumns = [
  { title: '维度', key: 'name' },
  { title: '期次 A', key: 'a', width: 90, render: (r: CompareRow) => h('span', { class: 'num' }, String(r.a)) },
  { title: '期次 B', key: 'b', width: 90, render: (r: CompareRow) => h('span', { class: 'num' }, String(r.b)) },
  {
    title: '变化',
    key: 'delta',
    width: 110,
    render: (r: CompareRow) =>
      h(NTag, { size: 'small', bordered: false, type: deltaTag(r.delta).type }, () => deltaTag(r.delta).label)
  }
];

const entryColumns = [
  {
    title: '关注事项',
    key: 'title',
    minWidth: 180,
    render: (e: ProfileEntry) => h('div', { class: 'cell-main' }, e.title)
  },
  {
    title: '等级',
    key: 'level',
    width: 90,
    render: (e: ProfileEntry) => h(LightTag, { tone: LEVEL_META[e.level].tone, text: LEVEL_META[e.level].label })
  },
  { title: '得分', key: 'score', width: 80, render: (e: ProfileEntry) => h('span', { class: 'num' }, String(e.score)) },
  {
    title: '说明',
    key: 'note',
    minWidth: 180,
    render: (e: ProfileEntry) => h('div', { class: 'ellipsis', title: e.note }, e.note)
  },
  {
    title: '操作',
    key: 'ops',
    width: 80,
    render: (e: ProfileEntry) =>
      h(
        NPopconfirm,
        { onPositiveClick: () => removeEntry(e) },
        {
          trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
          default: () => `确认删除画像条目「${e.title}」？演示内存态，刷新复位。`
        }
      )
  }
];
</script>

<template>
  <AuditPage title="企业风险画像" desc="按组织与期次聚合风险/内控/合规/审计/债务/运营六维画像，并支持两期快照升降对比">
    <PageAiAdvice page-key="quant/profile" />
    <template #actions>
      <AuditFilterBar>
        <NSelect
          v-model:value="orgId"
          size="small"
          class="org-select"
          :options="orgOptions"
          placeholder="选择组织"
          @update:value="onOrgChange"
        />
        <NSelect
          v-model:value="period"
          size="small"
          class="period-select"
          :options="periodOptions"
          placeholder="画像期次"
          @update:value="onPeriodChange"
        />
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="loadAll">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <section class="grid-2">
        <PanelCard :title="`六维画像雷达 · ${curOrg?.name || '-'}`" :extra="`当前期次 ${period || '-'}`">
          <NSpin :show="snapshotLoading">
            <svg v-if="snapshot" viewBox="0 0 200 200" class="radar">
              <polygon
                v-for="(ring, ri) in radar.rings"
                :key="ri"
                :points="ring.map(p => `${p.x},${p.y}`).join(' ')"
                class="radar-ring"
              />
              <line
                v-for="(lab, i) in radar.axisLabels"
                :key="`a${i}`"
                :x1="radar.cx"
                :y1="radar.cy"
                :x2="lab.x"
                :y2="lab.y"
                class="radar-axis"
              />
              <polygon :points="radar.dataPoints.map(p => `${p.x},${p.y}`).join(' ')" class="radar-data" />
              <circle v-for="(p, i) in radar.dataPoints" :key="`d${i}`" :cx="p.x" :cy="p.y" r="3" class="radar-dot" />
              <text
                v-for="lab in radar.axisLabels"
                :key="lab.label"
                :x="lab.x"
                :y="lab.y"
                class="radar-label"
                text-anchor="middle"
                dominant-baseline="middle"
              >
                {{ lab.label }}
              </text>
            </svg>
            <NEmpty v-else description="请选择组织与期次加载画像" size="small" class="radar-empty" />
          </NSpin>
        </PanelCard>

        <PanelCard title="快照对比" extra="选择两个期次查看维度得分升降">
          <div class="cmp-filters">
            <NSelect
              v-model:value="compare.periodA"
              size="small"
              class="cmp-select"
              :options="periodOptions"
              placeholder="对比期次 A"
              @update:value="onCompareChange"
            />
            <span class="cmp-arrow">→</span>
            <NSelect
              v-model:value="compare.periodB"
              size="small"
              class="cmp-select"
              :options="periodOptions"
              placeholder="对比期次 B"
              @update:value="onCompareChange"
            />
          </div>
          <NSpin :show="compareLoading">
            <NDataTable
              class="dt"
              :columns="compareColumns"
              :data="compare.rows"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(r: CompareRow) => r.code"
            >
              <template #empty>
                <NEmpty description="请选择两个不同期次进行对比" size="small" />
              </template>
            </NDataTable>
          </NSpin>
        </PanelCard>
      </section>

      <PanelCard :title="`画像条目 · ${curOrg?.name || '-'}`">
        <template #extra>
          <span class="pc-note">期次 {{ period || '-' }}</span>
          <NButton size="tiny" type="primary" ghost @click="openEntryModal">新增条目</NButton>
          <NButton size="tiny" ghost type="primary" @click="exportEntries">导出当前维度 CSV</NButton>
        </template>
        <NSpin :show="snapshotLoading">
          <NTabs v-model:value="activeTab" type="line" size="small" animated>
            <NTabPane v-for="t in TABS" :key="t.code" :name="t.code" :tab="t.label">
              <div class="tab-body">
                <div class="metric-row">
                  <div class="metric-card">
                    <div class="metric-label">{{ curDim?.name || t.label }}</div>
                    <div class="metric-value">{{ curDim?.score ?? '-' }}</div>
                    <div class="metric-sub">得分越高表示该维度短板越突出</div>
                  </div>
                  <div class="metric-card">
                    <div class="metric-label">条目数量</div>
                    <div class="metric-value">{{ displayEntries.length }}</div>
                    <div class="metric-sub">纳入画像跟踪的关注事项</div>
                  </div>
                  <div class="metric-card">
                    <div class="metric-label">高等级事项</div>
                    <div class="metric-value">{{ displayEntries.filter(e => e.level === 'HIGH').length }}</div>
                    <div class="metric-sub">建议优先复核</div>
                  </div>
                </div>

                <NDataTable
                  class="dt"
                  :columns="entryColumns"
                  :data="displayEntries"
                  :bordered="false"
                  size="small"
                  :pagination="false"
                  :row-key="(r: ProfileEntry) => r.id"
                >
                  <template #empty>
                    <NEmpty description="该维度暂无画像条目" size="small">
                      <template #extra>
                        <NButton size="small" type="primary" @click="openEntryModal">新增画像条目</NButton>
                      </template>
                    </NEmpty>
                  </template>
                </NDataTable>
                <div v-if="entryLogs.length" class="op-log">
                  <div v-for="(log, i) in entryLogs" :key="`${log.at}-${i}`" class="trace-row">
                    <span class="trace-time">{{ log.at }}</span>
                    <span class="trace-action">{{ log.action }}</span>
                    <span class="trace-note">{{ log.note }}</span>
                  </div>
                </div>
              </div>
            </NTabPane>
          </NTabs>
        </NSpin>
      </PanelCard>
    </NSpin>

    <NModal v-model:show="entryModal.show" preset="card" class="c08-modal" title="新增画像条目">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            关注事项
            <i>*</i>
          </label>
          <NInput v-model:value="entryModal.title" size="small" placeholder="如：关联交易定价公允性待核实" />
        </div>
        <div class="f-row">
          <label>风险等级</label>
          <NSelect
            v-model:value="entryModal.level"
            size="small"
            :options="[
              { label: '高', value: 'HIGH' },
              { label: '中', value: 'MEDIUM' },
              { label: '低', value: 'LOW' }
            ]"
          />
        </div>
        <div class="f-row">
          <label>得分</label>
          <NInputNumber v-model:value="entryModal.score" size="small" :min="0" :max="100" class="full-width" />
        </div>
        <div class="f-row span2">
          <label>说明</label>
          <NInput
            v-model:value="entryModal.note"
            size="small"
            type="textarea"
            :rows="2"
            placeholder="画像依据与复核建议"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="entryModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="saveEntry">保存条目</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.grid-2 {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 16px;
}
.err {
  padding: 10px 12px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.org-select,
.period-select {
  width: 220px;
}
.radar {
  width: 100%;
  max-width: 320px;
  display: block;
  margin: 0 auto;
}
.radar-empty {
  padding: 48px 0;
}
.pc-note {
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.radar-ring {
  fill: none;
  stroke: var(--pv-border-soft);
  stroke-width: 1;
}
.radar-axis {
  stroke: var(--pv-border-soft);
  stroke-width: 1;
}
.radar-data {
  fill: rgb(var(--primary-color) / 0.18);
  stroke: rgb(var(--primary-color));
  stroke-width: 1.5;
}
.radar-dot {
  fill: rgb(var(--primary-color));
}
.radar-label {
  font-size: 11px;
  fill: var(--pv-muted);
}
.cmp-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.cmp-select {
  width: 180px;
}
.cmp-arrow {
  color: var(--pv-muted);
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
  vertical-align: middle;
  color: var(--pv-text-2);
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.num) {
  text-align: right;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.tab-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-top: 4px;
}
.metric-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
}
.metric-card {
  padding: 16px 20px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-surface);
}
.metric-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.metric-value {
  margin-top: 4px;
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.metric-sub {
  margin-top: 6px;
  font-size: 12px;
  color: var(--pv-muted);
}
.dt :deep(.cell-main) {
  color: var(--pv-text);
  line-height: 1.4;
}
.dt :deep(.ellipsis) {
  max-width: 260px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
@media (max-width: 1280px) {
  .grid-2 {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
