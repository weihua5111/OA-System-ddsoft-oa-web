<script setup lang="ts">
// 20261115-chenweihua：岗位职级（FR-CORE-02）。职级 CRUD 走 hdb.levels；岗位是 sys_post 投影只读。
// 依赖：demo/store、demo/source、core/perms、共享组件。被依赖：/hr/core/job-level 路由。
// 删除职级前查岗位/员工引用：真源侧外键不在前端，放行会留下悬空 levelId（岗位列表职级名变空白）。
import { computed, ref } from 'vue';
import { useDialog } from 'naive-ui';
import type { HrJobLevel } from '@/types/api/hr/core';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import HrForm from '../components/hr-form.vue';
import { hdb, logChange, nextId, pushToast } from '../demo/store';
import { backendWrite } from '../demo/source';
import { HR_PERMS, hrCan } from './perms';

const dialog = useDialog();
const formRef = ref<InstanceType<typeof HrForm>>();
const editingId = ref<string | null>(null);
const editing = ref<Record<string, any> | null>(null);

const sequenceOptions = [
  { label: '管理', value: '管理' },
  { label: '专业', value: '专业' },
  { label: '技术', value: '技术' },
  { label: '操作', value: '操作' }
];
const sections = [
  {
    title: '职级',
    fields: [
      { key: 'code', label: '职级编码', type: 'text' as const, required: true },
      { key: 'name', label: '职级名称', type: 'text' as const, required: true },
      { key: 'sequence', label: '序列', type: 'select' as const, options: sequenceOptions },
      { key: 'salaryMin', label: '带宽下限', type: 'number' as const },
      { key: 'salaryMax', label: '带宽上限', type: 'number' as const }
    ]
  }
];

const levelColumns = [
  { key: 'code', title: '职级编码', width: 100 },
  { key: 'name', title: '职级名称', width: 140 },
  { key: 'sequence', title: '序列', width: 80 },
  { key: 'salaryMin', title: '带宽下限', width: 100 },
  { key: 'salaryMax', title: '带宽上限', width: 100 }
];
const postRows = computed(() =>
  hdb.posts.map(p => ({
    ...p,
    levelName: hdb.levels.find(l => l.id === p.levelId)?.name ?? '',
    certText: p.requiredCertTypes.join('、') || '无'
  }))
);
const postColumns = [
  { key: 'code', title: '岗位编码', width: 110 },
  { key: 'name', title: '岗位名称', width: 140 },
  { key: 'levelName', title: '职级', width: 120 },
  { key: 'certText', title: '必需证照' }
];

function openCreate() {
  editingId.value = null;
  editing.value = { code: '', name: '', sequence: null, salaryMin: null, salaryMax: null };
}
function openEdit(row: any) {
  editingId.value = row.id;
  editing.value = { ...row };
}
function levelSnapshot(l: Record<string, any>): string {
  return `${l.code}/${l.name}/${l.sequence ?? ''}/${l.salaryMin ?? ''}-${l.salaryMax ?? ''}`;
}
async function saveLevel() {
  // R49（R31 同口径）：写入口独立复核 ORG_EDIT，不信任按钮可见性与弹窗残留状态。
  if (!hrCan(HR_PERMS.ORG_EDIT)) {
    pushToast('error', '无组织编辑权限');
    return;
  }
  const model = editing.value;
  // 20261115-chenweihua：表单未挂载时 validate 取不到也按拦截处理，杜绝绕过必填直接落库。
  if (!model || !formRef.value?.validate()) return;
  const code = String(model.code).trim();
  if (hdb.levels.some(l => l.code === code && l.id !== editingId.value)) {
    pushToast('error', `职级编码 ${code} 已存在`);
    return;
  }
  if (model.salaryMin !== null && model.salaryMax !== null && model.salaryMin > model.salaryMax) {
    pushToast('error', '带宽下限不能大于上限');
    return;
  }
  // 20261115-chenweihua：R49——payload 显式收敛为 HrJobLevel：模型键（sequence/salaryMin/salaryMax）
  // 由 openCreate/openEdit 保证齐全，类型上不再依赖索引签名隐式放行。
  const payload = { ...model, code, name: String(model.name).trim(), id: editingId.value ?? nextId('L') } as HrJobLevel;
  if (editingId.value) {
    const old = hdb.levels.find(l => l.id === editingId.value);
    if (!old) return;
    const before = levelSnapshot(old);
    if (await backendWrite(hdb.levels, 'update', payload)) {
      editing.value = null;
      return;
    }
    Object.assign(old, payload);
    logChange({
      entity: 'jobLevel',
      entityId: old.id,
      entityName: old.name,
      field: '职级信息',
      before,
      after: levelSnapshot(old)
    });
    pushToast('success', '职级已更新');
  } else {
    if (await backendWrite(hdb.levels, 'create', payload)) {
      editing.value = null;
      return;
    }
    hdb.levels.push(payload);
    logChange({
      entity: 'jobLevel',
      entityId: payload.id,
      entityName: payload.name,
      field: '新增',
      before: '',
      after: levelSnapshot(payload)
    });
    pushToast('success', '职级已新增');
  }
  editing.value = null;
}
function removeLevel(row: any) {
  // R49（R31 同口径）：删除也是写入口，独立复核 ORG_EDIT。
  if (!hrCan(HR_PERMS.ORG_EDIT)) {
    pushToast('error', '无组织编辑权限');
    return;
  }
  if (hdb.posts.some(p => p.levelId === row.id) || hdb.employees.some(e => e.levelId === row.id)) {
    pushToast('error', '该职级已被岗位或员工引用，不能删除');
    return;
  }
  dialog.warning({
    title: '确认删除',
    content: `将删除职级「${row.name}」，是否继续？`,
    positiveText: '删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      // R49（R42 同口径）：确认弹窗存续期角色可能切换，真正写入前再复核一次。
      if (!hrCan(HR_PERMS.ORG_EDIT)) {
        pushToast('error', '无组织编辑权限');
        return;
      }
      if (await backendWrite(hdb.levels, 'remove', { ids: [row.id] })) return;
      const idx = hdb.levels.findIndex(l => l.id === row.id);
      if (idx < 0) return;
      const [removed] = hdb.levels.splice(idx, 1);
      logChange({
        entity: 'jobLevel',
        entityId: removed.id,
        entityName: removed.name,
        field: '删除',
        before: levelSnapshot(removed),
        after: ''
      });
      pushToast('success', `已删除职级 ${removed.name}`, () => {
        // 20261115-chenweihua：R42——撤销也是写入口：toast 存续期角色切换后点击须复核 ORG_EDIT
        // （与本页删除按钮同口径）；插入点按当前列表状态定位（原 idx 越界则尾插），恢复补「撤销删除」留痕。
        if (!hrCan(HR_PERMS.ORG_EDIT)) return;
        hdb.levels.splice(Math.min(idx, hdb.levels.length), 0, removed);
        logChange({
          entity: 'jobLevel',
          entityId: removed.id,
          entityName: removed.name,
          field: '撤销删除',
          before: '',
          after: removed.name
        });
      });
    }
  });
}
defineExpose({ postRows, openCreate, openEdit, saveLevel, removeLevel, editing });
</script>

<template>
  <HrPage title="岗位职级">
    <div class="job-level__section">
      <!-- 20261119-chenweihua：分节标题/新增按钮汇入标题行单行工具条，两表搜索框以占位符区分 -->
      <HrCrudTable
        :rows="hdb.levels"
        :columns="levelColumns"
        :search-keys="['code', 'name', 'sequence']"
        search-placeholder="搜索职级"
      >
        <template #toolbar>
          <h3>职级体系</h3>
          <NButton v-if="hrCan(HR_PERMS.ORG_EDIT)" size="small" type="primary" @click="openCreate">新增职级</NButton>
        </template>
        <template v-if="hrCan(HR_PERMS.ORG_EDIT)" #actions="{ row }">
          <NButton text size="small" type="primary" @click="openEdit(row)">编辑</NButton>
          <NButton text size="small" type="error" @click="removeLevel(row)">删除</NButton>
        </template>
      </HrCrudTable>
    </div>
    <div class="job-level__section">
      <HrCrudTable
        :rows="postRows"
        :columns="postColumns"
        :search-keys="['code', 'name', 'levelName', 'certText']"
        search-placeholder="搜索岗位"
      >
        <template #toolbar>
          <h3>岗位列表（sys_post 投影 · 只读）</h3>
        </template>
      </HrCrudTable>
    </div>
    <NModal
      :show="!!editing"
      preset="card"
      :title="editingId ? '编辑职级' : '新增职级'"
      style="width: 560px"
      @update:show="
        (v: boolean) => {
          if (!v) editing = null;
        }
      "
    >
      <template v-if="editing">
        <HrForm ref="formRef" v-model="editing" :sections="sections" />
        <NButton type="primary" block style="margin-top: 12px" @click="saveLevel">保存</NButton>
      </template>
    </NModal>
  </HrPage>
</template>

<style scoped>
.job-level__section {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.job-level__section + .job-level__section {
  margin-top: 16px;
}
h3 {
  font-size: 14px;
  margin: 0;
}
</style>
