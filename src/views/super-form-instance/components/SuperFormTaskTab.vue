<script setup lang="ts">
/**
 * 20261108-chenweihua：超级表单实例详情页的「任务」tab
 * <p>
 * 不自建表格与表单，全部复用协同任务域的既有件：
 * <ul>
 *   <li>查询条：{@code TaskQueryBar}（与任务列表页同一个组件，同一批条件）；</li>
 *   <li>列：{@code collab-task/composables/taskListColumns.ts} 的列工厂（与任务列表页同一套列）；</li>
 *   <li>新建 / 编辑：{@code TaskFormDrawer}（任务域的抽屉表单）；</li>
 *   <li>完成：{@code ClosingReportModal}（结项汇报）——
 *       系统里「完成」的权威口径是负责人结项汇报，不是直接把状态改成 DONE；</li>
 *   <li>数据：超级表单域的实例过滤接口，只显示在本实例内新建的任务。</li>
 * </ul>
 * 20261108-chenweihua：查询条件原样交给后端做 SQL 过滤（filter_* 列白名单），
 * 否则用户勾了「仅逾期」却看到没变化，比没有筛选条更糟。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { mapTask, taskStatusToBackend } from '@/service/api/collab-task';
import {
  fetchDeleteSuperFormRecords,
  fetchLinkSuperFormRecord,
  fetchSuperFormRecordPage
} from '@/service/api/superForm';
import { createSuperFormLog } from '@/service/api/superFormCollab';
import type { Task, TaskQuery } from '@/types/api/collab-task';
import { createTaskListColumns } from '@/views/collab-task/composables/taskListColumns';
import ClosingReportModal from '@/views/collab-task/components/ClosingReportModal.vue';
import TaskFormDrawer from '@/views/collab-task/components/TaskFormDrawer.vue';
import TaskQueryBar from '@/views/collab-task/components/TaskQueryBar.vue';
import type { SuperFormPendingRecord } from './superFormPendingRecords';

const props = defineProps<{
  /** 实例 ID */
  instanceId: string;
  /**
   * 20261109-chenweihua：草稿模式（新建实例时）。
   * <p>
   * 实例还不存在，任务建好后没法立刻挂到实例上（关联表要 instance_id），
   * 于是先把任务记在本地，等实例创建成功后再补挂关联。
   */
  draft?: boolean;
}>();

const emit = defineEmits<{
  /** 草稿模式下待关联的记录发生变化 */
  (e: 'pending-change', records: SuperFormPendingRecord[]): void;
}>();

defineOptions({ name: 'SuperFormTaskTab' });

const message = useMessage();
const router = useRouter();

/* ===================== 数据 ===================== */

const rawRows = ref<Record<string, unknown>[]>([]);
const total = ref(0);
const query = ref<TaskQuery>({ page: 1, pageSize: 20 });
const loading = ref(false);

/**
 * 20261109-chenweihua：草稿模式的本地缓存。
 * <p>
 * 草稿模式下实例还不存在，列表接口查不到东西（也没必要查），
 * 新建的任务先放这里显示，等实例建好后再补挂关联。
 */
const draftTasks = ref<Task[]>([]);
const pendingRecords = ref<SuperFormPendingRecord[]>([]);

async function loadRows() {
  if (props.draft) {
    rawRows.value = [];
    total.value = draftTasks.value.length;
    return;
  }
  loading.value = true;
  try {
    const { data, error } = await fetchSuperFormRecordPage(props.instanceId, {
      bizType: 'task',
      page: query.value.page ?? 1,
      limit: query.value.pageSize ?? 20,
      keyword: query.value.keyword,
      filters: buildFilters(query.value)
    });
    if (error) {
      message.error(error.message || '数据加载失败');
      return;
    }
    rawRows.value = data?.rows ?? [];
    total.value = data?.total ?? 0;
  } finally {
    loading.value = false;
  }
}

/**
 * 查询条的条件 → 后端列过滤条件。
 * <p>
 * 状态要转成后端存的整数（collab_task.status 是 integer，前端契约是字符串枚举），
 * 转换用任务域自己的映射，别处再写一份必然对不上。
 */
function buildFilters(current: TaskQuery): Record<string, string | number | boolean> {
  const filters: Record<string, string | number | boolean> = {};
  if (current.status) {
    const statusValue = taskStatusToBackend(current.status);
    if (statusValue !== undefined) {
      filters.status = statusValue;
    }
  }
  if (current.priority) {
    filters.priority = current.priority;
  }
  if (current.assigneeId) {
    filters.assigneeId = current.assigneeId;
  }
  if (current.overdueOnly) {
    filters.overdueOnly = true;
  }
  if (current.blockedOnly) {
    filters.blockedOnly = true;
  }
  return filters;
}

/**
 * 后端行 → Task 契约。
 * <p>
 * 复用任务域自己的 {@code mapTask}：状态枚举翻译、层级基数、日期截断都在那里，
 * 这里重写一遍必然和任务列表页对不上。
 * 姓名的映射表由本行数据直接给出（后端已按 owner_id / creator_id 批量补好）。
 */
const tasks = computed<Task[]>(() => {
  // 20261109-chenweihua：草稿模式直接用本地缓存的任务（它们已经是 Task 契约，不用再 map）
  if (props.draft) return draftTasks.value;
  const names = new Map<string, string>();
  for (const row of rawRows.value) {
    if (row.ownerId) names.set(String(row.ownerId), String(row.ownerName ?? ''));
    if (row.creatorId) names.set(String(row.creatorId), String(row.creatorName ?? ''));
  }
  return rawRows.value.map(row => mapTask(row, id => names.get(id ?? '') || ''));
});

/* ===================== 动作 ===================== */

const formVisible = ref(false);
const finishVisible = ref(false);
const finishingTaskId = ref('');

/** 新建：编辑不在这里做 —— 任务列表页的编辑入口也是跳任务详情页 */
function openCreate() {
  formVisible.value = true;
}

/** 完成：走结项汇报（负责人结项才是系统里「完成」的权威口径） */
function openFinish(row: Task) {
  finishingTaskId.value = row.id;
  finishVisible.value = true;
}

/** 移出实例：只解除关联，业务任务本身保留（它可能还被别处引用） */
async function unlink(row: Task) {
  // 20261109-chenweihua：草稿模式下「移出」= 从本地缓存里删掉（实例都还没有，谈不上关联）
  if (props.draft) {
    draftTasks.value = draftTasks.value.filter(item => String(item.id) !== String(row.id));
    pendingRecords.value = pendingRecords.value.filter(item => item.bizId !== String(row.id));
    emit('pending-change', pendingRecords.value);
    message.success('已移除');
    return;
  }
  const { error } = await fetchDeleteSuperFormRecords(props.instanceId, 'task', [row.id]);
  if (error) {
    message.error(error.message || '移出失败');
    return;
  }
  message.success('已移出实例');
  await loadRows();
}

const columns = computed<DataTableColumns<Task>>(() =>
  createTaskListColumns({
    // 20261108-chenweihua：任务详情在新窗口打开，不覆盖当前窗口
    onOpenDetail: row => {
      const { href } = router.resolve({ name: 'collab-task_report_detail', params: { id: row.id } });
      window.open(href, '_blank', 'noopener');
    },
    onFinish: openFinish,
    onUnlink: unlink
  })
);

/* ===================== 新建 / 编辑 ===================== */

/**
 * 原表单保存成功后补挂关联。
 * <p>
 * 20261108-chenweihua：新建走的是任务域自己的接口（字段校验、状态机都在那边），
 * 拿到的 Task 里才有业务 ID，这里再把它挂到实例的关联表上。
 */
async function onTaskSaved(task: Task) {
  // 20261109-chenweihua：草稿模式只记本地缓存 + 待关联，等实例建好后再补挂
  if (props.draft) {
    if (task?.id) {
      draftTasks.value = [...draftTasks.value, task];
      pendingRecords.value = [...pendingRecords.value, { bizType: 'task', bizId: String(task.id) }];
      emit('pending-change', pendingRecords.value);
    }
    await loadRows();
    return;
  }
  if (task?.id) {
    const { error } = await fetchLinkSuperFormRecord(props.instanceId, 'task', String(task.id));
    if (error) {
      message.error(error.message || '关联到实例失败');
    }
  }
  await loadRows();
}

async function onFinishSaved() {
  finishVisible.value = false;
  // 20261108-chenweihua：结项汇报改的是任务域的数据，超级表单域拿不到变更事件，
  // 所以在这里补记一条日志。
  if (finishingTaskId.value) {
    await createSuperFormLog(props.instanceId, {
      action: 'update',
      targetType: 'record',
      targetId: finishingTaskId.value,
      targetName: '任务',
      detail: '任务结项'
    });
  }
  await loadRows();
}

/* ===================== 查询与分页 ===================== */

function onSearch(next: TaskQuery) {
  query.value = { ...query.value, ...next };
  loadRows();
}

function handlePageChange(page: number) {
  query.value = { ...query.value, page };
  loadRows();
}

function handlePageSizeChange(size: number) {
  query.value = { ...query.value, pageSize: size, page: 1 };
  loadRows();
}

watch(
  () => props.instanceId,
  () => {
    query.value = { ...query.value, page: 1 };
    loadRows();
  }
);

onMounted(loadRows);

/**
 * 20261108-chenweihua：把「新建」暴露出去（按钮本体在 tab 头部行的右上角）。
 */
defineExpose({ openCreate });
</script>

<template>
  <div class="super-form-task-tab">
    <!--
 查询条 + 新建按钮：同一行、左右分栏
         20261108-chenweihua：浏览器批注 3 ——「新建任务」要落在**表格右侧可见区域**里，
         不能溢出到表格右边界之外。做法是把这一行做成独立的 flex 行（宽度 100%）：
         左边查询条件可横向滚动，右边按钮固定不缩，窄屏时按钮也始终可见。
-->
    <div class="tab-header">
      <div class="tab-header__search">
        <!--
        collapsible：可折叠筛选条（浏览器批注：任务 tab 的查询条也按日程那样处理）——
        默认只留「关键词 + 展开筛选按钮」，状态/优先级/负责人/仅逾期/仅阻塞收在折叠区里，
        窄栏里不再占三四行。规范见 docs/20261108-可折叠筛选条实现指南.md。
        -->
        <TaskQueryBar :wrap="false" collapsible @search="onSearch" />
      </div>
      <NButton size="small" type="primary" class="tab-header__action" @click="openCreate">新建任务</NButton>
    </div>

    <div class="tab-content">
      <NDataTable
        flex-height
        :columns="columns"
        :data="tasks"
        :loading="loading"
        :row-key="r => r.id"
        :pagination="{
          page: query.page,
          pageSize: query.pageSize,
          itemCount: total,
          showSizePicker: true,
          pageSizes: [10, 20, 50, 100, 200],
          onChange: handlePageChange,
          onUpdatePageSize: handlePageSizeChange
        }"
        size="small"
        :scroll-x="1400"
        remote
      />
    </div>

    <!-- 新建 / 编辑：任务域原抽屉 -->
    <TaskFormDrawer :show="formVisible" :task="null" @update:show="formVisible = $event" @saved="onTaskSaved" />

    <!-- 完成：结项汇报（原组件） -->
    <ClosingReportModal
      :show="finishVisible"
      :task-id="finishingTaskId"
      :member-reports="[]"
      @update:show="finishVisible = $event"
      @saved="onFinishSaved"
    />
  </div>
</template>

<style scoped>
.super-form-task-tab {
  width: 100%;
  /*
  20261108-chenweihua：页签内容区高度固定（浏览器批注），所以本组件撑满内容区，
     头部行固定不动，表格在下面的内容区里滚动 —— 否则「新建任务」会被滚走。
  */
  height: 100%;
  display: flex;
  flex-direction: column;
}
/*
20261108-chenweihua：tab 头部行 —— 左边查询条件（可横向滚动），右边「新建」按钮固定。
   按钮放在表格**上方**的独立 flex 行里（而不是表格内部），
   这样表格横向滚动（scroll-x 1400）时按钮不会被推出可视区。
*/
.tab-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
  width: 100%;
  min-width: 0;
  flex: 0 0 auto;
}
.tab-header__search {
  flex: 1 1 auto;
  min-width: 0;
  /* 一行显示完：条件放不下时横向滚动，而不是把整页撑成三四行 */
  overflow-x: auto;
}
.tab-header__action {
  flex: 0 0 auto;
}
/*
20261108-chenweihua：表格区 —— 表格撑满内容区，底部只留 8px（浏览器批注：底部不要那么大的间距）。
   flex-height 让 naive 表格自己把表体撑满并内部滚动，
   否则表格比内容区矮一截，底部会空出五十多像素。
*/
.tab-content {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  padding-bottom: 8px;
  overflow: hidden;
}
.tab-content :deep(.n-data-table) {
  flex: 1 1 auto;
  min-height: 0;
}
</style>
