<script setup lang="ts">
// 20261115-mavis：流程留痕与审计日志（采购内部作业台）。
// 依赖：demo/procurement.ts（pdb/审计字典）、demo/identity.ts（ROLE_LABEL）、components/Pv*.vue。
// 被依赖：采购门户内部作业台「流程留痕」路由。
// 约束：① 只读审计台账，不在此改写或删除留痕；
//       ② 结果与阶段一律映射中文，不渲染英文枚举；
//       ③ IP 与链路号属内部字段，仅对有审计查看权限的身份展示。
import { type ComponentPublicInstance, computed, h, ref } from 'vue';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { auditResultLabel, lotOf, pdb, projectOf, projectStatusLabel } from '../../demo/procurement';
import type { ProjectStatus } from '../../demo/procurement';
import { ROLE_LABEL, can, currentIdentity } from '../../demo/identity';
import type { PortalRole } from '../../demo/identity';
import PvPage from '../../components/PvPage.vue';
import PvSearchBar from '../../components/PvSearchBar.vue';
import PvStatCard from '../../components/PvStatCard.vue';
// 20261226-chenweihua：每页条数按表格可用高度自适应，行填满一屏再翻页
import { useFitPageSize } from '../../components/useFitPageSize';
import type { PvStatItem } from '../../demo/theme';

defineOptions({ name: 'PqAudit' });

interface AuditRow {
  id: string;
  at: string;
  atText: string;
  actor: string;
  roleLabel: string;
  action: string;
  target: string;
  targetLabel: string;
  stageLabel: string;
  result: 'success' | 'blocked';
  resultLabel: string;
  ip: string;
  traceId: string;
}

const keyword = ref('');
const resultFilter = ref<string | null>(null);
const stageFilter = ref<string | null>(null);
const projectFilter = ref<string | null>(null);
const lotFilter = ref<string | null>(null);
const detailShow = ref(false);
const current = ref<AuditRow | null>(null);

/** 内部字段（IP / 链路号）的查看权限 */
const canViewAudit = computed(() => can(currentIdentity.value, 'viewAudit'));

function formatTime(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function roleLabelOf(role: string): string {
  const label = ROLE_LABEL[role as PortalRole];
  return label ?? role;
}

/** 阶段：审计对象是项目取项目状态，是标段取标段状态 */
function stageLabelOf(target: string): string {
  const project = projectOf(target);
  if (project) return projectStatusLabel[project.status];
  const lot = lotOf(target);
  if (lot) return projectStatusLabel[lot.status];
  return '未知';
}

/** 对象：项目显示项目名，标段显示标段编号与名称 */
function targetLabelOf(target: string): string {
  const project = projectOf(target);
  if (project) return `${project.code} ${project.name}`;
  const lot = lotOf(target);
  if (lot) return `${lot.lotNo} ${lot.title}`;
  return target;
}

const rows = computed<AuditRow[]>(() =>
  pdb.audits.map(entry => ({
    id: entry.id,
    at: entry.at,
    atText: formatTime(entry.at),
    actor: entry.actor,
    roleLabel: roleLabelOf(entry.role),
    action: entry.action,
    target: entry.target,
    targetLabel: targetLabelOf(entry.target),
    stageLabel: stageLabelOf(entry.target),
    result: entry.result,
    resultLabel: auditResultLabel[entry.result],
    ip: entry.ip,
    traceId: entry.traceId
  }))
);

const statCards = computed<PvStatItem[]>(() => [
  { label: '留痕总条数', value: rows.value.length, icon: 'mdi:file-document-outline', tone: 'primary' },
  {
    label: '被拦截操作',
    value: rows.value.filter(r => r.result === 'blocked').length,
    icon: 'mdi:block-helper',
    tone: 'danger'
  },
  {
    label: '涉及操作人',
    value: new Set(rows.value.map(r => r.actor)).size,
    icon: 'mdi:account-outline',
    tone: 'info'
  },
  {
    label: '涉及对象',
    value: new Set(rows.value.map(r => r.target)).size,
    icon: 'mdi:folder-outline',
    tone: 'default'
  }
]);

const filterDefs = computed(() => [
  {
    key: 'result',
    label: '审计结果',
    options: [
      { label: auditResultLabel.success, value: 'success' },
      { label: auditResultLabel.blocked, value: 'blocked' }
    ]
  },
  {
    key: 'stage',
    label: '阶段',
    options: Object.entries(projectStatusLabel).map(([value, label]) => ({ label, value }))
  },
  {
    key: 'project',
    label: '项目',
    options: pdb.projects.map(p => ({ label: `${p.code} ${p.name}`, value: p.id }))
  },
  {
    key: 'lot',
    label: '标段',
    options: pdb.lots.map(l => ({ label: `${l.lotNo} ${l.title}`, value: l.id }))
  }
]);

const filterValues = computed(() => ({
  result: resultFilter.value,
  stage: stageFilter.value,
  project: projectFilter.value,
  lot: lotFilter.value
}));

function matchKeyword(row: AuditRow): boolean {
  const kw = keyword.value.trim();
  if (!kw) return true;
  return `${row.actor}${row.action}${row.target}${row.targetLabel}${row.traceId}`.includes(kw);
}

function matchResult(row: AuditRow): boolean {
  if (!resultFilter.value) return true;
  return row.result === resultFilter.value;
}

function matchStage(row: AuditRow): boolean {
  if (!stageFilter.value) return true;
  const label = projectStatusLabel[stageFilter.value as ProjectStatus];
  return row.stageLabel === label;
}

function matchTarget(row: AuditRow): boolean {
  if (projectFilter.value && row.target !== projectFilter.value) return false;
  if (lotFilter.value && row.target !== lotFilter.value) return false;
  return true;
}

const filtered = computed(() =>
  rows.value.filter(row => matchKeyword(row) && matchResult(row) && matchStage(row) && matchTarget(row))
);
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 15 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 15, count: () => filtered.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

function onFilter(key: string, value: string | null): void {
  if (key === 'result') resultFilter.value = value;
  if (key === 'stage') stageFilter.value = value;
  if (key === 'project') projectFilter.value = value;
  if (key === 'lot') lotFilter.value = value;
}

function resetFilters(): void {
  keyword.value = '';
  resultFilter.value = null;
  stageFilter.value = null;
  projectFilter.value = null;
  lotFilter.value = null;
}

function openDetail(row: AuditRow): void {
  current.value = row;
  detailShow.value = true;
}

const columns = computed<DataTableColumns<AuditRow>>(() => {
  const list: DataTableColumns<AuditRow> = [
    { title: '时间', key: 'atText', width: 140 },
    { title: '操作人', key: 'actor', minWidth: 132, ellipsis: { tooltip: true } },
    { title: '角色', key: 'roleLabel', width: 100 },
    { title: '动作', key: 'action', width: 120 },
    { title: '对象', key: 'targetLabel', minWidth: 200, ellipsis: { tooltip: true } },
    {
      title: '结果',
      key: 'resultLabel',
      width: 90,
      render: row =>
        h(
          NTag,
          { size: 'small', bordered: false, type: row.result === 'blocked' ? 'error' : 'success' },
          () => row.resultLabel
        )
    },
    {
      title: '说明',
      key: 'traceId',
      minWidth: 132,
      ellipsis: { tooltip: true },
      render: row => (canViewAudit.value ? `链路号 ${row.traceId}` : '已按权限隐藏')
    },
    {
      title: '操作',
      key: 'actions',
      width: 90,
      fixed: 'right',
      render: row =>
        h(NButton, { size: 'tiny', type: 'primary', ghost: true, onClick: () => openDetail(row) }, () => '详情')
    }
  ];
  return list;
});

const detailEntries = computed(() => {
  const row = current.value;
  if (!row) return [];
  const items: { label: string; value: string }[] = [
    { label: '留痕编号', value: row.id },
    { label: '发生时间', value: row.atText },
    { label: '操作人', value: row.actor },
    { label: '角色', value: row.roleLabel },
    { label: '动作', value: row.action },
    { label: '操作对象', value: row.targetLabel },
    { label: '对象编号', value: row.target },
    { label: '所处阶段', value: row.stageLabel },
    { label: '执行结果', value: row.resultLabel }
  ];
  if (canViewAudit.value) {
    items.push({ label: '来源 IP', value: row.ip });
    items.push({ label: '链路号', value: row.traceId });
  }
  return items;
});

/** 留痕明细：抽屉展示的字段清单（IP 与链路号按权限展示） */
</script>

<template>
  <PvPage title="流程留痕与审计日志" desc="采购全流程动作的留痕台账：操作人、动作、对象、结果与链路号。">
    <template #nav>
      <PvSearchBar
        :keyword="keyword"
        placeholder="搜索操作人 / 动作 / 对象 / 链路号"
        :filters="filterDefs"
        :values="filterValues"
        @update:keyword="(v: string) => (keyword = v)"
        @filter="onFilter"
        @reset="resetFilters"
      />
    </template>
    <NGrid cols="1 s:2 m:4" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi v-for="c in statCards" :key="c.label">
        <PvStatCard :label="c.label" :value="c.value" :icon="c.icon" :tone="c.tone" />
      </NGi>
    </NGrid>

    <NDataTable
      :ref="setTable"
      :columns="columns"
      :data="filtered"
      :row-key="(row: AuditRow) => row.id"
      :bordered="false"
      size="small"
      :max-height="560"
      :pagination="pagination"
    />

    <NDrawer
      :show="detailShow"
      :width="560"
      placement="right"
      title="留痕明细"
      @update:show="(v: boolean) => (detailShow = v)"
    >
      <NEmpty v-if="!current" description="未选择留痕记录" size="small" />
      <div v-else class="detail">
        <NDescriptions label-placement="left" label-width="88" size="small" bordered>
          <NDescriptionsItem v-for="item in detailEntries" :key="item.label" :label="item.label">
            {{ item.value }}
          </NDescriptionsItem>
        </NDescriptions>
        <div class="detail-foot">
          <NButton size="small" @click="detailShow = false">关闭</NButton>
        </div>
      </div>
    </NDrawer>
  </PvPage>
</template>

<style scoped>
.detail {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.detail-foot {
  display: flex;
  justify-content: flex-end;
}
</style>
