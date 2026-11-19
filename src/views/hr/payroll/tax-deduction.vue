<script setup lang="ts">
// 20261116-chenweihua：专项附加扣除（P2 Task 6，FR-PAY-04）。7 类申报 CRUD（kind/monthlyAmount/year）+
// 同员工同类同年重复拒绝（编辑排除自身）+HR 审核标记（reviewed toggle+留痕）+删除撤销（R42）+
// 导出申报口径文件（exportRows，页面筛选+引擎关键字同口径 R23）。扣除金额是政策定额非薪资派生
// （区别于参保基数=定薪基本工资钳位投影）：展示与留痕均明文，不适用 SALARY_VIEW 掩码口径（T5 C1 不适用本页）。
// 编辑变更申报口径后 reviewed 重置待重审：核算只消费 reviewed 记录（T7），改额不重审会静默放行变更金额。
// 依赖：demo/store、demo/source、demo/hr-io、core/perms、共享组件。被依赖：/hr/payroll/tax-deduction 路由。
// 约束：页面级 PAY_VIEW 守卫；R31 写入口独立复核 hrCan(PAY_EDIT)，导出以 PAY_VIEW 复核（可见即可导出，
// change-log 同口径；PAY_EXPORT 留给银行代发 T9）；R29 授权收回即关闭残留编辑弹窗；R44 in-flight 守卫；
// 后台态写经 backendWrite 逐笔 syncFailed 判定（leave-balance 先例）；草稿 id 打开弹窗一次生成挂模型，
// 失败重试复用同 id（T4 I1 口径，防换新 id 重发在后端留下幻影记录）。
import { computed, ref, watch } from 'vue';
import type { HrTaxDeduction } from '@/types/api/hr/payroll';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import HrForm from '../components/hr-form.vue';
import type { HrSection } from '../components/hr-form.vue';
import { hdb, localTimestamp, logChange, nextId, pushToast } from '../demo/store';
import { demoMode } from '../demo/mode';
import { backendWrite } from '../demo/source';
import { exportRows } from '../demo/hr-io';
import { HR_PERMS, hrCan } from '../core/perms';

const canView = computed(() => hrCan(HR_PERMS.PAY_VIEW));
const canEdit = computed(() => hrCan(HR_PERMS.PAY_EDIT));
const THIS_YEAR = Number(localTimestamp().slice(0, 4));

// DTO kind 枚举的页面投影（7 类，契约冻结自 P2 Task 1，不得增删改名）。
const KINDS: HrTaxDeduction['kind'][] = [
  '子女教育',
  '继续教育',
  '大病医疗',
  '住房贷款利息',
  '住房租金',
  '赡养老人',
  '3岁以下婴幼儿照护'
];
const kindOptions = KINDS.map(k => ({ label: k, value: k }));
// 布尔语义筛选选项转 '0'/'1' 字符串（hr-form R49 NSelect 值域先例）。
const reviewedOptions = [
  { label: '已审核', value: '1' },
  { label: '未审核', value: '0' }
];

const empMap = computed(() => new Map(hdb.employees.map(e => [e.id, e])));
const filterYear = ref<number | null>(null);
const filterKind = ref<string | null>(null);
const filterReviewed = ref<string | null>(null);
const yearOptions = computed(() =>
  [...new Set(hdb.taxDeductions.map(d => d.year))].sort((a, b) => b - a).map(y => ({ label: `${y} 年`, value: y }))
);
// 派生展示行（姓名/审核状态文案不落库）；月度扣除额为政策定额，明文展示不掩码。
const deductionRows = computed(() =>
  hdb.taxDeductions
    .filter(
      d =>
        (filterYear.value === null || d.year === filterYear.value) &&
        (filterKind.value === null || d.kind === filterKind.value) &&
        (filterReviewed.value === null || d.reviewed === (filterReviewed.value === '1'))
    )
    .map(d => ({
      ...d,
      userName: empMap.value.get(d.userId)?.name ?? d.userId,
      employeeNo: empMap.value.get(d.userId)?.employeeNo ?? '',
      reviewedText: d.reviewed ? '已审核' : '未审核'
    }))
);
const columns = [
  { key: 'userName', title: '员工', width: 160, render: (r: any) => `${r.userName}（${r.employeeNo}）` },
  { key: 'kind', title: '扣除类别', width: 160 },
  { key: 'monthlyAmount', title: '月度扣除额', width: 110 },
  { key: 'year', title: '年度', width: 80 },
  { key: 'reviewedText', title: '审核状态', width: 90 }
];
// 导出统一消费引擎 filtered（含关键字过滤），与分页条同源（R23）。
const tableRef = ref<InstanceType<typeof HrCrudTable>>();
const visibleRows = computed(() => tableRef.value?.filtered ?? deductionRows.value);

const formRef = ref<InstanceType<typeof HrForm>>();
const editingId = ref<string | null>(null);
const editing = ref<Record<string, any> | null>(null);
// 申报对象仅限在职员工（离职者扣除随离职结算，不再新增申报）；一人可多类，不按已申报排除。
const employeeOptions = computed(() =>
  hdb.employees
    .filter(e => e.empStatus === 'regular' || e.empStatus === 'probation')
    .map(e => ({ label: `${e.name}（${e.employeeNo}）`, value: e.id }))
);
const sections = computed<HrSection[]>(() => [
  {
    title: '申报信息',
    fields: [
      ...(editingId.value
        ? []
        : [{ key: 'userId', label: '员工', type: 'select' as const, required: true, options: employeeOptions.value }]),
      { key: 'kind', label: '扣除类别', type: 'select' as const, required: true, options: kindOptions },
      { key: 'monthlyAmount', label: '月度扣除额', type: 'number' as const, required: true },
      { key: 'year', label: '扣除年度', type: 'number' as const, required: true }
    ]
  }
]);
const editTarget = computed(() => {
  const d = editingId.value ? hdb.taxDeductions.find(x => x.id === editingId.value) : undefined;
  return d ? `${empMap.value.get(d.userId)?.name ?? d.userId} · ${d.kind} ${d.year}` : '';
});

// R29：编辑权收回即关闭残留编辑弹窗（列表查看属 PAY_VIEW，不收）。
watch(canEdit, v => {
  if (!v) editing.value = null;
});
function openCreate() {
  if (!canEdit.value) {
    pushToast('error', '无薪酬编辑权限');
    return;
  }
  editingId.value = null;
  // 草稿 id 打开弹窗时一次生成挂模型（HrForm 全量 emit 浅合并保键），失败重试复用防幻影记录（T4 I1）。
  editing.value = { draftId: nextId('TD'), userId: null, kind: null, monthlyAmount: null, year: THIS_YEAR };
}
function openEdit(row: { id: string }) {
  if (!canEdit.value) {
    pushToast('error', '无薪酬编辑权限');
    return;
  }
  // 列表行是派生副本，按 id 重解析真源（R39 同口径）；员工归属编辑态固定不可改。
  const d = hdb.taxDeductions.find(x => x.id === row.id);
  if (!d) return;
  editingId.value = d.id;
  editing.value = { kind: d.kind, monthlyAmount: d.monthlyAmount, year: d.year };
}
// 草稿 id 一次生成挂 editing 模型（openCreate 已挂；残留无 id 模型在此补一次），失败重试复用。
function ensureDraftId(model: Record<string, any>) {
  if (!editingId.value && !model.draftId) model.draftId = nextId('TD');
}
// 写前数据门：在职/类别合法/金额>0 有效数字（NaN/null 先拦，NaN<=0 恒 false 会绕过区间门）/
// 年度有效/同员工同类同年唯一（编辑排除自身）。通过返回 payload，拒绝返回提示文案。
function resolveDraft(model: Record<string, any>): { payload: HrTaxDeduction; name: string } | string {
  const userId = editingId.value ? hdb.taxDeductions.find(d => d.id === editingId.value)?.userId : model.userId;
  const emp = empMap.value.get(userId);
  if (!emp || (emp.empStatus !== 'regular' && emp.empStatus !== 'probation')) return '仅在职员工可申报';
  if (!KINDS.includes(model.kind)) return '扣除类别不合法';
  const amount =
    model.monthlyAmount === null || model.monthlyAmount === undefined ? Number.NaN : Number(model.monthlyAmount);
  if (!Number.isFinite(amount) || amount <= 0) return '月度扣除额须为大于 0 的有效数字';
  const year = Number(model.year);
  if (!Number.isInteger(year) || year < 1970 || year > 2100) return '年度须为有效年份';
  const id = editingId.value ?? model.draftId;
  if (hdb.taxDeductions.some(d => d.userId === emp.id && d.kind === model.kind && d.year === year && d.id !== id))
    return '该员工该年度已有同类申报';
  // 编辑重置 reviewed：核算只消费已审核记录，变更口径须重审（新增天然未审核）。
  return {
    payload: { id, userId: emp.id, kind: model.kind, monthlyAmount: amount, year, reviewed: false },
    name: emp.name
  };
}
// 申报快照（留痕前后值）：金额为政策定额非薪资派生，明文入留痕（区别于参保基数 maskSalary 口径）。
function snapshot(d: HrTaxDeduction): string {
  return `${d.kind} 月度${d.monthlyAmount} ${d.year} ${d.reviewed ? '已审核' : '未审核'}`;
}
// 写入成功判定（leave-balance 先例）：以回填数组身份判定，未变即失败，中止保留弹窗可重试。
function syncFailed(handled: boolean, before: any[], current: any[]): boolean {
  if (!handled || current !== before) return false;
  pushToast('error', '同步失败，请重试');
  return true;
}
// R44：后台态写是异步的，in-flight 期间申报/审核/删除入口不得并发进入，finally 复位。
let writing = false;
async function saveDeduction() {
  if (writing) {
    pushToast('error', '扣除写入进行中');
    return;
  }
  // R31：写入口独立复核权限，不信任按钮可见性与弹窗残留状态。
  if (!canEdit.value) {
    pushToast('error', '无薪酬编辑权限');
    return;
  }
  const model = editing.value;
  if (!model || !formRef.value?.validate()) return;
  ensureDraftId(model);
  const draft = resolveDraft(model);
  if (typeof draft === 'string') {
    pushToast('error', draft);
    return;
  }
  const { payload, name } = draft;
  const isEdit = editingId.value !== null;
  const old = isEdit ? hdb.taxDeductions.find(d => d.id === payload.id) : undefined;
  if (isEdit && !old) return;
  writing = true;
  try {
    const beforeRows = hdb.taxDeductions;
    const handled = await backendWrite(hdb.taxDeductions, isEdit ? 'update' : 'create', payload);
    if (syncFailed(handled, beforeRows, hdb.taxDeductions)) return;
    if (!handled) {
      // 演示态落库+留痕（后台态由 backendWrite 回填，不本地双写）。
      const entityName = `${name} ${payload.kind} ${payload.year}`;
      if (old) {
        const before = snapshot(old);
        Object.assign(old, payload);
        logChange({
          entity: 'taxDeduction',
          entityId: old.id,
          entityName,
          field: '申报编辑',
          before,
          after: snapshot(payload)
        });
        pushToast('success', '申报已更新');
      } else {
        hdb.taxDeductions.push(payload);
        logChange({
          entity: 'taxDeduction',
          entityId: payload.id,
          entityName,
          field: '申报登记',
          before: '',
          after: snapshot(payload)
        });
        pushToast('success', '申报已登记');
      }
    }
    editing.value = null;
  } finally {
    writing = false;
  }
}
async function toggleReviewed(row: { id: string }) {
  if (writing) {
    pushToast('error', '扣除写入进行中');
    return;
  }
  // R31：审核标记也是写入口，独立复核。
  if (!canEdit.value) {
    pushToast('error', '无薪酬编辑权限');
    return;
  }
  // 按 id 重解析真源（R39）：列表行是派生副本，审核状态以当前真源为准取反。
  const d = hdb.taxDeductions.find(x => x.id === row.id);
  if (!d) return;
  const payload = { ...d, reviewed: !d.reviewed };
  writing = true;
  try {
    const beforeRows = hdb.taxDeductions;
    const handled = await backendWrite(hdb.taxDeductions, 'update', payload);
    if (syncFailed(handled, beforeRows, hdb.taxDeductions)) return;
    if (!handled) {
      const before = d.reviewed ? '已审核' : '未审核';
      d.reviewed = payload.reviewed;
      logChange({
        entity: 'taxDeduction',
        entityId: d.id,
        entityName: `${empMap.value.get(d.userId)?.name ?? d.userId} ${d.kind} ${d.year}`,
        field: '审核',
        before,
        after: d.reviewed ? '已审核' : '未审核'
      });
      pushToast('success', d.reviewed ? '已审核' : '已取消审核');
    }
  } finally {
    writing = false;
  }
}
async function removeDeduction(row: { id: string }) {
  if (writing) {
    pushToast('error', '扣除写入进行中');
    return;
  }
  // R31：删除也是写入口，独立复核；确认层由 NPopconfirm 承担，此处只管权限与数据。
  if (!canEdit.value) {
    pushToast('error', '无薪酬编辑权限');
    return;
  }
  const src = hdb.taxDeductions.find(d => d.id === row.id);
  if (!src) return;
  writing = true;
  try {
    const beforeRows = hdb.taxDeductions;
    const handled = await backendWrite(hdb.taxDeductions, 'remove', { ids: [src.id] });
    if (syncFailed(handled, beforeRows, hdb.taxDeductions)) return;
    if (handled) return;
    const idx = hdb.taxDeductions.findIndex(d => d.id === src.id);
    if (idx < 0) return;
    const [removed] = hdb.taxDeductions.splice(idx, 1);
    const entityName = `${empMap.value.get(removed.userId)?.name ?? removed.userId} ${removed.kind} ${removed.year}`;
    const before = snapshot(removed);
    logChange({ entity: 'taxDeduction', entityId: removed.id, entityName, field: '删除', before, after: '' });
    pushToast('success', `已删除申报 ${removed.kind} ${removed.year}`, () => {
      // R42：撤销也是写入口——toast 存续期角色切换后点击须复核编辑权；插入点按当前列表状态定位。
      if (!hrCan(HR_PERMS.PAY_EDIT)) return;
      // toast 存续期演示→后台切换：数组已换后台真源，演示记录回插即幻影，拒绝恢复。
      if (!demoMode.value) {
        pushToast('error', '已切换后台数据源，演示删除不可撤销');
        return;
      }
      // 唯一门复查：删除窗口内可能已新建同 userId+kind+year 申报（含模式往返回种的同键记录），
      // 回插即双记录，T7 汇总只按 userId+year 求和不去重，专项扣除翻倍个税少算，同键存在即拒绝。
      if (
        hdb.taxDeductions.some(d => d.userId === removed.userId && d.kind === removed.kind && d.year === removed.year)
      ) {
        pushToast('error', '该员工该年度已有同类申报，无法撤销恢复');
        return;
      }
      hdb.taxDeductions.splice(Math.min(idx, hdb.taxDeductions.length), 0, removed);
      logChange({
        entity: 'taxDeduction',
        entityId: removed.id,
        entityName,
        field: '撤销删除',
        before: '',
        after: before
      });
    });
  } finally {
    writing = false;
  }
}
async function onExport() {
  // R31 同口径：导出是受控入口，按钮可见性不构成授权；申报口径导出可见即可导出（change-log 先例）。
  if (!hrCan(HR_PERMS.PAY_VIEW)) {
    pushToast('error', '无薪酬查看权限');
    return;
  }
  const cols = [
    { key: 'employee', title: '员工' },
    { key: 'kind', title: '扣除类别' },
    { key: 'monthlyAmount', title: '月度扣除额' },
    { key: 'year', title: '年度' },
    { key: 'reviewedText', title: '审核状态' }
  ];
  // 导出与页面同展示口径：员工合并工号；金额为政策定额明文（申报口径文件供个税申报核对）。
  const rows = visibleRows.value.map((r: any) => ({ ...r, employee: `${r.userName}（${r.employeeNo}）` }));
  await exportRows(rows, cols, '专项附加扣除申报');
  pushToast('success', `已导出 ${rows.length} 条`);
}

defineExpose({
  deductionRows,
  filterYear,
  filterKind,
  filterReviewed,
  editing,
  editingId,
  openCreate,
  openEdit,
  saveDeduction,
  toggleReviewed,
  removeDeduction,
  onExport
});
</script>

<template>
  <HrPage title="专项附加扣除">
    <template v-if="canView">
      <HrCrudTable
        ref="tableRef"
        :rows="deductionRows"
        :columns="columns"
        :search-keys="['userName', 'employeeNo', 'kind']"
      >
        <template #toolbar>
          <div key="tools" class="hr-tax__tools">
            <NButton v-if="canEdit" size="small" type="primary" @click="openCreate">新增申报</NButton>
            <NButton size="small" @click="onExport">导出</NButton>
          </div>
          <!-- 20261119-chenweihua：筛选行汇入标题行单行工具条 -->
          <NSelect
            :value="filterYear"
            :options="yearOptions"
            placeholder="年度"
            clearable
            size="small"
            class="hr-tax__filter"
            @update:value="(v: number | null) => (filterYear = v)"
          />
          <NSelect
            :value="filterKind"
            :options="kindOptions"
            placeholder="扣除类别"
            clearable
            size="small"
            class="hr-tax__filter"
            @update:value="(v: string | null) => (filterKind = v)"
          />
          <NSelect
            :value="filterReviewed"
            :options="reviewedOptions"
            placeholder="审核状态"
            clearable
            size="small"
            class="hr-tax__filter"
            @update:value="(v: string | null) => (filterReviewed = v)"
          />
        </template>
        <template v-if="canEdit" #actions="{ row }">
          <NButton text size="small" type="primary" @click="openEdit(row)">编辑</NButton>
          <NButton text size="small" :type="row.reviewed ? 'warning' : 'success'" @click="toggleReviewed(row)">
            {{ row.reviewed ? '取消审核' : '审核' }}
          </NButton>
          <NPopconfirm positive-text="删除" @positive-click="() => removeDeduction(row)">
            <template #trigger>
              <NButton text size="small" type="error">删除</NButton>
            </template>
            删除申报「{{ row.kind }} {{ row.year }}」？删除后可在提示内撤销。
          </NPopconfirm>
        </template>
      </HrCrudTable>
      <NModal
        :show="!!editing"
        preset="card"
        :title="editingId ? '编辑申报' : '新增申报'"
        class="hr-tax__modal"
        @update:show="
          (v: boolean) => {
            if (!v) editing = null;
          }
        "
      >
        <template v-if="editing">
          <div v-if="editingId" class="hr-tax__target">{{ editTarget }}</div>
          <HrForm ref="formRef" v-model="editing" :sections="sections" />
          <div v-if="editingId" class="hr-tax__hint">保存后申报重置为未审核，须重新审核方可进入核算。</div>
          <NButton type="primary" block class="hr-tax__save" @click="saveDeduction">保存</NButton>
        </template>
      </NModal>
    </template>
    <div v-else class="hr-tax__denied">
      <NEmpty description="无薪酬查看权限（hr:pay:view）" />
    </div>
  </HrPage>
</template>

<style scoped>
.hr-tax__filter {
  width: 160px;
}
.hr-tax__tools {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
}
/* 20261119-chenweihua：弹框经 teleport 挂 body，不带本页 scoped 属性，宽度须 :global 才生效。 */
:global(.hr-tax__modal) {
  width: 640px;
}
.hr-tax__target {
  margin-bottom: 10px;
  font-size: 13px;
  font-weight: 600;
}
.hr-tax__hint {
  margin-top: 8px;
  font-size: 13px;
  /* 宿主 --primary-color 是 r g b 三元组，须 rgb() 包裹才成色值（R49） */
  color: rgb(var(--primary-color));
}
.hr-tax__save {
  margin-top: 12px;
}
.hr-tax__denied {
  min-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
