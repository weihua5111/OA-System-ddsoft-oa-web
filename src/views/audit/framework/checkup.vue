<script setup lang="ts">
// 20261226：需求追溯 FE-W41-01（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：FE-W41 框架对标体检。
// 框架选择（基本规范 5 要素 / COSO IC 2013 17 原则 / COSO ERM 2017 20 原则 / ISO 19600）+ 评估范围 + 填写进度；
// 左侧要素树（得分徽标），中间原则列表（星级 1–5、证据状态、备注），右侧评分汇总；保存 / 生成体检报告为内存操作。
import { computed, defineOptions, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import AuditGlyph from '../components/AuditGlyph.vue';
import PanelCard from '../components/PanelCard.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { frmApi } from '../api/frm-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { c12Advice, downloadCsv, fileStamp, pushTrace } from '../demo/ext/depth-C12';
import type { DepthTrace } from '../demo/ext/depth-C12';
import type { EvidenceStatus, Framework, FwComponent, FwPrinciple } from '../demo/ext/frm-core';

defineOptions({ name: 'FrameworkCheckup' });

const traces = ref<DepthTrace[]>([]);
function addTrace(action: string, note?: string): void {
  pushTrace(traces.value, action, { note });
}

const loading = ref(false);
const err = ref('');
const frameworks = ref<Framework[]>([]);
const components = ref<Array<FwComponent & { score: number; count: number }>>([]);
const principles = ref<FwPrinciple[]>([]);
const summary = reactive({ total: 0, filled: 0, avgScore: 0, readyCount: 0, partialCount: 0, missingCount: 0 });
const activeFw = ref('basic');
const activeComponent = ref<string | null>(null);

const EVIDENCE_MAP: Record<EvidenceStatus, string> = { READY: '证据齐备', PARTIAL: '部分齐备', MISSING: '证据缺失' };
const EVIDENCE_OPTIONS = [
  { label: '证据齐备', value: 'READY' },
  { label: '部分齐备', value: 'PARTIAL' },
  { label: '证据缺失', value: 'MISSING' }
];
const SCORE_OPTIONS = [5, 4, 3, 2, 1].map(v => ({ label: `${v} 分`, value: v }));

const EVIDENCE_TAG_TYPE: Record<EvidenceStatus, 'success' | 'warning' | 'error'> = {
  READY: 'success',
  PARTIAL: 'warning',
  MISSING: 'error'
};
function evidenceTagType(s: EvidenceStatus): 'success' | 'warning' | 'error' {
  return EVIDENCE_TAG_TYPE[s];
}

const frameworkOptions = computed(() =>
  frameworks.value.map(f => ({ label: `${f.name}（${f.principleLabel}）`, value: f.code }))
);
const currentFramework = computed(() => frameworks.value.find(f => f.code === activeFw.value));

const filteredPrinciples = computed(() => {
  if (!activeComponent.value) return principles.value;
  return principles.value.filter(p => p.componentCode === activeComponent.value);
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [fwList, compList, principleList, sum] = await Promise.all([
      frmApi.frameworks(),
      frmApi.components(activeFw.value),
      frmApi.principles(activeFw.value),
      frmApi.summary(activeFw.value)
    ]);
    frameworks.value = fwList;
    components.value = compList;
    principles.value = principleList;
    Object.assign(summary, sum);
    activeComponent.value = null;
  } catch (e) {
    err.value = errText(e);
    components.value = [];
    principles.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function switchFramework(code: string): Promise<void> {
  activeFw.value = code;
  await load();
}

function selectComponent(code: string): void {
  activeComponent.value = activeComponent.value === code ? null : code;
}

// ---------------- 评分编辑抽屉 ----------------

const detail = reactive({
  show: false,
  item: null as FwPrinciple | null,
  saving: false,
  form: { score: 1, evidenceStatus: 'PARTIAL' as EvidenceStatus, remark: '' }
});

function openEdit(p: FwPrinciple): void {
  detail.item = p;
  detail.form = { score: p.score, evidenceStatus: p.evidenceStatus, remark: p.remark };
  detail.show = true;
}

async function submitEdit(): Promise<void> {
  if (!detail.item) return;
  detail.saving = true;
  try {
    await frmApi.update(detail.item.id, { ...detail.form });
    toastOk('评分已保存');
    addTrace(
      '保存原则评分',
      `${detail.item.nameZh}：${detail.form.score} 分 / ${EVIDENCE_MAP[detail.form.evidenceStatus]}`
    );
    detail.show = false;
    await load();
  } catch (caught) {
    toastError(errText(caught, '评分保存失败'));
  } finally {
    detail.saving = false;
  }
}

const batchSaving = ref(false);

/** 批量保存：将当前框架全部原则评分逐条写回演示内存库（幂等），并刷新汇总 */
async function saveAll(): Promise<void> {
  if (!principles.value.length) {
    toastError('当前框架暂无可保存的原则条目');
    return;
  }
  batchSaving.value = true;
  try {
    await Promise.all(
      principles.value.map(p =>
        frmApi.update(p.id, { score: p.score, evidenceStatus: p.evidenceStatus, remark: p.remark || '' })
      )
    );
    toastOk(`已批量保存 ${principles.value.length} 条原则评分并留痕`);
    addTrace('批量保存评分', `${currentFramework.value?.name || activeFw.value}：共 ${principles.value.length} 项`);
    await load();
  } catch (caught) {
    toastError(errText(caught, '批量保存失败'));
  } finally {
    batchSaving.value = false;
  }
}

function escapeHtml(text: unknown): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** 真实导出：生成可直接用浏览器/Word 打开的框架体检 HTML 报告并下载 */
function generateReport(): void {
  const fw = currentFramework.value;
  const componentRows = components.value
    .map(
      c =>
        `<tr><td>${escapeHtml(c.name)}</td><td style="text-align:center">${c.count}</td><td style="text-align:right">${c.score.toFixed(
          1
        )}</td></tr>`
    )
    .join('');
  const principleRows = principles.value
    .map(
      p => `<tr>
        <td>${escapeHtml(p.nameZh)}<div class="en">${escapeHtml(p.nameEn)}</div></td>
        <td style="text-align:center">${p.score} / 5</td>
        <td style="text-align:center">${escapeHtml(EVIDENCE_MAP[p.evidenceStatus])}</td>
        <td>${escapeHtml(p.remark || '—')}</td>
      </tr>`
    )
    .join('');
  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<title>框架对标体检报告 - ${escapeHtml(fw?.name || activeFw.value)}</title>
<style>
  body { font-family: "Microsoft YaHei", "PingFang SC", sans-serif; color: #1f2937; margin: 32px; line-height: 1.7; }
  h1 { font-size: 20px; text-align: center; margin-bottom: 4px; }
  .sub { text-align: center; color: #6b7280; font-size: 12px; margin-bottom: 20px; }
  .kpis { display: flex; gap: 12px; margin: 16px 0; }
  .kpi { flex: 1; border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px; text-align: center; }
  .kpi .v { font-size: 20px; font-weight: 700; color: #1d4ed8; }
  .kpi .l { font-size: 12px; color: #6b7280; }
  table { border-collapse: collapse; width: 100%; margin: 12px 0; font-size: 12px; }
  th, td { border: 1px solid #d1d5db; padding: 7px 10px; text-align: left; vertical-align: top; }
  th { background: #f3f4f6; }
  .en { color: #9ca3af; font-size: 11px; }
  h2 { font-size: 15px; margin-top: 24px; }
  .foot { margin-top: 28px; color: #9ca3af; font-size: 12px; text-align: right; }
</style>
</head>
<body>
  <h1>内控框架对标体检报告</h1>
  <div class="sub">框架：${escapeHtml(fw?.name || activeFw.value)} | ${escapeHtml(
    fw?.scope || ''
  )} | 导出时间：${dayjs().format('YYYY-MM-DD HH:mm:ss')}</div>
  <div class="kpis">
    <div class="kpi"><div class="v">${summary.filled}/${summary.total}</div><div class="l">已评原则</div></div>
    <div class="kpi"><div class="v">${summary.avgScore.toFixed(1)}</div><div class="l">平均得分</div></div>
    <div class="kpi"><div class="v">${summary.readyCount}</div><div class="l">证据齐备</div></div>
    <div class="kpi"><div class="v">${summary.partialCount}</div><div class="l">部分齐备</div></div>
    <div class="kpi"><div class="v">${summary.missingCount}</div><div class="l">证据缺失</div></div>
  </div>
  <h2>一、要素 / 组件得分</h2>
  <table><thead><tr><th>组件</th><th style="text-align:center">原则数</th><th style="text-align:right">平均分</th></tr></thead>
  <tbody>${componentRows}</tbody></table>
  <h2>二、原则评分明细（${principles.value.length} 项）</h2>
  <table><thead><tr><th>原则</th><th style="text-align:center">评分</th><th style="text-align:center">证据状态</th><th>备注</th></tr></thead>
  <tbody>${principleRows}</tbody></table>
  <div class="foot">DDSOFT-OA 内控审计 / GRC 演示态数据，仅用于产品演示</div>
</body>
</html>`;
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `框架体检报告-${activeFw.value}-${dayjs().format('YYYYMMDDHHmm')}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toastOk('体检报告已导出为 HTML 文件');
  addTrace('导出 HTML 体检报告', `${fw?.name || activeFw.value}：${principles.value.length} 项原则`);
}

/** 导出当前框架全部原则明细 CSV（筛选全量，带 BOM，Excel 可直接打开） */
function exportCsv(): void {
  if (!principles.value.length) {
    toastError('当前框架暂无体检项可导出');
    return;
  }
  const headers = ['体检项ID', '所属要素', '原则/要求', '英文名称', '评分(1-5)', '证据状态', '证据份数', '备注'];
  const rows = principles.value.map(p => [
    p.id,
    p.componentName,
    p.nameZh,
    p.nameEn,
    p.score,
    EVIDENCE_MAP[p.evidenceStatus],
    p.evidenceCount,
    p.remark || ''
  ]);
  downloadCsv(`框架体检明细-${activeFw.value}-${fileStamp()}.csv`, headers, rows);
  toastOk(`已导出 ${rows.length} 条体检明细 CSV`);
  addTrace('导出体检明细 CSV', `${currentFramework.value?.name || activeFw.value}：${rows.length} 条`);
}

function stars(_score?: number): number[] {
  return [1, 2, 3, 4, 5];
}

// ---------------- 体检项（原则）维护 ----------------

const componentOptions = computed(() =>
  components.value.map(c => ({ label: `${c.name}（${c.count} 项）`, value: c.code }))
);

const pm = reactive({
  show: false,
  saving: false,
  id: '' as string,
  form: {
    frameworkCode: activeFw.value,
    componentCode: '' as string,
    nameZh: '',
    nameEn: '',
    score: 0,
    evidenceStatus: 'MISSING' as EvidenceStatus,
    evidenceCount: 0,
    remark: ''
  }
});

function openPrincipleCreate(): void {
  pm.id = '';
  pm.form = {
    frameworkCode: activeFw.value,
    componentCode: activeComponent.value || components.value[0]?.code || '',
    nameZh: '',
    nameEn: '',
    score: 0,
    evidenceStatus: 'MISSING',
    evidenceCount: 0,
    remark: ''
  };
  pm.show = true;
}

function openPrincipleEdit(p: FwPrinciple): void {
  pm.id = p.id;
  pm.form = {
    frameworkCode: p.frameworkCode,
    componentCode: p.componentCode,
    nameZh: p.nameZh,
    nameEn: p.nameEn,
    score: p.score,
    evidenceStatus: p.evidenceStatus,
    evidenceCount: p.evidenceCount,
    remark: p.remark
  };
  pm.show = true;
}

async function submitPrinciple(): Promise<void> {
  if (!pm.form.nameZh.trim()) {
    toastError('请填写体检项名称');
    return;
  }
  if (!pm.form.componentCode) {
    toastError('请选择所属要素 / 组件');
    return;
  }
  pm.saving = true;
  try {
    const id = await frmApi.principleSave({ ...pm.form, id: pm.id || undefined });
    toastOk(pm.id ? '体检项已更新' : '体检项已新增');
    addTrace(pm.id ? '编辑体检项' : '新增体检项', pm.form.nameZh);
    pm.show = false;
    await load();
    if (id && !pm.id) activeComponent.value = pm.form.componentCode;
  } catch (caught) {
    toastError(errText(caught, '体检项保存失败'));
  } finally {
    pm.saving = false;
  }
}

async function removePrinciple(p: FwPrinciple): Promise<void> {
  try {
    await frmApi.principleRemove(p.id);
    toastOk('体检项已删除');
    addTrace('删除体检项', p.nameZh);
    await load();
  } catch (caught) {
    toastError(errText(caught, '删除失败'));
  }
}

// ---------------- 要素 / 组件维护 ----------------

const cm = reactive({ show: false, saving: false, code: '', name: '', nameEn: '' });

function openComponentCreate(): void {
  cm.code = '';
  cm.name = '';
  cm.nameEn = '';
  cm.show = true;
}

function openComponentEdit(c: FwComponent): void {
  cm.code = c.code;
  cm.name = c.name;
  cm.nameEn = c.nameEn;
  cm.show = true;
}

async function submitComponent(): Promise<void> {
  if (!cm.name.trim()) {
    toastError('请填写要素名称');
    return;
  }
  cm.saving = true;
  try {
    await frmApi.componentSave({
      code: cm.code || undefined,
      frameworkCode: activeFw.value,
      name: cm.name,
      nameEn: cm.nameEn
    });
    toastOk(cm.code ? '要素已更新' : '要素已新增');
    addTrace(cm.code ? '编辑要素' : '新增要素', cm.name);
    cm.show = false;
    await load();
  } catch (caught) {
    toastError(errText(caught, '要素保存失败'));
  } finally {
    cm.saving = false;
  }
}

async function removeComponent(c: FwComponent & { count: number }): Promise<void> {
  try {
    await frmApi.componentRemove(c.code);
    toastOk('要素已删除');
    addTrace('删除要素', c.name);
    if (activeComponent.value === c.code) activeComponent.value = null;
    await load();
  } catch (caught) {
    toastError(errText(caught, '要素删除失败（其下存在体检项时须先迁移或删除）'));
  }
}
</script>

<template>
  <AuditPage
    title="框架对标体检"
    desc="对照内控基本规范、COSO IC 2013、COSO ERM 2017 与 ISO 19600 评估要素与原则的落地情况，支持体检项与要素维护、评分留痕、批量保存与报告导出。演示态写操作仅保存在前端内存，刷新页面后复位。"
  >
    <AiAdvice :advice="c12Advice('framework/checkup')" page-key="framework/checkup" />
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsv">导出明细 CSV</NButton>
      <NPopconfirm @positive-click="saveAll">
        <template #trigger>
          <NButton size="small" :loading="batchSaving">批量保存评分</NButton>
        </template>
        确认将当前框架全部原则评分批量写回并留痕？
      </NPopconfirm>
      <NButton size="small" type="primary" @click="generateReport">导出体检报告（HTML）</NButton>
    </template>

    <div class="topbar">
      <div class="topbar-main">
        <NSelect
          v-model:value="activeFw"
          size="small"
          :options="frameworkOptions"
          style="width: 320px"
          @update:value="switchFramework"
        />
        <span class="scope">评估范围：{{ currentFramework?.scope || '-' }}</span>
      </div>
      <div class="progress">
        <div class="progress-text">
          已填 {{ summary.filled }} / {{ summary.total }} 项 · 均分 {{ summary.avgScore.toFixed(1) }}
        </div>
        <div class="progress-track">
          <div
            class="progress-fill"
            :style="{ width: `${summary.total ? (summary.filled / summary.total) * 100 : 0}%` }"
          ></div>
        </div>
      </div>
    </div>

    <div v-if="err" class="err">
      <span>加载失败：{{ err }}</span>
      <NButton size="tiny" type="primary" ghost @click="load">重试</NButton>
    </div>

    <div class="layout">
      <!-- 要素树 -->
      <aside class="tree-panel">
        <div class="panel-title panel-head">
          <span>要素 / 组件</span>
          <NButton size="tiny" type="primary" text @click="openComponentCreate">新增</NButton>
        </div>
        <NEmpty v-if="!components.length" description="暂无要素，点击右上角新增" size="small" />
        <div
          v-for="c in components"
          :key="c.code"
          class="tree-item"
          :class="{ active: activeComponent === c.code }"
          @click="selectComponent(c.code)"
        >
          <div class="tree-name">{{ c.name }}</div>
          <div class="tree-meta">
            <span class="tree-count">{{ c.count }} 项</span>
            <span class="tree-score">{{ c.score.toFixed(1) }}</span>
            <span class="row-ops" @click.stop>
              <NButton size="tiny" text type="primary" @click="openComponentEdit(c)">编辑</NButton>
              <NPopconfirm @positive-click="removeComponent(c)">
                <template #trigger>
                  <NButton size="tiny" text type="error">删除</NButton>
                </template>
                删除要素「{{ c.name }}」？其下存在体检项时将被阻断。
              </NPopconfirm>
            </span>
          </div>
        </div>
      </aside>

      <!-- 原则列表 -->
      <div class="panel">
        <div class="panel-title panel-head">
          <span>原则 / 要求清单（{{ filteredPrinciples.length }}）</span>
          <NButton size="tiny" type="primary" text @click="openPrincipleCreate">新增体检项</NButton>
        </div>
        <NSpin :show="loading">
          <div v-if="!filteredPrinciples.length" class="empty-add">
            <NEmpty description="暂无体检项，可新增框架原则 / 要求" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openPrincipleCreate">新增体检项</NButton>
              </template>
            </NEmpty>
          </div>
          <div v-for="p in filteredPrinciples" :key="p.id" class="principle-row" @click="openEdit(p)">
            <div class="principle-main">
              <div class="principle-name">{{ p.nameZh }}</div>
              <div class="principle-en">{{ p.nameEn }}</div>
            </div>
            <div class="principle-side">
              <div class="stars">
                <AuditGlyph v-for="s in stars(p.score)" :key="s" name="star" :size="12" class="star" :class="{ on: s <= p.score }" />
              </div>
              <NTag size="tiny" :bordered="false" :type="evidenceTagType(p.evidenceStatus)">
                {{ EVIDENCE_MAP[p.evidenceStatus] }}
              </NTag>
              <span class="principle-evidence">{{ p.evidenceCount }} 份证据</span>
              <span class="row-ops" @click.stop>
                <NButton size="tiny" text type="primary" @click="openPrincipleEdit(p)">维护</NButton>
                <NPopconfirm @positive-click="removePrinciple(p)">
                  <template #trigger>
                    <NButton size="tiny" text type="error">删除</NButton>
                  </template>
                  确认删除体检项「{{ p.nameZh }}」？删除后不可恢复（演示内存态）。
                </NPopconfirm>
              </span>
            </div>
            <div class="principle-remark">{{ p.remark || '—' }}</div>
          </div>
        </NSpin>
      </div>

      <!-- 汇总 -->
      <aside class="summary-panel">
        <div class="panel-title">评分汇总</div>
        <div class="summary-stat">
          <div class="stat-label">平均得分</div>
          <div class="stat-value">{{ summary.avgScore.toFixed(1) }}</div>
        </div>
        <div class="summary-list">
          <div class="summary-row">
            <span>证据齐备</span>
            <span class="num">{{ summary.readyCount }}</span>
          </div>
          <div class="summary-row">
            <span>部分齐备</span>
            <span class="num">{{ summary.partialCount }}</span>
          </div>
          <div class="summary-row">
            <span>证据缺失</span>
            <span class="num">{{ summary.missingCount }}</span>
          </div>
          <div class="summary-row">
            <span>已填 / 总数</span>
            <span class="num">{{ summary.filled }} / {{ summary.total }}</span>
          </div>
        </div>
        <div class="summary-note">点击原则条目可调整星级、证据状态与备注。</div>
      </aside>
    </div>

    <!-- 评分编辑抽屉 -->
    <NDrawer v-model:show="detail.show" :width="480" placement="right">
      <NDrawerContent v-if="detail.item" title="原则评分" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.nameZh }}</div>
          <div class="d-en">{{ detail.item.nameEn }}</div>
        </div>
        <div class="form-grid">
          <div class="f-row">
            <label>评分（1–5）</label>
            <NSelect v-model:value="detail.form.score" size="small" :options="SCORE_OPTIONS" />
          </div>
          <div class="f-row">
            <label>证据状态</label>
            <NSelect v-model:value="detail.form.evidenceStatus" size="small" :options="EVIDENCE_OPTIONS" />
          </div>
          <div class="f-row span2">
            <label>备注</label>
            <NInput v-model:value="detail.form.remark" type="textarea" size="small" :rows="3" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="detail.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="detail.saving" @click="submitEdit">保存评分</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 体检项新增 / 编辑 -->
    <NModal v-model:show="pm.show" preset="card" :title="pm.id ? '编辑体检项' : '新增体检项'" style="width: 580px">
      <div class="m-form">
        <div class="f-row">
          <label>所属要素 / 组件 *</label>
          <NSelect
            v-model:value="pm.form.componentCode"
            size="small"
            :options="componentOptions"
            placeholder="请选择要素"
          />
        </div>
        <div class="f-row">
          <label>体检项名称 *</label>
          <NInput v-model:value="pm.form.nameZh" size="small" maxlength="120" placeholder="如：控制环境—治理与监督" />
        </div>
        <div class="f-row">
          <label>英文名称</label>
          <NInput v-model:value="pm.form.nameEn" size="small" maxlength="200" placeholder="可选" />
        </div>
        <div class="f-row two">
          <div>
            <label>评分（0–5，0 未评）</label>
            <NInputNumber v-model:value="pm.form.score" size="small" :min="0" :max="5" :step="1" style="width: 100%" />
          </div>
          <div>
            <label>证据份数</label>
            <NInputNumber
              v-model:value="pm.form.evidenceCount"
              size="small"
              :min="0"
              :max="999"
              :step="1"
              style="width: 100%"
            />
          </div>
        </div>
        <div class="f-row">
          <label>证据状态</label>
          <NSelect v-model:value="pm.form.evidenceStatus" size="small" :options="EVIDENCE_OPTIONS" />
        </div>
        <div class="f-row">
          <label>备注</label>
          <NInput v-model:value="pm.form.remark" type="textarea" size="small" :rows="3" maxlength="500" show-count />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="pm.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="pm.saving" @click="submitPrinciple">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 要素新增 / 编辑 -->
    <NModal v-model:show="cm.show" preset="card" :title="cm.code ? '编辑要素' : '新增要素 / 组件'" style="width: 480px">
      <div class="m-form">
        <div class="f-row">
          <label>要素名称 *</label>
          <NInput v-model:value="cm.name" size="small" maxlength="60" placeholder="如：内部环境、风险评估" />
        </div>
        <div class="f-row">
          <label>英文名称</label>
          <NInput v-model:value="cm.nameEn" size="small" maxlength="120" placeholder="可选" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="cm.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="cm.saving" @click="submitComponent">保存</NButton>
        </div>
      </template>
    </NModal>

    <PanelCard v-if="traces.length" title="操作轨迹（演示内存态，刷新复位）" class="trace-panel">
      <ul class="trace-list">
        <li v-for="(t, i) in traces" :key="`${t.at}-${i}`" class="trace-item">
          <span class="trace-at">{{ t.at }}</span>
          <span class="trace-action">{{ t.action }}</span>
          <span class="trace-note">{{ t.note || '' }}</span>
          <span class="trace-op">{{ t.operator }}</span>
        </li>
      </ul>
    </PanelCard>
  </AuditPage>
</template>

<style scoped>
.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.topbar-main {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}
.scope {
  font-size: 12px;
  color: var(--pv-muted);
}
.progress {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 240px;
}
.progress-text {
  font-size: 12px;
  color: var(--pv-text-2);
  white-space: nowrap;
}
.progress-track {
  flex: 1;
  height: 8px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.progress-fill {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.layout {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr) 260px;
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.tree-panel,
.panel,
.summary-panel {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  min-width: 0;
}
.panel-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
  padding-bottom: 12px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.tree-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
  cursor: pointer;
}
.tree-item:last-child {
  border-bottom: 0;
}
.tree-item.active .tree-name {
  color: var(--pv-primary);
  font-weight: 600;
}
.tree-name {
  font-size: 12px;
  color: var(--pv-text);
}
.tree-meta {
  display: flex;
  align-items: center;
  gap: 8px;
}
.tree-count {
  font-size: 11px;
  color: var(--pv-muted);
}
.tree-score {
  min-width: 36px;
  padding: 2px 8px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  text-align: center;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
.principle-row {
  padding: 12px 0;
  border-bottom: 1px solid var(--pv-border-soft);
  cursor: pointer;
}
.principle-row:last-child {
  border-bottom: 0;
}
.principle-row:hover {
  background: var(--pv-fill);
}
.principle-main {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.principle-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.principle-en {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.principle-side {
  display: flex;
  align-items: center;
  gap: 10px;
}
.stars {
  display: flex;
  gap: 2px;
}
.star {
  font-size: 14px;
  color: rgb(var(--base-text-color) / 0.15);
}
.star.on {
  color: var(--pv-warning);
}
.principle-evidence {
  font-size: 11px;
  color: var(--pv-muted);
}
.principle-remark {
  margin-top: 6px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.summary-stat {
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
  margin-bottom: 12px;
}
.stat-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.stat-value {
  margin-top: 4px;
  font-size: 28px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.summary-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.summary-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: var(--pv-text-2);
}
.summary-row .num {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
.summary-note {
  margin-top: 16px;
  font-size: 11px;
  color: var(--pv-muted);
}
.empty {
  padding: 24px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.d-head {
  margin-bottom: 12px;
}
.d-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}
.d-en {
  margin-top: 2px;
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
  grid-template-columns: 96px minmax(0, 1fr);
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
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.row-ops {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  opacity: 0;
  transition: opacity 0.15s ease;
}
.tree-item:hover .row-ops,
.principle-row:hover .row-ops {
  opacity: 1;
}
.empty-add {
  padding: 12px 0;
}
.err {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.m-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.m-form .f-row {
  grid-template-columns: minmax(0, 1fr);
  gap: 6px;
}
.m-form .f-row.two {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.m-form label {
  font-size: 12px;
  color: var(--pv-text-2);
}
.trace-panel {
  margin-top: 16px;
}
.trace-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.trace-item {
  display: flex;
  align-items: baseline;
  gap: 12px;
  font-size: 12px;
  flex-wrap: wrap;
}
.trace-at {
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.trace-action {
  font-weight: 600;
  color: var(--pv-text);
}
.trace-note {
  color: var(--pv-text-2);
  flex: 1;
  min-width: 160px;
}
.trace-op {
  color: var(--pv-muted);
}
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
