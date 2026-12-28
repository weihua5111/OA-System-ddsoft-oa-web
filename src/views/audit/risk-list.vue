<script setup lang="ts">
// 20261226：需求追溯 FE-W14-02（需求口径闭链补录，仅注释，不改逻辑）
// 20261226：需求追溯 FE-W01-02（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：风险库与评估（W1）。检索 + 分页 + 新增/编辑 + 风险评估（写快照）+ 状态流转 + 详情。
// 接口：/audit/v1/risk/{page,create,{id}/update,{id}/assess,{id}/status,{id}}，分类下拉取 /audit/v1/risk/category/tree。
import { computed, h, onMounted, reactive, ref } from 'vue';
import { useRoute } from 'vue-router';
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
  NSwitch,
  NTag
} from 'naive-ui';
import AuditPage from './components/AuditPage.vue';
import { auditApi } from './api';
import { errText, toastError, toastOk } from './feedback';
import {
  DIMENSION_MAP,
  DIMENSION_OPTIONS,
  REVIEW_CYCLE_MAP,
  REVIEW_CYCLE_OPTIONS,
  RISK_LEVEL_MAP,
  RISK_LEVEL_OPTIONS,
  RISK_STATUS_MAP,
  RISK_STATUS_OPTIONS,
  STRATEGY_MAP,
  STRATEGY_OPTIONS,
  calcLevel,
  calcScore,
  fmtTime,
  levelTagType
} from './constants';
import type { Risk, RiskAssessCmd, RiskCategoryNode, RiskCmd, RiskDetail } from './types';
import PageAiAdvice from './components/PageAiAdvice.vue';
import { c03Csv } from './demo/ext/depth-C03';
import AuditFilterBar from './components/AuditFilterBar.vue';

const route = useRoute();

const loading = ref(false);
const err = ref('');
const rows = ref<Risk[]>([]);
const total = ref(0);

// 20261225-chenweihua：下拉绑定字段用 null 而不是 ''，否则 NSelect 视为「已选空值」不显示占位符
const query = reactive({
  keyword: '',
  dimension: null as string | null,
  // 20261227 C03：接收风险分类框架页「查看该分类下风险」的 categoryId 联动参数
  categoryId: (route.query.categoryId as string) || null,
  riskLevel: (route.query.riskLevel as string) || null,
  status: null as string | null,
  isKey: null as string | null,
  pageNum: 1,
  pageSize: 10
});

const catOptions = ref<Array<{ label: string; value: string; depth: number }>>([]);

async function loadCategories(): Promise<void> {
  try {
    const tree = await auditApi.category.tree();
    const out: Array<{ label: string; value: string; depth: number }> = [];
    const walk = (nodes: RiskCategoryNode[], depth: number): void => {
      nodes.forEach(n => {
        // 仅叶子分类可选（风险必须挂叶子）
        if (!n.children?.length) out.push({ label: `${'　'.repeat(depth)}${n.name}`, value: n.id, depth });
        walk(n.children || [], depth + 1);
      });
    };
    walk(tree, 0);
    catOptions.value = out;
  } catch {
    catOptions.value = [];
  }
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await auditApi.risk.page({
      keyword: query.keyword.trim() || undefined,
      dimension: query.dimension || undefined,
      categoryId: query.categoryId || undefined,
      riskLevel: query.riskLevel || undefined,
      status: query.status || undefined,
      isKey: query.isKey === null || query.isKey === '' ? null : Number(query.isKey),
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
  await loadCategories();
  await load();
});

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.keyword = '';
  query.dimension = null;
  query.categoryId = null;
  query.riskLevel = null;
  query.status = null;
  query.isKey = null;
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

// ---------------- 新增 / 编辑 ----------------

const editModal = reactive({
  show: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  saving: false,
  form: {
    name: '',
    categoryId: null as string | null,
    ownerName: '',
    strategy: 'REDUCE',
    isKey: false,
    inherentLikelihood: 3,
    inherentImpact: 3,
    residualLikelihood: 2,
    residualImpact: 3,
    reviewCycle: 'QUARTERLY',
    impactObject: '',
    cause: '',
    consequence: '',
    description: ''
  }
});

const editInherent = computed(() => calcScore(editModal.form.inherentLikelihood, editModal.form.inherentImpact));
const editResidual = computed(() => calcScore(editModal.form.residualLikelihood, editModal.form.residualImpact));

function openCreate(): void {
  editModal.mode = 'create';
  editModal.id = '';
  editModal.form = {
    name: '',
    categoryId: query.categoryId || null,
    ownerName: '',
    strategy: 'REDUCE',
    isKey: false,
    inherentLikelihood: 3,
    inherentImpact: 3,
    residualLikelihood: 2,
    residualImpact: 3,
    reviewCycle: 'QUARTERLY',
    impactObject: '',
    cause: '',
    consequence: '',
    description: ''
  };
  editModal.show = true;
}

function openEdit(r: Risk): void {
  editModal.mode = 'edit';
  editModal.id = r.id;
  editModal.form = {
    name: r.name,
    categoryId: r.categoryId,
    ownerName: r.ownerName || '',
    strategy: String(r.strategy || 'REDUCE'),
    isKey: Boolean(r.isKey),
    inherentLikelihood: r.inherentLikelihood,
    inherentImpact: r.inherentImpact,
    residualLikelihood: r.residualLikelihood,
    residualImpact: r.residualImpact,
    reviewCycle: r.reviewCycle || 'QUARTERLY',
    impactObject: r.impactObject || '',
    cause: r.cause || '',
    consequence: r.consequence || '',
    description: r.description || ''
  };
  editModal.show = true;
}

async function submitEdit(): Promise<void> {
  const f = editModal.form;
  if (!f.name.trim()) {
    toastError('请填写风险名称');
    return;
  }
  if (!f.categoryId) {
    toastError('请选择风险分类（叶子分类）');
    return;
  }
  const cmd: RiskCmd = {
    name: f.name.trim(),
    categoryId: f.categoryId,
    description: f.description,
    cause: f.cause,
    consequence: f.consequence,
    impactObject: f.impactObject,
    inherentLikelihood: f.inherentLikelihood,
    inherentImpact: f.inherentImpact,
    residualLikelihood: f.residualLikelihood,
    residualImpact: f.residualImpact,
    strategy: f.strategy,
    isKey: f.isKey ? 1 : 0,
    ownerName: f.ownerName,
    reviewCycle: f.reviewCycle
  };
  editModal.saving = true;
  try {
    if (editModal.mode === 'create') {
      await auditApi.risk.create(cmd);
      toastOk('风险已创建（草稿）');
    } else {
      await auditApi.risk.update(editModal.id, cmd);
      toastOk('风险已保存');
    }
    editModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    editModal.saving = false;
  }
}

// ---------------- 评估 ----------------

const assessModal = reactive({
  show: false,
  id: '',
  name: '',
  code: '',
  saving: false,
  form: {
    assessPeriod: '2026H2',
    likelihood: 3,
    impact: 3,
    residualLikelihood: 2,
    residualImpact: 3,
    conclusion: '',
    suggestion: ''
  }
});

const assessInherent = computed(() => calcScore(assessModal.form.likelihood, assessModal.form.impact));
const assessResidual = computed(() => calcScore(assessModal.form.residualLikelihood, assessModal.form.residualImpact));

function openAssess(r: Risk): void {
  assessModal.id = r.id;
  assessModal.name = r.name;
  assessModal.code = r.code;
  assessModal.form = {
    assessPeriod: '2026H2',
    likelihood: r.inherentLikelihood,
    impact: r.inherentImpact,
    residualLikelihood: r.residualLikelihood,
    residualImpact: r.residualImpact,
    conclusion: '',
    suggestion: ''
  };
  assessModal.show = true;
}

async function submitAssess(): Promise<void> {
  if (!assessModal.form.assessPeriod.trim()) {
    toastError('请填写评估周期，例如 2026H2 / 2026Q4');
    return;
  }
  const cmd: RiskAssessCmd = { ...assessModal.form, assessPeriod: assessModal.form.assessPeriod.trim() };
  assessModal.saving = true;
  try {
    await auditApi.risk.assess(assessModal.id, cmd);
    assessModal.show = false;
    toastOk('评估已记录');
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    assessModal.saving = false;
  }
}

// ---------------- 状态流转 / 删除 ----------------

async function transit(r: Risk, status: string): Promise<void> {
  try {
    await auditApi.risk.changeStatus(r.id, status);
    toastOk(`已流转为「${RISK_STATUS_MAP[status] || status}」`);
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function removeRisk(r: Risk): Promise<void> {
  try {
    await auditApi.risk.remove(r.id);
    toastOk('已删除');
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 详情 ----------------

const detail = reactive({ show: false, loading: false, data: null as RiskDetail | null });
async function openDetail(r: Risk): Promise<void> {
  detail.show = true;
  detail.loading = true;
  detail.data = null;
  try {
    detail.data = await auditApi.risk.detail(r.id);
  } catch (e) {
    toastError(e);
  } finally {
    detail.loading = false;
  }
}

/** 详情弹窗底部操作：关闭详情后打开编辑/评估，避免弹窗叠层 */
function editFromDetail(): void {
  const r = detail.data?.risk;
  if (!r) return;
  detail.show = false;
  openEdit(r);
}

function assessFromDetail(): void {
  const r = detail.data?.risk;
  if (!r) return;
  detail.show = false;
  openAssess(r);
}

function exportDetailRisk(): void {
  const r = detail.data?.risk;
  if (!r) return;
  c03Csv(
    `风险详情-${r.code}`,
    [
      '风险编码',
      '风险名称',
      '风险维度',
      '风险分类',
      '风险等级',
      '固有分',
      '剩余分',
      '状态',
      '是否关键',
      '责任人',
      '应对策略',
      '复核周期',
      '影响对象',
      '主要成因',
      '可能后果'
    ],
    [
      [
        r.code,
        r.name,
        DIMENSION_MAP[r.dimension] || r.dimension,
        r.categoryName || '',
        RISK_LEVEL_MAP[r.riskLevel] || r.riskLevel,
        r.inherentScore,
        r.residualScore,
        RISK_STATUS_MAP[r.status] || r.status,
        r.isKey ? '是' : '否',
        r.ownerName || '',
        STRATEGY_MAP[String(r.strategy || '')] || '',
        REVIEW_CYCLE_MAP[String(r.reviewCycle || '')] || '',
        r.impactObject || '',
        r.cause || '',
        r.consequence || ''
      ]
    ]
  );
  toastOk('已导出该风险详情');
}

/** 按当前筛选条件拉取全量（大页一次取数，演示与常规台账规模足够）导出真实 CSV */
async function exportRisks(): Promise<void> {
  try {
    const pg = await auditApi.risk.page({
      keyword: query.keyword.trim() || undefined,
      dimension: query.dimension || undefined,
      categoryId: query.categoryId || undefined,
      riskLevel: query.riskLevel || undefined,
      status: query.status || undefined,
      isKey: query.isKey === null || query.isKey === '' ? null : Number(query.isKey),
      pageNum: 1,
      pageSize: 1000
    });
    const all = pg.rows || [];
    if (!all.length) {
      toastError('当前筛选条件下没有可导出的风险');
      return;
    }
    c03Csv(
      '风险库台账',
      [
        '风险编码',
        '风险名称',
        '风险维度',
        '风险分类',
        '风险等级',
        '固有分',
        '剩余分',
        '状态',
        '是否关键',
        '责任人',
        '应对策略',
        '复核周期',
        '下次复核',
        '影响对象',
        '主要成因',
        '可能后果'
      ],
      all.map(r => [
        r.code,
        r.name,
        DIMENSION_MAP[r.dimension] || r.dimension,
        r.categoryName || '',
        RISK_LEVEL_MAP[r.riskLevel] || r.riskLevel,
        r.inherentScore,
        r.residualScore,
        RISK_STATUS_MAP[r.status] || r.status,
        r.isKey ? '是' : '否',
        r.ownerName || '',
        STRATEGY_MAP[String(r.strategy || '')] || '',
        REVIEW_CYCLE_MAP[String(r.reviewCycle || '')] || '',
        r.nextReviewAt ? fmtTime(r.nextReviewAt) : '',
        r.impactObject || '',
        r.cause || '',
        r.consequence || ''
      ])
    );
    toastOk(
      `已导出 ${all.length} 条风险（当前筛选全量${pg.total && pg.total > all.length ? `，服务端共 ${pg.total} 条，本次导出前 ${all.length} 条` : ''}）`
    );
  } catch (e) {
    toastError(e);
  }
}

/** 关键状态流转统一二次确认（阻断误操作，留痕由后端/演示 store 记录） */
function transitBtn(
  r: Risk,
  opts: { status: string; label: string; type: 'primary' | 'success' | 'warning' | 'error' }
) {
  const { status, label, type } = opts;
  return h(
    NPopconfirm,
    { onPositiveClick: () => transit(r, status) },
    {
      trigger: () => h(NButton, { text: true, type, size: 'tiny' }, () => label),
      default: () => `确认将风险「${r.name}」流转为「${RISK_STATUS_MAP[status] || status}」？该操作将记录操作轨迹。`
    }
  );
}

const columns = [
  { title: '风险编码', key: 'code', width: 128, render: (r: Risk) => h('span', { class: 'mono' }, r.code) },
  {
    title: '风险名称',
    key: 'name',
    minWidth: 200,
    render: (r: Risk) =>
      h('div', { class: 'risk-name' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name),
        r.isKey ? h(NTag, { size: 'tiny', type: 'warning', bordered: false, class: 'key-tag' }, () => '关键') : null
      ])
  },
  { title: '维度', key: 'dimension', width: 96, render: (r: Risk) => DIMENSION_MAP[r.dimension] || r.dimension },
  {
    title: '分类',
    key: 'categoryName',
    width: 128,
    ellipsis: { tooltip: true },
    render: (r: Risk) => r.categoryName
  },
  {
    title: '固有/剩余',
    key: 'score',
    width: 96,
    render: (r: Risk) => h('span', { class: 'num' }, [String(r.inherentScore), ' → ', h('b', String(r.residualScore))])
  },
  {
    title: '等级',
    key: 'riskLevel',
    width: 70,
    render: (r: Risk) =>
      h(NTag, { size: 'small', bordered: false, type: levelTagType(r.riskLevel) }, () => RISK_LEVEL_MAP[r.riskLevel])
  },
  { title: '状态', key: 'status', width: 88, render: (r: Risk) => RISK_STATUS_MAP[r.status] || r.status },
  {
    title: '责任人',
    key: 'ownerName',
    width: 120,
    ellipsis: { tooltip: true },
    render: (r: Risk) => r.ownerName || '-'
  },
  {
    title: '操作',
    key: 'ops',
    width: 280,
    // E-VIS-003：窄屏横向滚动时操作列固定右侧，保证详情/评估/编辑等按钮始终可达
    fixed: 'right' as const,
    render: (r: Risk) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        r.status === 'DRAFT' || r.status === 'ASSESSED' || r.status === 'ACTIVE'
          ? h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openAssess(r) }, () => '评估')
          : null,
        r.status === 'DRAFT' || r.status === 'ASSESSED'
          ? h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑')
          : null,
        r.status === 'DRAFT' ? transitBtn(r, { status: 'ASSESSED', label: '待评确认', type: 'primary' }) : null,
        r.status === 'ASSESSED' ? transitBtn(r, { status: 'ACTIVE', label: '生效', type: 'success' }) : null,
        r.status === 'ACTIVE' ? transitBtn(r, { status: 'CLOSED', label: '关闭', type: 'warning' }) : null,
        r.status === 'DRAFT' || r.status === 'ASSESSED'
          ? transitBtn(r, { status: 'CANCELLED', label: '取消', type: 'warning' })
          : null,
        r.status === 'DRAFT' || r.status === 'CANCELLED'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => removeRisk(r) },
              {
                trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
                default: () => `确认删除风险「${r.name}」？`
              }
            )
          : null
      ])
  }
];
</script>

<template>
  <AuditPage
    title="风险库与评估"
    desc="风险识别 → 风险评估（固有/剩余双维度打分）→ 生效 → 关闭；关键风险纳入 RCM 重点覆盖"
  >
    <PageAiAdvice page-key="risk/list" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编码 / 名称 / 责任人 / 影响对象"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.dimension"
          size="small"
          placeholder="风险维度"
          clearable
          :options="DIMENSION_OPTIONS.map(o => ({ label: o.label, value: o.value }))"
          style="width: 150px"
        />
        <NSelect
          v-model:value="query.categoryId"
          size="small"
          placeholder="风险分类（含子类）"
          clearable
          :options="catOptions.map(o => ({ label: o.label, value: o.value }))"
          style="width: 210px"
        />
        <NSelect
          v-model:value="query.riskLevel"
          size="small"
          placeholder="风险等级"
          clearable
          :options="RISK_LEVEL_OPTIONS.map(o => ({ label: o.label, value: o.value }))"
          style="width: 110px"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="RISK_STATUS_OPTIONS.map(o => ({ label: o.label, value: o.value }))"
          style="width: 110px"
        />
        <NSelect
          v-model:value="query.isKey"
          size="small"
          placeholder="是否关键"
          clearable
          :options="[
            { label: '关键风险', value: '1' },
            { label: '非关键', value: '0' }
          ]"
          style="width: 110px"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportRisks">导出</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增风险</NButton>
    </template>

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
          :row-key="(r: Risk) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无风险数据" size="small">
              <template #extra>
                <NButton size="tiny" type="primary" @click="openCreate">新增风险</NButton>
              </template>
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

    <!-- 新增 / 编辑 -->
    <NModal
      v-model:show="editModal.show"
      preset="card"
      :title="editModal.mode === 'create' ? '新增风险' : '编辑风险'"
      style="width: 760px"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            风险名称
            <i>*</i>
          </label>
          <NInput
            v-model:value="editModal.form.name"
            size="small"
            maxlength="120"
            placeholder="如：供应商准入与围标串标风险"
          />
        </div>
        <div class="f-row">
          <label>
            风险分类
            <i>*</i>
          </label>
          <NSelect
            v-model:value="editModal.form.categoryId"
            size="small"
            filterable
            placeholder="选择叶子分类"
            :options="catOptions.map(o => ({ label: o.label, value: o.value }))"
          />
        </div>
        <div class="f-row">
          <label>风险责任人</label>
          <NInput v-model:value="editModal.form.ownerName" size="small" placeholder="部门-姓名，如：采购中心-何伟" />
        </div>
        <div class="f-row">
          <label>应对策略</label>
          <NSelect
            v-model:value="editModal.form.strategy"
            size="small"
            :options="STRATEGY_OPTIONS.map(o => ({ label: o.label, value: o.value }))"
          />
        </div>
        <div class="f-row">
          <label>复核周期</label>
          <NSelect
            v-model:value="editModal.form.reviewCycle"
            size="small"
            :options="REVIEW_CYCLE_OPTIONS.map(o => ({ label: o.label, value: o.value }))"
          />
        </div>
        <div class="f-row">
          <label>固有：可能性</label>
          <NInputNumber
            v-model:value="editModal.form.inherentLikelihood"
            size="small"
            :min="1"
            :max="5"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>固有：影响</label>
          <NInputNumber
            v-model:value="editModal.form.inherentImpact"
            size="small"
            :min="1"
            :max="5"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>剩余：可能性</label>
          <NInputNumber
            v-model:value="editModal.form.residualLikelihood"
            size="small"
            :min="1"
            :max="5"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>剩余：影响</label>
          <NInputNumber
            v-model:value="editModal.form.residualImpact"
            size="small"
            :min="1"
            :max="5"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>分值预览</label>
          <div class="score-prev">
            固有
            <b>{{ editInherent }}</b>
            （{{ RISK_LEVEL_MAP[calcLevel(editInherent)] }}）→ 剩余
            <b>{{ editResidual }}</b>
            <NTag size="small" :bordered="false" :type="levelTagType(calcLevel(editResidual))">
              {{ RISK_LEVEL_MAP[calcLevel(editResidual)] }}
            </NTag>
          </div>
        </div>
        <div class="f-row">
          <label>关键风险</label>
          <NSwitch v-model:value="editModal.form.isKey" size="small" />
        </div>
        <div class="f-row span2">
          <label>影响对象</label>
          <NInput v-model:value="editModal.form.impactObject" size="small" placeholder="如：采购成本与合规" />
        </div>
        <div class="f-row span2">
          <label>主要成因</label>
          <NInput v-model:value="editModal.form.cause" type="textarea" size="small" :rows="2" maxlength="500" />
        </div>
        <div class="f-row span2">
          <label>可能后果</label>
          <NInput v-model:value="editModal.form.consequence" type="textarea" size="small" :rows="2" maxlength="500" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="editModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="editModal.saving" @click="submitEdit">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 风险评估 -->
    <NModal
      v-model:show="assessModal.show"
      preset="card"
      :title="`风险评估 · ${assessModal.code}`"
      style="width: 680px"
    >
      <div class="assess-name">{{ assessModal.name }}</div>
      <div class="form-grid">
        <div class="f-row">
          <label>
            评估周期
            <i>*</i>
          </label>
          <NInput v-model:value="assessModal.form.assessPeriod" size="small" placeholder="如 2026H2 / 2026Q4" />
        </div>
        <div class="f-row">
          <label>评估结论预览</label>
          <div class="score-prev">
            固有
            <b>{{ assessInherent }}</b>
            → 剩余
            <b>{{ assessResidual }}</b>
            <NTag size="small" :bordered="false" :type="levelTagType(calcLevel(assessResidual))">
              {{ RISK_LEVEL_MAP[calcLevel(assessResidual)] }}
            </NTag>
          </div>
        </div>
        <div class="f-row">
          <label>固有：可能性</label>
          <NInputNumber
            v-model:value="assessModal.form.likelihood"
            size="small"
            :min="1"
            :max="5"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>固有：影响</label>
          <NInputNumber v-model:value="assessModal.form.impact" size="small" :min="1" :max="5" style="width: 100%" />
        </div>
        <div class="f-row">
          <label>剩余：可能性</label>
          <NInputNumber
            v-model:value="assessModal.form.residualLikelihood"
            size="small"
            :min="1"
            :max="5"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>剩余：影响</label>
          <NInputNumber
            v-model:value="assessModal.form.residualImpact"
            size="small"
            :min="1"
            :max="5"
            style="width: 100%"
          />
        </div>
        <div class="f-row span2">
          <label>评估结论</label>
          <NInput
            v-model:value="assessModal.form.conclusion"
            type="textarea"
            size="small"
            :rows="2"
            maxlength="500"
            placeholder="控制执行有效性、剩余风险判断依据"
          />
        </div>
        <div class="f-row span2">
          <label>改进建议</label>
          <NInput
            v-model:value="assessModal.form.suggestion"
            type="textarea"
            size="small"
            :rows="2"
            maxlength="500"
            placeholder="后续控制优化或整改建议"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="assessModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="assessModal.saving" @click="submitAssess">提交评估</NButton>
        </div>
      </template>
    </NModal>

    <!-- 风险详情 -->
    <NModal
      v-model:show="detail.show"
      preset="card"
      :title="detail.data ? `${detail.data.risk.code} · ${detail.data.risk.name}` : '风险详情'"
      style="width: 860px"
    >
      <NSpin :show="detail.loading">
        <template v-if="detail.data">
          <div class="d-meta">
            <NTag size="small" :bordered="false" type="info">{{ DIMENSION_MAP[detail.data.risk.dimension] }}</NTag>
            <NTag size="small" :bordered="false" :type="levelTagType(detail.data.risk.riskLevel)">
              {{ RISK_LEVEL_MAP[detail.data.risk.riskLevel] }}
            </NTag>
            <span>状态：{{ RISK_STATUS_MAP[detail.data.risk.status] }}</span>
            <span>分类：{{ detail.data.risk.categoryName }}</span>
            <span>责任人：{{ detail.data.risk.ownerName || '-' }}</span>
            <span v-if="detail.data.risk.isKey">
              <NTag size="tiny" type="warning" :bordered="false">关键风险</NTag>
            </span>
          </div>
          <div class="d-grid">
            <div>
              <label>固有风险</label>
              {{ detail.data.risk.inherentLikelihood }} × {{ detail.data.risk.inherentImpact }} =
              {{ detail.data.risk.inherentScore }}（{{ RISK_LEVEL_MAP[calcLevel(detail.data.risk.inherentScore)] }}）
            </div>
            <div>
              <label>剩余风险</label>
              {{ detail.data.risk.residualLikelihood }} × {{ detail.data.risk.residualImpact }} =
              {{ detail.data.risk.residualScore }}（{{ RISK_LEVEL_MAP[detail.data.risk.riskLevel] }}）
            </div>
            <div>
              <label>应对策略</label>
              {{ STRATEGY_MAP[String(detail.data.risk.strategy || '')] || '-' }}
            </div>
            <div>
              <label>复核周期</label>
              {{ REVIEW_CYCLE_MAP[String(detail.data.risk.reviewCycle || '')] || '-' }}
            </div>
            <div>
              <label>影响对象</label>
              {{ detail.data.risk.impactObject || '-' }}
            </div>
            <div>
              <label>最近评估</label>
              {{ fmtTime(detail.data.risk.lastAssessAt) }}
            </div>
          </div>
          <div class="d-block">
            <label>主要成因</label>
            <p>{{ detail.data.risk.cause || '-' }}</p>
          </div>
          <div class="d-block">
            <label>可能后果</label>
            <p>{{ detail.data.risk.consequence || '-' }}</p>
          </div>
          <div class="sub-title">评估记录（{{ detail.data.assessments.length }}）</div>
          <div class="timeline">
            <div v-for="a in detail.data.assessments" :key="a.id" class="tl-item">
              <div class="tl-head">
                <b>{{ a.assessPeriod }}</b>
                <span class="tl-score">固有 {{ a.inherentScore }} → 剩余 {{ a.residualScore }}</span>
                <NTag size="tiny" :bordered="false" :type="levelTagType(a.riskLevel)">
                  {{ RISK_LEVEL_MAP[a.riskLevel] }}
                </NTag>
                <span class="tl-time">{{ fmtTime(a.assessedAt) }} · {{ a.assessorName || a.assessor }}</span>
              </div>
              <div class="tl-line">
                <label>结论</label>
                {{ a.conclusion || '-' }}
              </div>
              <div class="tl-line">
                <label>建议</label>
                {{ a.suggestion || '-' }}
              </div>
            </div>
            <div v-if="!detail.data.assessments.length"><NEmpty description="暂无评估记录" size="small" /></div>
          </div>
        </template>
      </NSpin>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="detail.show = false">关闭</NButton>
          <NButton size="small" :disabled="!detail.data" @click="exportDetailRisk">导出本风险</NButton>
          <NButton
            v-if="detail.data && ['DRAFT', 'ASSESSED', 'ACTIVE'].includes(detail.data.risk.status)"
            size="small"
            @click="assessFromDetail"
          >
            风险评估
          </NButton>
          <NButton
            v-if="detail.data && ['DRAFT', 'ASSESSED'].includes(detail.data.risk.status)"
            size="small"
            type="primary"
            @click="editFromDetail"
          >
            编辑
          </NButton>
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
  gap: 8px;
  margin-bottom: 12px;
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
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
/* E-VIS-003：右侧固定操作列横向滚动时保持不透明背景与层级，避免主表表头/单元格穿透重叠。
   naive 表头令牌为半透明色，用不透明 td 底色垫底 + 同色渐变层合成，明暗主题均与普通表头一致。 */
.dt :deep(.n-data-table-th--fixed-right) {
  z-index: 3;
  background-color: var(--n-merged-td-color, var(--pv-surface, #fff));
  background-image: linear-gradient(var(--n-merged-th-color, rgba(127, 127, 127, 0.08)), var(--n-merged-th-color, rgba(127, 127, 127, 0.08)));
}
.dt :deep(.n-data-table-td--fixed-right) {
  background-color: var(--n-merged-td-color, var(--pv-surface, #fff));
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.num b) {
  color: var(--pv-text);
}
.dt :deep(.risk-name) {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.dt :deep(.link) {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.dt :deep(.link:hover) {
  color: var(--pv-primary);
  text-decoration: underline;
}
.dt :deep(.key-tag) {
  flex: 0 0 auto;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  gap: 8px;
  white-space: nowrap;
}
.pager {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
  padding-top: 12px;
  margin-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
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
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
  align-items: center;
  gap: 10px;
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
.score-prev {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.score-prev b {
  color: var(--pv-text);
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.assess-name {
  margin-bottom: 12px;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px 16px;
  margin: 12px 0;
  padding: 12px 0;
  border-top: 1px solid var(--pv-border-soft);
  border-bottom: 1px solid var(--pv-border-soft);
  font-size: 12px;
  color: var(--pv-text);
}
.d-grid label {
  display: block;
  margin-bottom: 2px;
  color: var(--pv-muted);
}
.d-block {
  margin-bottom: 8px;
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
.sub-title {
  margin: 12px 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.timeline {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 280px;
  overflow-y: auto;
}
.tl-item {
  padding: 8px 10px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
}
.tl-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.tl-score {
  color: var(--pv-text);
}
.tl-time {
  margin-left: auto;
  color: var(--pv-muted);
}
.tl-line {
  margin-top: 4px;
  color: var(--pv-text-2);
}
.tl-line label {
  margin-right: 6px;
  color: var(--pv-muted);
}
</style>
