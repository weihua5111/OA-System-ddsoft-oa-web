<script setup lang="ts">
// 20261115-chenweihua：组织图+编制管理（FR-CORE-01/03/04）。部门真源 sys_dept 投影，超编红色预警。
// 依赖：demo/store、demo/source、demo/logic、core/perms、共享组件。被依赖：/hr/core/org 路由。
// NTag 仅供脚本 render 使用故手动 import；模板 N* 走构建期按需导入不手动 import（R6）。
import { computed, h, ref, watch } from 'vue';
import { NTag } from 'naive-ui';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import { hdb, logChange, pushToast } from '../demo/store';
import { backendWrite } from '../demo/source';
import { headcountUsage } from '../demo/logic';
import { HR_PERMS, hrCan } from './perms';

const editing = ref<{ id: string; count: number | null; reason: string } | null>(null);
// 20261115-chenweihua：R49（R29/R31 同口径）——编制调整权独立成响应式量，
// 供写入口复核与授权收回兜底关闭弹窗共用。
const canEdit = computed(() => hrCan(HR_PERMS.HEADCOUNT_EDIT));
// R29：调整权收回即关闭残留调整弹窗（与证照/合同编辑弹窗兜底同口径）。
watch(canEdit, v => {
  if (!v) editing.value = null;
});

const treeData = computed(() => {
  const build = (pid: string): any[] =>
    hdb.depts
      .filter(d => d.parentId === pid)
      .map(d => {
        const onboard = hdb.employees.filter(
          e => e.deptId === d.id && (e.empStatus === 'regular' || e.empStatus === 'probation')
        ).length;
        return { key: d.id, label: `${d.name}（${onboard}人 · 负责人 ${d.leader}）`, children: build(d.id) };
      });
  return build('0');
});

const headcountRows = computed(() =>
  hdb.headcounts.map(hc => {
    const u = headcountUsage(hdb.headcounts, hdb.employees, { deptId: hc.deptId, postId: hc.postId });
    return {
      ...hc,
      deptName: hdb.depts.find(d => d.id === hc.deptId)?.name ?? '',
      postName: hdb.posts.find(p => p.id === hc.postId)?.name ?? '',
      onboard: u.onboard,
      gap: hc.count - u.onboard,
      // 20261115-chenweihua：0=零编制（审查 R26 裁决）：台账 count 是显式核定值，有人在编即超编，
      // 不沿用招聘侧 headcountCheck「count<=0 未设编不限」的豁免口径，后端落地统一按零编制预警。
      over: u.onboard > hc.count
    };
  })
);
// 20261115-chenweihua：缺口标签的色与文案拆成两个函数，避免嵌套三元（lint no-nested-ternary）。
function gapTagType(r: any): 'error' | 'warning' | 'success' {
  if (r.over) return 'error';
  return r.gap > 0 ? 'warning' : 'success';
}
function gapText(r: any): string {
  if (r.over) return `超编 ${-r.gap}`;
  return r.gap > 0 ? `缺编 ${r.gap}` : '满编';
}
const columns = [
  { key: 'deptName', title: '部门' },
  { key: 'postName', title: '岗位' },
  { key: 'year', title: '年度', width: 80 },
  { key: 'count', title: '编制', width: 80 },
  { key: 'onboard', title: '在编', width: 80 },
  {
    key: 'gap',
    title: '缺口',
    width: 120,
    render: (r: any) => h(NTag, { type: gapTagType(r), size: 'small', bordered: false }, () => gapText(r))
  }
];
function openEdit(row: any) {
  editing.value = { id: row.id, count: row.count, reason: '' };
}
// 20261115-chenweihua：NInputNumber 清空给 null，原样保留交给保存校验拦截，不静默转 0。
function setCount(v: number | null) {
  if (editing.value) editing.value.count = v;
}
function setReason(v: string) {
  if (editing.value) editing.value.reason = v;
}
async function saveHeadcount(id: string, count: number | null, reason: string) {
  // R49（R31 同口径）：写入口独立复核，不信任「调整」按钮可见性与弹窗残留状态。
  if (!canEdit.value) {
    pushToast('error', '无编制调整权限');
    return;
  }
  if (count === null || count < 0 || !Number.isInteger(count)) {
    pushToast('error', '编制必须为非负整数');
    return;
  }
  // 20261115-chenweihua：纯空白理由视同未填，拦在后台写与留痕之前；落库与留痕统一用 trim 后文本，
  // 避免「空格理由」绕过必填或台账里留下不可读理由。
  const trimmedReason = reason.trim();
  if (!trimmedReason) {
    pushToast('error', '调整理由必填');
    return;
  }
  const hc = hdb.headcounts.find(x => x.id === id);
  if (!hc) return;
  const before = String(hc.count);
  // 20261115-chenweihua：后台路由命中（含失败拦截）即收口弹窗，避免同步后表单仍挂着旧值。
  if (await backendWrite(hdb.headcounts, 'update', { ...hc, count, reason: trimmedReason })) {
    editing.value = null;
    return;
  }
  hc.count = count;
  hc.reason = trimmedReason;
  logChange({
    entity: 'headcount',
    entityId: id,
    entityName: `${hc.deptId}/${hc.postId}`,
    field: 'count',
    before,
    after: String(count),
    sourceDoc: trimmedReason
  });
  pushToast('success', '编制已调整');
  editing.value = null;
}
// 20261115-chenweihua：保存按钮经此包装读 editing，模板里不做非空断言，空模型直接忽略点击。
function saveEditing() {
  const e = editing.value;
  if (!e) return;
  saveHeadcount(e.id, e.count, e.reason);
}
defineExpose({ headcountRows, saveHeadcount });
</script>

<template>
  <HrPage title="组织与编制">
    <div class="org__layout">
      <div class="org__tree">
        <h3>组织架构</h3>
        <NTree :data="treeData" block-line default-expand-all />
      </div>
      <div class="org__hc">
        <h3>编制台账</h3>
        <HrCrudTable :rows="headcountRows" :columns="columns" :search-keys="['deptName', 'postName']">
          <template #actions="{ row }">
            <NButton v-if="canEdit" text size="small" type="primary" @click="openEdit(row)">
              调整
            </NButton>
          </template>
        </HrCrudTable>
      </div>
    </div>
    <NModal
      :show="!!editing"
      preset="card"
      title="调整编制"
      style="width: 420px"
      @update:show="
        (v: boolean) => {
          if (!v) editing = null;
        }
      "
    >
      <template v-if="editing">
        <NInputNumber :value="editing.count" :min="0" :precision="0" style="width: 100%" @update:value="setCount" />
        <NInput
          :value="editing.reason"
          placeholder="调整理由（必填）"
          style="margin-top: 10px"
          @update:value="setReason"
        />
        <NButton type="primary" block style="margin-top: 12px" :disabled="!editing.reason.trim()" @click="saveEditing">
          保存
        </NButton>
      </template>
    </NModal>
  </HrPage>
</template>

<style scoped>
.org__layout {
  display: flex;
  flex-direction: row;
  gap: 16px;
  align-items: flex-start;
}
.org__tree {
  width: 320px;
  flex-shrink: 0;
}
.org__hc {
  flex: 1;
  min-width: 0;
}
h3 {
  font-size: 14px;
  margin: 0 0 10px;
}
</style>
