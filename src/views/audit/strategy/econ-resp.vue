<script setup lang="ts">
// 20261225-chenweihua：W19-06 战略经济责任审计。
// 领导人员任期战略指标 / 经营指标考核表，年度 / 等级 + 关键词筛选与分页；
// 综合评价详情抽屉、生成评价结论内存操作。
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
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { c10StratOpsApi, stratOpsApi } from '../api/strat-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { exportTableCsv, fileStamp, requireFields } from '../demo/ext/depth-C10';
import {
  type EconResp,
  type EconRespCmd,
  RESP_GRADE_MAP,
  RESP_GRADE_OPTIONS,
  type RespGrade
} from '../demo/ext/strat-ops';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditStrategyEconResp' });

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}
function nowText(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}
function fileDate(): string {
  const d = new Date();
  return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}`;
}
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
function escHtml(v: unknown): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// 演示态结论生成轨迹（模块级响应式，会话内保留）
type TrailEntry = { at: string; action: string; operator: string; note?: string };
const trailMap = reactive<Record<string, TrailEntry[]>>({});
function ensureTrail(id: string, seed: TrailEntry[]): TrailEntry[] {
  if (!trailMap[id]) trailMap[id] = seed;
  return trailMap[id];
}
function pushTrail(id: string, action: string, note?: string): void {
  trailMap[id] ||= [];
  const list = trailMap[id];
  list.unshift({ at: nowText(), action, operator: '审计专员（演示）', note });
}

const loading = ref(false);
const err = ref('');
const rows = ref<EconResp[]>([]);
const total = ref(0);

const query = reactive({
  year: null as number | null,
  grade: null as RespGrade | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const s = (query.pageNum - 1) * query.pageSize + 1;
  const e = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${s}-${e} 条 / 共 ${total.value} 条`;
});

const yearOptions = computed(() => {
  const y = new Date().getFullYear();
  return [y, y - 1].map(v => ({ label: `${v} 年`, value: v }));
});

const summary = computed(() => {
  const avg = rows.value.length
    ? Math.round((rows.value.reduce((s, r) => s + r.totalScore, 0) / rows.value.length) * 10) / 10
    : 0;
  const pending = rows.value.filter(r => !r.conclusion).length;
  return { avg, pending, count: rows.value.length };
});

function gradeTagType(g: RespGrade): 'success' | 'info' | 'warning' | 'error' {
  if (g === 'A') return 'success';
  if (g === 'B') return 'info';
  if (g === 'C') return 'warning';
  return 'error';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await stratOpsApi.econResp.page({
      year: query.year || undefined,
      grade: query.grade || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
    if (!rows.value.length && total.value > 0 && query.pageNum > 1) {
      query.pageNum -= 1;
      await load();
    }
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.year = null;
  query.grade = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as EconResp | null });

function openDetail(item: EconResp): void {
  ensureTrail(item.id, [
    { at: item.period || nowText().slice(0, 10), action: '考核记录建立', operator: '审计组' },
    ...(item.conclusion && item.concludedAt
      ? [{ at: item.concludedAt, action: '任期评价结论生成（演示初始状态）', operator: '审计组' }]
      : [])
  ]);
  detail.item = item;
  detail.show = true;
}

async function conclude(item: EconResp): Promise<void> {
  try {
    const updated = await stratOpsApi.econResp.conclude(item.id);
    pushTrail(
      item.id,
      '生成任期评价结论',
      `综合等级：${RESP_GRADE_MAP[updated.grade]}，综合得分 ${updated.totalScore}`
    );
    toastOk('评价结论已生成，轨迹已记录');
    await load();
    if (detail.item && detail.item.id === item.id) detail.item = updated;
  } catch (e) {
    toastError(e);
  }
}

/** 真实下载 Word 可打开的任期经济责任审计评价报告 */
function exportConclusion(item: EconResp): void {
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>任期经济责任审计评价报告</title>
<style>body{font-family:"Microsoft YaHei",sans-serif;font-size:12px;color:#222} h1{font-size:18px} h2{font-size:14px} table{border-collapse:collapse;width:100%} th,td{border:1px solid #999;padding:6px;text-align:left}</style></head>
<body>
<h1>任期经济责任审计评价报告</h1>
<p>生成时间：${nowText()}（前端演示数据，仅用于审计演示）</p>
<table>
<tr><th>被审计领导人员</th><td>${escHtml(item.leaderName)}</td><th>所在单位</th><td>${escHtml(item.unit)}</td></tr>
<tr><th>审计期间</th><td>${escHtml(item.period)}</td><th>考核年度</th><td>${item.year} 年</td></tr>
<tr><th>综合等级</th><td>${escHtml(RESP_GRADE_MAP[item.grade])}</td><th>综合得分</th><td>${item.totalScore}</td></tr>
<tr><th>战略指标得分</th><td>${item.strategyScore}</td><th>经营指标得分</th><td>${item.opsScore}</td></tr>
<tr><th>结论生成日期</th><td colspan="3">${escHtml(item.concludedAt || '-')}</td></tr>
</table>
<h2>一、综合评价</h2><p>${escHtml(item.eval || '-')}</p>
<h2>二、审计评价结论</h2><p>${escHtml(item.conclusion || '尚未生成评价结论')}</p>
</body></html>`;
  downloadBlob(`经济责任审计评价报告-${item.leaderName}-${fileDate()}.doc`, html, 'application/msword;charset=utf-8');
  toastOk('评价报告已下载（Word HTML）');
}

function scoreTrack(score: number): number {
  return Math.min(100, Math.max(0, score));
}

// ---------------- 新增 / 编辑 / 删除 / 列表导出 ----------------

const formModal = reactive({ show: false, saving: false, editingId: '', form: emptyResp() });

function emptyResp(): EconRespCmd {
  return {
    leaderName: '',
    unit: '',
    period: '',
    year: new Date().getFullYear(),
    strategyScore: 0,
    opsScore: 0,
    grade: 'B',
    eval: '',
    conclusion: ''
  };
}

function openCreate(): void {
  formModal.editingId = '';
  formModal.form = emptyResp();
  formModal.show = true;
}

function openEdit(item: EconResp): void {
  if (item.concludedAt) {
    toastError('已出具结论的记录为只读台账，不可编辑');
    return;
  }
  formModal.editingId = item.id;
  formModal.form = {
    leaderName: item.leaderName,
    unit: item.unit,
    period: item.period,
    year: item.year,
    strategyScore: item.strategyScore,
    opsScore: item.opsScore,
    grade: item.grade,
    eval: item.eval,
    conclusion: item.conclusion
  };
  formModal.show = true;
}

async function submitForm(): Promise<void> {
  const f = formModal.form;
  const msg = requireFields([
    { label: '领导人员姓名', value: f.leaderName },
    { label: '所在单位', value: f.unit }
  ]);
  if (msg) {
    toastError(msg);
    return;
  }
  if (
    Number(f.strategyScore) < 0 ||
    Number(f.strategyScore) > 100 ||
    Number(f.opsScore) < 0 ||
    Number(f.opsScore) > 100
  ) {
    toastError('战略/经营得分必须在 0-100 之间');
    return;
  }
  formModal.saving = true;
  try {
    if (formModal.editingId) {
      await c10StratOpsApi.econResp.update(formModal.editingId, f);
      toastOk('考核记录已更新，综合得分已重算');
    } else {
      await c10StratOpsApi.econResp.create(f);
      toastOk('经济责任考核记录已新增');
    }
    formModal.show = false;
    await load();
    if (detail.item && detail.item.id === formModal.editingId) {
      const fresh = rows.value.find(r => r.id === formModal.editingId);
      if (fresh) detail.item = fresh;
    }
  } catch (e) {
    toastError(e);
  } finally {
    formModal.saving = false;
  }
}

async function removeResp(item: EconResp): Promise<void> {
  try {
    await c10StratOpsApi.econResp.remove(item.id);
    toastOk(`考核记录 ${item.code} 已删除`);
    if (detail.item?.id === item.id) detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function exportListCsv(): Promise<void> {
  try {
    const page = await stratOpsApi.econResp.page({
      year: query.year || undefined,
      grade: query.grade || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    if (!page.rows.length) {
      toastError('当前筛选结果为空，无可导出数据');
      return;
    }
    exportTableCsv(
      `战略经济责任考核-${fileStamp()}.csv`,
      [
        { title: '编号', key: 'code' },
        { title: '负责人', key: 'leaderName' },
        { title: '单位', key: 'unit' },
        { title: '任期', key: 'period' },
        { title: '年度', key: 'year' },
        { title: '战略得分', key: 'strategyScore' },
        { title: '经营得分', key: 'opsScore' },
        { title: '综合得分', key: 'totalScore' },
        { title: '等级', render: (r: EconResp) => RESP_GRADE_MAP[r.grade] },
        { title: '结论日期', key: 'concludedAt' },
        { title: '综合评价', key: 'eval' },
        { title: '结论', key: 'conclusion' }
      ],
      page.rows
    );
    toastOk(`已按当前筛选导出 ${page.rows.length} 条记录（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  }
}

const respColumns = [
  { title: '编号', key: 'code', width: 108, render: (r: EconResp) => h('span', { class: 'mono' }, r.code) },
  {
    title: '负责人',
    key: 'leaderName',
    width: 120,
    render: (r: EconResp) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.leaderName)
  },
  { title: '考核单位', key: 'unit', minWidth: 150 },
  { title: '任期', key: 'period', width: 120, render: (r: EconResp) => h('span', { class: 'ellipsis' }, r.period) },
  {
    title: '战略得分',
    key: 'strategyScore',
    width: 96,
    render: (r: EconResp) => h('span', { class: 'num' }, String(r.strategyScore))
  },
  {
    title: '经营得分',
    key: 'opsScore',
    width: 96,
    render: (r: EconResp) => h('span', { class: 'num' }, String(r.opsScore))
  },
  {
    title: '综合得分',
    key: 'totalScore',
    width: 96,
    render: (r: EconResp) => h('span', { class: 'num' }, String(r.totalScore))
  },
  {
    title: '等级',
    key: 'grade',
    width: 92,
    render: (r: EconResp) =>
      h(NTag, { size: 'tiny', bordered: false, type: gradeTagType(r.grade) }, () => RESP_GRADE_MAP[r.grade])
  },
  {
    title: '操作',
    key: 'ops',
    width: 220,
    render: (r: EconResp) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        r.concludedAt
          ? null
          : h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        r.conclusion
          ? null
          : h(
              NPopconfirm,
              { onPositiveClick: () => conclude(r) },
              {
                trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '生成结论'),
                default: () => `确认生成「${r.leaderName}」任期评价结论？生成后不可重复操作。`
              }
            ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeResp(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除考核记录 ${r.code}？仅作用于演示内存态。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="战略经济责任审计" desc="领导人员任期战略指标与经营指标考核、综合评价与任期责任结论生成">
    <PageAiAdvice page-key="strategy/econ-resp" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.year"
          size="small"
          placeholder="年度"
          clearable
          :options="yearOptions"
          class="w-110"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.grade"
          size="small"
          placeholder="等级"
          clearable
          :options="RESP_GRADE_OPTIONS"
          class="w-110"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="负责人 / 单位 / 任期"
          clearable
          class="w-220"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportListCsv">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增考核</NButton>
    </template>

    <div class="kpi-row">
      <div class="kpi-cell">
        <span class="kpi-num">{{ summary.count }}</span>
        <span class="kpi-label">考核记录（人）</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ summary.avg }}</span>
        <span class="kpi-label">平均综合得分</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ summary.pending }}</span>
        <span class="kpi-label">待生成结论（人）</span>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="respColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: EconResp) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无经济责任考核记录，可新增任期考核" size="small">
              <NButton size="small" type="primary" @click="openCreate">新增考核</NButton>
            </NEmpty>
          </template>
        </NDataTable>
      </NSpin>
      <div class="pager">
        <span class="pager-text">{{ rangeText }}</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
        <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
          下一页
        </NButton>
      </div>
    </div>

    <!-- 考核详情 -->
    <NDrawer v-model:show="detail.show" :width="620" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.leaderName }} · {{ detail.item.unit }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="gradeTagType(detail.item.grade)">
              {{ RESP_GRADE_MAP[detail.item.grade] }}
            </NTag>
            <span class="mono">{{ detail.item.code }}</span>
            <span>{{ detail.item.period }}</span>
          </div>
        </div>
        <div class="score-grid">
          <div class="score-cell">
            <div class="score-head">
              <span>战略指标得分</span>
              <span class="num">{{ detail.item.strategyScore }}</span>
            </div>
            <div class="score-track">
              <i class="score-fill" :style="{ width: `${scoreTrack(detail.item.strategyScore)}%` }" />
            </div>
          </div>
          <div class="score-cell">
            <div class="score-head">
              <span>经营指标得分</span>
              <span class="num">{{ detail.item.opsScore }}</span>
            </div>
            <div class="score-track">
              <i class="score-fill" :style="{ width: `${scoreTrack(detail.item.opsScore)}%` }" />
            </div>
          </div>
          <div class="score-cell">
            <div class="score-head">
              <span>综合得分</span>
              <span class="num">{{ detail.item.totalScore }}</span>
            </div>
            <div class="score-track">
              <i class="score-fill total" :style="{ width: `${scoreTrack(detail.item.totalScore)}%` }" />
            </div>
          </div>
        </div>
        <div class="d-block">
          <label>综合评价</label>
          <p>{{ detail.item.eval || '-' }}</p>
        </div>
        <div class="d-block">
          <label>评价结论</label>
          <p v-if="detail.item.conclusion">{{ detail.item.conclusion }}</p>
          <p v-else class="empty-inline">尚未生成评价结论</p>
          <div v-if="detail.item.concludedAt" class="concluded-at">结论生成日期：{{ detail.item.concludedAt }}</div>
        </div>
        <div class="d-block">
          <label>处理轨迹（{{ trailMap[detail.item.id]?.length || 0 }}）</label>
          <ul v-if="trailMap[detail.item.id]?.length" class="trail-list">
            <li v-for="(t, i) in trailMap[detail.item.id]" :key="i" class="trail-item">
              <span class="trail-dot" />
              <div class="trail-body">
                <div class="trail-head">
                  <b>{{ t.action }}</b>
                  <span class="mono">{{ t.at }}</span>
                </div>
                <div class="trail-meta">
                  {{ t.operator }}
                  <template v-if="t.note">· {{ t.note }}</template>
                </div>
              </div>
            </li>
          </ul>
          <NEmpty v-else description="暂无处理轨迹" size="small" />
        </div>
        <div class="m-foot">
          <NButton size="small" @click="detail.show = false">关闭</NButton>
          <NButton v-if="!detail.item.concludedAt" size="small" type="primary" @click="openEdit(detail.item!)">
            编辑
          </NButton>
          <NButton
            v-if="detail.item.conclusion"
            size="small"
            type="primary"
            ghost
            @click="exportConclusion(detail.item)"
          >
            下载评价报告
          </NButton>
          <NPopconfirm v-if="!detail.item.conclusion" @positive-click="conclude(detail.item)">
            <template #trigger>
              <NButton size="small" type="primary">生成评价结论</NButton>
            </template>
            确认生成该任期评价结论？生成后不可重复操作。
          </NPopconfirm>
          <NPopconfirm :positive-button-props="{ type: 'error' }" @positive-click="removeResp(detail.item!)">
            <template #trigger>
              <NButton size="small" type="error" ghost>删除</NButton>
            </template>
            确认删除该考核记录？仅作用于演示内存态。
          </NPopconfirm>
        </div>
      </NDrawerContent>
    </NDrawer>

    <NModal
      v-model:show="formModal.show"
      preset="card"
      :title="formModal.editingId ? '编辑经济责任考核' : '新增经济责任考核'"
      style="width: 640px"
    >
      <div class="form-grid">
        <div class="f-row">
          <label>
            领导人员
            <i>*</i>
          </label>
          <NInput v-model:value="formModal.form.leaderName" size="small" />
        </div>
        <div class="f-row">
          <label>
            所在单位
            <i>*</i>
          </label>
          <NInput v-model:value="formModal.form.unit" size="small" />
        </div>
        <div class="f-row">
          <label>任期</label>
          <NInput v-model:value="formModal.form.period" size="small" placeholder="如 2023-2026 任期" />
        </div>
        <div class="f-row">
          <label>考核年度</label>
          <NInput v-model:number="formModal.form.year" size="small" />
        </div>
        <div class="f-row">
          <label>战略得分</label>
          <NInput v-model:number="formModal.form.strategyScore" size="small" />
        </div>
        <div class="f-row">
          <label>经营得分</label>
          <NInput v-model:number="formModal.form.opsScore" size="small" />
        </div>
        <div class="f-row">
          <label>综合等级</label>
          <NSelect v-model:value="formModal.form.grade" size="small" :options="RESP_GRADE_OPTIONS" />
        </div>
        <div class="f-row span2">
          <label>综合评价</label>
          <NInput v-model:value="formModal.form.eval" type="textarea" size="small" :rows="2" />
        </div>
        <div v-if="formModal.editingId" class="f-row span2">
          <label>评价结论</label>
          <NInput v-model:value="formModal.form.conclusion" type="textarea" size="small" :rows="2" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="formModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="formModal.saving" @click="submitForm">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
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
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
}
.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 16px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  overflow: hidden;
}
.kpi-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  padding-left: 16px;
  border-left: 1px solid var(--pv-border-soft);
}
.kpi-cell:first-child {
  padding-left: 0;
  border-left: 0;
}
.kpi-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.w-110 {
  width: 110px;
}
.w-220 {
  width: 220px;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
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
.dt :deep(.ellipsis) {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 160px;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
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
  gap: 8px;
  white-space: nowrap;
}
.num {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
.empty-inline {
  color: var(--pv-muted);
  font-size: 12px;
}
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.pager-text {
  margin-right: auto;
}
.pager-cur {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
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
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.score-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 16px 0;
  padding: 12px 0;
  border-top: 1px solid var(--pv-border-soft);
  border-bottom: 1px solid var(--pv-border-soft);
}
.score-cell {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
.score-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  font-size: 12px;
  color: var(--pv-muted);
}
.score-track {
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.score-fill {
  display: block;
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--primary-color) / 0.6);
}
.score-fill.total {
  background: rgb(var(--primary-color) / 0.85);
}
.d-block {
  margin-bottom: 12px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 4px;
  color: var(--pv-muted);
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
}
.concluded-at {
  margin-top: 6px;
  font-size: 11px;
  color: var(--pv-muted);
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 12px;
}
.trail-list {
  list-style: none;
  margin: 0;
  padding: 0 0 0 4px;
}
.trail-item {
  position: relative;
  display: flex;
  gap: 10px;
  padding: 0 0 14px 14px;
  border-left: 1px solid var(--pv-border-soft);
}
.trail-item:last-child {
  padding-bottom: 0;
}
.trail-dot {
  position: absolute;
  left: -4px;
  top: 3px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--pv-primary);
}
.trail-body {
  min-width: 0;
}
.trail-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
  color: var(--pv-text);
}
.trail-head .mono {
  font-size: 11px;
  color: var(--pv-muted);
}
.trail-meta {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
  line-height: 1.5;
}
@media (max-width: 1280px) {
  .score-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
