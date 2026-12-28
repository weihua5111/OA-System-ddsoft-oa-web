<script setup lang="ts">
// 20261225-chenweihua：缺陷台账（FE-W01-09）。等级 / 来源 / 状态 / 单位 / 超期 / 关键词检索，
// 分页列表 + 新建草稿 + 待转化候选（控制测试 / CSA 转缺陷）+ 超期升级扫描。
import { computed, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NInput, NInputNumber, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import GapAToolbar from '../components/gap/GapAToolbar.vue';
import { useGapAForm } from '../components/gap/gapA-kit';
import '../demo/ext/depth-advice-C03';
import { defEvalExtApi } from '../api/def-eval-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { Deficiency, DeficiencyCandidate, DeficiencyCmd, DeficiencyQuery } from '../types/def-eval-ext';
import { c03Csv } from '../demo/ext/depth-C03';
import AuditFilterBar from '../components/AuditFilterBar.vue';

const router = useRouter();

const LEVEL_MAP: Record<string, string> = { MAJOR: '重大', IMPORTANT: '重要', GENERAL: '一般' };
const LEVEL_OPTIONS = [
  { value: 'MAJOR', label: '重大' },
  { value: 'IMPORTANT', label: '重要' },
  { value: 'GENERAL', label: '一般' }
];
const SOURCE_MAP: Record<string, string> = {
  TEST: '控制测试',
  CSA: '内控自评',
  EXTERNAL: '外审发现',
  MANUAL: '手工登记'
};
const SOURCE_OPTIONS = [
  { value: 'TEST', label: '控制测试' },
  { value: 'CSA', label: '内控自评' },
  { value: 'EXTERNAL', label: '外审发现' },
  { value: 'MANUAL', label: '手工登记' }
];
const STATUS_MAP: Record<string, string> = {
  DRAFT: '草稿',
  CERTIFIED: '已认定',
  RECTIFYING: '整改中',
  CLOSED: '已关闭',
  ESCALATED: '超期升级'
};
const STATUS_OPTIONS = Object.keys(STATUS_MAP).map(v => ({ value: v, label: STATUS_MAP[v] }));

function currentPeriod(): string {
  const now = new Date();
  return `${now.getFullYear()}H${now.getMonth() < 6 ? 1 : 2}`;
}

const periodOptions = computed(() => {
  const y = new Date().getFullYear();
  return [`${y - 1}H1`, `${y - 1}H2`, `${y}H1`, `${y}H2`].map(v => ({ label: v, value: v }));
});

function levelTagType(level: string): 'error' | 'warning' | 'info' | 'default' {
  if (level === 'MAJOR') return 'error';
  if (level === 'IMPORTANT') return 'warning';
  return 'info';
}

function statusTagType(status: string): 'error' | 'warning' | 'info' | 'default' {
  if (status === 'ESCALATED') return 'error';
  if (status === 'RECTIFYING') return 'warning';
  if (status === 'CERTIFIED') return 'info';
  return 'default';
}

const loading = ref(false);
const err = ref('');
const rows = ref<Deficiency[]>([]);
const total = ref(0);
const kpis = ref({ major: 0, important: 0, general: 0, rectifying: 0, overdue: 0 });

// 页面筛选态以 null 表示“未选择”，且 overdue 在 UI 上为字符串开关；这里用 Omit 覆盖接口可选字段，避免交叉成 never。
const query = reactive<
  Omit<DeficiencyQuery, 'keyword' | 'level' | 'source' | 'status' | 'overdue' | 'pageNum' | 'pageSize'> & {
    keyword: string;
    level: string | null;
    source: string | null;
    status: string | null;
    overdue: string | null;
    pageNum: number;
    pageSize: number;
  }
>({
  keyword: '',
  level: null,
  source: null,
  status: null,
  orgId: '',
  ownerName: '',
  overdue: null,
  pageNum: 1,
  pageSize: 10
});

/** 按当前筛选导出缺陷台账全量 CSV */
async function exportDeficiencies(): Promise<void> {
  try {
    const page = await defEvalExtApi.deficiency.page({
      keyword: query.keyword.trim() || undefined,
      level: query.level || undefined,
      source: query.source || undefined,
      status: query.status || undefined,
      orgId: query.orgId || undefined,
      ownerName: query.ownerName || undefined,
      overdue: query.overdue === '1' ? 1 : undefined,
      pageNum: 1,
      pageSize: 1000
    });
    const list = page.rows || [];
    if (!list.length) {
      toastError('当前筛选条件下没有可导出的缺陷');
      return;
    }
    c03Csv(
      '内控缺陷台账',
      [
        '缺陷编号',
        '缺陷标题',
        '组织',
        '等级',
        '来源',
        '状态',
        '评价期间',
        '关联控制',
        '关联风险',
        '责任人',
        '责任部门',
        '整改期限',
        '超期',
        '升级',
        '定级分',
        '影响金额',
        '认定时间',
        '关闭时间',
        '备注'
      ],
      list.map(d => [
        d.code,
        d.title,
        d.orgName || '',
        LEVEL_MAP[d.level as string] || d.level,
        SOURCE_MAP[d.source as string] || d.source,
        STATUS_MAP[d.status as string] || d.status,
        d.period || '',
        d.controlName || '',
        d.riskName || '',
        d.ownerName || '',
        d.ownerDept || '',
        d.deadline || '',
        Number(d.isOverdue) === 1 ? '是' : '否',
        Number(d.isEscalated) === 1 ? '是' : '否',
        d.gradeScore ?? '',
        d.impactAmount ?? '',
        d.certifiedAt || '',
        d.closedAt || '',
        d.remark || ''
      ])
    );
    toastOk(`已导出 ${list.length} 条缺陷（当前筛选全量）`);
  } catch (e) {
    toastError(e);
  }
}

async function loadKpis(): Promise<void> {
  try {
    const page = await defEvalExtApi.deficiency.page({ pageNum: 1, pageSize: 500 });
    const all = page.rows || [];
    kpis.value = {
      major: all.filter(d => d.level === 'MAJOR').length,
      important: all.filter(d => d.level === 'IMPORTANT').length,
      general: all.filter(d => d.level === 'GENERAL').length,
      rectifying: all.filter(d => d.status === 'RECTIFYING').length,
      overdue: all.filter(d => Number(d.isOverdue) === 1).length
    };
  } catch {
    // KPI 取数失败不阻断列表
  }
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await defEvalExtApi.deficiency.page({
      keyword: query.keyword.trim() || undefined,
      level: query.level || undefined,
      source: query.source || undefined,
      status: query.status || undefined,
      orgId: query.orgId || undefined,
      ownerName: query.ownerName || undefined,
      overdue: query.overdue === '1' ? 1 : undefined,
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

onMounted(async () => {
  await Promise.all([loadKpis(), load()]);
});

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.keyword = '';
  query.level = null;
  query.source = null;
  query.status = null;
  query.orgId = '';
  query.ownerName = '';
  query.overdue = null;
  query.pageNum = 1;
  load();
}

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

// ---------------- 新建 / 编辑 ----------------

const modal = reactive({
  show: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  saving: false,
  form: {
    title: '',
    level: null as string | null,
    source: 'MANUAL',
    period: currentPeriod(),
    impactAmount: null as number | null,
    natureScore: null as number | null,
    likelihoodScore: null as number | null,
    ownerName: '',
    ownerDept: '',
    cause: '',
    consequence: '',
    basis: '',
    remark: ''
  }
});

function openCreate(): void {
  modal.mode = 'create';
  modal.id = '';
  modal.form = {
    title: '',
    level: null,
    source: 'MANUAL',
    period: currentPeriod(),
    impactAmount: null,
    natureScore: null,
    likelihoodScore: null,
    ownerName: '',
    ownerDept: '',
    cause: '',
    consequence: '',
    basis: '',
    remark: ''
  };
  modal.show = true;
}

function openEdit(d: Deficiency): void {
  modal.mode = 'edit';
  modal.id = d.id;
  modal.form = {
    title: d.title,
    level: d.level,
    source: d.source,
    period: d.period || '2026H1',
    impactAmount: d.impactAmount ?? null,
    natureScore: d.natureScore ?? null,
    likelihoodScore: d.likelihoodScore ?? null,
    ownerName: d.ownerName || '',
    ownerDept: d.ownerDept || '',
    cause: d.cause || '',
    consequence: d.consequence || '',
    basis: d.basis || '',
    remark: d.remark || ''
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  const f = modal.form;
  if (!f.title.trim()) {
    toastError('请填写缺陷标题');
    return;
  }
  const cmd: DeficiencyCmd = {
    title: f.title.trim(),
    level: f.level || undefined,
    source: f.source,
    period: f.period,
    impactAmount: f.impactAmount ?? null,
    natureScore: f.natureScore ?? null,
    likelihoodScore: f.likelihoodScore ?? null,
    ownerName: f.ownerName,
    ownerDept: f.ownerDept,
    cause: f.cause,
    consequence: f.consequence,
    basis: f.basis,
    remark: f.remark
  };
  modal.saving = true;
  try {
    if (modal.mode === 'create') {
      await defEvalExtApi.deficiency.create(cmd);
      toastOk('缺陷草稿已创建');
    } else {
      await defEvalExtApi.deficiency.update(modal.id, cmd);
      toastOk('缺陷已保存');
    }
    modal.show = false;
    await Promise.all([loadKpis(), load()]);
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

function openDetail(d: Deficiency): void {
  router.push(`/audit/deficiency/detail/${d.id}`);
}

async function escalateAll(): Promise<void> {
  try {
    const list = await defEvalExtApi.deficiency.escalate();
    toastOk(`本次升级 ${list.length} 项超期缺陷`);
    await Promise.all([loadKpis(), load()]);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 待转化候选 ----------------

const candidateModal = reactive({ show: false, loading: false, list: [] as DeficiencyCandidate[] });

async function openCandidates(): Promise<void> {
  candidateModal.show = true;
  candidateModal.loading = true;
  try {
    candidateModal.list = await defEvalExtApi.deficiency.candidates();
  } catch (e) {
    toastError(e);
    candidateModal.list = [];
  } finally {
    candidateModal.loading = false;
  }
}

async function convert(c: DeficiencyCandidate): Promise<void> {
  if (c.source !== 'TEST' && c.source !== 'CSA') {
    toastError('该来源候选不支持前端转化');
    return;
  }
  try {
    const d =
      c.source === 'TEST'
        ? await defEvalExtApi.deficiency.fromTest(c.sourceRefId)
        : await defEvalExtApi.deficiency.fromCsa(c.sourceRefId);
    if (c.deficiencyId) {
      toastOk(`已转化，缺陷编号 ${d.code}（幂等：不重复生成）`);
    } else {
      toastOk(`已转为缺陷 ${d.code}`);
    }
    candidateModal.list = await defEvalExtApi.deficiency.candidates();
    await Promise.all([loadKpis(), load()]);
  } catch (e) {
    toastError(e);
  }
}

const columns = [
  { title: '编号', key: 'code', width: 128, render: (d: Deficiency) => h('span', { class: 'mono' }, d.code) },
  {
    title: '缺陷标题',
    key: 'title',
    minWidth: 180,
    render: (d: Deficiency) => h('button', { class: 'link', onClick: () => openDetail(d) }, () => d.title)
  },
  {
    title: '等级',
    key: 'level',
    width: 80,
    render: (d: Deficiency) =>
      h(NTag, { size: 'tiny', bordered: false, type: levelTagType(d.level) }, () => LEVEL_MAP[d.level] || d.level)
  },
  { title: '来源', key: 'source', width: 96, render: (d: Deficiency) => SOURCE_MAP[d.source] || d.source },
  {
    title: '单位',
    key: 'orgName',
    width: 110,
    render: (d: Deficiency) => h('div', { class: 'cell-ellipsis', title: d.orgName || '' }, d.orgName || '-')
  },
  {
    title: '责任人',
    key: 'ownerName',
    width: 100,
    render: (d: Deficiency) => h('div', { class: 'cell-ellipsis', title: d.ownerName || '' }, d.ownerName || '-')
  },
  {
    title: '认定时间',
    key: 'certifiedAt',
    width: 120,
    render: (d: Deficiency) => h('span', { class: 'num' }, d.certifiedAt ? d.certifiedAt.slice(0, 10) : '-')
  },
  {
    title: '整改期限',
    key: 'deadline',
    width: 110,
    render: (d: Deficiency) => h('span', { class: 'num' }, d.deadline || '-')
  },
  {
    title: '状态',
    key: 'status',
    width: 96,
    render: (d: Deficiency) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(d.status) }, () => STATUS_MAP[d.status] || d.status)
  },
  {
    title: '超期',
    key: 'overdue',
    width: 80,
    render: (d: Deficiency) =>
      Number(d.isOverdue) === 1
        ? h(NTag, { size: 'tiny', type: 'error', bordered: false }, () => '超期')
        : h('span', { class: 'muted' }, '-')
  },
  {
    title: '操作',
    key: 'ops',
    width: 170,
    render: (d: Deficiency) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(d) }, () => '详情'),
        d.status !== 'CLOSED' && d.status !== 'ESCALATED'
          ? h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(d) }, () => '编辑')
          : null
      ])
  }
];

const candidateColumns = [
  { title: '来源', key: 'source', width: 96, render: (c: DeficiencyCandidate) => SOURCE_MAP[c.source] || c.source },
  {
    title: '候选标题',
    key: 'title',
    minWidth: 180,
    render: (c: DeficiencyCandidate) => h('div', { class: 'cell-ellipsis', title: c.title }, c.title)
  },
  {
    title: '关联控制',
    key: 'controlName',
    width: 150,
    render: (c: DeficiencyCandidate) =>
      h('div', { class: 'cell-ellipsis', title: c.controlName || '' }, c.controlName || '-')
  },
  { title: '得分', key: 'score', width: 70, render: (c: DeficiencyCandidate) => h('span', { class: 'num' }, c.score) },
  {
    title: '转化状态',
    key: 'converted',
    width: 110,
    render: (c: DeficiencyCandidate) =>
      c.deficiencyId
        ? h(NTag, { size: 'tiny', type: 'success', bordered: false }, () => '已转化')
        : h(NTag, { size: 'tiny', type: 'warning', bordered: false }, () => '待转化')
  },
  {
    title: '操作',
    key: 'ops',
    width: 110,
    render: (c: DeficiencyCandidate) => {
      if ((c.source === 'TEST' || c.source === 'CSA') && !c.deficiencyId) {
        return h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => convert(c) }, () => '转为缺陷');
      }
      if ((c.source === 'TEST' || c.source === 'CSA') && c.deficiencyId) {
        return h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => convert(c) }, () => '查看');
      }
      return h('span', { class: 'muted' }, '-');
    }
  }
];
// 20261227 L2-A：缺陷台账删除入口（演示内存态；既有新增/编辑/认定/整改流程不变）
const {
  selectedId: gapASelectedId,
  rowOptions: gapAOptions,
  removeSelected: removeGapA
} = useGapAForm<Deficiency>(rows, {
  label: '缺陷记录',
  idPrefix: 'DEF-LIST',
  fields: [],
  optionLabel: row => `${row.code} ${row.title}`
});
</script>

<template>
  <AuditPage title="缺陷台账" desc="缺陷认定、三维定级、整改跟踪与超期升级；候选来源：控制测试与内控自评">
    <PageAiAdvice page-key="deficiency/list" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 标题"
          clearable
          style="width: 200px"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.level"
          size="small"
          placeholder="等级"
          clearable
          :options="LEVEL_OPTIONS"
          style="width: 110px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.source"
          size="small"
          placeholder="来源"
          clearable
          :options="SOURCE_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="STATUS_OPTIONS"
          style="width: 110px"
          @update:value="search"
        />
        <NInput v-model:value="query.orgId" size="small" placeholder="单位标识" clearable style="width: 110px" />
        <NSelect
          v-model:value="query.overdue"
          size="small"
          placeholder="是否超期"
          clearable
          :options="[{ value: '1', label: '仅看超期' }]"
          style="width: 110px"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportDeficiencies">导出</NButton>
      <NButton size="small" @click="openCandidates">待转化候选</NButton>
      <NPopconfirm @positive-click="escalateAll">
        <template #trigger><NButton size="small" type="warning">到期升级扫描</NButton></template>
        扫描全部超期未升级缺陷并置为超期升级状态，确认执行？
      </NPopconfirm>
      <NButton size="small" type="primary" @click="openCreate">新建缺陷</NButton>
    </template>

    <section class="kpis">
      <div class="kpi">
        <div class="k-num">{{ kpis.major }}</div>
        <div class="k-label">重大缺陷</div>
      </div>
      <div class="kpi">
        <div class="k-num">{{ kpis.important }}</div>
        <div class="k-label">重要缺陷</div>
      </div>
      <div class="kpi">
        <div class="k-num">{{ kpis.general }}</div>
        <div class="k-label">一般缺陷</div>
      </div>
      <div class="kpi">
        <div class="k-num">{{ kpis.rectifying }}</div>
        <div class="k-label">整改中</div>
      </div>
      <div class="kpi">
        <div class="k-num alert">{{ kpis.overdue }}</div>
        <div class="k-label">已超期</div>
      </div>
    </section>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :scroll-x="1240"
          :row-key="(d: Deficiency) => d.id"
        >
          <template #empty>
            <NEmpty description="暂无缺陷数据" size="small" />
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

    <!-- 新建 / 编辑 -->
    <NModal
      v-model:show="modal.show"
      preset="card"
      :title="modal.mode === 'create' ? '新建缺陷草稿' : '编辑缺陷'"
      style="width: 760px"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            缺陷标题
            <i>*</i>
          </label>
          <NInput
            v-model:value="modal.form.title"
            size="small"
            maxlength="120"
            placeholder="如：付款复核缺位导致大额付款缺乏复核"
          />
        </div>
        <div class="f-row">
          <label>等级</label>
          <NSelect
            v-model:value="modal.form.level"
            size="small"
            clearable
            placeholder="留空由定级规则回填"
            :options="LEVEL_OPTIONS"
          />
        </div>
        <div class="f-row">
          <label>来源</label>
          <NSelect v-model:value="modal.form.source" size="small" :options="SOURCE_OPTIONS" />
        </div>
        <div class="f-row">
          <label>评价期间</label>
          <NSelect v-model:value="modal.form.period" size="small" :options="periodOptions" />
        </div>
        <div class="f-row">
          <label>影响金额（元）</label>
          <NInputNumber
            v-model:value="modal.form.impactAmount"
            size="small"
            :min="0"
            :precision="2"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>性质分</label>
          <NSelect
            v-model:value="modal.form.natureScore"
            size="small"
            clearable
            placeholder="1~5"
            :options="[1, 2, 3, 4, 5].map(v => ({ value: v, label: `${v} 分` }))"
          />
        </div>
        <div class="f-row">
          <label>可能性分</label>
          <NSelect
            v-model:value="modal.form.likelihoodScore"
            size="small"
            clearable
            placeholder="1~5"
            :options="[1, 2, 3, 4, 5].map(v => ({ value: v, label: `${v} 分` }))"
          />
        </div>
        <div class="f-row">
          <label>责任人</label>
          <NInput v-model:value="modal.form.ownerName" size="small" />
        </div>
        <div class="f-row">
          <label>责任部门</label>
          <NInput v-model:value="modal.form.ownerDept" size="small" />
        </div>
        <div class="f-row span2">
          <label>缺陷原因</label>
          <NInput v-model:value="modal.form.cause" type="textarea" size="small" :rows="2" maxlength="500" />
        </div>
        <div class="f-row span2">
          <label>影响后果</label>
          <NInput v-model:value="modal.form.consequence" type="textarea" size="small" :rows="2" maxlength="500" />
        </div>
        <div class="f-row span2">
          <label>认定依据</label>
          <NInput v-model:value="modal.form.basis" type="textarea" size="small" :rows="2" maxlength="500" />
        </div>
        <div class="f-row span2">
          <label>备注</label>
          <NInput v-model:value="modal.form.remark" size="small" maxlength="200" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 待转化候选 -->
    <NModal v-model:show="candidateModal.show" preset="card" title="待转化缺陷候选" style="width: 780px">
      <NSpin :show="candidateModal.loading">
        <NDataTable
          class="dt"
          :columns="candidateColumns"
          :data="candidateModal.list"
          :bordered="false"
          size="small"
          :pagination="false"
          :scroll-x="720"
          :row-key="(c: DeficiencyCandidate) => `${c.source}-${c.sourceRefId}`"
        >
          <template #empty>
            <NEmpty description="暂无待转化候选" size="small" />
          </template>
        </NDataTable>
      </NSpin>
    </NModal>
    <!-- 20261227 L2-A：缺陷删除（演示内存态，刷新复位） -->
    <GapAToolbar
      v-model:selected-id="gapASelectedId"
      label="缺陷台账"
      :options="gapAOptions"
      :show-create="false"
      :show-edit="false"
      delete-text="删除缺陷"
      confirm-text="确认删除选中的缺陷记录？删除后仅在当前页面内存移除，刷新页面后复位，不影响既有缺陷认定、整改与验证数据。"
      @delete="removeGapA"
    />
  </AuditPage>
</template>

<style scoped>
.kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 16px;
}
.kpi {
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.k-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.k-num.alert {
  color: var(--pv-error);
}
.k-label {
  margin-top: 2px;
  font-size: 12px;
  color: var(--pv-muted);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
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
.mono,
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.num,
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
}
.cell-ellipsis,
.dt :deep(.cell-ellipsis) {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.link,
.dt :deep(.link) {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.link:hover,
.dt :deep(.link:hover) {
  color: var(--pv-primary);
  text-decoration: underline;
}
.ops,
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  white-space: nowrap;
  gap: 8px;
}
.muted,
.dt :deep(.muted) {
  color: var(--pv-muted);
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
  padding: 10px 12px;
  border: 1px solid var(--pv-error);
  border-radius: 6px;
  color: var(--pv-error);
  font-size: 12px;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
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
  gap: 12px;
}
</style>
