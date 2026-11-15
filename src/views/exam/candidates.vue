<script setup lang="ts">
// 20261115-chenweihua：考生管理（考生库 CRUD + 导入导出 + 批量删除 + 禁用）。
// 依赖：demo/store、demo/io、ExPage/ExBadge。
import { computed, h, ref } from 'vue';
import { type DataTableColumns, NButton, NDataTable } from 'naive-ui';
import type { Candidate } from '@/types/api/exam';
import { db } from './demo/store';
import { exportCandidates, importCandidates, removeCandidates, saveCandidate } from './demo/io';
import { C } from './demo/theme';
import ExPage from './components/ExPage.vue';
import ExBadge from './components/ExBadge.vue';

const keyword = ref('');
const deptFilter = ref<string | null>(null);
const checkedIds = ref<string[]>([]);
const page = ref(1);
const pageSize = 12;

const deptOptions = computed(() => [...new Set(db.candidates.map(c => c.dept))].map(d => ({ label: d, value: d })));
const filtered = computed(() =>
  db.candidates.filter(c => {
    if (deptFilter.value && c.dept !== deptFilter.value) return false;
    if (keyword.value && !c.name.includes(keyword.value) && !c.empNo.includes(keyword.value)) return false;
    return true;
  })
);
const paged = computed(() => filtered.value.slice((page.value - 1) * pageSize, page.value * pageSize));
const examCount = (id: string) => db.examCandidates.filter(ec => ec.candidateId === id).length;

const columns: DataTableColumns<Candidate> = [
  { type: 'selection' },
  { title: '姓名', key: 'name', width: 100, render: row => h('strong', row.name) },
  { title: '工号', key: 'empNo', width: 100 },
  { title: '部门', key: 'dept', width: 110 },
  { title: '邮箱', key: 'email', minWidth: 180, ellipsis: { tooltip: true } },
  { title: '标签', key: 'tags', width: 120, render: row => row.tags.join('、') || '—' },
  { title: '参考次数', key: 'exams', width: 90, render: row => examCount(row.id) },
  {
    title: '状态',
    key: 'status',
    width: 80,
    render: row =>
      h(ExBadge, { text: row.status === 'active' ? '正常' : '禁用', color: row.status === 'active' ? C.green : C.gray })
  },
  {
    title: '操作',
    key: 'actions',
    width: 140,
    render: row =>
      h('div', { class: 'row-actions' }, [
        h(NButton, { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openEdit(row) }, () => '编辑'),
        h(NButton, { size: 'tiny', quaternary: true, onClick: () => toggleStatus(row) }, () =>
          row.status === 'active' ? '禁用' : '启用'
        )
      ])
  }
];

const modalVisible = ref(false);
const form = ref<Candidate>(blank());
function blank(): Candidate {
  return { id: '', name: '', empNo: '', dept: '', email: '', tags: [], status: 'active' };
}
function openCreate(): void {
  form.value = blank();
  modalVisible.value = true;
}
function openEdit(row: Candidate): void {
  form.value = JSON.parse(JSON.stringify(row));
  modalVisible.value = true;
}
async function onSave(): Promise<void> {
  if (!form.value) return;
  if (!form.value.name.trim() || !form.value.empNo.trim()) return;
  await saveCandidate(form.value);
  modalVisible.value = false;
}
async function toggleStatus(row: Candidate): Promise<void> {
  await saveCandidate({ ...row, status: row.status === 'active' ? 'disabled' : 'active' });
}
async function batchRemove(): Promise<void> {
  await removeCandidates(checkedIds.value);
  checkedIds.value = [];
}

const fileInput = ref<HTMLInputElement | null>(null);
async function onFile(e: Event): Promise<void> {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (file) await importCandidates(file);
  (e.target as HTMLInputElement).value = '';
}
const tagsText = computed({
  get: () => form.value?.tags.join(',') ?? '',
  set: (v: string) => {
    if (form.value)
      form.value.tags = v
        .split(/[,，]/)
        .map(s => s.trim())
        .filter(Boolean);
  }
});
</script>

<template>
  <ExPage
    title="考生管理"
    :desc="`共 ${db.candidates.length} 名 · 正常 ${db.candidates.filter(c => c.status === 'active').length}`"
  >
    <template #actions>
      <input ref="fileInput" type="file" accept=".xlsx,.csv" hidden @change="onFile" />
      <NButton size="small" @click="fileInput?.click()">导入</NButton>
      <NButton size="small" @click="exportCandidates(filtered)">导出</NButton>
      <NButton size="small" type="primary" @click="openCreate">新建考生</NButton>
    </template>

    <div class="c-toolbar">
      <NInput
        :value="keyword"
        size="small"
        placeholder="搜索姓名 / 工号"
        clearable
        class="tb-search"
        @update:value="(v: any) => (keyword = v)"
      />
      <NSelect
        :value="deptFilter"
        size="small"
        :options="deptOptions"
        placeholder="部门"
        clearable
        class="tb-select"
        @update:value="(v: any) => (deptFilter = v)"
      />
      <div v-if="checkedIds.length" class="tb-batch">
        <span>已选 {{ checkedIds.length }}</span>
        <NButton size="tiny" type="error" @click="batchRemove">删除</NButton>
      </div>
    </div>
    <NDataTable
      :columns="columns"
      :data="paged"
      :row-key="(r: Candidate) => r.id"
      :checked-row-keys="checkedIds"
      size="small"
      :bordered="false"
      :max-height="560"
      :pagination="{ page, pageSize, itemCount: filtered.length, onUpdatePage: (p: number) => (page = p) }"
      @update:checked-row-keys="(keys: string[]) => void (checkedIds = keys)"
    />

    <NModal
      :show="modalVisible"
      preset="card"
      :title="form?.id ? '编辑考生' : '新建考生'"
      class="c-modal"
      @update:show="(v: boolean) => (modalVisible = v)"
    >
      <NForm v-if="form" label-placement="left" label-width="70" size="small">
        <NFormItem label="姓名" required>
          <NInput :value="form.name" @update:value="(v: any) => (form.name = v)" />
        </NFormItem>
        <NFormItem label="工号" required>
          <NInput :value="form.empNo" @update:value="(v: any) => (form.empNo = v)" />
        </NFormItem>
        <NFormItem label="部门"><NInput :value="form.dept" @update:value="(v: any) => (form.dept = v)" /></NFormItem>
        <NFormItem label="邮箱"><NInput :value="form.email" @update:value="(v: any) => (form.email = v)" /></NFormItem>
        <NFormItem label="标签">
          <NInput
            :value="tagsText"
            placeholder="逗号分隔，如：新员工,班组长"
            @update:value="(v: any) => (tagsText = v)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <div class="modal-foot">
          <NButton size="small" @click="modalVisible = false">取消</NButton>
          <NButton size="small" type="primary" @click="onSave">保存</NButton>
        </div>
      </template>
    </NModal>
  </ExPage>
</template>

<style scoped>
.c-toolbar {
  display: flex;
  gap: 8px;
  align-items: center;
}
.tb-search {
  width: 240px;
}
.tb-select {
  width: 140px;
}
.tb-batch {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-left: auto;
  font-size: 12px;
  color: var(--ex-text-2);
}
.row-actions {
  display: flex;
  gap: 2px;
}
.c-modal {
  width: 440px;
}
.modal-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
