<script setup lang="ts">
// 20261225-chenweihua：FE-W27-02 实施细则领域详情。
// 顶部领域概览 + 6 个 Tab（目标 / 风险 / 流程 / 控制点 / 授权矩阵 / 检查表）；5 个一键生成按钮在内存生成草稿并展示结果清单；
// 找不到 id 显示空态并返回领域库。数据出口：rulebookApi。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NPopconfirm, NSpin, NTabPane, NTabs, NTag } from 'naive-ui';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { rulebookApi } from '../api/rulebook-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  type C11ExportColumn,
  type C11Field,
  C11FormModal,
  exportRowsCsv,
  nextId
} from '../demo/ext/depth-C11';
import type { AuthMatrixRow, ChecklistItem, GeneratedDraft, RulebookDomain } from '../demo/ext/rulebook-ext';

defineOptions({ name: 'AuditRulebookDetail' });

type SubTab = 'goals' | 'risks' | 'processes' | 'controls' | 'auth' | 'checklist';

const SUB_FIELDS: Record<SubTab, C11Field[]> = {
  goals: [
    { key: 'code', label: '目标编号', required: true },
    { key: 'title', label: '目标标题', required: true, span: true },
    { key: 'description', label: '目标说明', type: 'textarea', span: true }
  ],
  risks: [
    { key: 'code', label: '风险编号', required: true },
    { key: 'name', label: '风险名称', required: true },
    {
      key: 'level',
      label: '风险等级',
      type: 'select',
      options: [
        { label: '高', value: 'HIGH' },
        { label: '中', value: 'MEDIUM' },
        { label: '低', value: 'LOW' }
      ]
    },
    { key: 'description', label: '风险描述', type: 'textarea', span: true }
  ],
  processes: [
    { key: 'code', label: '流程编号', required: true },
    { key: 'name', label: '流程名称', required: true },
    { key: 'owner', label: '责任岗位' },
    { key: 'description', label: '流程说明', type: 'textarea', span: true }
  ],
  controls: [
    { key: 'code', label: '控制编号', required: true },
    { key: 'name', label: '控制点名称', required: true, span: true },
    { key: 'riskRef', label: '关联风险编号' },
    { key: 'frequency', label: '控制频率' },
    { key: 'description', label: '控制描述', type: 'textarea', span: true }
  ],
  auth: [
    { key: 'code', label: '事项编号', required: true },
    { key: 'name', label: '授权事项', required: true, span: true },
    { key: 'amountMin', label: '金额下限(元)', type: 'number', min: 0 },
    { key: 'amountMax', label: '金额上限(元)', type: 'number', min: 0 },
    { key: 'chainText', label: '审批层级链（以 → 分隔）', span: true },
    { key: 'finalApprover', label: '最终审批人' }
  ],
  checklist: [
    { key: 'code', label: '题目编号', required: true },
    { key: 'method', label: '检查方法' },
    { key: 'controlRef', label: '关联控制编号' },
    { key: 'description', label: '检查项描述', type: 'textarea', required: true, span: true }
  ]
};

const SUB_TITLES: Record<SubTab, string> = {
  goals: '业务与财务目标',
  risks: '经营与财务风险',
  processes: '关键业务流程',
  controls: '关键控制点',
  auth: '授权矩阵',
  checklist: '检查表题'
};

const route = useRoute();
const router = useRouter();

const loading = ref(false);
const err = ref('');
const domain = ref<RulebookDomain | null>(null);
const auths = ref<AuthMatrixRow[]>([]);
const checklists = ref<ChecklistItem[]>([]);
const drafts = ref<GeneratedDraft[]>([]);
const goals = ref<GoalRow[]>([]);
const risks = ref<RiskRow[]>([]);
const processes = ref<ProcessRow[]>([]);
const controls = ref<ControlRow[]>([]);
const activeTab = ref<SubTab>('goals');

const subModal = reactive({
  show: false,
  saving: false,
  tab: 'goals' as SubTab,
  mode: 'create' as 'create' | 'edit',
  id: '',
  form: {} as Record<string, unknown>
});

function subList(tab: SubTab): { id: string }[] {
  if (tab === 'goals') return goals.value;
  if (tab === 'risks') return risks.value;
  if (tab === 'processes') return processes.value;
  if (tab === 'controls') return controls.value;
  if (tab === 'auth') return auths.value;
  return checklists.value;
}

function openSubCreate(tab: SubTab): void {
  subModal.tab = tab;
  subModal.mode = 'create';
  subModal.id = '';
  subModal.form = {
    code: `${tab.toUpperCase().slice(0, 3)}-${Date.now().toString().slice(-5)}`,
    level: 'MEDIUM',
    amountMin: 0,
    amountMax: 0,
    chainText: '',
    finalApprover: '',
    method: '询问+检查',
    controlRef: '',
    owner: '',
    riskRef: '',
    frequency: '每年一次'
  };
  subModal.show = true;
}

function openSubEdit(tab: SubTab, row: { id: string } & Record<string, unknown>): void {
  subModal.tab = tab;
  subModal.mode = 'edit';
  subModal.id = row.id;
  subModal.form = { ...row, chainText: tab === 'auth' ? (row.approverChain as string[]).join(' → ') : '' };
  subModal.show = true;
}

function validateSub(tab: SubTab, f: Record<string, unknown>): string {
  if (!String(f.code || '').trim()) return '编号必填';
  let nameKey = 'name';
  if (tab === 'goals') nameKey = 'title';
  if (tab === 'checklist') nameKey = 'description';
  if (!String(f[nameKey] || '').trim()) return `${SUB_TITLES[tab]}名称/描述必填`;
  return '';
}

function buildSubRow(tab: SubTab, f: Record<string, unknown>, id: string): { id: string } & Record<string, unknown> {
  const base = { id, code: String(f.code) };
  switch (tab) {
    case 'goals':
      return { ...base, title: String(f.title), description: String(f.description || '') };
    case 'risks':
      return { ...base, name: String(f.name), level: f.level, description: String(f.description || '') };
    case 'processes':
      return { ...base, name: String(f.name), owner: String(f.owner || ''), description: String(f.description || '') };
    case 'controls':
      return {
        ...base,
        name: String(f.name),
        riskRef: String(f.riskRef || ''),
        frequency: String(f.frequency || ''),
        description: String(f.description || '')
      };
    case 'auth':
      return {
        ...base,
        name: String(f.name),
        amountMin: Number(f.amountMin) || 0,
        amountMax: Number(f.amountMax) || 0,
        approverChain: String(f.chainText || '')
          .split(/→|->|,/)
          .map(s => s.trim())
          .filter(Boolean),
        finalApprover: String(f.finalApprover || '')
      };
    default:
      return {
        ...base,
        description: String(f.description),
        method: String(f.method || ''),
        controlRef: String(f.controlRef || '')
      };
  }
}

function targetList(tab: SubTab): { value: { id: string }[] } {
  if (tab === 'goals') return goals as unknown as { value: { id: string }[] };
  if (tab === 'risks') return risks as unknown as { value: { id: string }[] };
  if (tab === 'processes') return processes as unknown as { value: { id: string }[] };
  if (tab === 'controls') return controls as unknown as { value: { id: string }[] };
  if (tab === 'auth') return auths as unknown as { value: { id: string }[] };
  return checklists as unknown as { value: { id: string }[] };
}

async function submitSub(): Promise<void> {
  const tab = subModal.tab;
  const f = subModal.form;
  const invalid = validateSub(tab, f);
  if (invalid) {
    toastError(invalid);
    return;
  }
  subModal.saving = true;
  try {
    const id = subModal.id || nextId(tab.toUpperCase().slice(0, 4));
    upsert(targetList(tab), buildSubRow(tab, f, id));
    subModal.show = false;
    toastOk(subModal.mode === 'create' ? '已新增（演示内存态，刷新还原）' : '已保存（演示内存态）');
  } catch (e) {
    toastError(e);
  } finally {
    subModal.saving = false;
  }
}

function upsert<T extends { id: string }>(list: { value: T[] }, row: T): void {
  const idx = list.value.findIndex(x => x.id === row.id);
  if (idx >= 0) list.value[idx] = row;
  else list.value.push(row);
}

function removeSub(tab: SubTab, row: { id: string }): void {
  const list = subList(tab);
  const idx = list.findIndex(x => x.id === row.id);
  if (idx >= 0) list.splice(idx, 1);
  toastOk('已删除（演示内存态）');
}

function exportSub(tab: SubTab): void {
  const rows = subList(tab) as Record<string, unknown>[];
  const columns: C11ExportColumn<Record<string, unknown>>[] = SUB_FIELDS[tab]
    .filter(f => f.key !== 'chainText')
    .map(f => ({ title: f.label, key: f.key }));
  if (tab === 'auth')
    columns.push({
      title: '审批层级链',
      key: 'approverChain',
      format: (r: Record<string, unknown>) => ((r.approverChain as string[]) || []).join(' → ')
    });
  exportRowsCsv({
    fileBase: `实施细则-${domain.value?.code || ''}-${SUB_TITLES[tab]}`,
    title: `${domain.value?.name || ''} - ${SUB_TITLES[tab]}`,
    columns,
    rows
  });
  toastOk(`已导出 ${rows.length} 条「${SUB_TITLES[tab]}」（CSV）`);
}

const LEVEL_MAP: Record<string, { label: string; type: 'error' | 'warning' | 'success' }> = {
  HIGH: { label: '高风险', type: 'error' },
  MEDIUM: { label: '中风险', type: 'warning' },
  LOW: { label: '低风险', type: 'success' }
};

const DRAFT_TYPES: { type: string; label: string }[] = [
  { type: 'RISK', label: '生成风险草稿' },
  { type: 'CONTROL', label: '生成控制草稿' },
  { type: 'SOD', label: '生成 SoD 规则' },
  { type: 'CSA', label: '生成 CSA 问卷' },
  { type: 'TEST', label: '生成测试程序' }
];

const draftTypeLabel = (type: string): string =>
  DRAFT_TYPES.find(d => d.type === type)?.label.replace('生成 ', '') || type;

const routeId = computed(() => String(route.params.id || ''));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const d = await rulebookApi.domain.detail(routeId.value);
    domain.value = d;
    goals.value = d.goals || [];
    risks.value = d.risks || [];
    processes.value = d.processes || [];
    controls.value = d.controls || [];
    const [a, c, dr] = await Promise.all([
      rulebookApi.auth.list({ domainId: d.id }),
      rulebookApi.checklist.page({ domainId: d.id, pageSize: 500 }),
      rulebookApi.draft.list(d.id)
    ]);
    auths.value = a;
    checklists.value = c.rows || [];
    drafts.value = dr;
  } catch (e) {
    err.value = errText(e);
    domain.value = null;
  } finally {
    loading.value = false;
  }
}

async function generate(type: string): Promise<void> {
  if (!domain.value) return;
  try {
    const draft = await rulebookApi.draft.generate(domain.value.id, type);
    toastOk(`${draftTypeLabel(type)} ${draft.code} 已生成`);
    drafts.value = await rulebookApi.draft.list(domain.value.id);
  } catch (e) {
    toastError(e);
  }
}

function back(): void {
  router.push('/audit/rulebook/list');
}

onMounted(load);

type GoalRow = RulebookDomain['goals'][number];
type RiskRow = RulebookDomain['risks'][number];
type ProcessRow = RulebookDomain['processes'][number];
type ControlRow = RulebookDomain['controls'][number];

const goalColumns = [
  { title: '编号', key: 'code', width: 120, render: (g: GoalRow) => h('span', { class: 'mono' }, g.code) },
  {
    title: '目标标题',
    key: 'title',
    minWidth: 160,
    render: (g: GoalRow) => h('span', { class: 'cell-name' }, g.title)
  },
  { title: '目标说明', key: 'description', minWidth: 220 }
];

const riskColumns = [
  { title: '编号', key: 'code', width: 120, render: (r: RiskRow) => h('span', { class: 'mono' }, r.code) },
  { title: '风险名称', key: 'name', minWidth: 160, render: (r: RiskRow) => h('span', { class: 'cell-name' }, r.name) },
  {
    title: '等级',
    key: 'level',
    width: 100,
    render: (r: RiskRow) =>
      h(NTag, { size: 'small', bordered: false, type: LEVEL_MAP[r.level].type }, () => LEVEL_MAP[r.level].label)
  },
  { title: '风险描述', key: 'description', minWidth: 220 }
];

const processColumns = [
  { title: '编号', key: 'code', width: 120, render: (p: ProcessRow) => h('span', { class: 'mono' }, p.code) },
  {
    title: '流程名称',
    key: 'name',
    minWidth: 160,
    render: (p: ProcessRow) => h('span', { class: 'cell-name' }, p.name)
  },
  { title: '责任岗位', key: 'owner', width: 160 },
  { title: '流程说明', key: 'description', minWidth: 220 }
];

const controlColumns = [
  { title: '编号', key: 'code', width: 120, render: (c: ControlRow) => h('span', { class: 'mono' }, c.code) },
  {
    title: '控制点名称',
    key: 'name',
    minWidth: 160,
    render: (c: ControlRow) => h('span', { class: 'cell-name' }, c.name)
  },
  {
    title: '关联风险',
    key: 'riskRef',
    width: 140,
    render: (c: ControlRow) => h('span', { class: 'cell-sub' }, c.riskRef)
  },
  {
    title: '控制频率',
    key: 'frequency',
    width: 120,
    render: (c: ControlRow) => h('span', { class: 'cell-sub' }, c.frequency)
  },
  { title: '控制描述', key: 'description', minWidth: 220 }
];

const authColumns = [
  { title: '编号', key: 'code', width: 110, render: (a: AuthMatrixRow) => h('span', { class: 'mono' }, a.code) },
  {
    title: '事项',
    key: 'name',
    minWidth: 150,
    render: (a: AuthMatrixRow) => h('span', { class: 'cell-name' }, a.name)
  },
  {
    title: '金额区间（元）',
    key: 'amount',
    width: 150,
    render: (a: AuthMatrixRow) => h('span', { class: 'num' }, `${a.amountMin} - ${a.amountMax}`)
  },
  { title: '审批层级链', key: 'chain', minWidth: 200, render: (a: AuthMatrixRow) => a.approverChain.join(' → ') },
  { title: '最终审批人', key: 'finalApprover', width: 120 }
];

const checklistColumns = [
  { title: '题目编号', key: 'code', width: 110, render: (c: ChecklistItem) => h('span', { class: 'mono' }, c.code) },
  {
    title: '检查项描述',
    key: 'description',
    minWidth: 200,
    render: (c: ChecklistItem) => h('span', { class: 'cell-name' }, c.description)
  },
  {
    title: '检查方法',
    key: 'method',
    width: 110,
    render: (c: ChecklistItem) => h('span', { class: 'cell-sub' }, c.method)
  },
  {
    title: '关联控制',
    key: 'controlRef',
    width: 120,
    render: (c: ChecklistItem) => h('span', { class: 'cell-sub' }, c.controlRef)
  }
];

function opsColumn(tab: SubTab) {
  return {
    title: '操作',
    key: '__ops',
    width: 120,
    render: (row: { id: string }) =>
      h('div', { class: 'ops' }, [
        h(
          NButton,
          {
            text: true,
            type: 'primary',
            size: 'tiny',
            onClick: () => openSubEdit(tab, row as Record<string, unknown> & { id: string })
          },
          () => '编辑'
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeSub(tab, row) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => '确认删除该条目？演示态刷新后还原。'
          }
        )
      ])
  };
}

const goalTableColumns = computed(() => [...goalColumns, opsColumn('goals')]);
const riskTableColumns = computed(() => [...riskColumns, opsColumn('risks')]);
const processTableColumns = computed(() => [...processColumns, opsColumn('processes')]);
const controlTableColumns = computed(() => [...controlColumns, opsColumn('controls')]);
const authTableColumns = computed(() => [...authColumns, opsColumn('auth')]);
const checklistTableColumns = computed(() => [...checklistColumns, opsColumn('checklist')]);
</script>

<template>
  <AuditPage
    :title="domain ? domain.name : '实施细则领域详情'"
    desc="领域业务目标、风险、流程、控制点、授权矩阵与检查表题；一键生成风险 / 控制 / SoD / CSA / 测试程序草稿"
  >
    <PageAiAdvice page-key="rulebook/detail/:id" />
    <template #actions>
      <NButton size="small" @click="back">返回领域库</NButton>
    </template>

    <NSpin :show="loading">
      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <div v-if="!domain && !loading" class="missing">
        <NEmpty description="未找到对应领域" size="small">
          <NButton size="small" type="primary" @click="back">返回实施细则领域库</NButton>
        </NEmpty>
      </div>

      <template v-if="domain">
        <PanelCard title="">
          <div class="overview">
            <div class="ov-item">
              <label>领域编号</label>
              <span class="mono">{{ domain.code }}</span>
            </div>
            <div class="ov-item">
              <label>领域名称</label>
              <span>{{ domain.name }}</span>
            </div>
            <div class="ov-item">
              <label>归口部门</label>
              <span>{{ domain.ownerDept }}</span>
            </div>
            <div class="ov-item">
              <label>责任人</label>
              <span>{{ domain.ownerName }}</span>
            </div>
            <div class="ov-item">
              <label>版本</label>
              <span>{{ domain.version }}</span>
            </div>
            <div class="ov-item">
              <label>更新日期</label>
              <span>{{ domain.updatedAt }}</span>
            </div>
          </div>
        </PanelCard>

        <PanelCard title="一键生成">
          <div class="gen-row">
            <NButton v-for="d in DRAFT_TYPES" :key="d.type" size="small" type="primary" @click="generate(d.type)">
              {{ d.label }}
            </NButton>
          </div>
          <div v-if="drafts.length" class="draft-result">
            <div class="draft-head">生成结果（{{ drafts.length }} 条草稿，待复核）</div>
            <div class="draft-list">
              <div v-for="dr in drafts" :key="dr.id" class="draft-item">
                <span class="mono">{{ dr.code }}</span>
                <span class="draft-title">{{ dr.title }}</span>
                <NTag size="small" :bordered="false" type="warning">{{ dr.status }}</NTag>
                <span class="cell-sub">{{ dr.createdAt }}</span>
              </div>
            </div>
          </div>
          <NEmpty
            v-else
            description="尚未生成草稿，点击上方按钮由 AI 生成风险 / 控制 / SoD / CSA / 测试程序草稿。"
            size="small"
          />
        </PanelCard>

        <PanelCard title="">
          <NTabs v-model:value="activeTab" type="line" size="small">
            <NTabPane name="goals" tab="业务与财务目标">
              <div class="sub-toolbar">
                <span class="sub-count">共 {{ goals.length }} 条</span>
                <span class="sub-actions">
                  <NButton size="tiny" @click="exportSub('goals')">导出</NButton>
                  <NButton size="tiny" type="primary" @click="openSubCreate('goals')">新增目标</NButton>
                </span>
              </div>
              <NDataTable
                class="dt"
                :columns="goalTableColumns"
                :data="goals"
                :bordered="false"
                size="small"
                :pagination="false"
                :row-key="(g: GoalRow) => g.id"
              >
                <template #empty>
                  <NEmpty description="暂无业务与财务目标，点击右上角新增" size="small" />
                </template>
              </NDataTable>
            </NTabPane>

            <NTabPane name="risks" tab="经营与财务风险">
              <div class="sub-toolbar">
                <span class="sub-count">共 {{ risks.length }} 条</span>
                <span class="sub-actions">
                  <NButton size="tiny" @click="exportSub('risks')">导出</NButton>
                  <NButton size="tiny" type="primary" @click="openSubCreate('risks')">新增风险</NButton>
                </span>
              </div>
              <NDataTable
                class="dt"
                :columns="riskTableColumns"
                :data="risks"
                :bordered="false"
                size="small"
                :pagination="false"
                :row-key="(r: RiskRow) => r.id"
              >
                <template #empty>
                  <NEmpty description="暂无经营与财务风险，点击右上角新增" size="small" />
                </template>
              </NDataTable>
            </NTabPane>

            <NTabPane name="processes" tab="关键业务流程">
              <div class="sub-toolbar">
                <span class="sub-count">共 {{ processes.length }} 条</span>
                <span class="sub-actions">
                  <NButton size="tiny" @click="exportSub('processes')">导出</NButton>
                  <NButton size="tiny" type="primary" @click="openSubCreate('processes')">新增流程</NButton>
                </span>
              </div>
              <NDataTable
                class="dt"
                :columns="processTableColumns"
                :data="processes"
                :bordered="false"
                size="small"
                :pagination="false"
                :row-key="(p: ProcessRow) => p.id"
              >
                <template #empty>
                  <NEmpty description="暂无关键业务流程，点击右上角新增" size="small" />
                </template>
              </NDataTable>
            </NTabPane>

            <NTabPane name="controls" tab="关键控制点">
              <div class="sub-toolbar">
                <span class="sub-count">共 {{ controls.length }} 条</span>
                <span class="sub-actions">
                  <NButton size="tiny" @click="exportSub('controls')">导出</NButton>
                  <NButton size="tiny" type="primary" @click="openSubCreate('controls')">新增控制点</NButton>
                </span>
              </div>
              <NDataTable
                class="dt"
                :columns="controlTableColumns"
                :data="controls"
                :bordered="false"
                size="small"
                :pagination="false"
                :row-key="(c: ControlRow) => c.id"
              >
                <template #empty>
                  <NEmpty description="暂无关键控制点，点击右上角新增" size="small" />
                </template>
              </NDataTable>
            </NTabPane>

            <NTabPane name="auth" tab="授权矩阵">
              <div class="sub-toolbar">
                <span class="sub-count">共 {{ auths.length }} 条</span>
                <span class="sub-actions">
                  <NButton size="tiny" @click="exportSub('auth')">导出</NButton>
                  <NButton size="tiny" type="primary" @click="openSubCreate('auth')">新增授权事项</NButton>
                </span>
              </div>
              <NDataTable
                class="dt"
                :columns="authTableColumns"
                :data="auths"
                :bordered="false"
                size="small"
                :pagination="false"
                :row-key="(a: AuthMatrixRow) => a.id"
              >
                <template #empty>
                  <NEmpty description="暂无授权事项，点击右上角新增" size="small" />
                </template>
              </NDataTable>
            </NTabPane>

            <NTabPane name="checklist" tab="检查表">
              <div class="sub-toolbar">
                <span class="sub-count">共 {{ checklists.length }} 条</span>
                <span class="sub-actions">
                  <NButton size="tiny" @click="exportSub('checklist')">导出</NButton>
                  <NButton size="tiny" type="primary" @click="openSubCreate('checklist')">新增检查题</NButton>
                </span>
              </div>
              <NDataTable
                class="dt"
                :columns="checklistTableColumns"
                :data="checklists"
                :bordered="false"
                size="small"
                :pagination="false"
                :row-key="(c: ChecklistItem) => c.id"
              >
                <template #empty>
                  <NEmpty description="暂无检查表题，点击右上角新增" size="small" />
                </template>
              </NDataTable>
            </NTabPane>
          </NTabs>
        </PanelCard>
      </template>
    </NSpin>

    <C11FormModal
      v-model:show="subModal.show"
      :title="`${subModal.mode === 'create' ? '新增' : '编辑'}${SUB_TITLES[subModal.tab]}`"
      :fields="SUB_FIELDS[subModal.tab]"
      :model="subModal.form"
      :saving="subModal.saving"
      @save="submitSub"
    />
  </AuditPage>
</template>

<style scoped>
.overview {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 12px 16px;
}
.ov-item label {
  display: block;
  margin-bottom: 4px;
  font-size: 11px;
  color: var(--pv-muted);
}
.ov-item span {
  font-size: 13px;
  color: var(--pv-text);
}
.ov-item .mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
}
.gen-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.draft-result {
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
}
.draft-head {
  margin-bottom: 10px;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.draft-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.draft-item {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.draft-title {
  flex: 1;
  min-width: 0;
  font-size: 12px;
  color: var(--pv-text);
}
.draft-empty {
  margin-top: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.mono,
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.cell-sub,
.dt :deep(.cell-sub) {
  font-size: 11px;
  color: var(--pv-muted);
}
.cell-name,
.dt :deep(.cell-name) {
  color: var(--pv-text);
  font-weight: 500;
}
.num,
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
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
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.missing {
  padding: 24px 0;
}
.sub-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
}
.sub-count {
  font-size: 12px;
  color: var(--pv-muted);
}
.sub-actions {
  display: inline-flex;
  gap: 8px;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  gap: 8px;
  white-space: nowrap;
}
</style>
