<script setup lang="ts">
// 20261117-chenweihua：证明开具面板（P4 Task 3 子组件，my-request.vue 超 500 行按规范拆分，FR-POR-02）。
// 在职证明模板生成导出（exportRows 单行投影本人档案字段）；收入证明 SALARY_VIEW 授权预留——
// 无授权零导出仅申请留痕待 HR 审批，授权后追加最新月薪（排除绩效建议行+同日取后，latestSalaryOf 口径）。
// 留痕先于导出：后台态留痕同步失败即中止，不出具无台账证明；留痕只含用途与状态不含金额。
// R31 写入口独立复核 canView；R29 授权收回关弹窗；R44 in-flight 与父页写入口径一致。
// 依赖：demo/store、demo/source、demo/hr-io。被依赖：portal/my-request.vue。
import { ref, watch } from 'vue';
import type { HrChangeLog, HrEmployee } from '@/types/api/hr/core';
import { hdb, localTimestamp, nextId, pushToast } from '../../demo/store';
import type { ChangeArgs } from '../../demo/store';
import { backendWrite } from '../../demo/source';
import { exportRows } from '../../demo/hr-io';

const props = defineProps<{ employee: HrEmployee | null; canView: boolean; canSalary: boolean }>();

const EMP_STATUS_TEXT: Record<string, string> = { probation: '试用', regular: '正式', left: '离职', retired: '退休' };
const CERT_KIND_OPTIONS = [
  { label: '在职证明', value: 'employment' },
  { label: '收入证明', value: 'income' }
];
const show = ref(false);
const certKind = ref<'employment' | 'income'>('employment');
const certPurpose = ref('');
// R29：门户查看权收回即关闭残留弹窗（弹层经 teleport 渲染，页面拒绝后不得残留可见）。
watch(
  () => props.canView,
  v => {
    if (!v) show.value = false;
  }
);
function open() {
  // R31：入口独立复核，不信任按钮可见性。
  if (!props.canView || !props.employee) {
    pushToast('error', '无自助门户访问权限');
    return;
  }
  show.value = true;
}
// 留痕统一入口：演示态本地 push；后台态经 changeLog 资源写入，成功以回填数组身份判定
// （backendWrite 返回 true 仅表示已路由，hrCreate 失败被吞错仍返回 true——leave-balance syncFailed 先例）。
async function appendLog(args: ChangeArgs): Promise<boolean> {
  const entry: HrChangeLog = { id: nextId('CL'), sourceDoc: '', operator: 'HR', time: localTimestamp(), ...args };
  const before = hdb.changeLogs;
  const handled = await backendWrite(hdb.changeLogs, 'create', entry);
  if (handled) {
    if (hdb.changeLogs === before) {
      pushToast('error', '同步失败，请重试');
      return false;
    }
    return true;
  }
  hdb.changeLogs.push(entry);
  return true;
}
// R44：后台态写是异步的，in-flight 期间第二击拒绝，finally 复位。
let writing = false;
async function applyCert() {
  if (writing) {
    pushToast('error', '证明写入进行中');
    return;
  }
  // R31：写入口独立复核门户权，不信任弹窗残留状态。
  if (!props.canView) {
    pushToast('error', '无自助门户访问权限');
    return;
  }
  const emp = props.employee;
  if (!emp) return;
  const purpose = certPurpose.value.trim();
  if (!purpose) {
    pushToast('error', '请填写证明用途');
    return;
  }
  const income = certKind.value === 'income';
  const label = income ? '收入证明' : '在职证明';
  // 收入证明授权预留（FR-POR-02）：无 SALARY_VIEW 不导出薪酬，仅记录申请留痕待 HR 授权审批。
  if (income && !props.canSalary) {
    writing = true;
    try {
      const ok = await appendLog({
        entity: 'employee',
        entityId: emp.id,
        entityName: emp.name,
        field: '收入证明开具申请',
        before: '',
        after: `用途：${purpose}；待薪酬授权审批（预留）`
      });
      if (ok) pushToast('info', '收入证明需薪酬授权，已记录申请待 HR 审批');
    } finally {
      writing = false;
    }
    return;
  }
  // 20261117-chenweihua：P4-T3 审查 I1——排除 sourceDoc='绩效建议'（建议行只是建议投影非定薪真源）
  // 且同日取后（升序稳定排序 pop），与 hr-effects.latestSalaryOf / talent-effects.latestSalary 同口径；
  // 该函数未导出，按 core/transfer.vue:67 先例同口径复制。
  const latest = hdb.salaryHistory
    .filter(r => r.userId === emp.id && r.sourceDoc !== '绩效建议')
    .sort((a, b) => a.effectDate.localeCompare(b.effectDate))
    .pop();
  if (income && !latest) {
    pushToast('error', '无薪酬记录，无法开具收入证明');
    return;
  }
  // 模板生成：单行投影本人档案字段（exportRows 只落声明列），收入证明追加最新月薪（已授权明文）。
  const row: Record<string, any> = {
    name: emp.name,
    employeeNo: emp.employeeNo,
    deptName: hdb.depts.find(d => d.id === emp.deptId)?.name ?? '',
    postName: hdb.posts.find(p => p.id === emp.postId)?.name ?? '',
    entryDate: emp.entryDate,
    empStatusText: EMP_STATUS_TEXT[emp.empStatus] ?? emp.empStatus,
    purpose,
    issueDate: localTimestamp().slice(0, 10)
  };
  const cols = [
    { key: 'name', title: '姓名' },
    { key: 'employeeNo', title: '工号' },
    { key: 'deptName', title: '部门' },
    { key: 'postName', title: '岗位' },
    { key: 'entryDate', title: '入职日期' },
    { key: 'empStatusText', title: '员工状态' },
    { key: 'purpose', title: '用途' },
    { key: 'issueDate', title: '开具日期' }
  ];
  if (income && latest) {
    row.monthlySalary = latest.salary;
    cols.push({ key: 'monthlySalary', title: '月薪（元）' });
  }
  writing = true;
  try {
    const ok = await appendLog({
      entity: 'employee',
      entityId: emp.id,
      entityName: emp.name,
      field: `${label}开具`,
      before: '',
      after: `用途：${purpose}（模板导出）`
    });
    if (!ok) return;
    await exportRows([row], cols, label);
    pushToast('success', `已导出${label}`);
  } finally {
    writing = false;
  }
}

defineExpose({ show, certKind, certPurpose, open, applyCert });
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    title="证明开具"
    class="my-cert__modal"
    @update:show="
      (v: boolean) => {
        if (!v) show = false;
      }
    "
  >
    <div class="my-cert__form">
      <NSelect v-model:value="certKind" :options="CERT_KIND_OPTIONS" />
      <NInput
        v-model:value="certPurpose"
        type="textarea"
        :rows="2"
        placeholder="证明用途（必填，如签证办理/贷款申请）"
      />
      <div class="my-cert__hint">收入证明需薪酬授权（SALARY_VIEW）；未授权时仅记录申请，待 HR 审批后开具。</div>
      <NButton type="primary" block @click="applyCert">生成并导出</NButton>
    </div>
  </NModal>
</template>

<style scoped>
/* 20261119-chenweihua：弹框经 teleport 挂 body，不带本页 scoped 属性，宽度须 :global 才生效。 */
:global(.my-cert__modal) {
  width: 560px;
}
.my-cert__form {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.my-cert__hint {
  font-size: 12px;
  opacity: 0.65;
}
</style>
