<script setup lang="ts">
// 20261225-chenweihua：FE-W17-08 自动化治理。
// 自动化资产台账（机器人 / 编排 / 智能体 / 连接器）：风险等级、合规评分、状态与变更审批；
// 类型与风险等级筛选 + 分页；停用退役操作；详情抽屉含审批记录。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { procAiApi } from '../api/proc-ai-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { ChangeApproval, GovAsset, GovAssetType, GovRiskLevel, GovStatus } from '../demo/ext/proc-ai';
import { DepthFormDrawer, DepthTrailTimeline, downloadCsv, uid, useDepthTrail } from '../demo/ext/depth-C09';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditProcGov' });

const RISK_MAP: Record<GovRiskLevel, string> = { HIGH: '高风险', MEDIUM: '中风险', LOW: '低风险' };
const RISK_TAG: Record<GovRiskLevel, 'error' | 'warning' | 'info'> = { HIGH: 'error', MEDIUM: 'warning', LOW: 'info' };
const STATUS_MAP: Record<GovStatus, string> = { ACTIVE: '在用', DEPRECATED: '已停用', RETIRED: '已退役' };
const STATUS_TAG: Record<GovStatus, 'success' | 'default' | 'error'> = {
  ACTIVE: 'success',
  DEPRECATED: 'default',
  RETIRED: 'error'
};
const APPROVAL_TAG: Record<string, 'warning' | 'success' | 'error'> = {
  APPROVING: 'warning',
  APPROVED: 'success',
  REJECTED: 'error'
};
const APPROVAL_MAP: Record<string, string> = { APPROVING: '审批中', APPROVED: '已通过', REJECTED: '已驳回' };
const ASSET_TYPES = ['机器人', '编排', '智能体', '连接器'];

const loading = ref(false);
const err = ref('');
const assets = ref<GovAsset[]>([]);
const approvals = ref<ChangeApproval[]>([]);

const query = reactive({
  assetType: null as string | null,
  riskLevel: null as string | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const filtered = computed(() => {
  const text = query.keyword.trim().toLowerCase();
  return assets.value.filter(a => {
    if (query.assetType && a.assetType !== query.assetType) return false;
    if (query.riskLevel && a.riskLevel !== query.riskLevel) return false;
    if (text && !a.name.toLowerCase().includes(text) && !a.code.toLowerCase().includes(text)) return false;
    return true;
  });
});
const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / query.pageSize)));
const rows = computed(() => filtered.value.slice((query.pageNum - 1) * query.pageSize, query.pageNum * query.pageSize));

const stats = computed(() => ({
  total: assets.value.length,
  high: assets.value.filter(a => a.riskLevel === 'HIGH').length,
  retired: assets.value.filter(a => a.status === 'RETIRED').length,
  avg: assets.value.length
    ? Math.round((assets.value.reduce((s, a) => s + a.complianceScore, 0) / assets.value.length) * 10) / 10
    : 0
}));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [a, ap] = await Promise.all([
      procAiApi.gov.list({ assetType: query.assetType, riskLevel: query.riskLevel, keyword: query.keyword.trim() }),
      procAiApi.gov.approvals()
    ]);
    assets.value = a;
    approvals.value = ap;
  } catch (e) {
    err.value = errText(e);
    assets.value = [];
    approvals.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}

async function retire(a: GovAsset): Promise<void> {
  try {
    await procAiApi.gov.retire(a.id);
    toastOk('资产已退役');
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, asset: null as GovAsset | null });

async function openDetail(a: GovAsset): Promise<void> {
  try {
    detail.asset = await procAiApi.gov.get(a.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 资产 / 审批维护（页面演示内存态，刷新复位） ----------------

const { trailMap, log: logTrail } = useDepthTrail();

const assetModal = reactive({
  show: false,
  saving: false,
  editId: '',
  model: {
    code: '',
    name: '',
    assetType: '机器人' as GovAssetType,
    riskLevel: 'MEDIUM' as GovRiskLevel,
    complianceScore: 90,
    owner: '',
    status: 'ACTIVE' as GovStatus
  }
});
const assetFields = [
  { key: 'code', label: '资产编号', required: true },
  { key: 'name', label: '资产名称', required: true },
  {
    key: 'assetType',
    label: '资产类型',
    type: 'select' as const,
    required: true,
    options: ASSET_TYPES.map(t => ({ label: t, value: t }))
  },
  {
    key: 'riskLevel',
    label: '风险等级',
    type: 'select' as const,
    options: [
      { label: '高风险', value: 'HIGH' },
      { label: '中风险', value: 'MEDIUM' },
      { label: '低风险', value: 'LOW' }
    ]
  },
  { key: 'complianceScore', label: '合规评分', type: 'number' as const, min: 0, max: 100 },
  { key: 'owner', label: '责任人', required: true },
  {
    key: 'status',
    label: '状态',
    type: 'select' as const,
    options: [
      { label: '在用', value: 'ACTIVE' },
      { label: '已停用', value: 'DEPRECATED' },
      { label: '已退役', value: 'RETIRED' }
    ]
  }
];

function openAssetCreate(): void {
  assetModal.editId = '';
  assetModal.model = {
    code: '',
    name: '',
    assetType: '机器人' as GovAssetType,
    riskLevel: 'MEDIUM',
    complianceScore: 90,
    owner: '',
    status: 'ACTIVE'
  };
  assetModal.show = true;
}

function openAssetEdit(a: GovAsset): void {
  assetModal.editId = a.id;
  assetModal.model = {
    code: a.code,
    name: a.name,
    assetType: a.assetType,
    riskLevel: a.riskLevel,
    complianceScore: a.complianceScore,
    owner: a.owner,
    status: a.status
  };
  assetModal.show = true;
}

function submitAsset(): void {
  const m = assetModal.model;
  if (!m.code.trim() || !m.name.trim() || !m.owner.trim()) {
    toastError('资产编号、名称与责任人必填');
    return;
  }
  if (assetModal.editId) {
    const target = assets.value.find(x => x.id === assetModal.editId);
    if (target) Object.assign(target, { ...m, code: m.code.trim(), name: m.name.trim() });
    logTrail(assetModal.editId, '编辑资产台账', m.name);
    if (detail.asset?.id === assetModal.editId) detail.asset = target || detail.asset;
    toastOk('资产已更新（演示内存态）');
  } else {
    if (assets.value.some(a => a.code === m.code.trim())) {
      toastError('资产编号已存在，请勿重复建档');
      return;
    }
    const item: GovAsset = {
      id: uid('GOV'),
      ...m,
      code: m.code.trim(),
      name: m.name.trim(),
      updatedAt: nowMinute(),
      approvals: []
    };
    assets.value.unshift(item);
    logTrail(item.id, '新增自动化资产', item.name);
    toastOk('资产已建档（演示内存态，刷新复位）');
  }
  assetModal.show = false;
}

function removeAsset(a: GovAsset): void {
  assets.value = assets.value.filter(x => x.id !== a.id);
  logTrail(a.id, '删除资产', a.name);
  if (detail.asset?.id === a.id) detail.show = false;
  toastOk('资产已删除（演示内存态）');
}

function nowMinute(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function exportAssetsCsv(): void {
  const list = filtered.value;
  if (!list.length) {
    toastError('当前筛选结果为空，无可导出资产');
    return;
  }
  const n = downloadCsv(
    `自动化治理资产-${new Date().toISOString().slice(0, 10)}.csv`,
    ['编号', '名称', '类型', '风险等级', '合规评分', '状态', '责任人', '更新时间'],
    list.map(a => [
      a.code,
      a.name,
      a.assetType,
      RISK_MAP[a.riskLevel],
      a.complianceScore,
      STATUS_MAP[a.status],
      a.owner,
      a.updatedAt
    ])
  );
  toastOk(`已导出 ${n} 项资产（CSV，基于当前筛选全量）`);
}

const approvalModal = reactive({
  show: false,
  saving: false,
  model: { title: '', applicant: '', remark: '' }
});
const approvalFields = [
  { key: 'title', label: '变更事项', required: true },
  { key: 'applicant', label: '申请人', required: true },
  { key: 'remark', label: '变更说明', type: 'textarea' as const, required: true }
];

function openApprovalCreate(): void {
  approvalModal.model = { title: '', applicant: '', remark: '' };
  approvalModal.show = true;
}

function submitApproval(): void {
  const m = approvalModal.model;
  if (!m.title.trim() || !m.applicant.trim() || !m.remark.trim()) {
    toastError('变更事项、申请人与说明必填');
    return;
  }
  const ap: ChangeApproval = {
    id: uid('CHG'),
    title: m.title.trim(),
    applicant: m.applicant.trim(),
    time: nowMinute(),
    status: 'APPROVING',
    remark: m.remark.trim()
  };
  approvals.value.unshift(ap);
  if (detail.asset) {
    detail.asset.approvals.unshift(ap);
    logTrail(detail.asset.id, '发起变更审批', ap.title);
  }
  toastOk('变更审批已发起（演示内存态）');
  approvalModal.show = false;
}

function decideApproval(ap: ChangeApproval, pass: boolean): void {
  ap.status = pass ? 'APPROVED' : 'REJECTED';
  const asset = assets.value.find(a => a.approvals.some(x => x.id === ap.id));
  if (asset) logTrail(asset.id, pass ? '审批通过' : '审批驳回', ap.title);
  toastOk(pass ? '审批已通过（演示内存态）' : '审批已驳回（演示内存态）');
}

const assetColumns = [
  {
    title: '资产名称',
    key: 'name',
    minWidth: 200,
    render: (a: GovAsset) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', onClick: () => openDetail(a) }, () => a.name),
        h('div', { class: 'sub-text' }, `${a.code} · 更新 ${a.updatedAt}`)
      ])
  },
  { title: '类型', key: 'assetType', width: 100 },
  {
    title: '风险等级',
    key: 'riskLevel',
    width: 100,
    render: (a: GovAsset) =>
      h(NTag, { size: 'small', bordered: false, type: RISK_TAG[a.riskLevel] }, () => RISK_MAP[a.riskLevel])
  },
  {
    title: '合规评分',
    key: 'complianceScore',
    width: 170,
    render: (a: GovAsset) =>
      h('div', { class: 'ratio' }, [
        h('div', { class: 'ratio-track' }, [
          h('div', { class: 'ratio-fill', style: { width: `${a.complianceScore}%` } })
        ]),
        h('span', { class: 'num' }, String(a.complianceScore))
      ])
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (a: GovAsset) =>
      h(NTag, { size: 'small', bordered: false, type: STATUS_TAG[a.status] }, () => STATUS_MAP[a.status])
  },
  { title: '责任人', key: 'owner', width: 120 },
  {
    title: '操作',
    key: 'ops',
    width: 230,
    fixed: 'right' as const,
    render: (a: GovAsset) => {
      const btns = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(a) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openAssetEdit(a) }, () => '编辑')
      ];
      if (a.status !== 'RETIRED') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => retire(a) },
            {
              trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '退役'),
              default: () => `确认将「${a.name}」退役？退役后停止运行并归档台账。`
            }
          )
        );
      }
      btns.push(
        h(
          NPopconfirm,
          { onPositiveClick: () => removeAsset(a) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除资产「${a.name}」？仅作用于当前演示内存态。`
          }
        )
      );
      return h('div', { class: 'ops' }, btns);
    }
  }
];

const approvalColumns = [
  { title: '审批编号', key: 'id', width: 110, render: (ap: ChangeApproval) => h('span', { class: 'mono' }, ap.id) },
  { title: '变更事项', key: 'title', minWidth: 160 },
  { title: '申请人', key: 'applicant', width: 110 },
  {
    title: '申请时间',
    key: 'time',
    width: 150,
    render: (ap: ChangeApproval) => h('span', { class: 'sub-text' }, ap.time)
  },
  {
    title: '审批状态',
    key: 'status',
    width: 110,
    render: (ap: ChangeApproval) =>
      h(NTag, { size: 'small', bordered: false, type: APPROVAL_TAG[ap.status] }, () => APPROVAL_MAP[ap.status])
  },
  { title: '备注', key: 'remark', minWidth: 160, ellipsis: { tooltip: true } },
  {
    title: '审批操作',
    key: 'ops',
    width: 150,
    fixed: 'right' as const,
    render: (ap: ChangeApproval) =>
      ap.status === 'APPROVING'
        ? h('div', { class: 'ops' }, [
            h(
              NPopconfirm,
              { onPositiveClick: () => decideApproval(ap, true) },
              {
                trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '通过'),
                default: () => `确认通过变更「${ap.title}」？`
              }
            ),
            h(
              NPopconfirm,
              { onPositiveClick: () => decideApproval(ap, false) },
              {
                trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '驳回'),
                default: () => `确认驳回变更「${ap.title}」？`
              }
            )
          ])
        : h('span', { class: 'sub-text' }, '已处理')
  }
];
</script>

<template>
  <AuditPage title="自动化治理" desc="机器人 / 编排 / 智能体 / 连接器资产台账：风险分级、合规评分与变更审批跟踪">
    <PageAiAdvice page-key="automation/gov" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.assetType"
          size="small"
          placeholder="资产类型"
          clearable
          :options="ASSET_TYPES.map(t => ({ label: t, value: t }))"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.riskLevel"
          size="small"
          placeholder="风险等级"
          clearable
          :options="
            (
              [
                ['HIGH', '高风险'],
                ['MEDIUM', '中风险'],
                ['LOW', '低风险']
              ] as const
            ).map(([v, l]) => ({ label: l, value: v }))
          "
          style="width: 110px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="名称 / 编号"
          clearable
          style="width: 180px"
          @keyup.enter="search"
        />
      </AuditFilterBar>
      <NButton size="small" secondary :disabled="!filtered.length" @click="exportAssetsCsv">导出台账</NButton>
      <NButton size="small" type="primary" @click="openAssetCreate">新增资产</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div class="kpi-row">
      <div class="kpi-card">
        <span class="kpi-num">{{ stats.total }}</span>
        <span class="kpi-label">自动化资产</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-num">{{ stats.high }}</span>
        <span class="kpi-label">高风险资产</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-num">{{ stats.retired }}</span>
        <span class="kpi-label">已退役</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-num">{{ stats.avg }}</span>
        <span class="kpi-label">平均合规评分</span>
      </div>
    </div>

    <PanelCard title="自动化资产台账" :extra="`共 ${filtered.length} 条`">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="assetColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(a: GovAsset) => a.id"
        >
          <template #empty>
            <NEmpty description="暂无自动化资产，可点击右上角新增" size="small">
              <NButton size="tiny" type="primary" @click="openAssetCreate">新增资产</NButton>
            </NEmpty>
          </template>
        </NDataTable>
      </NSpin>

      <div class="pager">
        <span class="pager-text">第 {{ query.pageNum }} / {{ pageCount }} 页 · 共 {{ filtered.length }} 条</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load)">上一页</NButton>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load)">
          下一页
        </NButton>
      </div>
    </PanelCard>

    <PanelCard title="变更审批记录" :extra="`共 ${approvals.length} 条`">
      <template #extra>
        <NButton size="tiny" type="primary" ghost @click="openApprovalCreate">发起变更审批</NButton>
      </template>
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="approvalColumns"
          :data="approvals"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(ap: ChangeApproval) => ap.id"
        >
          <template #empty>
            <NEmpty description="暂无变更审批记录，可发起变更" size="small">
              <NButton size="tiny" type="primary" @click="openApprovalCreate">发起变更审批</NButton>
            </NEmpty>
          </template>
        </NDataTable>
      </NSpin>
    </PanelCard>

    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.asset" :title="detail.asset.name" closable>
        <div class="d-meta">
          <NTag size="small" :bordered="false" :type="RISK_TAG[detail.asset.riskLevel]">
            {{ RISK_MAP[detail.asset.riskLevel] }}
          </NTag>
          <NTag size="small" :bordered="false" :type="STATUS_TAG[detail.asset.status]">
            {{ STATUS_MAP[detail.asset.status] }}
          </NTag>
          <span>{{ detail.asset.assetType }}</span>
          <span>{{ detail.asset.code }}</span>
        </div>
        <div class="d-grid">
          <div>
            <label>责任人</label>
            {{ detail.asset.owner }}
          </div>
          <div>
            <label>合规评分</label>
            {{ detail.asset.complianceScore }}
          </div>
          <div>
            <label>更新时间</label>
            {{ detail.asset.updatedAt }}
          </div>
        </div>
        <div class="d-block">
          <label>变更审批记录</label>
          <div class="ap-list">
            <div v-for="ap in detail.asset.approvals" :key="ap.id" class="ap-row">
              <div class="ap-head">
                <span class="ap-title">{{ ap.title }}</span>
                <NTag size="tiny" :bordered="false" :type="APPROVAL_TAG[ap.status]">{{ APPROVAL_MAP[ap.status] }}</NTag>
              </div>
              <div class="ap-meta">申请人 {{ ap.applicant }} · {{ ap.time }}</div>
              <p class="ap-remark">{{ ap.remark }}</p>
            </div>
            <NEmpty v-if="!detail.asset.approvals.length" description="暂无变更审批记录" size="small" />
          </div>
        </div>
        <div class="d-block">
          <label>维护留痕</label>
          <DepthTrailTimeline :items="trailMap.get(detail.asset.id) || []" />
        </div>
        <template #footer>
          <div class="drawer-footer">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" type="primary" @click="openAssetEdit(detail.asset)">编辑资产</NButton>
            <NButton size="small" type="primary" ghost @click="openApprovalCreate">发起变更</NButton>
            <NPopconfirm @positive-click="removeAsset(detail.asset)">
              <template #trigger>
                <NButton size="small" type="error" ghost>删除</NButton>
              </template>
              确认删除该资产？仅作用于当前演示内存态。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <DepthFormDrawer
      v-model:show="assetModal.show"
      :title="assetModal.editId ? '编辑自动化资产' : '新增自动化资产'"
      :fields="assetFields"
      :model="assetModal.model"
      :saving="assetModal.saving"
      @submit="submitAsset"
    />
    <DepthFormDrawer
      v-model:show="approvalModal.show"
      title="发起变更审批"
      :fields="approvalFields"
      :model="approvalModal.model"
      :saving="approvalModal.saving"
      @submit="submitApproval"
    />
  </AuditPage>
</template>

<style scoped>
.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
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
  margin-bottom: 12px;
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
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.sub-text) {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.ratio) {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.dt :deep(.ratio-track) {
  flex: 1 1 auto;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.dt :deep(.ratio-fill) {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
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
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 12px;
  margin-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
  font-size: 12px;
  color: var(--pv-muted);
}
.pager-text {
  margin-right: auto;
}
.d-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 16px 0;
  font-size: 12px;
  color: var(--pv-text);
}
.d-grid label {
  display: block;
  margin-bottom: 2px;
  color: var(--pv-muted);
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
.ap-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.ap-row {
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.ap-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
}
.ap-title {
  color: var(--pv-text);
  font-weight: 600;
}
.ap-meta {
  margin-top: 4px;
  font-size: 11px;
  color: var(--pv-muted);
}
.ap-remark {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.55;
}
.drawer-footer {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}
</style>
