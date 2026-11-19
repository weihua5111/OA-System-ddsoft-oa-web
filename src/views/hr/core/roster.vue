<script setup lang="ts">
// 20261115-chenweihua：员工花名册（FR-CORE-05）。主数据投影 sys_user，筛选/导入导出/敏感脱敏。
// 依赖：demo/store、demo/source、demo/mode、demo/hr-io、core/perms、共享组件。被依赖：/hr/core/roster 路由。
import { computed, h, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useDialog } from 'naive-ui';
import type { DataTableRowKey } from 'naive-ui';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import HrStatusTag from '../components/hr-status-tag.vue';
import HrSensitive from '../components/hr-sensitive.vue';
import { hdb, logChange, pushToast } from '../demo/store';
import { backendWrite } from '../demo/source';
import { demoMode } from '../demo/mode';
import { exportRows, parseWorkbook, validateEmployeeImport } from '../demo/hr-io';
import { HR_PERMS, hrCan } from './perms';

const router = useRouter();
const route = useRoute();
// 20261119-chenweihua：工作台顶栏全局搜索经 query.keyword 预置花名册过滤（深链亦可携带）。
const presetKeyword = computed(() => (typeof route.query.keyword === 'string' ? route.query.keyword : ''));
const dialog = useDialog();
const deptFilter = ref<string | null>(null);
const statusFilter = ref<string | null>(null);
const checkedKeys = ref<DataTableRowKey[]>([]);
const fileInput = ref<HTMLInputElement>();
const tableRef = ref<InstanceType<typeof HrCrudTable>>();

const deptTree = computed(() => {
  const build = (pid: string): any[] =>
    hdb.depts.filter(d => d.parentId === pid).map(d => ({ key: d.id, label: d.name, children: build(d.id) }));
  return build('0');
});
const statusOptions = [
  { label: '试用', value: 'probation' },
  { label: '正式', value: 'regular' },
  { label: '离职', value: 'left' },
  { label: '退休', value: 'retired' }
];
const filtered = computed(() =>
  hdb.employees.filter(
    e =>
      (!deptFilter.value || e.deptId === deptFilter.value) &&
      (!statusFilter.value || e.empStatus === statusFilter.value)
  )
);
// 20261115-chenweihua：计数与导出统一消费引擎 filtered（关键字过滤后），消除双计数矛盾
// 与导出忽略关键字（审查 R23）；引擎未挂载的首帧兜底页面筛选集。
const visibleRows = computed(() => tableRef.value?.filtered ?? filtered.value);
const columns = [
  { key: 'employeeNo', title: '工号', width: 100 },
  { key: 'name', title: '姓名', width: 90 },
  { key: 'deptId', title: '部门', width: 120, render: (r: any) => hdb.depts.find(d => d.id === r.deptId)?.name ?? '' },
  { key: 'postId', title: '岗位', width: 120, render: (r: any) => hdb.posts.find(p => p.id === r.postId)?.name ?? '' },
  { key: 'empStatus', title: '状态', width: 80, render: (r: any) => h(HrStatusTag, { status: r.empStatus }) },
  { key: 'entryDate', title: '入职日期', width: 110 },
  {
    key: 'phone',
    title: '手机号',
    width: 150,
    render: (r: any) =>
      h(HrSensitive, {
        value: r.phone,
        kind: 'phone',
        canView: hrCan(HR_PERMS.PROFILE_EDIT),
        onView: () => logView(r, 'phone')
      })
  }
];
function logView(r: any, field: string) {
  logChange({
    entity: 'employee',
    entityId: r.id,
    entityName: r.name,
    field: `${field}(明文查看)`,
    before: '',
    after: ''
  });
}
function openProfile(row: any) {
  router.push(`/hr/core/profile/${row.id}`);
}

async function onExport() {
  // 20261115-chenweihua：R49（R31 同口径）——导出也是受控入口，按钮 v-if 不构成授权，
  // 授权收回后残留调用路径一律拒绝。
  if (!hrCan(HR_PERMS.ROSTER_EXPORT)) {
    pushToast('error', '无花名册导出权限');
    return;
  }
  // 20261115-chenweihua：手机号属敏感列，导出剔除（hr-io 约束：脱敏由调用方负责），部门/岗位导出名称而非 ID。
  const cols = columns.filter(c => c.key !== 'phone').map(c => ({ key: c.key, title: c.title }));
  const rows = visibleRows.value.map(e => ({
    ...e,
    deptId: hdb.depts.find(d => d.id === e.deptId)?.name,
    postId: hdb.posts.find(p => p.id === e.postId)?.name
  }));
  await exportRows(rows, cols, '员工花名册');
  pushToast('success', `已导出 ${rows.length} 条`);
}
async function onImportFile(ev: Event) {
  // R49（R31 同口径）：导入建档是写入口，独立复核，不信任导入按钮可见性。
  if (!hrCan(HR_PERMS.ROSTER_IMPORT)) {
    pushToast('error', '无花名册导入权限');
    return;
  }
  const input = ev.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  let rows: Record<string, any>[];
  try {
    rows = await parseWorkbook(await file.arrayBuffer());
  } catch {
    // 20261115-chenweihua：损坏/非 Excel 文件不能让未处理 rejection 静默吞掉，须明确告知并允许重选同一文件。
    pushToast('error', '文件解析失败，请上传有效的 Excel 文件');
    input.value = '';
    return;
  }
  const { valid, errors } = validateEmployeeImport(rows, hdb.employees);
  if (errors.length) {
    const text = errors.map(e => `第${e.line}行：${e.msg}`).join('\n');
    dialog.warning({
      title: `导入校验完成：${valid.length} 通过 / ${errors.length} 失败`,
      // 20261115-chenweihua：字符串 content 不保留换行，逐行错误须 pre-line 渲染（审查 R24）。
      content: () => h('div', { style: { whiteSpace: 'pre-line' } }, text)
    });
  }
  for (const e of valid) {
    // eslint-disable-next-line no-await-in-loop -- 导入须逐条串行：保持行序，后台态逐条同步后才写下一条
    const handled = await backendWrite(hdb.employees, 'create', e);
    // 20261115-chenweihua：backendWrite 返回 true 表示已走后台路由（含失败拦截），本地不再重复写。
    if (!handled) {
      hdb.employees.push(e);
      // R49（FR-CORE-08）：导入建档逐人留痕，台账可追溯名单来源；后台态留痕由后端事务负责。
      logChange({
        entity: 'employee',
        entityId: e.id,
        entityName: e.name,
        field: '导入建档',
        before: '',
        after: `${e.employeeNo}/${e.name}`
      });
    }
  }
  if (valid.length) {
    // 20261115-chenweihua：后台态逐条同步可能部分失败，措辞不得宣称全部成功（审查 R24）。
    pushToast(
      'success',
      demoMode.value ? `成功导入 ${valid.length} 人` : `已提交 ${valid.length} 条（失败见逐条提示）`
    );
  }
  input.value = '';
}
async function onBatchDelete() {
  // R49（R31 同口径）：批量删除是写入口，独立复核，不信任按钮可见性。
  if (!hrCan(HR_PERMS.PROFILE_EDIT)) {
    pushToast('error', '无档案编辑权限');
    return;
  }
  if (!checkedKeys.value.length) return;
  dialog.warning({
    title: '确认删除',
    content: `将删除 ${checkedKeys.value.length} 名员工档案（逻辑删除），是否继续？`,
    positiveText: '删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      // R49（R42 同口径）：确认弹窗存续期角色可能切换，真正写入前再复核一次。
      if (!hrCan(HR_PERMS.PROFILE_EDIT)) {
        pushToast('error', '无档案编辑权限');
        return;
      }
      if (await backendWrite(hdb.employees, 'remove', { ids: checkedKeys.value })) return;
      const removed = hdb.employees.filter(e => checkedKeys.value.includes(e.id));
      hdb.employees = hdb.employees.filter(e => !checkedKeys.value.includes(e.id));
      // R49（FR-CORE-08）：批量删除逐人留痕前后值，撤销恢复同样补痕。
      removed.forEach(e => {
        logChange({
          entity: 'employee',
          entityId: e.id,
          entityName: e.name,
          field: '删除',
          before: `${e.employeeNo}/${e.name}`,
          after: ''
        });
      });
      pushToast('success', `已删除 ${removed.length} 人`, () => {
        // R49（R42 同口径）：撤销也是写入口，toast 存续期角色切换后点击须复核编辑权。
        if (!hrCan(HR_PERMS.PROFILE_EDIT)) return;
        hdb.employees.push(...removed);
        removed.forEach(e => {
          logChange({
            entity: 'employee',
            entityId: e.id,
            entityName: e.name,
            field: '撤销删除',
            before: '',
            after: `${e.employeeNo}/${e.name}`
          });
        });
      });
      checkedKeys.value = [];
    }
  });
}
// 20261115-chenweihua：R49——phone 纳入关键字搜索会让无 PROFILE_EDIT 者以掩码列做精确命中
// 探针（oracle）反推完整手机号，按授权动态决定是否纳入搜索键。
const searchKeys = computed(() =>
  hrCan(HR_PERMS.PROFILE_EDIT) ? ['name', 'employeeNo', 'phone'] : ['name', 'employeeNo']
);
defineExpose({ statusFilter, openProfile, onExport, onImportFile, onBatchDelete, checkedKeys });
</script>

<template>
  <HrPage title="员工花名册">
    <template #toolbar>
      <NButton v-if="hrCan(HR_PERMS.ROSTER_IMPORT)" size="small" @click="fileInput?.click()">导入</NButton>
      <NButton v-if="hrCan(HR_PERMS.ROSTER_EXPORT)" size="small" @click="onExport">导出</NButton>
      <NButton
        v-if="hrCan(HR_PERMS.PROFILE_EDIT)"
        size="small"
        type="error"
        :disabled="!checkedKeys.length"
        @click="onBatchDelete"
      >
        批量删除
      </NButton>
      <input ref="fileInput" type="file" accept=".xlsx,.xls" hidden @change="onImportFile" />
    </template>
    <HrCrudTable
      ref="tableRef"
      :rows="filtered"
      :columns="columns"
      :search-keys="searchKeys"
      :preset-keyword="presetKeyword"
      @row-click="openProfile"
      @update:checked="k => (checkedKeys = k)"
    >
      <!-- 20261119-chenweihua：筛选行汇入标题行单行工具条（引擎 Teleport，筛选→搜索阅读序） -->
      <template #toolbar>
        <NTreeSelect
          :value="deptFilter"
          :options="deptTree"
          placeholder="部门"
          clearable
          size="small"
          class="roster__dept"
          @update:value="(v: string | null) => (deptFilter = v)"
        />
        <NSelect
          :value="statusFilter"
          :options="statusOptions"
          placeholder="员工状态"
          clearable
          size="small"
          class="roster__status"
          @update:value="(v: string | null) => (statusFilter = v)"
        />
        <!--
          20261115-chenweihua：引擎分页条在结果 ≤pageSize 时不渲染，小结果集总数须页面自持；
          口径统一取引擎 filtered（含关键字过滤），与分页条/导出同源（审查 R23）。
        -->
        <span class="roster__total">共 {{ visibleRows.length }} 条</span>
      </template>
    </HrCrudTable>
  </HrPage>
</template>

<style scoped>
.roster__dept {
  width: 200px;
}
.roster__status {
  width: 140px;
}
.roster__total {
  font-size: 12px;
  opacity: 0.7;
}
</style>
