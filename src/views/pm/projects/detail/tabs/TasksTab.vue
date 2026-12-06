<script setup lang="ts">
// 20261127-chenweihua：任务列表 tab——树/列表双模式同源 pmTaskApi；
// 树模式不分页（后端 tree 无分页契约），其余筛选前端裁剪；列表模式服务端分页。
import { computed, onMounted, ref } from 'vue';
import { useDialog, useMessage } from 'naive-ui';
import {
  AddOutline,
  ChevronDownOutline,
  FunnelOutline,
  RefreshOutline,
  SaveOutline,
  SettingsOutline
} from '@vicons/ionicons5';
import { pmIterationApi, pmTaskApi } from '@/service/api/pm';
import { usePmStore } from '@/store';
import PmUserPicker from '@/views/pm/components/PmUserPicker.vue';
import TaskDrawer from '@/views/pm/components/TaskDrawer.vue';
// 20261130：任务与模块的关系——任务中心 / CRM 等其它来源关联到本项目的任务
import RelatedTaskPanel from '@/views/collab-task/components/RelatedTaskPanel.vue';
import type { PmConfig, PmIteration, PmTask } from '@/types/api/pm';
// 20261206-chenweihua：新建任务统一走任务中心的表单，删掉项目侧精简版弹窗（TaskCreateModal）
import TaskFormDrawer from '@/views/collab-task/components/TaskFormDrawer.vue';
import { TASK_COLUMN_DEFS, TASK_DEFAULT_COLUMNS, buildTaskColumns } from '../components/task/taskColumns';
import {
  PRIORITY_OPTIONS,
  STATUS_CATEGORY_OPTIONS,
  batchOutcome,
  emptyFilters,
  errMsg,
  filterTree,
  flattenTasks,
  isConflict,
  itemTypeOptions,
  loadMyRoles,
  transitionOptions
} from '../components/task/taskShared';
import type { TaskFilters } from '../components/task/taskShared';

const props = defineProps<{ projectId: string }>();

const message = useMessage();
const dialog = useDialog();
const pmStore = usePmStore();

/**
 * 20261130：跳转任务管理中心（总入口），带本项目的预筛选。
 * 20261206-chenweihua：只按关联业务（bizType=project + bizId）筛选，不锁 source=PM——
 * 项目原生任务在总表里是 PM 副本，而从项目页新建的任务是任务中心原生任务（source 为空），
 * 锁来源会把后者过滤掉，表现为「筛选了但没有数据」。
 */
function openTaskCenter(): void {
  window.open(`${window.location.origin}/collab-task/workbench?bizType=project&bizId=${props.projectId}`, '_blank');
}

/* 状态 */
const mode = ref<'tree' | 'list'>('tree');
const filters = ref<TaskFilters>(emptyFilters());
// 20261127-chenweihua：筛选条按《20261108-可折叠搜索筛选条实现指南》收成单行——
// 常驻只有关键词 + 展开按钮，其余条件点开才渲染（收起只是移出渲染树，已选值保留）
const filtersOpen = ref(false);
/** 收起态下是否仍有条件在生效：给展开按钮打主色圆点，避免「条件在跑、界面看不见」 */
const filtersActive = computed(() => {
  const f = filters.value;
  return Boolean(f.keyword || f.statusCategory || f.assigneeId || f.priority || f.iterationId || f.itemType);
});
const rows = ref<PmTask[]>([]);
const total = ref(0);
const page = ref(1);
const pageSize = ref(20);
const loading = ref(false);
const loadError = ref('');
const checkedRowKeys = ref<string[]>([]);
const expandedKeys = ref<string[]>([]);
const visibleCols = ref<string[]>([...TASK_DEFAULT_COLUMNS]);
const config = ref<PmConfig | null>(null);
const iterations = ref<PmIteration[]>([]);
const roleCodes = ref<string[]>([]);
const isSuper = ref(false);
const createShow = ref(false);
const drawerShow = ref(false);
const drawerTaskId = ref<string | null>(null);
const batchBusy = ref(false);
/** 下方「其它来源关联任务」面板：新建后需要让它重新取数，才能立刻看到刚建的任务 */
const relatedRef = ref<InstanceType<typeof RelatedTaskPanel> | null>(null);
/** 新建任务的默认关联业务：本项目（落在任务中心，同时出现在本页关联任务面板） */
const createPresetBiz = computed(() => ({ type: 'project', id: props.projectId }));
/**
 * 20261206-chenweihua：新建任务走任务中心表单（与 /collab-task/workbench 完全同一套字段），
 * 任务落在任务中心总表并关联本项目，故保存后只需刷新下方关联任务面板。
 */
function onTaskCreated(): void {
  relatedRef.value?.reload();
}

const iterationOptions = computed(() => iterations.value.map(i => ({ label: i.name, value: i.id })));
/** 批量改状态跨工作项类型：合并全部工作流状态去重，逐条合法性由后端校验 */
const batchStatusOptions = computed(() => {
  const seen = new Map<string, string>();
  Object.values(config.value?.workflow || {}).forEach(w => w.statuses?.forEach(s => seen.set(s.key, s.name)));
  return [...seen.entries()].map(([value, label]) => ({ label, value }));
});
const columns = computed(() =>
  buildTaskColumns({
    config: config.value,
    visible: visibleCols.value,
    statusOptions: row =>
      transitionOptions({
        config: config.value,
        itemType: row.itemType,
        from: row.status,
        roleCodes: roleCodes.value,
        isSuper: isSuper.value
      }),
    onSave: (row, patch) => saveField(row, patch),
    onTransition: (row, status) => doTransition(row, status),
    onOpen: row => openDrawer(row.id),
    onRemove: row => removeOne(row)
  })
);
const scrollX = computed(() =>
  columns.value.reduce((sum, c) => sum + Number((c as { width?: number }).width ?? 160), 0)
);

/* 视图持久化（个人 localStorage，契约缺 view-config 端点） */
interface ListViewConfig {
  mode: 'tree' | 'list';
  visible: string[];
  filters: TaskFilters;
}

function persistView() {
  pmStore.saveViewConfig(props.projectId, 'list', {
    mode: mode.value,
    visible: visibleCols.value,
    filters: filters.value
  } satisfies ListViewConfig);
}

function restoreView() {
  const saved = pmStore.loadViewConfig<ListViewConfig>(props.projectId, 'list');
  if (!saved) return;
  if (saved.mode === 'tree' || saved.mode === 'list') mode.value = saved.mode;
  if (Array.isArray(saved.visible) && saved.visible.length) visibleCols.value = saved.visible;
  if (saved.filters) filters.value = { ...emptyFilters(), ...saved.filters };
}

function saveView() {
  persistView();
  message.success('视图已保存（个人）');
}

/* 取数 */
let loadSeq = 0;
/**
 * 20261127-chenweihua：树形行层级信息——depth 决定画几道竖线，
 * lastChild 决定最内层竖线是否只画上半段（└），list 模式全部为 0 不画线。
 */
const treeMeta = computed(() => {
  const depth = new Map<string, number>();
  const lastChild = new Set<string>();
  const walk = (nodes: PmTask[], level: number) => {
    nodes.forEach((n, i) => {
      depth.set(String(n.id), level);
      if (level > 0 && i === nodes.length - 1) lastChild.add(String(n.id));
      if (n.children?.length) walk(n.children, level + 1);
    });
  };
  walk(rows.value, 0);
  return { depth, lastChild };
});

/** 行属性：把层级与「同层最后」写进 tr 的 class/自定义属性，供 CSS 画树形连接线 */
function rowProps(row: PmTask) {
  const depth = treeMeta.value.depth.get(String(row.id)) ?? 0;
  const isLast = treeMeta.value.lastChild.has(String(row.id));
  return {
    style: `height: 46px; --pm-depth: ${depth}`,
    class: depth > 0 ? `pm-tree-row--child${isLast ? ' pm-tree-row--last' : ''}` : ''
  };
}

async function loadData() {
  loadSeq += 1;
  const seq = loadSeq;
  loading.value = true;
  loadError.value = '';
  try {
    if (mode.value === 'tree') {
      const tree = (await pmTaskApi.tree(props.projectId, filters.value.iterationId || undefined)) || [];
      if (seq !== loadSeq) return;
      rows.value = filterTree(tree, filters.value);
      total.value = flattenTasks(rows.value).length;
      if (!expandedKeys.value.length) expandedKeys.value = rows.value.map(t => t.id);
    } else {
      const f = filters.value;
      const res = await pmTaskApi.page({
        projectId: props.projectId,
        pageNum: page.value,
        pageSize: pageSize.value,
        keyword: f.keyword || undefined,
        statusCategory: f.statusCategory || undefined,
        assigneeId: f.assigneeId || undefined,
        priority: f.priority || undefined,
        iterationId: f.iterationId || undefined,
        itemType: f.itemType || undefined
      });
      if (seq !== loadSeq) return;
      rows.value = res?.rows || [];
      total.value = Number(res?.total ?? 0);
    }
  } catch (e) {
    // 保留原数据不清空：失败显示错误条 + 重试，不把「查询失败」伪装成「没有数据」
    if (seq === loadSeq) loadError.value = errMsg(e);
  } finally {
    if (seq === loadSeq) loading.value = false;
  }
}

function search() {
  page.value = 1;
  loadData();
}

function resetFilters() {
  filters.value = emptyFilters();
  search();
}

function switchMode(m: 'tree' | 'list') {
  mode.value = m;
  checkedRowKeys.value = [];
  page.value = 1;
  persistView();
  loadData();
}

/* 行内编辑 / 跃迁 */
async function saveField(row: PmTask, patch: Record<string, unknown>) {
  try {
    await pmTaskApi.update({ id: row.id, version: row.version, ...patch });
    message.success('已保存');
    loadData();
  } catch (e) {
    if (isConflict(e)) {
      message.warning('数据已被他人修改，已为你刷新');
      loadData();
    } else {
      message.error(errMsg(e));
    }
  }
}

async function doTransition(row: PmTask, status: string) {
  try {
    await pmTaskApi.transition(row.id, status);
    message.success('状态已流转');
    loadData();
  } catch (e) {
    message.error(errMsg(e));
    loadData();
  }
}

function openDrawer(id: string) {
  drawerTaskId.value = id;
  drawerShow.value = true;
}

function removeOne(row: PmTask) {
  dialog.warning({
    title: '删除任务',
    content: `确认删除「${row.title}」？子任务/依赖/工时草稿将一并进回收站。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await pmTaskApi.remove(row.id);
        message.success('任务已删除');
        loadData();
      } catch (e) {
        message.error(errMsg(e));
      }
    }
  });
}

/* 批量操作（逐条结果提示） */
async function runBatch(action: string, payload: Record<string, unknown>) {
  if (!checkedRowKeys.value.length) return;
  batchBusy.value = true;
  try {
    const results = (await pmTaskApi.batch(checkedRowKeys.value, action, payload)) || [];
    let ok = 0;
    results.forEach(item => {
      const r = batchOutcome(item);
      if (r.ok) ok += 1;
      else message.error(`${r.label || '任务'}：${r.msg || '操作失败'}`);
    });
    if (ok) message.success(`批量操作成功 ${ok} 条${results.length - ok ? `，失败 ${results.length - ok} 条` : ''}`);
    checkedRowKeys.value = [];
    loadData();
  } catch (e) {
    message.error(errMsg(e));
  } finally {
    batchBusy.value = false;
  }
}

function batchDelete() {
  dialog.warning({
    title: '批量删除',
    content: `确认删除勾选的 ${checkedRowKeys.value.length} 个任务？子任务/依赖/工时草稿一并进回收站。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: () => runBatch('delete', {})
  });
}

/* 初始化 */
onMounted(async () => {
  restoreView();
  loadData();
  try {
    config.value = await pmStore.loadConfig(props.projectId);
  } catch {
    config.value = null;
  }
  loadMyRoles(props.projectId).then(r => {
    roleCodes.value = r.roleCodes;
    isSuper.value = r.isSuper;
  });
  try {
    iterations.value = (await pmIterationApi.list(props.projectId)) || [];
  } catch {
    iterations.value = [];
  }
});
</script>

<template>
  <div class="pm-tasks">
    <!-- 顶部单行：左为可折叠筛选条，右为操作工具栏（两者恒在同一行，不换行） -->
    <div class="pm-tasks__top">
      <div class="pv-panel pm-tasks__filter">
        <NInput
          v-model:value="filters.keyword"
          placeholder="搜索标题 / 编号"
          clearable
          class="pm-tasks__kw"
          @keyup.enter="search"
        />
        <!-- 展开/收起：纯展示状态，不触发查询；收起但条件生效时按钮右上打主色圆点 -->
        <NButton
          quaternary
          class="pm-tasks__toggle"
          :class="{ 'is-open': filtersOpen, 'is-active': !filtersOpen && filtersActive }"
          :title="filtersOpen ? '收起筛选' : '展开筛选'"
          @click="filtersOpen = !filtersOpen"
        >
          <template #icon>
            <NIcon :component="FunnelOutline" />
            <NIcon :component="ChevronDownOutline" class="pm-tasks__toggle-arrow" />
          </template>
          <span v-if="!filtersOpen && filtersActive" class="pm-tasks__toggle-dot" aria-hidden="true"></span>
        </NButton>

        <!-- 折叠区：默认不渲染，展开后接着用之前选的值 -->
        <div v-if="filtersOpen" class="pm-tasks__more">
          <NSelect
            v-model:value="filters.statusCategory"
            :options="STATUS_CATEGORY_OPTIONS"
            placeholder="状态类别"
            clearable
            class="pm-tasks__sel"
          />
          <div class="pm-tasks__sel">
            <PmUserPicker v-model:model-value="filters.assigneeId" placeholder="负责人" />
          </div>
          <NSelect
            v-model:value="filters.priority"
            :options="PRIORITY_OPTIONS"
            placeholder="优先级"
            clearable
            class="pm-tasks__sel"
          />
          <NSelect
            v-model:value="filters.iterationId"
            :options="iterationOptions"
            placeholder="迭代"
            clearable
            class="pm-tasks__sel"
          />
          <NSelect
            v-model:value="filters.itemType"
            :options="itemTypeOptions(config)"
            placeholder="工作项类型"
            clearable
            class="pm-tasks__sel"
          />
          <NButton type="primary" @click="search">查询</NButton>
          <NButton quaternary @click="resetFilters">重置</NButton>
        </div>
      </div>

      <!-- 工具栏 -->
      <div class="pm-tasks__toolbar">
        <NSpace :size="8">
          <NButton type="primary" @click="createShow = true">
            <template #icon><NIcon :component="AddOutline" /></template>
            新建任务
          </NButton>
          <!-- 20261130：跳转任务管理中心（总入口），按 PM 来源 + 当前项目预筛选 -->
          <NButton @click="openTaskCenter">在任务中心查看</NButton>
          <NRadioGroup :value="mode" size="small" @update:value="v => switchMode(v as 'tree' | 'list')">
            <NRadioButton value="tree">树形</NRadioButton>
            <NRadioButton value="list">列表</NRadioButton>
          </NRadioGroup>
        </NSpace>
        <NSpace :size="8">
          <NPopover trigger="click" placement="bottom-end">
            <template #trigger>
              <NButton quaternary>
                <template #icon><NIcon :component="SettingsOutline" /></template>
                列配置
              </NButton>
            </template>
            <div class="pm-tasks__cols">
              <NCheckboxGroup
                :value="visibleCols"
                @update:value="
                  v => {
                    visibleCols = v as string[];
                    persistView();
                  }
                "
              >
                <NCheckbox v-for="col in TASK_COLUMN_DEFS" :key="col.key" :value="col.key" :label="col.title" />
              </NCheckboxGroup>
            </div>
          </NPopover>
          <NButton quaternary @click="saveView">
            <template #icon><NIcon :component="SaveOutline" /></template>
            保存视图
          </NButton>
          <NButton quaternary :loading="loading" @click="loadData">
            <template #icon><NIcon :component="RefreshOutline" /></template>
            刷新
          </NButton>
        </NSpace>
      </div>
    </div>

    <!-- 批量栏 -->
    <div v-if="checkedRowKeys.length" class="pm-tasks__batch">
      <span class="pm-tasks__batch-count">已选 {{ checkedRowKeys.length }} 条</span>
      <NDropdown
        trigger="click"
        size="small"
        :options="batchStatusOptions"
        @select="k => runBatch('status', { status: k })"
      >
        <NButton size="small" :loading="batchBusy">改状态</NButton>
      </NDropdown>
      <div class="pm-tasks__batch-picker">
        <PmUserPicker
          :model-value="null"
          placeholder="批量指派"
          @update:model-value="v => v && runBatch('assignee', { assigneeId: v })"
        />
      </div>
      <NSelect
        :value="null"
        :options="iterationOptions"
        placeholder="改迭代"
        size="small"
        class="pm-tasks__sel"
        @update:value="v => v && runBatch('iteration', { iterationId: v })"
      />
      <NButton size="small" type="error" :loading="batchBusy" @click="batchDelete">删除</NButton>
      <NButton size="small" quaternary @click="checkedRowKeys = []">取消选择</NButton>
    </div>

    <NAlert v-if="loadError" type="error" :bordered="false" class="pm-tasks__error">
      加载失败：{{ loadError }}
      <NButton size="tiny" type="primary" ghost @click="loadData">重试</NButton>
    </NAlert>

    <!-- 表格 -->
    <div class="pv-panel pm-tasks__table">
      <NDataTable
        :columns="columns"
        :data="rows"
        :loading="loading"
        :row-key="(row: PmTask) => row.id"
        :checked-row-keys="checkedRowKeys"
        :expanded-row-keys="mode === 'tree' ? expandedKeys : undefined"
        :scroll-x="scrollX"
        :max-height="560"
        :row-props="rowProps"
        remote
        :pagination="false"
        @update:checked-row-keys="v => (checkedRowKeys = v as string[])"
        @update:expanded-row-keys="v => (expandedKeys = v as string[])"
      >
        <template #empty>
          <NEmpty description="暂无任务">
            <template #extra>
              <NButton size="small" type="primary" @click="createShow = true">新建第一个任务</NButton>
            </template>
          </NEmpty>
        </template>
      </NDataTable>
      <div v-if="mode === 'list'" class="pm-tasks__pager">
        <NPagination
          :page="page"
          :page-size="pageSize"
          :item-count="total"
          :page-sizes="[20, 50, 100]"
          show-size-picker
          @update:page="
            p => {
              page = p;
              loadData();
            }
          "
          @update:page-size="
            s => {
              pageSize = s;
              page = 1;
              loadData();
            }
          "
        />
      </div>
      <div v-else class="pm-tasks__tree-count">共 {{ total }} 个任务（树形模式不分页）</div>
    </div>

    <!-- 20261130：项目原生任务仍在上方维护；这里显示任务中心 / CRM 等其它来源关联到本项目的任务 -->
    <RelatedTaskPanel
      ref="relatedRef"
      biz-type="project"
      :biz-id="props.projectId"
      title="其它来源关联任务"
      exclude-source="PM"
      class="pm-tasks__related"
    />

    <TaskFormDrawer v-model:show="createShow" :preset-biz="createPresetBiz" @saved="onTaskCreated" />
    <TaskDrawer v-model:show="drawerShow" :task-id="drawerTaskId" :project-id="projectId" @saved="loadData" />
  </div>
</template>

<style scoped>
.pm-tasks {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.pm-tasks__related {
  padding-top: 12px;
  border-top: 1px solid var(--n-border-color, #e5e7eb);
}
/* 20261127-chenweihua：筛选条与工具栏同一行；筛选条可压缩、工具栏不缩。
   整行不换行，展开后条件放不下时由筛选条自身横向滚动（见可折叠筛选条指南）。 */
.pm-tasks__top {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 12px;
  min-width: 0;
}
.pm-tasks__filter {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  flex: 1 1 auto;
  min-width: 0;
  padding: 8px 12px;
  overflow-x: auto;
  /* 20261206-chenweihua：筛选条沿用 .pv-panel 的底色与圆角（外壳统一定义），
     但不需要外边框，避免与下方任务表格之间出现两道横线。 */
  border: none;
}
.pm-tasks__kw {
  flex: 0 1 200px;
  min-width: 140px;
}
/* 展开后的条件区：单行排布，跟随筛选条横向滚动 */
.pm-tasks__more {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.pm-tasks__sel {
  width: 150px;
}
/* 展开/收起按钮：与输入框同高，箭头随状态翻转，收起态有条件时右上角打主色点 */
.pm-tasks__toggle {
  flex-shrink: 0;
}
.pm-tasks__toggle:hover,
.pm-tasks__toggle.is-open {
  color: rgb(var(--primary-color));
}
.pm-tasks__toggle-arrow {
  transition: transform 0.15s ease;
}
.pm-tasks__toggle.is-open .pm-tasks__toggle-arrow {
  transform: rotate(180deg);
}
.pm-tasks__toggle-dot {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 5px;
  height: 5px;
  background: rgb(var(--primary-color));
  border-radius: 50%;
}
.pm-tasks__toolbar {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  flex: 0 0 auto;
}
.pm-tasks__batch {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px 12px;
  background: var(--active-bg-color);
  border-radius: var(--app-radius, 6px);
}
.pm-tasks__batch-count {
  font-size: 13px;
  color: var(--text-2);
}
.pm-tasks__batch-picker {
  width: 150px;
}
.pm-tasks__error {
  display: flex;
  align-items: center;
}
.pm-tasks__cols {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 320px;
  overflow: auto;
  padding: 4px;
}
.pm-tasks__table {
  padding: 12px;
}
/* 20261127-chenweihua：naive 线形进度的文字盒内容宽只有 36px，"100%" 会被折成「100 / %」两行，
   这里放宽文字盒并禁止换行（只影响本表进度列） */
.pm-tasks__table :deep(.n-progress-icon--as-text) {
  width: 48px;
  white-space: nowrap;
}
/* 20261127-chenweihua：任务表所有单元格单行显示（编号/状态/负责人/日期等短字段不折行），
   标题列自带省略号截断，超宽时按列宽截断而不是换行 */
.pm-tasks__table :deep(.n-data-table-td) {
  white-space: nowrap;
}
/* 20261127-chenweihua：树形层级连接线——编号列作为定位容器（左侧内边距固定 12px，缩进块每层 16px），
   子级行用伪元素画线：::before 画各层竖线（最内层按「是否同层最后」截成上半段 → └），
   ::after 画最内层到内容的横线 → ├，父级行不画线，结构一眼可辨 */
.pm-tasks__table :deep(.pm-tree-cell) {
  position: relative;
  padding-left: 12px;
}
.pm-tasks__table :deep(.pm-tree-row--child .pm-tree-cell)::before {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  left: 12px;
  width: calc(var(--pm-depth) * 16px);
  pointer-events: none;
  /* 第一层：1..depth-1 层的竖线（宽度只铺到最内层左边界）；第二层：最内层那道竖线 */
  background-image:
    repeating-linear-gradient(to right, transparent 0 7px, var(--line-color) 7px 8px, transparent 8px 16px),
    linear-gradient(var(--line-color), var(--line-color));
  background-repeat: no-repeat;
  background-size:
    calc((var(--pm-depth) - 1) * 16px) 100%,
    1px 100%;
  background-position:
    0 0,
    calc((var(--pm-depth) - 1) * 16px + 7px) 0;
}
/* 同层最后一个子节点：最内层竖线只保留上半段，形成 └ */
.pm-tasks__table :deep(.pm-tree-row--last .pm-tree-cell)::before {
  background-size:
    calc((var(--pm-depth) - 1) * 16px) 100%,
    1px 50%;
}
/* 横线：最内层竖线中点 → 展开按钮/内容起点 */
.pm-tasks__table :deep(.pm-tree-row--child .pm-tree-cell)::after {
  content: '';
  position: absolute;
  top: 50%;
  left: calc(12px + (var(--pm-depth) - 1) * 16px + 7px);
  width: 9px;
  height: 1px;
  margin-top: -0.5px;
  background: var(--line-color);
  pointer-events: none;
}
.pm-tasks__pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
.pm-tasks__tree-count {
  margin-top: 8px;
  font-size: 12px;
  color: var(--text-3);
}
</style>
