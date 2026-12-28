<script setup lang="ts">
// 20261225-chenweihua：FE-W40-02 合规义务与合规风险评估。
// 义务库（领域/国别/效力/变化筛选 + 新增编辑抽屉，境外必填国别）；合规风险热力与列表、评估抽屉实时定级；评估报告六部分预览。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NSwitch,
  NTabPane,
  NTabs,
  NTag
} from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import '../demo/ext/depth-advice-C02';
import PanelCard from '../components/PanelCard.vue';
import LightTag from '../components/LightTag.vue';
import HeatmapMatrix from '../components/HeatmapMatrix.vue';
import { cm2CoreApi } from '../api/cm2-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { cm2State } from '../demo/ext/cm2-core';
import type { CompDomain, CompRisk, Obligation, RiskLevel } from '../demo/ext/cm2-core';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import {
  DepthEditModal,
  type DepthField,
  TraceDrawer,
  addTrace,
  genId,
  traceKey,
  useC02Depth
} from '../demo/ext/depth-C02';

defineOptions({ name: 'Cm2Risk' });

function downloadBlob(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function csvCell(v: unknown): string {
  const s = String(v ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function escapeHtml(v: unknown): string {
  return String(v ?? '').replace(
    /[&<>"']/g,
    ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch] as string
  );
}

const loading = ref(false);
const err = ref('');
const activeTab = ref('obligation');

// ---------------- 义务库 ----------------

const obligations = ref<Obligation[]>([]);
const oQuery = reactive({ domain: '', country: '', status: '', changedOnly: false, keyword: '' });
const countryOptions = computed(() =>
  Array.from(new Set(obligations.value.map(o => o.country))).map(c => ({ label: c, value: c }))
);
const domainOptions = (['对外贸易', '境外投资', '对外承包工程', '境外日常经营', '境内'] as CompDomain[]).map(d => ({
  label: d,
  value: d
}));

const obligationFiltered = computed(() =>
  obligations.value.filter(o => {
    if (oQuery.domain && o.domain !== oQuery.domain) return false;
    if (oQuery.country && !o.country.includes(oQuery.country)) return false;
    if (oQuery.status && o.status !== oQuery.status) return false;
    if (oQuery.changedOnly && !o.changedFlag) return false;
    const text = oQuery.keyword.trim().toLowerCase();
    if (text && !`${o.name} ${o.regulator}`.toLowerCase().includes(text)) return false;
    return true;
  })
);

const oDrawer = reactive({
  show: false,
  editing: null as Obligation | null,
  form: {
    name: '',
    source: '',
    regulator: '',
    country: '',
    domain: '境内' as CompDomain,
    linkedSystem: '',
    linkedControl: '',
    status: '有效' as Obligation['status']
  }
});

function openObligationEdit(o?: Obligation): void {
  if (o) {
    oDrawer.editing = o;
    oDrawer.form = {
      name: o.name,
      source: o.source,
      regulator: o.regulator,
      country: o.country,
      domain: o.domain,
      linkedSystem: o.linkedSystem,
      linkedControl: o.linkedControl,
      status: o.status
    };
  } else {
    oDrawer.editing = null;
    oDrawer.form = {
      name: '',
      source: '内部制度',
      regulator: '',
      country: '',
      domain: '境内',
      linkedSystem: '',
      linkedControl: '',
      status: '有效'
    };
  }
  oDrawer.show = true;
}

async function saveObligation(): Promise<void> {
  if (!oDrawer.form.name.trim()) {
    toastError('请填写义务名称');
    return;
  }
  if (oDrawer.form.domain !== '境内' && !oDrawer.form.country.trim()) {
    toastError('境外业务义务必须填写国别');
    return;
  }
  if (!oDrawer.form.regulator.trim()) {
    toastError('请填写监管机构');
    return;
  }
  try {
    const savedId = await cm2CoreApi.obligation.save({
      id: oDrawer.editing?.id,
      ...oDrawer.form,
      name: oDrawer.form.name.trim(),
      country: oDrawer.form.country.trim(),
      regulator: oDrawer.form.regulator.trim()
    });
    addTrace(
      traceKey('cm2-obligation', savedId || oDrawer.editing?.id || 'NEW'),
      oDrawer.editing ? '编辑合规义务' : '新增合规义务',
      oDrawer.form.name.trim()
    );
    toastOk('义务已保存');
    oDrawer.show = false;
    await loadObligations();
  } catch (e) {
    toastError(e);
  }
}

async function loadObligations(): Promise<void> {
  obligations.value = await cm2CoreApi.obligation.list({});
}

// ---------------- 合规风险 ----------------

const risks = ref<CompRisk[]>([]);
const heat = computed(() => {
  const map = new Map<string, number>();
  risks.value.forEach(r => {
    const k = `${r.likelihood}-${r.impact}`;
    map.set(k, (map.get(k) || 0) + 1);
  });
  return Array.from(map.entries()).map(([k, cnt]) => {
    const [l, i] = k.split('-').map(Number);
    return { likelihood: l, impact: i, cnt };
  });
});
const activeCell = ref<{ likelihood: number; impact: number } | null>(null);
const riskFiltered = computed(() =>
  risks.value.filter(
    r => !activeCell.value || (r.likelihood === activeCell.value.likelihood && r.impact === activeCell.value.impact)
  )
);

function levelOf(likelihood: number, impact: number): RiskLevel {
  const score = likelihood * impact;
  if (score >= 20) return '重大';
  if (score >= 12) return '较大';
  if (score >= 6) return '一般';
  return '低';
}
const LEVEL_TONE_MAP: Record<RiskLevel, 'red' | 'yellow' | 'info' | 'neutral'> = {
  重大: 'red',
  较大: 'yellow',
  一般: 'info',
  低: 'neutral'
};
function levelTone(l: RiskLevel): 'red' | 'yellow' | 'info' | 'neutral' {
  return LEVEL_TONE_MAP[l];
}

const rDrawer = reactive({
  show: false,
  item: null as CompRisk | null,
  likelihood: 3,
  impact: 3,
  cause: '',
  suggestion: '',
  measure: ''
});
const rLevel = computed(() => levelOf(rDrawer.likelihood, rDrawer.impact));

function openRisk(r: CompRisk): void {
  rDrawer.item = r;
  rDrawer.likelihood = r.likelihood;
  rDrawer.impact = r.impact;
  rDrawer.cause = r.cause;
  rDrawer.suggestion = r.suggestion;
  rDrawer.measure = r.measure;
  rDrawer.show = true;
}

async function saveRisk(): Promise<void> {
  if (!rDrawer.item) return;
  if (!rDrawer.cause.trim()) {
    toastError('请填写风险原因机制');
    return;
  }
  if (!rDrawer.measure.trim()) {
    toastError('请填写应对措施');
    return;
  }
  try {
    await cm2CoreApi.risk.reassess(rDrawer.item.id, {
      likelihood: rDrawer.likelihood,
      impact: rDrawer.impact,
      cause: rDrawer.cause.trim(),
      suggestion: rDrawer.suggestion.trim(),
      measure: rDrawer.measure.trim()
    });
    addTrace(
      traceKey('cm2-risk', rDrawer.item.id),
      '风险复评',
      `${rDrawer.item.name} 定级 ${levelOf(rDrawer.likelihood, rDrawer.impact)}（${rDrawer.likelihood}×${rDrawer.impact}）`
    );
    toastOk('风险评估已更新并留痕');
    rDrawer.show = false;
    await loadRisks();
  } catch (e) {
    toastError(e);
  }
}

async function loadRisks(): Promise<void> {
  risks.value = await cm2CoreApi.risk.list();
}

// ---------------- 评估报告 ----------------

const report = ref<{ sections: Array<{ title: string; body: string }> }>({ sections: [] });
const reportShow = ref(false);

async function openReport(): Promise<void> {
  try {
    report.value = await cm2CoreApi.risk.report();
    reportShow.value = true;
  } catch (e) {
    toastError(e);
  }
}

/** 导出合规风险评估报告（Word 兼容 HTML，六部分全文 + 当前风险清单附表） */
function exportReportWord(): void {
  const sections = report.value.sections
    .map(s => `<h2>${escapeHtml(s.title)}</h2><p>${escapeHtml(s.body).replace(/\n/g, '<br/>')}</p>`)
    .join('');
  const riskRows = risks.value
    .map(
      r =>
        `<tr><td>${escapeHtml(r.name)}</td><td>${escapeHtml(r.obligationRef)}</td><td>${escapeHtml(r.level)}</td><td>${r.likelihood}×${r.impact}</td><td>${escapeHtml(r.owner)}</td><td>${escapeHtml(r.status)}</td></tr>`
    )
    .join('');
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>合规风险评估报告</title>
<style>body{font-family:"SimSun",serif;font-size:11pt;line-height:1.8;}h1{text-align:center;font-size:18pt;}h2{font-size:13pt;}table{border-collapse:collapse;width:100%;}th,td{border:1px solid #333;padding:5px;font-size:10pt;}th{background:#f0f0f0;}</style></head>
<body>
<h1>合规风险评估报告</h1>
<p>导出时间：${dayjs().format('YYYY-MM-DD HH:mm:ss')}（演示数据，仅用于产品验收）</p>
${sections || '<p>暂无报告章节</p>'}
<h2>附：合规风险清单（${risks.value.length} 项）</h2>
<table><thead><tr><th>风险</th><th>义务依据</th><th>等级</th><th>可能性×影响</th><th>责任部门</th><th>状态</th></tr></thead>
<tbody>${riskRows || '<tr><td colspan="6">暂无风险</td></tr>'}</tbody></table>
</body></html>`;
  downloadBlob(
    `合规风险评估报告-${dayjs().format('YYYYMMDD-HHmm')}.doc`,
    `\uFEFF${html}`,
    'application/msword;charset=utf-8'
  );
  toastOk('合规风险评估报告 Word 已开始下载');
}

/** 按当前 Tab 导出义务库 / 风险清单 CSV */
function exportCurrentCsv(): void {
  if (activeTab.value === 'obligation') {
    const header = ['义务名称', '来源', '监管机构', '国别', '领域', '关联制度', '关联控制', '效力', '近期变化'];
    const rows = obligationFiltered.value.map(o =>
      [
        o.name,
        o.source,
        o.regulator,
        o.country,
        o.domain,
        o.linkedSystem,
        o.linkedControl,
        o.status,
        o.changedFlag ? '是' : '否'
      ]
        .map(csvCell)
        .join(',')
    );
    downloadBlob(
      `合规义务库-${dayjs().format('YYYYMMDD-HHmm')}.csv`,
      `\uFEFF${header.join(',')}\n${rows.join('\n')}`,
      'text/csv;charset=utf-8'
    );
    toastOk('义务库 CSV 已开始下载');
  } else {
    const header = [
      '风险名称',
      '义务依据',
      '等级',
      '可能性',
      '影响',
      '风险值',
      '责任部门',
      '状态',
      '原因机制',
      '处置建议',
      '应对措施'
    ];
    const rows = riskFiltered.value.map(r =>
      [
        r.name,
        r.obligationRef,
        r.level,
        r.likelihood,
        r.impact,
        r.likelihood * r.impact,
        r.owner,
        r.status,
        r.cause,
        r.suggestion,
        r.measure
      ]
        .map(csvCell)
        .join(',')
    );
    downloadBlob(
      `合规风险清单-${dayjs().format('YYYYMMDD-HHmm')}.csv`,
      `\uFEFF${header.join(',')}\n${rows.join('\n')}`,
      'text/csv;charset=utf-8'
    );
    toastOk('风险清单 CSV 已开始下载');
  }
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    await Promise.all([loadObligations(), loadRisks()]);
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

const numOptions = [1, 2, 3, 4, 5].map(n => ({ label: `${n} 分`, value: n }));

function obligationStatusTone(status: Obligation['status']): 'green' | 'yellow' | 'neutral' {
  if (status === '有效') return 'green';
  if (status === '修订') return 'yellow';
  return 'neutral';
}

// ---------------- C02 深度：删除 / 轨迹 / 风险新增 ----------------

const obligationDepth = useC02Depth<Obligation>({
  entity: 'cm2-obligation',
  label: '合规义务',
  stateList: cm2State.obligations,
  baseName: '合规义务库',
  wordTitle: '合规义务库',
  columns: [
    { title: '义务名称', key: 'name' },
    { title: '来源', key: 'source' },
    { title: '监管机构', key: 'regulator' },
    { title: '国别', key: 'country' },
    { title: '领域', key: 'domain' },
    { title: '效力', key: 'status' }
  ],
  reload: loadObligations
});

const riskDepth = useC02Depth<CompRisk>({
  entity: 'cm2-risk',
  label: '合规风险',
  stateList: cm2State.risks,
  baseName: '合规风险清单',
  wordTitle: '合规风险清单',
  columns: [
    { title: '风险名称', key: 'name' },
    { title: '义务依据', key: 'obligationRef' },
    { title: '等级', key: 'level' },
    { title: '可能性', key: 'likelihood' },
    { title: '影响', key: 'impact' },
    { title: '责任部门', key: 'owner' },
    { title: '状态', key: 'status' }
  ],
  reload: loadRisks
});

const riskCreateFields: DepthField[] = [
  { key: 'name', label: '风险名称', required: true, full: true },
  { key: 'obligationRef', label: '义务依据', required: true },
  { key: 'owner', label: '责任部门', required: true },
  { key: 'source', label: '风险来源' },
  { key: 'likelihood', label: '可能性(1-5)', type: 'number', min: 1, max: 5, required: true },
  { key: 'impact', label: '影响(1-5)', type: 'number', min: 1, max: 5, required: true },
  {
    key: 'status',
    label: '处置状态',
    type: 'select',
    options: [
      { label: '评估中', value: '评估中' },
      { label: '监控中', value: '监控中' },
      { label: '已处置', value: '已处置' }
    ]
  },
  { key: 'loss', label: '可能损失' },
  { key: 'cause', label: '原因机制', type: 'textarea', full: true },
  { key: 'suggestion', label: '处置建议', type: 'textarea', full: true },
  { key: 'measure', label: '应对措施', type: 'textarea', full: true }
];

function saveRiskCreate(form: Record<string, unknown>): void {
  const likelihood = Number(form.likelihood) || 3;
  const impact = Number(form.impact) || 3;
  const row: CompRisk = {
    id: genId('CM2-RISK'),
    name: String(form.name || ''),
    obligationRef: String(form.obligationRef || ''),
    cause: String(form.cause || ''),
    source: String(form.source || '合规评估'),
    likelihood,
    impact,
    level: levelOf(likelihood, impact),
    loss: String(form.loss || '待评估'),
    suggestion: String(form.suggestion || ''),
    measure: String(form.measure || ''),
    owner: String(form.owner || '合规管理部'),
    status: (form.status as CompRisk['status']) || '评估中'
  };
  cm2State.risks.unshift(row);
  addTrace(traceKey('cm2-risk', row.id), '新增合规风险', `${row.name}（${row.level}）`);
  toastOk('风险已登记（演示内存态），可在列表中继续评估');
  riskDepth.modalShow.value = false;
  loadRisks();
}

const obligationColumns = [
  {
    title: '义务',
    key: 'name',
    minWidth: 200,
    render: (o: Obligation) =>
      h('div', { class: 'cell-stack' }, [
        h('div', {}, o.name),
        o.changedFlag
          ? h('div', { class: 'sub' }, [h(NTag, { size: 'tiny', bordered: false, type: 'warning' }, () => '近期变化')])
          : null
      ])
  },
  { title: '来源', key: 'source', width: 110 },
  { title: '监管机构', key: 'regulator', width: 140 },
  { title: '国别', key: 'country', width: 90 },
  {
    title: '关联制度 / 控制',
    key: 'linked',
    minWidth: 180,
    render: (o: Obligation) => h('span', { class: 'ellipsis' }, `${o.linkedSystem} / ${o.linkedControl}`)
  },
  {
    title: '效力',
    key: 'status',
    width: 90,
    render: (o: Obligation) => h(LightTag, { tone: obligationStatusTone(o.status), text: o.status })
  },
  {
    title: '操作',
    key: 'ops',
    width: 190,
    fixed: 'right' as const,
    render: (o: Obligation) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openObligationEdit(o) }, () => '编辑'),
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', onClick: () => obligationDepth.openTraces(o.id) },
          () => '轨迹'
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => obligationDepth.remove(o.id, o.name) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除义务「${o.name}」？仅影响演示内存数据。`
          }
        )
      ])
  }
];

const riskColumns = [
  {
    title: '风险',
    key: 'name',
    minWidth: 200,
    render: (r: CompRisk) =>
      h('div', { class: 'cell-stack' }, [h('div', {}, r.name), h('div', { class: 'sub' }, r.obligationRef)])
  },
  {
    title: '等级',
    key: 'level',
    width: 90,
    render: (r: CompRisk) => h(LightTag, { tone: levelTone(r.level), text: r.level })
  },
  {
    title: '可能性×影响',
    key: 'score',
    width: 120,
    render: (r: CompRisk) => h('span', { class: 'mono' }, `${r.likelihood} × ${r.impact}`)
  },
  { title: '责任部门', key: 'owner', width: 130 },
  {
    title: '操作',
    key: 'ops',
    width: 190,
    fixed: 'right' as const,
    render: (r: CompRisk) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openRisk(r) }, () => '评估'),
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', onClick: () => riskDepth.openTraces(r.id) },
          () => '轨迹'
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => riskDepth.remove(r.id, r.name) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除风险「${r.name}」？仅影响演示内存数据。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="合规义务与风险评估" desc="合规义务库维护、合规风险评估与评估报告生成">
    <PageAiAdvice page-key="cm2/risk" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar v-if="activeTab === 'obligation'">
        <NInput
          v-model:value="oQuery.keyword"
          size="small"
          placeholder="义务 / 监管机构"
          clearable
          style="width: 200px"
        />
        <NSelect
          v-model:value="oQuery.domain"
          size="small"
          placeholder="领域"
          clearable
          :options="domainOptions"
          style="width: 150px"
        />
        <NSelect
          v-model:value="oQuery.country"
          size="small"
          placeholder="国别"
          clearable
          :options="countryOptions"
          style="width: 130px"
        />
        <NSelect
          v-model:value="oQuery.status"
          size="small"
          placeholder="效力状态"
          clearable
          :options="[
            { label: '有效', value: '有效' },
            { label: '修订', value: '修订' },
            { label: '废止', value: '废止' }
          ]"
          style="width: 120px"
        />
        <span class="switch-line">
          <NSwitch v-model:value="oQuery.changedOnly" size="small" />
          仅看变化提醒
        </span>
        <NButton size="small" type="primary" @click="openObligationEdit()">新增义务</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCurrentCsv">导出当前台账（CSV）</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <NTabs v-model:value="activeTab" type="line">
        <!-- 义务库 -->
        <NTabPane name="obligation" tab="合规义务库">
          <PanelCard title="义务清单" :extra="`共 ${obligationFiltered.length} 项`">
            <NDataTable
              class="dt"
              :columns="obligationColumns"
              :data="obligationFiltered"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(o: Obligation) => o.id"
            >
              <template #empty>
                <NEmpty description="暂无符合条件的义务，可新增合规义务并维护关联控制" size="small">
                  <template #extra>
                    <NButton size="small" type="primary" @click="openObligationEdit()">新增义务</NButton>
                  </template>
                </NEmpty>
              </template>
            </NDataTable>
          </PanelCard>
        </NTabPane>

        <!-- 合规风险 -->
        <NTabPane name="risk" tab="合规风险评估">
          <div class="two-col">
            <PanelCard title="风险热力（点击格子筛选明细）">
              <HeatmapMatrix
                :cells="heat"
                :active="activeCell"
                @cell="
                  (l, i) =>
                    (activeCell =
                      activeCell && activeCell.likelihood === l && activeCell.impact === i
                        ? null
                        : { likelihood: l, impact: i })
                "
              />
              <div v-if="activeCell" class="cell-hint">
                已筛选 可能性 {{ activeCell.likelihood }} × 影响 {{ activeCell.impact }}，
                <NButton text type="primary" size="tiny" @click="activeCell = null">清除筛选</NButton>
              </div>
            </PanelCard>
            <PanelCard title="风险清单" :extra="`${riskFiltered.length} 项`">
              <template #extra>
                <NButton size="small" type="primary" @click="riskDepth.openCreate">新增风险</NButton>
                <NButton size="small" @click="openReport">生成评估报告</NButton>
              </template>
              <NDataTable
                class="dt"
                :columns="riskColumns"
                :data="riskFiltered"
                :bordered="false"
                size="small"
                :pagination="false"
                :row-key="(r: CompRisk) => r.id"
              >
                <template #empty>
                  <NEmpty description="该格暂无风险，可新增风险并开展评估" size="small">
                    <template #extra>
                      <NButton size="small" type="primary" @click="riskDepth.openCreate">新增风险</NButton>
                    </template>
                  </NEmpty>
                </template>
              </NDataTable>
            </PanelCard>
          </div>
        </NTabPane>
      </NTabs>
    </NSpin>

    <!-- 义务抽屉 -->
    <NDrawer v-model:show="oDrawer.show" :width="560" placement="right">
      <NDrawerContent :title="oDrawer.editing ? '编辑义务' : '新增义务'" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              义务名称
              <i>*</i>
            </label>
            <NInput v-model:value="oDrawer.form.name" size="small" />
          </div>
          <div class="f-row">
            <label>领域</label>
            <NSelect v-model:value="oDrawer.form.domain" size="small" :options="domainOptions" />
          </div>
          <div class="f-row">
            <label>
              国别
              <i>*</i>
            </label>
            <NInput v-model:value="oDrawer.form.country" size="small" placeholder="境外业务必填" />
          </div>
          <div class="f-row">
            <label>来源层级</label>
            <NSelect
              v-model:value="oDrawer.form.source"
              size="small"
              :options="['法律', '行政法规', '部门规章', '国别规则', '内部制度'].map(s => ({ label: s, value: s }))"
            />
          </div>
          <div class="f-row">
            <label>监管机构</label>
            <NInput v-model:value="oDrawer.form.regulator" size="small" />
          </div>
          <div class="f-row">
            <label>效力状态</label>
            <NSelect
              v-model:value="oDrawer.form.status"
              size="small"
              :options="[
                { label: '有效', value: '有效' },
                { label: '修订', value: '修订' },
                { label: '废止', value: '废止' }
              ]"
            />
          </div>
          <div class="f-row">
            <label>关联制度</label>
            <NInput v-model:value="oDrawer.form.linkedSystem" size="small" />
          </div>
          <div class="f-row">
            <label>关联控制</label>
            <NInput v-model:value="oDrawer.form.linkedControl" size="small" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NPopconfirm
              v-if="oDrawer.editing"
              @positive-click="
                obligationDepth.remove(oDrawer.editing.id, oDrawer.editing.name);
                oDrawer.show = false;
              "
            >
              <template #trigger>
                <NButton size="small" type="error">删除</NButton>
              </template>
              确认删除该义务？仅影响演示内存数据。
            </NPopconfirm>
            <NButton v-if="oDrawer.editing" size="small" @click="obligationDepth.openTraces(oDrawer.editing.id)">
              操作轨迹
            </NButton>
            <NButton size="small" @click="oDrawer.show = false">取消</NButton>
            <NButton size="small" type="primary" @click="saveObligation">保存</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 风险评估抽屉 -->
    <NDrawer v-model:show="rDrawer.show" :width="560" placement="right">
      <NDrawerContent v-if="rDrawer.item" :title="`风险评估 · ${rDrawer.item.name}`" closable>
        <div class="form-grid">
          <div class="f-row">
            <label>可能性</label>
            <NSelect v-model:value="rDrawer.likelihood" size="small" :options="numOptions" />
          </div>
          <div class="f-row">
            <label>影响严重性</label>
            <NSelect v-model:value="rDrawer.impact" size="small" :options="numOptions" />
          </div>
          <div class="f-row span2">
            <label>实时定级</label>
            <LightTag :tone="levelTone(rLevel)" :text="rLevel" />
          </div>
          <div class="f-row span2">
            <label>原因机制</label>
            <NInput v-model:value="rDrawer.cause" type="textarea" :rows="2" size="small" />
          </div>
          <div class="f-row span2">
            <label>可能损失</label>
            <NInput :value="rDrawer.item.loss" disabled size="small" />
          </div>
          <div class="f-row span2">
            <label>处置建议</label>
            <NInput v-model:value="rDrawer.suggestion" type="textarea" :rows="2" size="small" />
          </div>
          <div class="f-row span2">
            <label>应对措施</label>
            <NInput v-model:value="rDrawer.measure" type="textarea" :rows="2" size="small" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NPopconfirm
              @positive-click="
                riskDepth.remove(rDrawer.item.id, rDrawer.item.name);
                rDrawer.show = false;
              "
            >
              <template #trigger>
                <NButton size="small" type="error">删除风险</NButton>
              </template>
              确认删除该风险？仅影响演示内存数据。
            </NPopconfirm>
            <NButton size="small" @click="riskDepth.openTraces(rDrawer.item.id)">操作轨迹</NButton>
            <NButton size="small" @click="rDrawer.show = false">取消</NButton>
            <NButton size="small" type="primary" @click="saveRisk">保存评估</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <DepthEditModal
      v-model:show="riskDepth.modalShow.value"
      title="新增合规风险"
      :fields="riskCreateFields"
      @save="saveRiskCreate"
    />
    <TraceDrawer
      v-model:show="obligationDepth.traceShow.value"
      :traces="obligationDepth.traceRows.value"
      title="合规义务操作轨迹"
    />
    <TraceDrawer
      v-model:show="riskDepth.traceShow.value"
      :traces="riskDepth.traceRows.value"
      title="合规风险操作轨迹"
    />

    <!-- 评估报告预览 -->
    <NModal v-model:show="reportShow" preset="card" :style="{ width: '640px' }" title="合规风险评估报告（预览）">
      <NEmpty v-if="!report.sections.length" description="暂无报告章节" size="small" />
      <div v-for="(s, i) in report.sections" :key="i" class="report-section">
        <div class="rs-title">{{ i + 1 }}. {{ s.title }}</div>
        <p class="rs-body">{{ s.body }}</p>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="reportShow = false">关闭</NButton>
          <NButton size="small" type="primary" :disabled="!report.sections.length" @click="exportReportWord">
            导出报告（Word）
          </NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.ops {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.switch-line {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--pv-text-2);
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
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.dt :deep(.sub) {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.ellipsis) {
  max-width: 220px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.two-col {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.cell-hint {
  margin-top: 10px;
  font-size: 12px;
  color: var(--pv-muted);
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 110px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.f-row.span2 {
  grid-column: 1 / -1;
}
.f-row label {
  color: var(--pv-text-2);
}
.f-row i {
  color: rgb(var(--error-color));
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.report-section {
  margin-bottom: 12px;
}
.rs-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 4px;
}
.rs-body {
  margin: 0;
  font-size: 12px;
  line-height: 1.7;
  color: var(--pv-text-2);
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
:deep(.n-tabs-nav) {
  margin-bottom: 12px;
}
@media (max-width: 1280px) {
  .two-col {
    grid-template-columns: 1fr;
  }
}
</style>
