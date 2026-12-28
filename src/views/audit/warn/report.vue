<script setup lang="ts">
// 20261225-chenweihua：FE-W28-04 预警报告与订阅。
// 模板 / 周期 / 状态筛选；生成报告（loading → 预览面板：事件总数、分级分布、处置率、TOP 指标）；
// 审核发布；订阅配置列表（开关启停 + 新增订阅弹窗）。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDatePicker,
  NEmpty,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NSwitch,
  NTag
} from 'naive-ui';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import { warnOpsApi } from '../api/warn-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { type C08Trace, c08AppendTrace, c08Traces } from '../demo/ext/depth-C08';
import type { WarnReport, WarnSubscription } from '../demo/ext/warn-ops';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditWarnReport' });

const STORE = 'warn.report';

const STATUS_MAP: Record<string, string> = { DRAFT: '草稿', GENERATED: '已生成', PUBLISHED: '已发布' };
const STATUS_OPTIONS = Object.entries(STATUS_MAP).map(([value, label]) => ({ label, value }));
const TEMPLATE_OPTIONS = ['周期报告', '专项分析', '对标报告'].map(v => ({ label: v, value: v }));
const PERIOD_OPTIONS = ['月度', '季度', '年度', '半年', '专项'].map(v => ({ label: v, value: v }));
const CHANNEL_OPTIONS = ['邮件', '企业消息', '短信'].map(v => ({ label: v, value: v }));

function statusTagType(status: string): 'default' | 'warning' | 'success' {
  if (status === 'DRAFT') return 'default';
  if (status === 'GENERATED') return 'warning';
  return 'success';
}

const loading = ref(false);
const err = ref('');
const rows = ref<WarnReport[]>([]);
const subs = ref<WarnSubscription[]>([]);
const selected = ref<WarnReport | null>(null);
const generatingId = ref('');
const publishingId = ref('');
const togglingId = ref('');
const removingId = ref('');
const previewTraces = ref<C08Trace[]>([]);
const reportModal = reactive({
  show: false,
  saving: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  periodTs: null as number | null,
  form: { title: '', template: '月度预警报告', period: '' }
});

function refreshPreviewTraces(): void {
  previewTraces.value = selected.value ? c08Traces(STORE, selected.value.id) : [];
}

function openReportCreate(): void {
  reportModal.mode = 'create';
  reportModal.id = '';
  reportModal.periodTs = null;
  reportModal.form = { title: '', template: '月度预警报告', period: '' };
  reportModal.show = true;
}

function openReportEdit(r: WarnReport): void {
  reportModal.mode = 'edit';
  reportModal.id = r.id;
  reportModal.form = { title: r.title, template: r.template, period: r.period };
  reportModal.periodTs = r.period ? new Date(`${r.period}-01T00:00:00`).getTime() : null;
  reportModal.show = true;
}

function onPeriodChange(ts: number | null): void {
  reportModal.periodTs = ts;
  if (ts) {
    const d = new Date(ts);
    reportModal.form.period = `${d.getFullYear()}-${`${d.getMonth() + 1}`.padStart(2, '0')}`;
  } else {
    reportModal.form.period = '';
  }
}

async function submitReport(): Promise<void> {
  const f = reportModal.form;
  if (!f.title.trim()) {
    toastError('请填写报告标题');
    return;
  }
  if (!f.period) {
    toastError('请选择报告周期');
    return;
  }
  reportModal.saving = true;
  try {
    if (reportModal.mode === 'create') {
      const id = await warnOpsApi.report.create({ ...f });
      c08AppendTrace(STORE, id, { action: '新建报告草稿', note: f.title.trim() });
      toastOk('报告草稿已创建，可生成预览（演示内存态）');
    } else {
      await warnOpsApi.report.update(reportModal.id, { ...f });
      c08AppendTrace(STORE, reportModal.id, { action: '编辑报告', note: f.title.trim() });
      toastOk('报告已保存（仅草稿可编辑）');
    }
    reportModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    reportModal.saving = false;
  }
}

async function removeReport(r: WarnReport): Promise<void> {
  removingId.value = r.id;
  try {
    await warnOpsApi.report.remove(r.id);
    c08AppendTrace(STORE, r.id, { action: '删除报告', note: r.title });
    toastOk('草稿报告已删除（已生成/发布报告受留痕保护）');
    if (selected.value?.id === r.id) selected.value = null;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    removingId.value = '';
  }
}

async function removeSub(s: WarnSubscription): Promise<void> {
  try {
    await warnOpsApi.report.subRemove(s.id);
    toastOk(`订阅「${s.name}」已删除`);
    await load();
  } catch (e) {
    toastError(e);
  }
}

const query = reactive({
  keyword: '',
  template: null as string | null,
  period: null as string | null,
  status: null as string | null
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, subList] = await Promise.all([
      warnOpsApi.report.page({
        keyword: query.keyword.trim() || undefined,
        template: query.template || undefined,
        period: query.period || undefined,
        status: query.status || undefined,
        pageNum: 1,
        pageSize: 50
      }),
      warnOpsApi.report.subscriptions()
    ]);
    rows.value = page.rows || [];
    subs.value = subList || [];
    if (!selected.value && rows.value.length) selected.value = rows.value[0];
    else if (selected.value) selected.value = rows.value.find(r => r.id === selected.value?.id) || null;
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    subs.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  load();
}

function reset(): void {
  query.keyword = '';
  query.template = null;
  query.period = null;
  query.status = null;
  load();
}

async function openReport(r: WarnReport): Promise<void> {
  selected.value = r;
  refreshPreviewTraces();
}

async function generate(r: WarnReport): Promise<void> {
  generatingId.value = r.id;
  try {
    const res = await warnOpsApi.report.generate(r.id);
    c08AppendTrace(STORE, r.id, { action: '生成报告', note: `生成 ${r.period} 期报告` });
    toastOk('报告已生成，预览已刷新');
    selected.value = res;
    refreshPreviewTraces();
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    generatingId.value = '';
  }
}

async function publish(r: WarnReport): Promise<void> {
  publishingId.value = r.id;
  try {
    const res = await warnOpsApi.report.publish(r.id);
    c08AppendTrace(STORE, r.id, { action: '发布报告', note: `发布 ${r.period} 期报告` });
    toastOk('报告已发布，订阅人将收到推送（演示态不实际推送）');
    selected.value = res;
    refreshPreviewTraces();
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    publishingId.value = '';
  }
}

function escHtml(v: string | number): string {
  return String(v).replace(/[&<>"']/g, ch => {
    const map: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return map[ch];
  });
}

/** 构造可独立打开/打印的报告 HTML（演示态数据快照） */
function buildReportHtml(r: WarnReport): string {
  const dist = [
    { label: '严重', value: r.critical, color: '#d03050' },
    { label: '高', value: r.high, color: '#f0a020' },
    { label: '中', value: r.medium, color: '#2080f0' },
    { label: '低', value: r.low, color: '#18a058' }
  ];
  const distRows = dist
    .map(d => {
      const pct = r.total ? Math.round((d.value / r.total) * 100) : 0;
      return `<tr><td>${d.label}</td><td>${d.value}</td><td>${pct}%</td></tr>`;
    })
    .join('');
  const topRows = r.topIndicators.length
    ? r.topIndicators
        .map(t => `<tr><td>${escHtml(t.name)}</td><td>${t.count}</td><td>${escHtml(t.value)}</td></tr>`)
        .join('')
    : '<tr><td colspan="3">暂无 TOP 指标</td></tr>';
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>${escHtml(r.title)}</title>
<style>body{font-family:"Microsoft YaHei",Arial,sans-serif;color:#1f2329;margin:32px;line-height:1.7}
h1{font-size:20px;margin:0 0 8px}.meta{color:#8a9099;font-size:12px;margin-bottom:20px}
.kpis{display:flex;gap:16px;margin:16px 0}.kpi{border:1px solid #e5e6eb;border-radius:8px;padding:12px 20px;min-width:140px}
.kpi b{font-size:24px;display:block}.kpi span{color:#8a9099;font-size:12px}
table{border-collapse:collapse;width:100%;margin:12px 0;font-size:13px}th,td{border:1px solid #e5e6eb;padding:8px 10px;text-align:left}
th{background:#f7f8fa}h2{font-size:15px;margin-top:24px}.foot{margin-top:32px;color:#8a9099;font-size:12px;border-top:1px solid #e5e6eb;padding-top:12px}</style></head>
<body><h1>${escHtml(r.title)}</h1>
<div class="meta">编号 ${escHtml(r.code)} · 模板 ${escHtml(r.template)} · 周期 ${escHtml(r.period)} · 状态 ${STATUS_MAP[r.status]} · 生成时间 ${escHtml(r.generatedAt || '—')}</div>
<div class="kpis"><div class="kpi"><b>${r.total}</b><span>事件总数</span></div><div class="kpi"><b>${r.handledRate}%</b><span>处置率</span></div>
<div class="kpi"><b>${r.critical + r.high}</b><span>严重/高风险</span></div></div>
<h2>分级分布</h2><table><thead><tr><th>级别</th><th>数量</th><th>占比</th></tr></thead><tbody>${distRows}</tbody></table>
<h2>TOP 预警指标</h2><table><thead><tr><th>指标</th><th>触发次数</th><th>当前值</th></tr></thead><tbody>${topRows}</tbody></table>
<div class="foot">本报告由 DDSOFT-OA 审计内控/GRC 演示环境生成，数据为前端演示内存态，不代表真实经营结果。</div>
</body></html>`;
}

/** 真实下载报告 HTML 文件 */
function exportReportHtml(): void {
  if (!selected.value) {
    toastError('请先选择报告');
    return;
  }
  const html = buildReportHtml(selected.value);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `预警报告-${selected.value.code}-${selected.value.period}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toastOk('报告 HTML 已下载，可直接用浏览器打开或打印为 PDF');
}

/** 打开打印窗口并调用浏览器打印（可另存为 PDF） */
function printReport(): void {
  if (!selected.value) {
    toastError('请先选择报告');
    return;
  }
  const win = window.open('', '_blank');
  if (!win) {
    toastError('浏览器拦截了打印窗口，请允许弹出窗口后重试');
    return;
  }
  win.document.open();
  win.document.write(buildReportHtml(selected.value));
  win.document.close();
  win.focus();
  window.setTimeout(() => {
    win.print();
  }, 350);
}

// ---------------- 订阅 ----------------

const subModal = reactive({ show: false, name: '', channel: '邮件', period: '月度', saving: false });

function openSubCreate(): void {
  subModal.name = '';
  subModal.channel = '邮件';
  subModal.period = '月度';
  subModal.show = true;
}

async function toggleSub(s: WarnSubscription): Promise<void> {
  togglingId.value = s.id;
  try {
    await warnOpsApi.report.subToggle(s.id);
    toastOk(s.enabled ? '订阅已停用' : '订阅已启用');
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    togglingId.value = '';
  }
}

async function submitSub(): Promise<void> {
  if (!subModal.name.trim()) {
    toastError('请填写订阅名称');
    return;
  }
  subModal.saving = true;
  try {
    await warnOpsApi.report.subCreate({
      name: subModal.name.trim(),
      channel: subModal.channel,
      period: subModal.period
    });
    toastOk('订阅已新增');
    subModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    subModal.saving = false;
  }
}

const levelDist = computed(() => {
  const r = selected.value;
  if (!r) return [];
  return [
    { label: '严重', value: r.critical, color: 'var(--pv-error)' },
    { label: '高', value: r.high, color: 'var(--pv-warning)' },
    { label: '中', value: r.medium, color: 'var(--pv-info)' },
    { label: '低', value: r.low, color: 'var(--pv-success)' }
  ];
});

const reportColumns = [
  { title: '编号', key: 'code', width: 128, render: (r: WarnReport) => h('span', { class: 'mono' }, r.code) },
  {
    title: '报告标题',
    key: 'title',
    minWidth: 180,
    render: (r: WarnReport) =>
      h('button', { class: 'link', type: 'button', onClick: () => openReport(r) }, () => r.title)
  },
  { title: '模板', key: 'template', width: 96 },
  { title: '周期', key: 'period', width: 80 },
  {
    title: '状态',
    key: 'status',
    width: 96,
    render: (r: WarnReport) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(r.status) }, () => STATUS_MAP[r.status])
  },
  {
    title: '生成时间',
    key: 'generatedAt',
    width: 130,
    render: (r: WarnReport) => h('span', { class: 'sub-text' }, r.generatedAt || '—')
  },
  {
    title: '操作',
    key: 'ops',
    width: 250,
    fixed: 'right' as const,
    render: (r: WarnReport) =>
      h('div', { class: 'ops' }, [
        h(
          NButton,
          {
            text: true,
            type: 'primary',
            size: 'tiny',
            loading: generatingId.value === r.id,
            onClick: () => generate(r)
          },
          () => (r.status === 'DRAFT' ? '生成' : '重新生成')
        ),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openReportEdit(r) }, () => '编辑'),
        r.status === 'GENERATED'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => publish(r) },
              {
                trigger: () =>
                  h(
                    NButton,
                    {
                      text: true,
                      type: 'success',
                      size: 'tiny',
                      loading: publishingId.value === r.id
                    },
                    () => '发布'
                  ),
                default: () => `确认发布报告「${r.title}」？发布后订阅人将收到推送。`
              }
            )
          : h(
              NButton,
              { text: true, type: 'success', size: 'tiny', disabled: true, title: '仅已生成报告可发布' },
              () => (r.status === 'PUBLISHED' ? '已发布' : '发布')
            ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeReport(r) },
          {
            trigger: () =>
              h(NButton, { text: true, type: 'error', size: 'tiny', loading: removingId.value === r.id }, () => '删除'),
            default: () => `确认删除草稿报告「${r.title}」？已生成/发布报告受留痕保护。`
          }
        )
      ])
  }
];

function reportRowClass(r: WarnReport): string {
  return selected.value?.id === r.id ? 'active' : '';
}
</script>

<template>
  <AuditPage title="预警报告" desc="预警事件周期 / 专项 / 对标报告：生成预览、分级分布、处置率与订阅配置">
    <PageAiAdvice page-key="warn/report" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="报告标题 / 编号 / 发布人"
          clearable
          class="f-keyword"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.template"
          size="small"
          placeholder="报告模板"
          clearable
          class="f-template"
          :options="TEMPLATE_OPTIONS"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.period"
          size="small"
          placeholder="周期"
          clearable
          class="f-period"
          :options="PERIOD_OPTIONS"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          class="f-status"
          :options="STATUS_OPTIONS"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openReportCreate">新建报告</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="layout">
      <div class="card">
        <NSpin :show="loading">
          <NDataTable
            class="dt"
            :columns="reportColumns"
            :data="rows"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: WarnReport) => r.id"
            :row-class-name="reportRowClass"
          >
            <template #empty>
              <NEmpty description="暂无预警报告，可新建草稿后生成" size="small">
                <NButton size="small" type="primary" @click="openReportCreate">新建报告</NButton>
              </NEmpty>
            </template>
          </NDataTable>
        </NSpin>
      </div>

      <div class="side">
        <div class="card preview">
          <div class="panel-head">
            <span class="panel-title">报告预览</span>
            <span class="preview-actions">
              <span class="panel-hint">{{ selected ? selected.period : '未选择报告' }}</span>
              <NButton size="tiny" ghost type="primary" :disabled="!selected" @click="exportReportHtml">
                下载 HTML
              </NButton>
              <NButton size="tiny" ghost type="primary" :disabled="!selected" @click="printReport">打印 / PDF</NButton>
              <NButton
                size="tiny"
                ghost
                type="primary"
                :disabled="!selected"
                @click="selected && openReportEdit(selected)"
              >
                编辑
              </NButton>
              <NPopconfirm v-if="selected" @positive-click="removeReport(selected)">
                <template #trigger>
                  <NButton size="tiny" ghost type="error">删除</NButton>
                </template>
                确认删除该草稿报告？已生成/发布报告受留痕保护。
              </NPopconfirm>
            </span>
          </div>
          <template v-if="selected">
            <div class="kpi-row">
              <div class="kpi">
                <div class="kpi-label">事件总数</div>
                <div class="kpi-value">{{ selected.total }}</div>
              </div>
              <div class="kpi">
                <div class="kpi-label">处置率</div>
                <div class="kpi-value">
                  {{ selected.handledRate }}
                  <small>%</small>
                </div>
              </div>
            </div>

            <div class="block">
              <label>分级分布</label>
              <div class="dist">
                <div v-for="d in levelDist" :key="d.label" class="dist-row">
                  <span class="dist-label">{{ d.label }}</span>
                  <div class="dist-track">
                    <div
                      class="dist-fill"
                      :style="{
                        width: (selected.total ? (d.value / selected.total) * 100 : 0) + '%',
                        background: d.color
                      }"
                    />
                  </div>
                  <span class="dist-val">{{ d.value }}</span>
                </div>
              </div>
            </div>

            <div class="block">
              <label>TOP 指标</label>
              <div v-if="selected.topIndicators.length" class="top-list">
                <div v-for="t in selected.topIndicators" :key="t.name" class="top-row">
                  <span class="top-name">{{ t.name }}</span>
                  <span class="top-meta">{{ t.count }} 起 · 当前 {{ t.value }}</span>
                </div>
              </div>
              <NEmpty v-else description="生成后展示 TOP 指标" size="small" />
            </div>

            <div class="block">
              <label>操作留痕（演示内存态）</label>
              <div v-for="(t, i) in previewTraces" :key="i" class="trace-row">
                <span class="trace-time">{{ t.at }}</span>
                <NTag size="tiny" :bordered="false" type="success">{{ t.action }}</NTag>
                <span class="trace-by">{{ t.operator }}</span>
                <span v-if="t.note" class="trace-note">{{ t.note }}</span>
              </div>
              <NEmpty v-if="!previewTraces.length" description="本次会话暂无写操作留痕" size="small" />
            </div>
          </template>
          <NEmpty v-else description="选择左侧报告查看预览，或新建报告草稿" size="small">
            <NButton size="small" type="primary" @click="openReportCreate">新建报告</NButton>
          </NEmpty>
        </div>

        <div class="card">
          <div class="panel-head">
            <span class="panel-title">订阅配置</span>
            <NButton size="tiny" type="primary" @click="openSubCreate">新增订阅</NButton>
          </div>
          <div class="sub-list">
            <div v-for="s in subs" :key="s.id" class="sub-row">
              <div class="sub-main">
                <div class="sub-name">{{ s.name }}</div>
                <div class="sub-meta">{{ s.channel }} · {{ s.period }}</div>
              </div>
              <NSwitch :value="s.enabled" size="small" :loading="togglingId === s.id" @update:value="toggleSub(s)" />
              <NPopconfirm @positive-click="removeSub(s)">
                <template #trigger>
                  <NButton text size="tiny" type="error">删除</NButton>
                </template>
                确认删除订阅「{{ s.name }}」？
              </NPopconfirm>
            </div>
            <div v-if="!subs.length">
              <NEmpty description="暂无订阅，可新增推送订阅" size="small">
                <NButton size="tiny" type="primary" @click="openSubCreate">新增订阅</NButton>
              </NEmpty>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 新增订阅 -->
    <NModal v-model:show="subModal.show" preset="card" class="sub-modal" title="新增订阅">
      <div class="form-block">
        <label>订阅名称</label>
        <NInput v-model:value="subModal.name" size="small" placeholder="部门 / 岗位 / 负责人" />
        <label>推送渠道</label>
        <NSelect v-model:value="subModal.channel" size="small" :options="CHANNEL_OPTIONS" />
        <label>推送周期</label>
        <NSelect v-model:value="subModal.period" size="small" :options="PERIOD_OPTIONS" />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="subModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="subModal.saving" @click="submitSub">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 新建 / 编辑报告草稿 -->
    <NModal
      v-model:show="reportModal.show"
      preset="card"
      class="report-modal"
      :title="reportModal.mode === 'create' ? '新建预警报告' : '编辑报告草稿'"
    >
      <div class="form-block">
        <label>
          报告标题
          <i>*</i>
        </label>
        <NInput
          v-model:value="reportModal.form.title"
          size="small"
          maxlength="80"
          placeholder="如：2026 年 12 月预警监测月报"
        />
        <label>报告模板</label>
        <NSelect v-model:value="reportModal.form.template" size="small" :options="TEMPLATE_OPTIONS" />
        <label>
          报告周期
          <i>*</i>
        </label>
        <NDatePicker
          :value="reportModal.periodTs"
          type="month"
          size="small"
          class="full"
          clearable
          @update:value="onPeriodChange"
        />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="reportModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="reportModal.saving" @click="submitReport">保存草稿</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.f-keyword {
  width: 220px;
}
.f-template {
  width: 130px;
}
.f-period {
  width: 100px;
}
.f-status {
  width: 110px;
}
.sub-modal {
  width: 480px;
  max-width: calc(100vw - 32px);
}
.preview-actions {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.side {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
/* 20261227-chenweihua：列内卡片平分列高，撑满整列避免底部留空 */
.side > .card {
  flex: 1 1 0;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  min-width: 0;
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.panel-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.panel-hint {
  font-size: 12px;
  color: var(--pv-muted);
}
/* 20261227-chenweihua：--pv-fill 是半透明色，表头和选中行必须叠加在不透明的卡片底色上，
   否则固定列的“操作”列横向滚动时会透出下层文字，与表头/单元格叠在一起 */
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.n-data-table-tr.active .n-data-table-td) {
  background: var(--pv-fill);
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.sub-text) {
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.link) {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.dt :deep(.link:hover) {
  color: var(--pv-primary);
  text-decoration: underline;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.kpi-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 12px;
}
.kpi {
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.kpi-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.kpi-value {
  margin-top: 4px;
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-value small {
  font-size: 13px;
  font-weight: 500;
  color: var(--pv-muted);
}
.block {
  margin-bottom: 12px;
}
.block label {
  display: block;
  margin-bottom: 6px;
  font-size: 12px;
  color: var(--pv-muted);
}
.dist {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.dist-row {
  display: grid;
  grid-template-columns: 48px minmax(0, 1fr) 36px;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
.dist-label {
  color: var(--pv-text-2);
}
.dist-track {
  height: 8px;
  border-radius: 2px;
  background: var(--pv-fill);
  overflow: hidden;
}
.dist-fill {
  height: 100%;
  border-radius: 2px;
}
.dist-val {
  text-align: right;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.top-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.top-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.top-name {
  color: var(--pv-text);
  font-size: 12px;
}
.top-meta {
  color: var(--pv-muted);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}
.sub-list {
  display: flex;
  flex-direction: column;
}
.sub-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.sub-row:last-child {
  border-bottom: 0;
}
.sub-main {
  min-width: 0;
}
.sub-name {
  color: var(--pv-text);
  font-size: 12px;
}
.sub-meta {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.muted {
  color: var(--pv-muted);
  font-size: 12px;
}
.form-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.form-block label {
  font-size: 12px;
  color: var(--pv-text-2);
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: 1fr;
  }
}
.trace-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 6px 0;
  border-bottom: 1px dashed var(--pv-border-soft);
  font-size: 12px;
}
.trace-time {
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.trace-by {
  color: var(--pv-text-2);
}
.trace-note {
  flex-basis: 100%;
  color: var(--pv-text);
}
.report-modal {
  width: 520px;
  max-width: calc(100vw - 32px);
}
.form-block label i {
  color: var(--pv-error);
  font-style: normal;
}
.full {
  width: 100%;
}
</style>
