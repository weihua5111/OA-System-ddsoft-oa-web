<script setup lang="ts">
/**
 * 列表视图（§6.3.5）
 * 全字段表格；多条件筛选；批量编辑（负责人/状态/优先级）；导出 Excel(CSV)
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCard, NDataTable, NForm, NFormItem, NModal, NSelect, NSpace, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  assignTask,
  batchUpdateTaskStatus,
  downloadTaskExcel,
  downloadTaskTemplate,
  fetchTaskPage,
  importTaskExcel,
  saveBlob,
  updateTask
} from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import type { Priority, Task, TaskQuery, TaskStatus } from '@/types/api/collab-task';
import { PRIORITY_LABEL, TASK_STATUS_LABEL, TASK_STATUS_NEXT } from '@/types/api/collab-task';
import { usePerms } from '@/views/collab-task/composables/usePerms';
import { createTaskListColumns } from '@/views/collab-task/composables/taskListColumns';
import TaskQueryBar from '@/views/collab-task/components/TaskQueryBar.vue';
import UserSelect from '@/views/collab-task/components/UserSelect.vue';

defineOptions({ name: 'CollabTaskViewsList' });

const router = useRouter();
const store = useCollabTaskStore();
const message = useMessage();
/**
 * 权限（F-P4-05：功能/字段显隐）。
 * 20261115-chenweihua 移除「当前角色」演示切换下拉：生产页面允许随手切到 SYSTEM
 * 会让用户误以为自己真有那些权限。角色改由服务端权限下发接管（优化清单 P0-03/04）。
 */
const { can, canField } = usePerms();
const tasks = ref<Task[]>([]);
const total = ref(0);
const query = ref<TaskQuery>({ page: 1, pageSize: 20 });
const loading = ref(false);
const checkedIds = ref<string[]>([]);

/** 批量编辑 */
const showBatch = ref(false);
const batchType = ref<'assign' | 'status' | 'priority'>('assign');
const batchValue = ref<string>('');

async function load() {
  loading.value = true;
  try {
    const res = await fetchTaskPage(query.value);
    tasks.value = res.data.list;
    total.value = res.data.total;
  } catch (e) {
    message.error(e instanceof Error ? `列表加载失败：${e.message}` : '列表加载失败，请稍后重试');
  } finally {
    loading.value = false;
  }
}
onMounted(load);
watch(() => store.version, load);

function onSearch(q: TaskQuery) {
  query.value = { ...query.value, ...q };
  load();
}

/** 服务端排序（P1-10）：列 key 即后端 orderBy 白名单字段 */
function onSorterChange(sorter: { columnKey: string | number; order: 'ascend' | 'descend' | false } | null) {
  if (!sorter || !sorter.order) {
    query.value.orderBy = undefined;
    query.value.orderDir = undefined;
  } else {
    query.value.orderBy = String(sorter.columnKey);
    query.value.orderDir = sorter.order === 'ascend' ? 'asc' : 'desc';
  }
  query.value.page = 1;
  load();
}

/**
 * 全量列定义（单一来源：{@code composables/taskListColumns.ts} 的列工厂）。
 * 20261108-chenweihua：超级表单实例的「任务」tab 要显示同一批任务、同一套列，
 * 列定义抽出去后两边不会再各写一份、对不上。
 */
const allColumns = createTaskListColumns({ selection: true, sortable: true });

/** 依据字段权限过滤敏感列：普通成员不可见「项目」与「工时」 */
const columns = computed<DataTableColumns<Task>>(() =>
  allColumns.filter(c => {
    if ((c as { key?: string }).key === 'projectName') return canField('project');
    if ((c as { key?: string }).key === 'estHours') return canField('cost');
    return true;
  })
);

function openBatch(type: 'assign' | 'status' | 'priority') {
  if (!checkedIds.value.length) {
    message.warning('请先勾选任务');
    return;
  }
  batchType.value = type;
  batchValue.value = '';
  showBatch.value = true;
}

async function confirmBatch() {
  if (batchValue.value === '') {
    message.warning('请选择值');
    return;
  }
  const ids = [...checkedIds.value];
  try {
    if (batchType.value === 'status') {
      // 20261115-chenweihua 改状态走服务端单事务批量端点（P0-13）：任一失败整体回滚，
      // 不再前端逐条循环造成「部分成功却报全部处理」
      const target = batchValue.value as TaskStatus;
      // 只提交当前状态允许流转到目标态的任务，其余跳过并提示，避免服务端整体回滚
      const allowed = ids.filter(id => {
        const t = tasks.value.find(x => x.id === id);
        if (!t) return false;
        return TASK_STATUS_NEXT[t.status].includes(target);
      });
      if (!allowed.length) {
        showBatch.value = false;
        message.warning(`所勾选任务当前状态均不能直接流转为「${TASK_STATUS_LABEL[target]}」`);
        return;
      }
      if (allowed.length < ids.length) {
        message.warning(
          `已跳过 ${ids.length - allowed.length} 个当前状态不支持流转为「${TASK_STATUS_LABEL[target]}」的任务`
        );
      }
      await batchUpdateTaskStatus(allowed, target);
      message.success(`已批量处理 ${allowed.length} 个任务`);
    } else {
      // 转派/优先级暂无服务端批量端点，并行提交 + 逐条兜错如实报告
      const jobs =
        batchType.value === 'assign'
          ? ids.map(id => assignTask(id, batchValue.value, '批量转派'))
          : ids.map(id => updateTask(id, { priority: Number(batchValue.value) as Priority }, '批量调整优先级'));
      const results = await Promise.allSettled(jobs);
      const failed = results.filter(r => r.status === 'rejected').length;
      if (failed) {
        message.warning(`批量处理完成：成功 ${ids.length - failed} 个，失败 ${failed} 个（失败项请单独重试）`);
      } else {
        message.success(`已批量处理 ${ids.length} 个任务`);
      }
    }
    showBatch.value = false;
    checkedIds.value = [];
    store.bump();
    load();
  } catch (e) {
    message.error(e instanceof Error ? e.message : '批量操作失败，请重试');
  }
}

/**
 * 导出 CSV（§6.3.5）
 * 敏感列（工时/项目）按字段权限过滤，防止越权导出成本工时。
 */
function exportCsv() {
  const showCost = canField('cost');
  const showProject = canField('project');
  const header = [
    '编号',
    '标题',
    '状态',
    '优先级',
    '负责人',
    '类型',
    ...(showProject ? ['项目'] : []),
    '计划开始',
    '计划截止',
    ...(showCost ? ['工时(h)'] : []),
    '进度'
  ];
  const rows = tasks.value.map(t => [
    t.code,
    t.title,
    TASK_STATUS_LABEL[t.status],
    PRIORITY_LABEL[t.priority],
    t.assigneeName || '',
    t.type,
    ...(showProject ? [t.projectName || ''] : []),
    t.planStart || '',
    t.planEnd || '',
    ...(showCost ? [String(t.estHours ?? '')] : []),
    `${t.progress}%`
  ]);
  const csv = `\uFEFF${[header, ...rows].map(r => r.map(c => `"${c}"`).join(',')).join('\n')}`;
  const a = document.createElement('a');
  a.download = `tasks-${Date.now()}.csv`;
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.click();
  message.success('已导出当前页 CSV');
}

const batchOptions = computed(() => {
  if (batchType.value === 'status') {
    // 只列所勾选任务可合法流转到的目标态（并集），避免触发后端「非法状态流转」报错
    const reachable = new Set<TaskStatus>();
    checkedIds.value.forEach(id => {
      const t = tasks.value.find(x => x.id === id);
      if (t) TASK_STATUS_NEXT[t.status].forEach(s => reachable.add(s));
    });
    return [...reachable].map(v => ({ label: TASK_STATUS_LABEL[v], value: v }));
  }
  if (batchType.value === 'priority')
    return (Object.entries(PRIORITY_LABEL) as [string, string][]).map(([v, l]) => ({ label: l, value: String(v) }));
  return [];
});

/* Excel 导入导出（P2-04） */
const importInputRef = ref<HTMLInputElement | null>(null);

async function exportExcel() {
  try {
    const blob = await downloadTaskExcel(query.value);
    saveBlob(blob, `任务导出-${new Date().toISOString().slice(0, 10)}.xlsx`);
  } catch (e) {
    message.error(e instanceof Error ? e.message : '导出失败');
  }
}

async function downloadTemplate() {
  const blob = await downloadTaskTemplate();
  saveBlob(blob, '任务导入模板.xlsx');
}

function pickImport() {
  importInputRef.value?.click();
}

async function onImportPicked(ev: Event) {
  const input = ev.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  try {
    const res = await importTaskExcel(file);
    const { total: importedTotal, success, failed, errors } = res.data;
    if (failed) {
      message.warning(
        `导入完成：共 ${importedTotal} 行，成功 ${success}，失败 ${failed}（首个错误：第 ${errors[0]?.row} 行 ${errors[0]?.message}）`
      );
    } else {
      message.success(`导入成功 ${success} 行`);
    }
    store.bump();
    load();
  } catch (e) {
    message.error(e instanceof Error ? e.message : '导入失败');
  }
}
</script>

<template>
  <div style="display: flex; flex-direction: column; gap: 12px">
    <NCard size="small" :bordered="true">
      <NSpace vertical :size="12">
        <TaskQueryBar @search="onSearch" />
        <NSpace align="center" wrap>
          <NButton v-if="can('task:assign')" size="small" type="primary" secondary @click="openBatch('assign')">
            批量转派
          </NButton>
          <NButton v-if="can('task:batch')" size="small" secondary @click="openBatch('status')">批量改状态</NButton>
          <NButton v-if="can('task:batch')" size="small" secondary @click="openBatch('priority')">批量改优先级</NButton>
          <NButton size="small" tertiary @click="exportCsv">导出当前页 (CSV)</NButton>
          <NButton v-if="can('task:export')" size="small" tertiary @click="exportExcel">导出 Excel</NButton>
          <NButton v-if="can('task:create')" size="small" tertiary @click="downloadTemplate">导入模板</NButton>
          <NButton v-if="can('task:create')" size="small" tertiary @click="pickImport">导入 Excel</NButton>
          <input ref="importInputRef" type="file" accept=".xlsx,.xls" style="display: none" @change="onImportPicked" />
          <span style="font-size: 12px; color: var(--text-3, #999)">
            共 {{ total }} 条，已选 {{ checkedIds.length }} 条
          </span>
          <!-- 右上角新建入口：跳转到任务新建页 -->
          <NButton
            v-if="can('task:create')"
            size="small"
            type="primary"
            style="margin-left: auto"
            @click="router.push({ name: 'collab-task_lifecycle_create' })"
          >
            新建任务
          </NButton>
        </NSpace>
      </NSpace>
    </NCard>

    <NCard size="small" :bordered="true">
      <NDataTable
        :columns="columns"
        :data="tasks"
        :loading="loading"
        :row-key="r => r.id"
        :pagination="{
          page: query.page,
          pageSize: query.pageSize,
          itemCount: total,
          onChange: page => {
            query.page = page;
            load();
          },
          onUpdatePageSize: ps => {
            query.pageSize = ps;
            load();
          },
          showSizePicker: true,
          pageSizes: [10, 20, 50, 100, 200]
        }"
        size="small"
        :checked-row-keys="checkedIds"
        @update:checked-row-keys="keys => (checkedIds = keys as string[])"
        @update:sorter="onSorterChange"
      />
    </NCard>

    <!-- 批量编辑弹窗 -->
    <NModal v-model:show="showBatch" preset="card" title="批量操作" style="width: 420px">
      <NForm label-placement="left" label-width="80">
        <NFormItem :label="{ assign: '转派负责人', status: '目标状态', priority: '目标优先级' }[batchType]">
          <UserSelect v-if="batchType === 'assign'" v-model:value="batchValue" />
          <NSelect v-else v-model:value="batchValue" :options="batchOptions" />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showBatch = false">取消</NButton>
          <NButton type="primary" @click="confirmBatch">确认</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>
