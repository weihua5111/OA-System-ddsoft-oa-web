<script setup lang="ts">
// 20261127-chenweihua：预算行表——科目/名称/计划/承诺/备注 CRUD；
// 新增行即时滚动定位+高亮（指引硬规则 9），行底放「添加行」按钮。
import { computed, h, nextTick, onBeforeUnmount, ref } from 'vue';
import type { HTMLAttributes } from 'vue';
import { NButton, NPopconfirm, NSpace, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { AddOutline, RefreshOutline } from '@vicons/ionicons5';
import { pmBudgetApi } from '@/service/api/pm';
import { requestErrorText } from '@/utils/info';
import type { PmBudgetItem } from '@/types/api/pm';
import { pmSettle } from '../../../components/pm-data';
import BudgetItemModal from './BudgetItemModal.vue';
import { fmtMoney, subjectName } from './budgetShared';

const props = defineProps<{ projectId: string }>();
const emit = defineEmits<{ (e: 'changed'): void }>();

const message = useMessage();
const loading = ref(false);
const loadFailed = ref(false);
const rows = ref<PmBudgetItem[]>([]);
const modalShow = ref(false);
const editing = ref<PmBudgetItem | null>(null);
const highlightId = ref('');
const wrapRef = ref<HTMLDivElement | null>(null);
let flashTimer: ReturnType<typeof setTimeout> | null = null;

const sumPlanned = computed(() => rows.value.reduce((s, r) => s + Number(r.plannedAmount ?? 0), 0));
const sumCommitted = computed(() => rows.value.reduce((s, r) => s + Number(r.committedAmount ?? 0), 0));

async function load() {
  loading.value = true;
  loadFailed.value = false;
  const res = await pmSettle(() => pmBudgetApi.items(props.projectId));
  loading.value = false;
  if (!res.ok) {
    loadFailed.value = true;
    return;
  }
  rows.value = res.data ?? [];
}

function openCreate() {
  editing.value = null;
  modalShow.value = true;
}

function openEdit(row: PmBudgetItem) {
  editing.value = row;
  modalShow.value = true;
}

/** 新增/保存后：刷新 → 定位滚动 → 高亮 2s */
async function onSaved(id?: string) {
  emit('changed');
  await load();
  if (!id) return;
  highlightId.value = id;
  await nextTick();
  wrapRef.value?.querySelector(`[data-row-key="${id}"]`)?.scrollIntoView({ behavior: 'auto', block: 'nearest' });
  if (flashTimer) clearTimeout(flashTimer);
  flashTimer = setTimeout(() => {
    highlightId.value = '';
  }, 2000);
}

async function doRemove(row: PmBudgetItem) {
  const res = await pmSettle(() => pmBudgetApi.removeItem(String(row.id)));
  if (!res.ok) {
    message.error(requestErrorText(res.error, '预算行删除失败'));
    return;
  }
  message.success('预算行已删除');
  emit('changed');
  await load();
}

// 渲染函数里 N 组件必须显式 import（unplugin 只解析模板）
const columns: DataTableColumns<PmBudgetItem> = [
  { title: '科目', key: 'subject', width: 90, render: row => subjectName(row.subject) },
  { title: '名称', key: 'name', minWidth: 180, ellipsis: { tooltip: true }, render: row => row.name || '—' },
  {
    title: '计划金额',
    key: 'plannedAmount',
    width: 140,
    align: 'right',
    render: row => h('span', { style: 'font-weight: 500' }, fmtMoney(row.plannedAmount))
  },
  {
    title: '承诺金额',
    key: 'committedAmount',
    width: 140,
    align: 'right',
    render: row => fmtMoney(row.committedAmount)
  },
  { title: '备注', key: 'remark', minWidth: 140, ellipsis: { tooltip: true }, render: row => row.remark || '—' },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    render: row =>
      h(NSpace, { size: 4, wrap: false }, () => [
        h(NButton, { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openEdit(row) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => doRemove(row) },
          {
            trigger: () => h(NButton, { size: 'tiny', quaternary: true, type: 'error' }, () => '删除'),
            default: () => '删除后 BAC 将随之变化，确认删除该预算行？'
          }
        )
      ])
  }
];

function rowClassName(row: PmBudgetItem): string {
  return String(row.id) === highlightId.value ? 'row-flash' : '';
}

defineExpose({ openCreate });
onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer);
});
load();
</script>

<template>
  <div ref="wrapRef" class="pv-panel budget-items">
    <div class="block-head">
      <h3 class="block-title">预算行</h3>
      <span class="block-extra">计划合计 {{ fmtMoney(sumPlanned) }} · 承诺合计 {{ fmtMoney(sumCommitted) }}</span>
      <NButton size="small" quaternary :loading="loading" @click="load">
        <template #icon>
          <NIcon><RefreshOutline /></NIcon>
        </template>
        刷新
      </NButton>
    </div>

    <NSpin :show="loading">
      <div class="table-body">
        <NResult v-if="loadFailed" status="error" title="预算行加载失败" description="网络或服务异常，请重试">
          <template #footer>
            <NButton @click="load">重试</NButton>
          </template>
        </NResult>
        <NEmpty
          v-else-if="!loading && rows.length === 0"
          description="暂无预算行，BAC 为 0；先建预算行才能启用挣值分析"
        >
          <template #extra>
            <NButton size="small" type="primary" @click="openCreate">建预算行</NButton>
          </template>
        </NEmpty>
        <NDataTable
          v-else
          :columns="columns"
          :data="rows"
          :bordered="false"
          :scroll-x="820"
          size="small"
          :row-key="(r: PmBudgetItem) => String(r.id)"
          :row-class-name="rowClassName"
          :row-props="(r: PmBudgetItem) => ({ 'data-row-key': String(r.id) }) as HTMLAttributes"
        />
        <button v-if="rows.length" type="button" class="add-row-btn" @click="openCreate">
          <NIcon size="14"><AddOutline /></NIcon>
          添加行
        </button>
      </div>
    </NSpin>

    <BudgetItemModal v-model:show="modalShow" :project-id="projectId" :item="editing" @saved="onSaved" />
  </div>
</template>

<style scoped>
/* 20261127-chenweihua：兜底面板外观——.pv-panel 实际作用域在 .pm-page/.pv-app 下，详情外壳未必带该祖先 */
.budget-items {
  background: rgb(var(--container-bg-color));
  border: 1px solid rgb(var(--base-text-color) / 0.08);
  border-radius: 6px;
  padding: 14px 16px;
  min-width: 0;
}
.block-head {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.block-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}
.block-extra {
  flex: 1;
  font-size: 12px;
  color: var(--text-3);
  text-align: right;
}
.table-body {
  min-height: 120px;
}
.add-row-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  margin-top: 8px;
  padding: 8px 0;
  border: 1px dashed var(--line-color);
  border-radius: var(--app-radius, 6px);
  background: transparent;
  color: var(--text-2);
  font-size: 12px;
  cursor: pointer;
  transition:
    background 0.15s,
    border-color 0.15s;
}
.add-row-btn:hover {
  background: var(--hover-bg-color);
  border-color: rgb(var(--primary-color) / 0.4);
}
/* 高亮行走主题选中底，2s 后由 highlightId 清空移除；:deep 穿透到 NDataTable 的 tr */
.budget-items :deep(.row-flash td) {
  background: var(--active-bg-color) !important;
}
</style>
