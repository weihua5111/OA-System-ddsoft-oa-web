<script setup lang="ts">
// 20261116-chenweihua：月度核算（P2 Task 7，FR-PAY-05/06 / TC-PAY-04/05/06/08/09/13 / TC-ATT-10）。
// 核算单列表（月份/范围/状态/人数/合计掩码/发放时间）+新建（月份+部门 scope，同月同 scope 幂等）+
// 一键核算/重算（锁定月报门+异常分级，流水线在 payroll-effects）+异常清单抽屉+明细抽屉
// （逐人薪资项来源展开+计税过程，run/ 子组件）+发放登记（paidTime+凭证留痕）+归档。
// 合计/明细金额属薪资敏感口径：展示侧随 SALARY_VIEW 掩码「授权可见」（T5 I1 口径），
// 写入侧留痕掩码由 effects 层承担（台账对 deptManager 可见，明文不得入留痕）。
// 依赖：demo/store、demo/payroll-effects、core/perms、共享组件与 run/ 子组件。被依赖：/hr/payroll/payroll-run 路由。
// 约束：页面级 PAY_VIEW 守卫；R31/R44 由 effects 写入口统一复核（PAY_RUN+in-flight），页面不重复造门；
// R29 核算权收回即关闭残留新建/发放弹窗；草稿 id 打开弹窗一次生成挂模型，失败重试复用（T4 I1）。
import { computed, ref, watch } from 'vue';
import type { HrPayrollRunStatus } from '@/types/api/hr/payroll';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import { hdb, localTimestamp, nextId, pushToast } from '../demo/store';
import { archiveRun, createRun, payRun, runPayroll } from '../demo/payroll-effects';
import type { PayrollIssue } from '../demo/payroll-effects';
import { round2 } from '../demo/logic-payroll';
import { HR_PERMS, hrCan } from '../core/perms';
import RunIssuesDrawer from './run/issues-drawer.vue';
import RunDetailDrawer from './run/detail-drawer.vue';

const canView = computed(() => hrCan(HR_PERMS.PAY_VIEW));
const canRun = computed(() => hrCan(HR_PERMS.PAY_RUN));
const canSalary = computed(() => hrCan(HR_PERMS.SALARY_VIEW));
const THIS_MONTH = localTimestamp().slice(0, 7);

const STATUS_TEXT: Record<HrPayrollRunStatus, string> = {
  draft: '草稿',
  calculated: '已核算',
  approved: '已审定',
  paid: '已发放',
  archived: '已归档'
};
const deptMap = computed(() => new Map(hdb.depts.map(d => [d.id, d.name])));
// 明细合计一次聚合（runId→合计），列表逐行查 Map 不逐行扫明细全表。
const totalsByRun = computed(() => {
  const map = new Map<string, { count: number; gross: number; net: number }>();
  hdb.payrollDetails.forEach(d => {
    const t = map.get(d.runId) ?? { count: 0, gross: 0, net: 0 };
    t.count += 1;
    t.gross += d.gross;
    t.net += d.net;
    map.set(d.runId, t);
  });
  return map;
});
// 派生展示行（范围名/状态文案/合计掩码不落库）；月份倒序最新在前。
const runRows = computed(() =>
  hdb.payrollRuns
    .map(r => {
      const t = totalsByRun.value.get(r.id) ?? { count: 0, gross: 0, net: 0 };
      const grossSum = round2(t.gross);
      const netSum = round2(t.net);
      return {
        ...r,
        scopeText: r.scopeDeptIds.map(id => deptMap.value.get(id) ?? id).join('、'),
        statusText: STATUS_TEXT[r.status],
        headcount: t.count,
        grossSum,
        netSum,
        grossText: canSalary.value ? String(grossSum) : '授权可见',
        netText: canSalary.value ? String(netSum) : '授权可见'
      };
    })
    .sort((a, b) => b.month.localeCompare(a.month) || a.id.localeCompare(b.id))
);
const columns = [
  { key: 'month', title: '月份', width: 90 },
  { key: 'scopeText', title: '核算范围', width: 200 },
  { key: 'statusText', title: '状态', width: 80 },
  { key: 'headcount', title: '人数', width: 70 },
  { key: 'grossText', title: '应发合计', width: 110 },
  { key: 'netText', title: '实发合计', width: 110 },
  { key: 'paidTime', title: '发放时间', width: 160, render: (r: any) => r.paidTime || '—' }
];

// 月份/时间戳互转走本地 getters（UTC toISOString 在 UTC+8 会退一天，R16，monthly.vue 同口径）。
function monthTsOf(v: any): number | null {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(v ?? ''))) return null;
  return new Date(Number(String(v).slice(0, 4)), Number(String(v).slice(5, 7)) - 1, 1).getTime();
}
function monthStrOf(ts: number | null): string | null {
  if (ts === null) return null;
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
function dtTsOf(v: string): number | null {
  if (!v) return null;
  const t = new Date(
    Number(v.slice(0, 4)),
    Number(v.slice(5, 7)) - 1,
    Number(v.slice(8, 10)),
    Number(v.slice(11, 13)),
    Number(v.slice(14, 16)),
    Number(v.slice(17, 19) || 0)
  ).getTime();
  return Number.isFinite(t) ? t : null;
}
function dtStrOf(ts: number | null): string {
  if (ts === null) return '';
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}
const deptOptions = computed(() => hdb.depts.map(d => ({ label: d.name, value: d.id })));

const creating = ref<Record<string, any> | null>(null);
const paying = ref<Record<string, any> | null>(null);
const detailRunId = ref<string | null>(null);
const issues = ref<PayrollIssue[]>([]);
const issuesMonth = ref('');
const issuesShow = ref(false);

// R29：核算权收回即关闭残留新建/发放弹窗（列表查看属 PAY_VIEW，不收）。
watch(canRun, v => {
  if (!v) {
    creating.value = null;
    paying.value = null;
  }
});
function openCreate() {
  if (!canRun.value) {
    pushToast('error', '无核算权限');
    return;
  }
  paying.value = null;
  // 草稿 id 一次生成挂模型，失败重试复用同 id（effects createRun 消费，防后端幻影记录）。
  creating.value = { draftId: nextId('PYR'), month: THIS_MONTH, scopeDeptIds: [] };
}
async function saveCreate() {
  const model = creating.value;
  if (!model) return;
  const r = await createRun(String(model.month ?? ''), model.scopeDeptIds ?? [], model.draftId);
  pushToast(r.ok ? 'success' : 'error', r.msg);
  if (r.ok) creating.value = null;
}
async function doRun(row: { id: string }) {
  const r = await runPayroll(row.id);
  pushToast(r.ok ? 'success' : 'error', r.msg);
  issues.value = r.issues;
  issuesMonth.value = hdb.payrollRuns.find(x => x.id === row.id)?.month ?? '';
  // 有异常即开清单抽屉（阻断=整批未执行须补数；警告=已按 0 放行须知情）。
  if (r.issues.length) issuesShow.value = true;
}
function openDetails(row: { id: string; status: string }) {
  if (row.status === 'draft') {
    pushToast('info', '尚未核算，无明细');
    return;
  }
  detailRunId.value = row.id;
}
function openPay(row: { id: string }) {
  if (!canRun.value) {
    pushToast('error', '无核算权限');
    return;
  }
  creating.value = null;
  paying.value = { id: row.id, paidTime: localTimestamp(), voucher: [] as { name: string; url: string }[] };
}
async function savePay() {
  const model = paying.value;
  if (!model) return;
  const names = (model.voucher ?? []).map((f: any) => f.name).join('、');
  const r = await payRun(model.id, String(model.paidTime ?? ''), names);
  pushToast(r.ok ? 'success' : 'error', r.msg);
  if (r.ok) paying.value = null;
}
async function doArchive(row: { id: string }) {
  const r = await archiveRun(row.id);
  pushToast(r.ok ? 'success' : 'error', r.msg);
}
const payTarget = computed(() => {
  // 先取局部快照：ref 的判空收窄不穿透 find 回调闭包（TS18047），快照后语义不变。
  const model = paying.value;
  const run = model ? hdb.payrollRuns.find(r => r.id === model.id) : undefined;
  return run ? `${run.month} 核算单` : '';
});
// 附件演示口径：只存文件名与 demo:// 占位协议（hr-form 先例）；id 派生保证 NUpload 删除定位正确。
function voucherFiles(): any[] {
  return (paying.value?.voucher ?? []).map((f: any, i: number) => ({
    id: `${f.url}#${i}`,
    name: f.name,
    url: f.url,
    status: 'finished' as const
  }));
}
function onVoucherUpdate(fs: any[]) {
  if (!paying.value) return;
  paying.value.voucher = fs.map(f => ({ name: f.name, url: f.url ?? `demo://${f.name}` }));
}

defineExpose({
  runRows,
  canView,
  canRun,
  canSalary,
  creating,
  paying,
  detailRunId,
  issues,
  issuesMonth,
  issuesShow,
  openCreate,
  saveCreate,
  doRun,
  openDetails,
  openPay,
  savePay,
  doArchive
});
</script>

<template>
  <HrPage title="月度核算">
    <template v-if="canView">
      <HrCrudTable
        :rows="runRows"
        :columns="columns"
        :search-keys="['month', 'scopeText', 'statusText']"
        @row-click="openDetails"
      >
        <template #toolbar>
          <div key="tools" class="hr-run__tools">
            <NButton v-if="canRun" size="small" type="primary" @click="openCreate">新建核算单</NButton>
          </div>
        </template>
        <template #actions="{ row }">
          <NButton v-if="canRun && row.status === 'draft'" text size="small" type="primary" @click="doRun(row)">
            核算
          </NButton>
          <NButton v-if="canRun && row.status === 'calculated'" text size="small" type="warning" @click="doRun(row)">
            重算
          </NButton>
          <NButton v-if="row.status !== 'draft'" text size="small" @click="openDetails(row)">明细</NButton>
          <NButton
            v-if="canRun && (row.status === 'calculated' || row.status === 'approved')"
            text
            size="small"
            type="success"
            @click="openPay(row)"
          >
            发放
          </NButton>
          <NButton v-if="canRun && row.status === 'paid'" text size="small" @click="doArchive(row)">归档</NButton>
        </template>
      </HrCrudTable>
      <NModal
        :show="!!creating"
        preset="card"
        title="新建核算单"
        class="hr-run__modal"
        @update:show="
          (v: boolean) => {
            if (!v) creating = null;
          }
        "
      >
        <template v-if="creating">
          <div class="hr-run__field">
            <span class="hr-run__label">核算月份</span>
            <NDatePicker
              type="month"
              :value="monthTsOf(creating.month)"
              class="hr-run__picker"
              @update:value="(v: number | null) => (creating!.month = monthStrOf(v))"
            />
          </div>
          <div class="hr-run__field">
            <span class="hr-run__label">部门范围</span>
            <NSelect
              :value="creating.scopeDeptIds"
              :options="deptOptions"
              multiple
              placeholder="选择核算部门（可多选）"
              class="hr-run__scope"
              @update:value="(v: string[]) => (creating!.scopeDeptIds = v ?? [])"
            />
          </div>
          <div class="hr-run__hint">同月同部门范围仅允许一张核算单；核算前须锁定当月考勤月报。</div>
          <NButton type="primary" block class="hr-run__save" @click="saveCreate">保存</NButton>
        </template>
      </NModal>
      <NModal
        :show="!!paying"
        preset="card"
        title="发放登记"
        class="hr-run__modal"
        @update:show="
          (v: boolean) => {
            if (!v) paying = null;
          }
        "
      >
        <template v-if="paying">
          <div class="hr-run__target">{{ payTarget }}</div>
          <div class="hr-run__field">
            <span class="hr-run__label">发放时间</span>
            <NDatePicker
              type="datetime"
              :value="dtTsOf(paying.paidTime)"
              class="hr-run__picker"
              @update:value="(v: number | null) => (paying!.paidTime = dtStrOf(v))"
            />
          </div>
          <div class="hr-run__field">
            <span class="hr-run__label">发放凭证</span>
            <NUpload :default-upload="false" :file-list="voucherFiles()" @update:file-list="onVoucherUpdate">
              <NButton size="small">上传凭证</NButton>
            </NUpload>
          </div>
          <div class="hr-run__hint">发放后核算单进入 paid 终态，不得重算；凭证以留痕承载（演示口径）。</div>
          <NButton type="primary" block class="hr-run__save" @click="savePay">登记发放</NButton>
        </template>
      </NModal>
      <RunDetailDrawer :run-id="detailRunId" :can-salary="canSalary" @close="detailRunId = null" />
      <RunIssuesDrawer v-model:show="issuesShow" :month="issuesMonth" :issues="issues" />
    </template>
    <div v-else class="hr-run__denied">
      <NEmpty description="无薪酬查看权限（hr:pay:view）" />
    </div>
  </HrPage>
</template>

<style scoped>
.hr-run__tools {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
}
/* 20261119-chenweihua：弹框经 teleport 挂 body，不带本页 scoped 属性，宽度须 :global 才生效。 */
:global(.hr-run__modal) {
  width: 560px;
}
.hr-run__field {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 12px;
}
.hr-run__label {
  font-size: 13px;
  width: 70px;
  flex-shrink: 0;
}
.hr-run__picker {
  width: 220px;
}
.hr-run__scope {
  flex: 1;
}
.hr-run__target {
  margin-bottom: 4px;
  font-size: 13px;
  font-weight: 600;
}
.hr-run__hint {
  margin-top: 10px;
  font-size: 13px;
  /* 宿主 --primary-color 是 r g b 三元组，须 rgb() 包裹才成色值（R49） */
  color: rgb(var(--primary-color));
}
.hr-run__save {
  margin-top: 12px;
}
.hr-run__denied {
  min-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
