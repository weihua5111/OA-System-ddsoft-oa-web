<script setup lang="ts">
// 20261116-chenweihua：银行代发导出+薪酬报表（P2 Task 9，FR-PAY-08/09 / TC-PAY-11）。
// 银行侧：选 paid run→列映射配置（姓名/银行卡/净pay 列序可调）→整批导出（exportRows，
// 导出合计=run net 合计断言）→导出留痕（操作人/时间由台账承载，run/笔数入 after）→发放登记联动提示。
// 报表作为本页 tab（payroll-report.vue 子组件），不另立 hr_pay_report 路由——报表与代发同属薪酬出口，
// 共用页面入口避免路由/菜单双登记（简报二选一口径，选 tab 方案）。
// 掩码口径（区别于台账）：银行文件含净 pay 与银行卡全号明文——这是银行代发执行的必需字段，
// 仅演示态 PAY_EXPORT 授权可导出明文银行文件（后台态整口拒绝，见下）；屏上预览仍随 SALARY_VIEW 掩码
// （授权可见）、银行卡按位打星。
// 导出留痕合计走 maskSalary：台账对 deptManager 可见（CHANGELOG_VIEW），实发合计明文不得入留痕（T5 C1 口径）。
// 整批口径（区别于 R23）：银行文件必须整批导出（合计=核算实发合计，TC-PAY-11），预览关键字只影响屏上
// 列表不进导出——按关键字收窄导出会破坏合计断言，故本页导出消费 run 全量明细而非引擎 filtered。
// syncFailed 不适用：导出是演示态只读投影+本地留痕，无 backendWrite 后台写（tax-deduction 导出同口径）。
// 后台态拒绝导出（T9 审查 I1）：exportRows 纯本地落盘无 HTTP，后台态导出明文银行文件即零审计——
// 后台态银行代发由后端代发服务承担，请在后台发起（payslip remindUnsigned 先例），零导出零留痕。
// 约束：R31 导出入口独立复核 hrCan(PAY_EXPORT)；R44 导出 in-flight 第二击拒绝；
// R29 导出权收回即切走银行 tab；报表 tab 属 PAY_VIEW。依赖：demo/store、demo/hr-io、demo/logic、
// demo/logic-pay-report（间接）、core/perms、共享组件与 payroll-report 子组件。被依赖：/hr/payroll/bank-export 路由。
import { computed, ref, watch } from 'vue';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import { hdb, logChange, pushToast } from '../demo/store';
import { demoMode } from '../demo/mode';
import { exportRows } from '../demo/hr-io';
import { maskBankCard, maskSalary } from '../demo/logic';
import { round2 } from '../demo/logic-payroll';
import { HR_PERMS, hrCan } from '../core/perms';
import PayrollReport from './payroll-report.vue';

const canExport = computed(() => hrCan(HR_PERMS.PAY_EXPORT));
const canView = computed(() => hrCan(HR_PERMS.PAY_VIEW));
const canSalary = computed(() => hrCan(HR_PERMS.SALARY_VIEW));
const activeTab = ref<string>(canExport.value ? 'bank' : 'report');
// R29：导出权收回即离开银行面（无残留弹窗，tab 即出口）；报表权也收回时由整页 denied 空态承接。
watch(canExport, v => {
  if (!v && activeTab.value === 'bank') activeTab.value = 'report';
});

// 仅 paid run 可导出（发放登记后方可代发；draft/calculated/approved 未发放，archived 已出代发窗口）。
const paidRuns = computed(() =>
  hdb.payrollRuns
    .filter(r => r.status === 'paid')
    .sort((a, b) => b.month.localeCompare(a.month) || a.id.localeCompare(b.id))
);
const runId = ref<string | null>(paidRuns.value[0]?.id ?? null);
// run 集合变化（发放新单/数据源切换）后旧选择失效即回最新月，无 paid run 落 null 空态。
watch(paidRuns, runs => {
  if (!runs.some(r => r.id === runId.value)) runId.value = runs[0]?.id ?? null;
});
const selectedRun = computed(() => paidRuns.value.find(r => r.id === runId.value) ?? null);
const runOptions = computed(() => paidRuns.value.map(r => ({ label: `${r.month} 核算单`, value: r.id })));
const empMap = computed(() => new Map(hdb.employees.map(e => [e.id, e])));
const scopedDetails = computed(() => hdb.payrollDetails.filter(d => d.runId === runId.value));

// 列映射配置：银行模板三列（姓名/银行卡/净pay），列序可调（银行模板列序因行而异）。
const BANK_COL_DEFS: Record<string, { key: string; title: string }> = {
  userName: { key: 'userName', title: '姓名' },
  bankCard: { key: 'bankCard', title: '银行卡号' },
  net: { key: 'net', title: '实发金额' }
};
const columnOrder = ref<string[]>(['userName', 'bankCard', 'net']);
function moveColumn(key: string, dir: number) {
  const i = columnOrder.value.indexOf(key);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= columnOrder.value.length) return;
  const next = [...columnOrder.value];
  [next[i], next[j]] = [next[j], next[i]];
  columnOrder.value = next;
}
const exportColumns = computed(() => columnOrder.value.map(k => BANK_COL_DEFS[k]));

// 屏上预览投影：银行卡按位打星、净 pay 随 SALARY_VIEW 掩码（明文只在授权导出文件里）。
const previewRows = computed(() =>
  scopedDetails.value.map(d => {
    const emp = empMap.value.get(d.userId);
    return {
      id: d.id,
      userName: emp?.name ?? d.userId,
      employeeNo: emp?.employeeNo ?? '',
      bankCardText: maskBankCard(emp?.bankCard ?? ''),
      netText: canSalary.value ? String(d.net) : '授权可见'
    };
  })
);
const previewColumns = [
  { key: 'userName', title: '姓名', width: 140, render: (r: any) => `${r.userName}（${r.employeeNo}）` },
  { key: 'bankCardText', title: '银行卡号', width: 200 },
  { key: 'netText', title: '实发金额', width: 120 }
];
// 导出投影：银行代发必需明文（net 数值+银行卡全号），仅在 onExport 授权门后消费。
const exportRowsData = computed(() =>
  scopedDetails.value.map(d => {
    const emp = empMap.value.get(d.userId);
    return { userName: emp?.name ?? d.userId, bankCard: emp?.bankCard ?? '', net: d.net };
  })
);
const exportTotal = computed(() => round2(exportRowsData.value.reduce((s, r) => s + r.net, 0)));
const totalText = computed(() => (canSalary.value ? String(exportTotal.value) : '授权可见'));

// R44：exportRows 是异步落盘，in-flight 期间第二击拒绝，finally 复位。
let exporting = false;
async function onExport() {
  if (exporting) {
    pushToast('error', '导出进行中');
    return;
  }
  // R31：导出入口独立复核 PAY_EXPORT，不信任按钮可见性；越权零导出零留痕。
  if (!hrCan(HR_PERMS.PAY_EXPORT)) {
    pushToast('error', '无银行导出权限');
    return;
  }
  // T9 审查 I1：后台态拒绝导出——exportRows 纯本地落盘无 HTTP，明文银行文件落盘即零审计；
  // 后台态银行代发由后端代发服务承担（payslip remindUnsigned 先例），零导出零留痕。
  if (!demoMode.value) {
    pushToast('info', '后台态银行代发由后端代发服务承担，请在后台发起');
    return;
  }
  // 状态门按真源复核（runId 可能滞留旧选择）：仅 paid 可导出。
  const run = hdb.payrollRuns.find(r => r.id === runId.value);
  if (!run || run.status !== 'paid') {
    pushToast('error', '仅已发放核算单可导出银行文件');
    return;
  }
  const rows = exportRowsData.value;
  if (!rows.length) {
    pushToast('info', '该核算单无明细，无可导出记录');
    return;
  }
  // TC-PAY-11 合计断言：导出行 net 合计必须=run 明细 net 合计（防投影/筛选漂移导致银行文件短款）。
  const detailTotal = round2(scopedDetails.value.reduce((s, d) => s + d.net, 0));
  if (round2(rows.reduce((s, r) => s + r.net, 0)) !== detailTotal) {
    pushToast('error', '合计与核算实发合计不一致，禁止导出');
    return;
  }
  // T9 审查 Minor-4：空卡号/缺员工不阻断整批（合计断言优先），warning 提示人工复核补全；
  // 缺档案行姓名以 userId 占位、卡号落空（exportRowsData 投影口径），两类各自计数（缺档案必伴随空卡号）。
  const missingEmp = scopedDetails.value.filter(d => !empMap.value.get(d.userId)).length;
  const emptyCard = rows.filter(r => !r.bankCard).length;
  if (missingEmp) pushToast('warning', `${missingEmp} 笔明细缺员工档案，姓名/卡号按占位导出`);
  if (emptyCard) pushToast('warning', `${emptyCard} 笔银行卡号为空，导出后请复核补全`);
  exporting = true;
  try {
    await exportRows(rows, exportColumns.value, `银行代发-${run.month}`);
    // 导出留痕：操作人/时间由 logChange 承载；合计掩码入台账（deptManager 可见台账，明文不得入留痕）。
    // 仅演示态可达（后台态已在入口拒绝），演示台账即真源，无幻影留痕问题。
    logChange({
      entity: 'payrollRun',
      entityId: run.id,
      entityName: `${run.month} 核算单`,
      field: '银行导出',
      before: '',
      after: `导出 ${rows.length} 笔，合计 ${maskSalary(detailTotal)}`
    });
    pushToast('success', `已导出 ${rows.length} 笔`);
  } catch {
    // T9 审查 Minor-5：落盘异常收口——error 提示、零留痕（不得留「已导出」幻影台账），finally 复位可重试。
    pushToast('error', '导出失败，请重试');
  } finally {
    exporting = false;
  }
}

defineExpose({
  canExport,
  canView,
  canSalary,
  activeTab,
  paidRuns,
  runId,
  selectedRun,
  columnOrder,
  moveColumn,
  previewRows,
  exportTotal,
  onExport
});
</script>

<template>
  <HrPage title="银行代发">
    <!--
 不开 animated：动画模式会保留已卸 pane 的陈旧 DOM（授权收回后明文预览残留在文档里），
         默认 if 指令随 v-if/切换真实卸载，R29 收权即清面。 
-->
    <NTabs
      v-if="canExport || canView"
      :value="activeTab"
      type="line"
      @update:value="(v: string | number) => (activeTab = String(v))"
    >
      <NTabPane v-if="canExport" name="bank" tab="银行代发">
        <div v-if="paidRuns.length" class="hr-bank__body">
          <div class="hr-bank__filters">
            <NSelect
              :value="runId"
              :options="runOptions"
              placeholder="选择已发放核算单"
              size="small"
              class="hr-bank__run"
              @update:value="(v: string | null) => (runId = v)"
            />
            <span class="hr-bank__total">整批合计 {{ totalText }}（{{ exportRowsData.length }} 笔）</span>
          </div>
          <NAlert v-if="selectedRun" type="info" :bordered="false" class="hr-bank__paid">
            已登记发放：{{ selectedRun.paidTime }}，银行文件供代发执行/复核；发放登记在月度核算页完成。
          </NAlert>
          <div class="hr-bank__mapping">
            <span class="hr-bank__mapping-label">银行列序</span>
            <div v-for="(key, i) in columnOrder" :key="key" class="hr-bank__col-chip">
              <span>{{ i + 1 }}. {{ BANK_COL_DEFS[key].title }}</span>
              <NButton text size="tiny" :disabled="i === 0" @click="moveColumn(key, -1)">上移</NButton>
              <NButton text size="tiny" :disabled="i === columnOrder.length - 1" @click="moveColumn(key, 1)">
                下移
              </NButton>
            </div>
          </div>
          <HrCrudTable :rows="previewRows" :columns="previewColumns" :search-keys="['userName', 'employeeNo']">
            <template #toolbar>
              <div key="tools" class="hr-bank__tools">
                <NButton size="small" type="primary" @click="onExport">导出银行文件</NButton>
              </div>
            </template>
          </HrCrudTable>
          <div class="hr-bank__hint">
            银行文件含实发金额与银行卡全号明文（代发必需，仅银行导出授权可导出）；预览关键字不影响整批导出。
          </div>
        </div>
        <div v-else class="hr-bank__empty">
          <NEmpty description="暂无已发放核算单，发放登记后可导出银行文件" />
        </div>
      </NTabPane>
      <NTabPane v-if="canView" name="report" tab="薪酬报表">
        <PayrollReport />
      </NTabPane>
    </NTabs>
    <div v-else class="hr-bank__denied">
      <NEmpty description="无薪酬查看权限（hr:pay:view）" />
    </div>
  </HrPage>
</template>

<style scoped>
.hr-bank__body {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.hr-bank__filters {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 12px;
}
.hr-bank__run {
  width: 220px;
}
.hr-bank__total {
  font-size: 13px;
  font-weight: 600;
}
.hr-bank__paid {
  margin-bottom: 2px;
}
.hr-bank__mapping {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 10px;
}
.hr-bank__mapping-label {
  font-size: 13px;
  opacity: 0.7;
}
.hr-bank__col-chip {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  font-size: 13px;
  border: 1px solid rgb(var(--primary-color) / 0.3);
  border-radius: var(--app-radius, 6px);
}
.hr-bank__tools {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
}
.hr-bank__hint {
  font-size: 13px;
  /* 宿主 --primary-color 是 r g b 三元组，须 rgb() 包裹才成色值（R49） */
  color: rgb(var(--primary-color));
}
.hr-bank__empty {
  min-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.hr-bank__denied {
  min-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
