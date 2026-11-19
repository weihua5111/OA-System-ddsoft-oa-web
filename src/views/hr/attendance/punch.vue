<script setup lang="ts">
// 20261116-chenweihua：打卡记录管理（P1 Task 6，FR-ATT-04 / TC-ATT-13）。只写打卡 CRUD+导入+补录：
// 列表（员工/时间/来源标签/备注）+日期范围筛选+关键字+分页（引擎）；
// Excel 导入逐行校验（工号存在/时间格式）→NDialog pre-line 错误报告（R24）→有效行 source='import'；
// 手工补录 source='manual' 留痕；删除 NPopconfirm 确认+toast 撤销（R42）。
// 口径：T9 触发点接管——补录/导入/删除/撤销后调 recalcDaily 重算涉及人×日（批量去重）；
// 后台态重算 no-op（日汇总由后端聚合服务产出，前端不写派生数据）。
// 依赖：demo/store、demo/source、demo/mode、demo/hr-io、core/perms、共享组件。被依赖：/hr/attendance/punch 路由。
// 约束：R31 写入口独立复核 hrCan(ATT_EDIT)，不信任按钮可见性；R29 授权收回即关闭残留补录弹窗；
// R44 写入口 in-flight 守卫（排班页先例）：后台态导入/补录/删除异步窗口内拒绝并发进入。
import { computed, h, ref, watch } from 'vue';
import { NTag, useDialog } from 'naive-ui';
import type { HrPunchRecord } from '@/types/api/hr/attendance';
import type { HrEmployee } from '@/types/api/hr/core';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import HrForm from '../components/hr-form.vue';
import type { HrSection } from '../components/hr-form.vue';
import { hdb, localTimestamp, logChange, nextId, pushToast } from '../demo/store';
import { backendWrite } from '../demo/source';
import { recalcDaily } from '../demo/attendance-effects';
import { demoMode } from '../demo/mode';
import { parseWorkbook } from '../demo/hr-io';
import { HR_PERMS, hrCan } from '../core/perms';

const canEdit = computed(() => hrCan(HR_PERMS.ATT_EDIT));
// 错误报告走 NDialog（roster 导入先例）；宿主须提供 NDialogProvider（测试侧同样包裹）。
const dialog = useDialog();

const SOURCE_META: Record<HrPunchRecord['source'], { label: string; type: 'info' | 'success' | 'warning' }> = {
  manual: { label: '手工补录', type: 'warning' },
  import: { label: '导入', type: 'info' },
  device: { label: '设备', type: 'success' }
};

const empMap = computed(() => new Map(hdb.employees.map(e => [e.id, e])));
function nameOf(userId: string): string {
  return empMap.value.get(userId)?.name ?? userId;
}
// 派生展示行（姓名/工号不落库）：按时间倒序，最新在前，补录/导入即时可见于首页。
const punchRows = computed(() =>
  hdb.punchRecords
    .map(p => ({
      ...p,
      userName: nameOf(p.userId),
      employeeNo: empMap.value.get(p.userId)?.employeeNo ?? ''
    }))
    .sort((a, b) => b.time.localeCompare(a.time))
);

// 20261116-chenweihua：R16——NDatePicker 时间戳→日期串用本地 getters（UTC toISOString 在 UTC+8 会退一天）。
function fmtLocal(t: number): string {
  const d = new Date(t);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
const dateRange = ref<[number, number] | null>(null);
const filteredRows = computed(() => {
  if (!dateRange.value) return punchRows.value;
  const start = fmtLocal(dateRange.value[0]);
  const end = fmtLocal(dateRange.value[1]);
  return punchRows.value.filter(p => {
    const day = p.time.slice(0, 10);
    return day >= start && day <= end;
  });
});

const columns = [
  { key: 'userName', title: '员工', width: 160, render: (r: any) => `${r.userName}（${r.employeeNo}）` },
  { key: 'time', title: '打卡时间', width: 170 },
  {
    key: 'source',
    title: '来源',
    width: 100,
    render: (r: any) => {
      const meta = SOURCE_META[r.source as HrPunchRecord['source']];
      return h(NTag, { size: 'small', type: meta.type, bordered: false }, () => meta.label);
    }
  },
  { key: 'remark', title: '备注', render: (r: any) => r.remark || '—' }
];

const tableRef = ref<InstanceType<typeof HrCrudTable>>();
// 计数与引擎 filtered 同口径（含关键字过滤，R23）；引擎未挂载首帧兜底页面筛选集。
const visibleRows = computed(() => tableRef.value?.filtered ?? filteredRows.value);

// 20261116-chenweihua：时间归一化——完整 YYYY-MM-DD HH:mm（秒可选）或 HH:mm（日期缺省补本地今天，
// localTimestamp 口径非 UTC，导入与补录同规则）；统一补 :00 与种子秒级口径一致。
// 纯日期（Excel 日期单元格经 hr-io 归一化为 YYYY-MM-DD）无时刻不可臆造打卡时间，按格式错误拦截，
// 导入模板时间列须为文本完整时间。
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const FULL_TIME = /^(\d{4})-(\d{2})-(\d{2}) ([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/;
function normalizePunchTime(raw: unknown): string {
  const v = String(raw ?? '').trim();
  if (HHMM.test(v)) return `${localTimestamp().slice(0, 10)} ${v}:00`;
  const m = FULL_TIME.exec(v);
  if (!m) return '';
  // 日历真实性：2026-02-30 之类正则通过但历法不存在的日期按 UTC 往返校验拦截。
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return '';
  return v.length === 16 ? `${v}:00` : v;
}

// 逐行校验（TC-ATT-13）：工号存在/时间格式，错误带行号；有效行即造 source='import' 记录。
function validatePunchImport(
  rows: Record<string, any>[],
  employees: HrEmployee[]
): { valid: HrPunchRecord[]; errors: { line: number; msg: string }[] } {
  const byNo = new Map(employees.map(e => [e.employeeNo, e]));
  const valid: HrPunchRecord[] = [];
  const errors: { line: number; msg: string }[] = [];
  rows.forEach((r, i) => {
    const line = i + 1;
    const no = String(r['工号'] ?? '').trim();
    if (!no) {
      errors.push({ line, msg: '工号不能为空' });
      return;
    }
    const emp = byNo.get(no);
    if (!emp) {
      errors.push({ line, msg: `工号不存在：${no}` });
      return;
    }
    const rawTime = String(r['打卡时间'] ?? '').trim();
    if (!rawTime) {
      errors.push({ line, msg: '打卡时间不能为空' });
      return;
    }
    const time = normalizePunchTime(rawTime);
    if (!time) {
      errors.push({ line, msg: `时间格式错误：${rawTime}（须 YYYY-MM-DD HH:mm 或 HH:mm）` });
      return;
    }
    valid.push({ id: nextId('PR'), userId: emp.id, time, source: 'import', remark: String(r['备注'] ?? '').trim() });
  });
  return { valid, errors };
}

function punchSnapshot(p: HrPunchRecord): string {
  return `${empMap.value.get(p.userId)?.employeeNo ?? ''}/${nameOf(p.userId)} ${p.time}`;
}

// R44：后台态写是异步的，in-flight 期间写入口不得并发进入（排班页先例），finally 复位。
let writing = false;
const fileInput = ref<HTMLInputElement>();
async function onImportFile(ev: Event) {
  const input = ev.target as HTMLInputElement;
  if (writing) {
    // T6 审查 Minor-1：守卫早退也须复位 input，否则重选同一文件不触发 change（与 finally 同口径）。
    input.value = '';
    pushToast('error', '打卡写入进行中');
    return;
  }
  // R31：导入是写入口，独立复核，不信任导入按钮可见性。
  if (!canEdit.value) {
    input.value = '';
    pushToast('error', '无考勤编辑权限');
    return;
  }
  const file = input.files?.[0];
  if (!file) return;
  writing = true;
  try {
    let rows: Record<string, any>[];
    try {
      rows = await parseWorkbook(await file.arrayBuffer());
    } catch {
      // 损坏/非 Excel 文件不能让未处理 rejection 静默吞掉，须明确告知并允许重选同一文件。
      pushToast('error', '文件解析失败，请上传有效的 Excel 文件');
      return;
    }
    const { valid, errors } = validatePunchImport(rows, hdb.employees);
    if (errors.length) {
      const text = errors.map(e => `第${e.line}行：${e.msg}`).join('\n');
      dialog.warning({
        title: `导入校验完成：${valid.length} 通过 / ${errors.length} 失败`,
        // 字符串 content 不保留换行，逐行错误须 pre-line 渲染（R24，roster 导入先例）。
        content: () => h('div', { style: { whiteSpace: 'pre-line' } }, text)
      });
    }
    for (const rec of valid) {
      // eslint-disable-next-line no-await-in-loop -- 导入须逐条串行：保持行序，后台态逐条同步后才写下一条
      const handled = await backendWrite(hdb.punchRecords, 'create', rec);
      // backendWrite 返回 true 表示已走后台路由（含失败拦截），本地不再重复写；后台态留痕由后端事务负责。
      if (!handled) {
        hdb.punchRecords.push(rec);
        logChange({
          entity: 'punchRecord',
          entityId: rec.id,
          entityName: nameOf(rec.userId),
          field: '导入',
          before: '',
          after: punchSnapshot(rec)
        });
        // 重算在导入落库后按人×日去重批量触发（下方），避免同人同日重复重算。
      }
    }
    // T9 触发点接管：导入涉及人×日去重批量重算；await 收敛在 writing 守卫窗口内（R44），
    // 后台态 recalcDaily no-op（日汇总由后端聚合服务产出）。
    const affected = new Set(valid.map(r => `${r.userId}|${r.time.slice(0, 10)}`));
    for (const key of affected) {
      const [uid, day] = key.split('|');
      // eslint-disable-next-line no-await-in-loop -- 重算逐人×日串行，与导入逐条串行同口径
      await recalcDaily(uid, day);
    }
    if (valid.length) {
      // 后台态逐条同步可能部分失败，措辞不得宣称全部成功（R25，roster 导入同口径）。
      pushToast(
        'success',
        demoMode.value ? `成功导入 ${valid.length} 条打卡` : `已提交 ${valid.length} 条（失败见逐条提示）`
      );
    }
  } finally {
    writing = false;
    input.value = '';
  }
}

const formRef = ref<InstanceType<typeof HrForm>>();
const editing = ref<Record<string, any> | null>(null);
const employeeOptions = computed(() =>
  hdb.employees.map(e => ({ label: `${e.name}（${e.employeeNo}）`, value: e.id }))
);
const sections = computed<HrSection[]>(() => [
  {
    title: '补录信息',
    fields: [
      { key: 'userId', label: '员工', type: 'select', required: true, options: employeeOptions.value },
      // time 语义字段以 text 承载（HrForm 无 time 类型且引擎不得修改，班次页同口径），保存时归一化校验。
      { key: 'time', label: '打卡时间(YYYY-MM-DD HH:mm 或 HH:mm)', type: 'text', required: true },
      { key: 'remark', label: '备注', type: 'textarea' }
    ]
  }
]);

// R29：编辑权收回即关闭残留补录弹窗（班次/考勤组页同口径）。
watch(canEdit, v => {
  if (!v) editing.value = null;
});
function openCreate() {
  if (!canEdit.value) {
    pushToast('error', '无考勤编辑权限');
    return;
  }
  editing.value = { userId: null, time: '', remark: '' };
}
async function savePunch() {
  if (writing) {
    pushToast('error', '打卡写入进行中');
    return;
  }
  // R31：写入口独立复核权限，不信任按钮可见性与弹窗残留状态。
  if (!canEdit.value) {
    pushToast('error', '无考勤编辑权限');
    return;
  }
  const model = editing.value;
  // 表单未挂载时 validate 取不到也按拦截处理，杜绝绕过必填直接落库。
  if (!model || !formRef.value?.validate()) return;
  // 员工存在性复核：残留模型/直调路径不得给幽灵员工写打卡。
  const emp = hdb.employees.find(e => e.id === model.userId);
  if (!emp) {
    pushToast('error', '员工不存在');
    return;
  }
  const time = normalizePunchTime(model.time);
  if (!time) {
    pushToast('error', '打卡时间须为 YYYY-MM-DD HH:mm 或 HH:mm 格式（如 09:00 / 2026-11-16 09:00）');
    return;
  }
  const payload: HrPunchRecord = {
    id: nextId('PR'),
    userId: emp.id,
    time,
    source: 'manual',
    remark: String(model.remark ?? '').trim()
  };
  writing = true;
  try {
    if (await backendWrite(hdb.punchRecords, 'create', payload)) {
      editing.value = null;
      return;
    }
    hdb.punchRecords.push(payload);
    logChange({
      entity: 'punchRecord',
      entityId: payload.id,
      entityName: emp.name,
      field: '手工补录',
      before: '',
      after: punchSnapshot(payload)
    });
    // T9 触发点接管：补录落库即重算该人该日（writing 守卫窗口内 await，R44）。
    await recalcDaily(emp.id, time.slice(0, 10));
    pushToast('success', '补录已保存');
    editing.value = null;
  } finally {
    writing = false;
  }
}
async function removePunch(row: HrPunchRecord) {
  if (writing) {
    pushToast('error', '打卡写入进行中');
    return;
  }
  // R31：删除也是写入口，独立复核；确认层由 NPopconfirm 承担，此处只管权限与数据。
  if (!canEdit.value) {
    pushToast('error', '无考勤编辑权限');
    return;
  }
  writing = true;
  try {
    if (await backendWrite(hdb.punchRecords, 'remove', { ids: [row.id] })) return;
    const idx = hdb.punchRecords.findIndex(p => p.id === row.id);
    if (idx < 0) return;
    const [removed] = hdb.punchRecords.splice(idx, 1);
    const snapshot = punchSnapshot(removed);
    logChange({
      entity: 'punchRecord',
      entityId: removed.id,
      entityName: nameOf(removed.userId),
      field: '删除',
      before: snapshot,
      after: ''
    });
    // T9 触发点接管：删除即重算该人该日（缺卡/旷工口径随删除回退，writing 守卫窗口内 await）。
    await recalcDaily(removed.userId, removed.time.slice(0, 10));
    pushToast('success', `已删除打卡 ${snapshot}`, () => {
      // R42：撤销也是写入口——toast 存续期角色切换后点击须复核编辑权（R31 同口径）；
      // 插入点按当前列表状态定位（原 idx 越界则尾插），恢复补「撤销删除」留痕。
      if (!hrCan(HR_PERMS.ATT_EDIT)) return;
      hdb.punchRecords.splice(Math.min(idx, hdb.punchRecords.length), 0, removed);
      logChange({
        entity: 'punchRecord',
        entityId: removed.id,
        entityName: nameOf(removed.userId),
        field: '撤销删除',
        before: '',
        after: snapshot
      });
      // T9 触发点接管：撤销恢复也是写入口，恢复后重算该人该日（演示态函数体同步执行）。
      // T9 审查 Minor-4：回调内不 await，浮空 Promise 显式 .catch 收口（no-void 禁 void，仓内先例）。
      recalcDaily(removed.userId, removed.time.slice(0, 10)).catch(() => {});
    });
  } finally {
    writing = false;
  }
}

defineExpose({ punchRows, filteredRows, dateRange, editing, openCreate, savePunch, removePunch, onImportFile });
</script>

<template>
  <HrPage title="打卡记录">
    <template #toolbar>
      <!--
 单一稳定子节点：NSpace 对每个子节点包同 key 容器，v-if 直挂会在注释占位↔元素切换时
         触发 Duplicate keys 告警；按钮收进固定 div 内自排，外层子节点数恒定。 
-->
      <div key="tools" class="hr-punch__tools">
        <NButton v-if="canEdit" size="small" @click="fileInput?.click()">导入</NButton>
        <NButton v-if="canEdit" size="small" type="primary" @click="openCreate">手工补录</NButton>
        <input ref="fileInput" type="file" accept=".xlsx,.xls" hidden @change="onImportFile" />
      </div>
    </template>
    <HrCrudTable
      ref="tableRef"
      :rows="filteredRows"
      :columns="columns"
      :search-keys="['userName', 'employeeNo', 'time', 'remark']"
    >
      <!-- 20261119-chenweihua：筛选行汇入标题行单行工具条 -->
      <template #toolbar>
        <NDatePicker
          :value="dateRange"
          type="daterange"
          clearable
          size="small"
          class="hr-punch__range"
          @update:value="(v: [number, number] | null) => (dateRange = v)"
        />
        <!-- 引擎分页条在结果 ≤pageSize 时不渲染，小结果集总数须页面自持（R23，roster 同口径）。 -->
        <span class="hr-punch__total">共 {{ visibleRows.length }} 条</span>
      </template>
      <template v-if="canEdit" #actions="{ row }">
        <NPopconfirm positive-text="删除" @positive-click="() => removePunch(row)">
          <template #trigger>
            <NButton text size="small" type="error">删除</NButton>
          </template>
          删除该条打卡记录？删除后可在提示内撤销。
        </NPopconfirm>
      </template>
    </HrCrudTable>
    <NModal
      :show="!!editing"
      preset="card"
      title="手工补录"
      class="hr-punch__modal"
      @update:show="
        (v: boolean) => {
          if (!v) editing = null;
        }
      "
    >
      <template v-if="editing">
        <HrForm ref="formRef" v-model="editing" :sections="sections" />
        <NButton type="primary" block class="hr-punch__save" @click="savePunch">保存</NButton>
      </template>
    </NModal>
  </HrPage>
</template>

<style scoped>
.hr-punch__tools {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
}
.hr-punch__range {
  width: 260px;
}
.hr-punch__total {
  font-size: 12px;
  opacity: 0.7;
}
/* 20261119-chenweihua：弹框经 teleport 挂 body，不带本页 scoped 属性，宽度须 :global 才生效。 */
:global(.hr-punch__modal) {
  width: 640px;
}
.hr-punch__save {
  margin-top: 12px;
}
</style>
