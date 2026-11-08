<script setup lang="ts">
/**
 * 任务进度工作台（独立路由 /collab-task/workbench）
 *
 * 20261107-chenweihua：本页接管原「看板任务面板」（/collab-task/lifecycle/create/board），
 * 成为协同任务模块唯一的进度视图，因此这里的数据全部来自后台真实接口，不再有任何本地假数据：
 *
 * - 读取：`fetchViewKanban({ pageSize: 500 })` —— 与旧看板同源，后端按状态分好组返回。
 * - 新建 / 编辑：复用模块里的 `TaskFormDrawer`（就是旧看板右上角「新建任务」用的同一个表单），
 *   负责人、参与人、抄送人、附件等处全部沿用它的既有逻辑，不在本页重复造表单。
 * - 拖拽改状态：`updateTaskStatus(id, status)` 落库，失败回滚到原列并提示。
 * - 删除：`deleteTask(id)`（软删除，进回收站）。
 *
 * 列与后端状态的映射沿用旧看板口径（DRAFT/PAUSED→待办池、TODO→待处理、DOING→进行中、
 * SUBMITTED/AUDITING→评审中、DONE→已完成）；CANCELLED/VOID 不进本页，避免已作废任务混进统计。
 *
 * 仍然保持低耦合：不直接依赖 collab-task 之外的业务模块，删除本页只需去掉本文件 +
 * routes/index.ts 的一条路由 + extended-views.ts 的一条视图登记。
 */
import { computed, onMounted, ref } from 'vue';
import {
  NButton,
  NCard,
  NEmpty,
  NInput,
  NPopconfirm,
  NProgress,
  NRadioButton,
  NRadioGroup,
  NSelect,
  NSpace,
  NSpin,
  useMessage
} from 'naive-ui';
import { deleteTask, fetchViewKanban, updateTaskStatus } from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import type { Priority, Task, TaskStatus } from '@/types/api/collab-task';
import { TASK_STATUS_LABEL } from '@/types/api/collab-task';
import SvgIcon from '@/components/custom/svg-icon.vue';
import TaskFormDrawer from '@/views/collab-task/components/TaskFormDrawer.vue';

defineOptions({ name: 'CollabTaskWorkbench' });

const message = useMessage();
const store = useCollabTaskStore();

/* ======================= 列定义（与后端状态一一映射） ======================= */

type ColumnKey = 'backlog' | 'todo' | 'doing' | 'review' | 'done';

interface ColumnDef {
  key: ColumnKey;
  title: string;
  hint: string;
  color: string;
}

const COLUMNS: ColumnDef[] = [
  { key: 'backlog', title: '待办池', hint: '尚未排期', color: '#8f959e' },
  { key: 'todo', title: '待处理', hint: '已排期待启动', color: '#2080f0' },
  { key: 'doing', title: '进行中', hint: '正在推进', color: '#f0a020' },
  { key: 'review', title: '评审中', hint: '待提交/待验收', color: '#13a8a8' },
  { key: 'done', title: '已完成', hint: '已验收归档', color: '#18a058' }
];

/** 列 → 后端状态：拖拽落库时用 */
const COLUMN_TO_STATUS: Record<ColumnKey, TaskStatus> = {
  backlog: 'DRAFT',
  todo: 'TODO',
  doing: 'DOING',
  review: 'AUDITING',
  done: 'DONE'
};

/** 后端状态 → 列；null 表示不进本页（已取消 / 已作废） */
const STATUS_TO_COLUMN: Record<TaskStatus, ColumnKey | null> = {
  DRAFT: 'backlog',
  PAUSED: 'backlog',
  TODO: 'todo',
  DOING: 'doing',
  SUBMITTED: 'review',
  AUDITING: 'review',
  DONE: 'done',
  CANCELLED: null,
  VOID: null
};

const COLUMN_OPTIONS = COLUMNS.map(col => ({ label: col.title, value: col.key }));

/* ======================= 优先级徽章 ======================= */

/** 后端优先级 1低 2中 3高 4紧急 → 看板习惯的 P3/P2/P1/P0 */
const PRIORITY_META: Record<Priority, { label: string; color: string; bg: string }> = {
  4: { label: 'P0 紧急', color: '#d03050', bg: 'rgba(208, 48, 80, 0.10)' },
  3: { label: 'P1 高', color: '#f0a020', bg: 'rgba(240, 160, 32, 0.14)' },
  2: { label: 'P2 中', color: '#2080f0', bg: 'rgba(32, 128, 240, 0.10)' },
  1: { label: 'P3 低', color: '#8f959e', bg: 'rgba(143, 149, 158, 0.14)' }
};

/** 优先级可能缺失（后端列可空），缺失按「中」展示，避免徽章空白 */
function priorityMeta(priority?: number): { label: string; color: string; bg: string } {
  return PRIORITY_META[(priority as Priority) || 2] ?? PRIORITY_META[2];
}

const PRIORITY_OPTIONS = ([4, 3, 2, 1] as Priority[]).map(value => ({
  label: PRIORITY_META[value].label,
  value
}));

function badgeStyle(meta: { color: string; bg: string }): Record<string, string> {
  return { color: meta.color, background: meta.bg };
}

/* ======================= 数据加载 ======================= */

const tasks = ref<Task[]>([]);
const loading = ref(false);

/**
 * 只保留能落到列里的任务（CANCELLED/VOID 丢弃）。
 * `fetchViewKanban` 返回的是「状态 → 任务数组」的分组对象，这里拍平成一维，
 * 列内顺序交给 computed 按状态过滤，省掉一份重复的响应式结构。
 */
async function load(): Promise<void> {
  loading.value = true;
  try {
    const groups = (await fetchViewKanban({ pageSize: 500 })).data || {};
    const list: Task[] = [];
    Object.values(groups).forEach(rows => {
      (rows || []).forEach(task => {
        if (STATUS_TO_COLUMN[task.status]) list.push(task);
      });
    });
    tasks.value = list;
  } catch (e) {
    tasks.value = [];
    message.error(e instanceof Error ? `任务加载失败：${e.message}` : '任务加载失败，请稍后重试');
  } finally {
    loading.value = false;
  }
}

onMounted(load);

/* ======================= 视图切换与筛选 ======================= */

const viewMode = ref<'list' | 'board'>('list');
const keyword = ref('');
const columnFilter = ref<ColumnKey | null>(null);
const priorityFilter = ref<Priority | null>(null);
const ownerFilter = ref<string | null>(null);

/**
 * 20261108-chenweihua：折叠区（状态 / 优先级 / 负责人 / 重置）是否展开，默认收起。
 * <p>
 * 搜索框常驻，其余条件点「展开筛选」才出现；收起只是把条件移出渲染树，不清已选值，
 * 重新展开接着用。做法与 {@code TaskQueryBar} 的 collapsible 分支一致，
 * 规范见 docs/20261108-可折叠筛选条实现指南.md。
 */
const filtersOpen = ref(false);

/** 负责人候选：来自真实任务的 assigneeName，无需额外请求人员接口 */
const ownerOptions = computed(() => {
  const names = new Set<string>();
  tasks.value.forEach(task => {
    const name = task.assigneeName?.trim();
    if (name) names.add(name);
  });
  return [...names].sort().map(name => ({ label: name, value: name }));
});

/**
 * 收起态下是否仍有筛选条件在生效（给展开按钮画主色提示点用）。
 * <p>
 * 只看折叠区里的条件：它们为空即等价于不加过滤。关键词常驻在折叠区外，
 * 界面上一直看得见，所以不计入这里，免得收起态凭空多出一个提示点。
 */
const filtersActive = computed(
  () => columnFilter.value !== null || priorityFilter.value !== null || ownerFilter.value !== null
);

const hasFilter = computed(() => Boolean(keyword.value.trim()) || filtersActive.value);

function columnOf(task: Task): ColumnKey | null {
  return STATUS_TO_COLUMN[task.status] ?? null;
}

const visibleTasks = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  return tasks.value.filter(task => {
    if (columnFilter.value && columnOf(task) !== columnFilter.value) return false;
    if (priorityFilter.value !== null && (task.priority || 2) !== priorityFilter.value) return false;
    if (ownerFilter.value && (task.assigneeName || '未分配') !== ownerFilter.value) return false;
    if (!kw) return true;
    return `${task.title} ${task.code ?? ''} ${task.assigneeName ?? ''}`.toLowerCase().includes(kw);
  });
});

function tasksOfColumn(key: ColumnKey): Task[] {
  return visibleTasks.value.filter(task => columnOf(task) === key);
}

function setViewMode(value: string | number): void {
  viewMode.value = value === 'board' ? 'board' : 'list';
}

/* 筛选控件回调统一放宽联型再收窄（NSelect 的回调签名是 string | number | null） */
function setKeyword(value: string): void {
  keyword.value = value;
}

function setColumnFilter(value: string | number | null): void {
  columnFilter.value = value === null ? null : (value as ColumnKey);
}

function setPriorityFilter(value: string | number | null): void {
  priorityFilter.value = value === null ? null : (value as Priority);
}

function setOwnerFilter(value: string | number | null): void {
  ownerFilter.value = value === null ? null : String(value);
}

function resetFilters(): void {
  keyword.value = '';
  columnFilter.value = null;
  priorityFilter.value = null;
  ownerFilter.value = null;
}

/* ======================= 统计与展示辅助 ======================= */

/** 今天的 yyyy-MM-dd，用于与 planEnd 的日期部分做字符串比较 */
function todayText(): string {
  const now = new Date();
  const month = `${now.getMonth() + 1}`.padStart(2, '0');
  const day = `${now.getDate()}`.padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

const TODAY = todayText();

/** 后端 planEnd 可能是 'yyyy-MM-dd' 或带时分秒的 ISO，取前 10 位即可 */
function dueDateOf(task: Task): string {
  return task.planEnd ? task.planEnd.slice(0, 10) : '';
}

function isOverdue(task: Task): boolean {
  const due = dueDateOf(task);
  return task.status !== 'DONE' && Boolean(due) && due < TODAY;
}

const totalCount = computed(() => tasks.value.length);
const doingCount = computed(() => tasks.value.filter(task => task.status === 'DOING').length);
const doneCount = computed(() => tasks.value.filter(task => task.status === 'DONE').length);
const overdueCount = computed(() => tasks.value.filter(isOverdue).length);
const doneRate = computed(() => (totalCount.value ? Math.round((doneCount.value / totalCount.value) * 100) : 0));

/** 进度条配色：已完成绿、逾期红、其余蓝 */
function progressColor(task: Task): string {
  if (task.status === 'DONE') return '#18a058';
  if (isOverdue(task)) return '#d03050';
  return '#2080f0';
}

/** 进度取整并夹在 0-100，避免后端异常值把进度条画到框外 */
function progressOf(task: Task): number {
  return Math.min(100, Math.max(0, Math.round(Number(task.progress) || 0)));
}

/** 描述是富文本，列表/卡片里只展示去掉标签后的纯文本预览，不渲染 HTML */
function plainDescription(task: Task): string {
  return (task.description || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** 状态徽章颜色：沿用后端给状态定义的主题色 */
const STATUS_META: Record<TaskStatus, { label: string; color: string; bg: string }> = {
  DRAFT: { label: TASK_STATUS_LABEL.DRAFT, color: '#909399', bg: 'rgba(144, 147, 153, 0.12)' },
  TODO: { label: TASK_STATUS_LABEL.TODO, color: '#909399', bg: 'rgba(144, 147, 153, 0.12)' },
  DOING: { label: TASK_STATUS_LABEL.DOING, color: '#2080f0', bg: 'rgba(32, 128, 240, 0.10)' },
  SUBMITTED: { label: TASK_STATUS_LABEL.SUBMITTED, color: '#f0a020', bg: 'rgba(240, 160, 32, 0.14)' },
  AUDITING: { label: TASK_STATUS_LABEL.AUDITING, color: '#d03050', bg: 'rgba(208, 48, 80, 0.10)' },
  DONE: { label: TASK_STATUS_LABEL.DONE, color: '#18a058', bg: 'rgba(24, 160, 88, 0.10)' },
  PAUSED: { label: TASK_STATUS_LABEL.PAUSED, color: '#909399', bg: 'rgba(144, 147, 153, 0.12)' },
  CANCELLED: { label: TASK_STATUS_LABEL.CANCELLED, color: '#999999', bg: 'rgba(153, 153, 153, 0.12)' },
  VOID: { label: TASK_STATUS_LABEL.VOID, color: '#666666', bg: 'rgba(102, 102, 102, 0.12)' }
};

/* ======================= 拖拽改状态 ======================= */

const draggingId = ref<string | null>(null);
/** 正在落库的任务 id，阻止同一条任务被连续拖动造成请求乱序 */
const pendingId = ref<string | null>(null);

function onDragStart(event: DragEvent, task: Task): void {
  if (pendingId.value) return;
  draggingId.value = task.id;
  event.dataTransfer?.setData('text/plain', task.id);
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
}

function onDragEnd(): void {
  draggingId.value = null;
}

/**
 * 放下时先乐观更新本地状态，再调接口；
 * 失败则回滚原状态并提示 —— 不能让界面显示一个后端并不认可的状态。
 */
async function onDropColumn(column: ColumnKey): Promise<void> {
  const id = draggingId.value;
  draggingId.value = null;
  if (!id || pendingId.value) return;

  const task = tasks.value.find(row => row.id === id);
  if (!task) return;

  const target = COLUMN_TO_STATUS[column];
  if (task.status === target) return;

  const previous = task.status;
  const columnTitle = COLUMNS.find(col => col.key === column)?.title ?? '';
  task.status = target;
  pendingId.value = id;
  try {
    await updateTaskStatus(task.id, target);
    store.bump();
    message.success(`「${task.title}」已移至「${columnTitle}」`);
  } catch (e) {
    task.status = previous;
    message.error(e instanceof Error ? e.message : '状态更新失败，已回滚');
  } finally {
    pendingId.value = null;
  }
}

/* ======================= 新建 / 编辑 / 删除 ======================= */

const showForm = ref(false);
const editingTask = ref<Task | null>(null);

function openCreate(): void {
  editingTask.value = null;
  showForm.value = true;
}

function openEdit(task: Task): void {
  editingTask.value = task;
  showForm.value = true;
}

/**
 * 打开任务详情页（/collab-task/report/detail/:id?）。
 * 用新窗口打开：工作台保留在当前标签页，关掉详情就能回到原来的筛选/视图状态。
 * 与旧看板的打开方式保持一致，避免站内跳转把工作台整页顶掉。
 */
function openDetail(task: Task): void {
  window.open(`${window.location.origin}/collab-task/report/detail/${task.id}`, '_blank');
}

/** TaskFormDrawer 保存成功：关弹框 + 重取数据（新建与编辑都走这里） */
async function onTaskSaved(): Promise<void> {
  showForm.value = false;
  store.bump();
  await load();
}

async function removeTask(task: Task): Promise<void> {
  try {
    await deleteTask(task.id);
    store.bump();
    await load();
    message.success('任务已删除（可在回收站恢复）');
  } catch (e) {
    message.error(e instanceof Error ? e.message : '删除失败，请重试');
  }
}
</script>

<template>
  <div class="wb-page">
    <!-- 顶栏：标题 + 视图切换 + 新建任务（与旧看板同一个 TaskFormDrawer） -->
    <header class="wb-head">
      <div class="wb-head__titles">
        <h1 class="wb-head__title">任务进度工作台</h1>
      </div>

      <!--
        筛选条：与右侧「视图切换 / 新建任务」同处一行，位于它们左边。
        20261108-chenweihua：搜索框常驻，状态 / 优先级 / 负责人 / 重置收在折叠区里，
        点「展开筛选」才出现，顶栏不再被四五个控件挤成两行。
        折叠只影响渲染，已选值不丢；条件改动即时生效，所以折叠区里没有「查询」按钮。
        规范见 docs/20261108-可折叠筛选条实现指南.md。
      -->
      <section class="wb-filters">
        <NInput
          class="wb-filters__search"
          :value="keyword"
          size="small"
          round
          clearable
          placeholder="搜索标题 / 编号 / 负责人"
          @update:value="setKeyword"
        />

        <!--
          展开 / 收起筛选：原生 button，Enter / Space 交给浏览器，不手写键盘事件；
          高度、圆角与左侧 size="small" 的搜索框对齐，让两者看着是「一组」。
        -->
        <button
          type="button"
          class="wb-filters__toggle"
          :class="{ 'is-open': filtersOpen, 'is-active': !filtersOpen && filtersActive }"
          :aria-expanded="filtersOpen"
          :aria-label="filtersOpen ? '收起筛选' : '展开筛选'"
          :title="filtersOpen ? '收起筛选' : '展开筛选'"
          @click="filtersOpen = !filtersOpen"
        >
          <SvgIcon icon="mdi:filter-variant" class="wb-filters__icon" />
          <SvgIcon icon="mdi:chevron-down" class="wb-filters__icon wb-filters__toggle-arrow" />
        </button>

        <!-- 折叠区：默认不渲染 -->
        <div v-if="filtersOpen" class="wb-filters__more">
          <NSelect
            class="wb-filters__select"
            :value="columnFilter"
            :options="COLUMN_OPTIONS"
            size="small"
            clearable
            placeholder="状态"
            @update:value="setColumnFilter"
          />
          <NSelect
            class="wb-filters__select"
            :value="priorityFilter"
            :options="PRIORITY_OPTIONS"
            size="small"
            clearable
            placeholder="优先级"
            @update:value="setPriorityFilter"
          />
          <NSelect
            class="wb-filters__select"
            :value="ownerFilter"
            :options="ownerOptions"
            size="small"
            clearable
            filterable
            placeholder="负责人"
            @update:value="setOwnerFilter"
          />
          <NButton v-if="hasFilter" size="small" tertiary @click="resetFilters">重置</NButton>
        </div>

        <span class="wb-filters__count">
          共 {{ visibleTasks.length }} 项
          <template v-if="hasFilter">（已筛选）</template>
        </span>
      </section>

      <div class="wb-head__actions">
        <NSpin v-if="loading" size="small" />
        <NRadioGroup :value="viewMode" size="small" @update:value="setViewMode">
          <NRadioButton value="list">列表</NRadioButton>
          <NRadioButton value="board">看板</NRadioButton>
        </NRadioGroup>
        <NButton type="primary" size="small" @click="openCreate">+ 新建任务</NButton>
      </div>
    </header>

    <!-- 统计卡片 -->
    <section class="wb-stats">
      <div class="wb-stat">
        <span class="wb-stat__label">全部任务</span>
        <strong class="wb-stat__value">{{ totalCount }}</strong>
        <span class="wb-stat__hint">完成率 {{ doneRate }}%</span>
      </div>
      <div class="wb-stat">
        <span class="wb-stat__label">进行中</span>
        <strong class="wb-stat__value wb-stat__value--doing">{{ doingCount }}</strong>
        <span class="wb-stat__hint">正在推进</span>
      </div>
      <div class="wb-stat">
        <span class="wb-stat__label">已完成</span>
        <strong class="wb-stat__value wb-stat__value--done">{{ doneCount }}</strong>
        <span class="wb-stat__hint">已验收归档</span>
      </div>
      <div class="wb-stat">
        <span class="wb-stat__label">逾期</span>
        <strong class="wb-stat__value" :class="{ 'wb-stat__value--danger': overdueCount > 0 }">
          {{ overdueCount }}
        </strong>
        <span class="wb-stat__hint">未完成且已过计划结束日</span>
      </div>
    </section>

    <!-- 列表视图 -->
    <NCard v-if="viewMode === 'list'" :bordered="false" class="wb-card">
      <NEmpty v-if="!visibleTasks.length" description="暂无任务，点击右上角「新建任务」开始记录" />
      <table v-else class="wb-table">
        <thead>
          <tr>
            <th>任务</th>
            <th class="wb-table__owner">负责人</th>
            <th class="wb-table__priority">优先级</th>
            <th class="wb-table__status">状态</th>
            <th class="wb-table__progress">进度</th>
            <th class="wb-table__due">计划结束</th>
            <th class="wb-table__ops">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="task in visibleTasks" :key="task.id" :class="{ 'wb-table__row--done': task.status === 'DONE' }">
            <td>
              <div class="wb-item__title wb-item__title--link" @click="openDetail(task)">{{ task.title }}</div>
              <div v-if="plainDescription(task)" class="wb-item__note">{{ plainDescription(task) }}</div>
            </td>
            <td>{{ task.assigneeName || '未分配' }}</td>
            <td>
              <span class="wb-badge" :style="badgeStyle(priorityMeta(task.priority))">
                {{ priorityMeta(task.priority).label }}
              </span>
            </td>
            <td>
              <span class="wb-badge" :style="badgeStyle(STATUS_META[task.status])">
                {{ STATUS_META[task.status].label }}
              </span>
            </td>
            <td>
              <div class="wb-progress">
                <NProgress
                  type="line"
                  :percentage="progressOf(task)"
                  :height="6"
                  :show-indicator="false"
                  :color="progressColor(task)"
                />
                <span class="wb-progress__text">{{ progressOf(task) }}%</span>
              </div>
            </td>
            <td :class="{ 'wb-due--danger': isOverdue(task) }">{{ dueDateOf(task) || '未排期' }}</td>
            <td>
              <NSpace size="small" :wrap="false">
                <NButton text size="tiny" type="primary" @click="openDetail(task)">查看</NButton>
                <NButton text size="tiny" type="primary" @click="openEdit(task)">编辑</NButton>
                <NPopconfirm @positive-click="removeTask(task)">
                  <template #trigger>
                    <NButton text size="tiny" type="error">删除</NButton>
                  </template>
                  删除「{{ task.title }}」？删除后可在回收站恢复。
                </NPopconfirm>
              </NSpace>
            </td>
          </tr>
        </tbody>
      </table>
    </NCard>

    <!-- 看板视图：一列一个状态，卡片可拖到另一列，落库失败自动回滚 -->
    <div v-else class="wb-board">
      <section
        v-for="column in COLUMNS"
        :key="column.key"
        class="wb-col"
        :class="{ 'wb-col--dragging': draggingId !== null }"
        @dragover.prevent
        @drop="onDropColumn(column.key)"
      >
        <header class="wb-col__head">
          <span class="wb-col__dot" :style="{ background: column.color }" />
          <span class="wb-col__name">{{ column.title }}</span>
          <span class="wb-col__hint">{{ column.hint }}</span>
          <span class="wb-col__count" :style="{ color: column.color }">{{ tasksOfColumn(column.key).length }}</span>
        </header>

        <div class="wb-col__body">
          <article
            v-for="task in tasksOfColumn(column.key)"
            :key="task.id"
            class="wb-card-item"
            :class="{
              'wb-card-item--dragging': draggingId === task.id,
              'wb-card-item--done': task.status === 'DONE',
              'wb-card-item--pending': pendingId === task.id
            }"
            draggable="true"
            @dragstart="onDragStart($event, task)"
            @dragend="onDragEnd"
            @click="openDetail(task)"
          >
            <div class="wb-card-item__head">
              <span class="wb-badge" :style="badgeStyle(priorityMeta(task.priority))">
                {{ priorityMeta(task.priority).label }}
              </span>
              <span class="wb-card-item__title">{{ task.title }}</span>
            </div>
            <p v-if="plainDescription(task)" class="wb-card-item__note">{{ plainDescription(task) }}</p>
            <NProgress
              type="line"
              :percentage="progressOf(task)"
              :height="5"
              :show-indicator="false"
              :color="progressColor(task)"
            />
            <div class="wb-card-item__foot">
              <span>{{ task.assigneeName || '未分配' }}</span>
              <span :class="{ 'wb-due--danger': isOverdue(task) }">{{ dueDateOf(task) || '未排期' }}</span>
            </div>
            <div class="wb-card-item__ops" @click.stop>
              <NButton text size="tiny" type="primary" @click="openEdit(task)">编辑</NButton>
              <NPopconfirm @positive-click="removeTask(task)">
                <template #trigger>
                  <NButton text size="tiny" type="error">删除</NButton>
                </template>
                删除「{{ task.title }}」？删除后可在回收站恢复。
              </NPopconfirm>
            </div>
          </article>

          <p v-if="!tasksOfColumn(column.key).length" class="wb-col__empty">暂无任务</p>
        </div>
      </section>
    </div>

    <!-- 新建 / 编辑复用模块既有表单：字段、校验、附件上传全部由它负责 -->
    <TaskFormDrawer :show="showForm" :task="editingTask" @update:show="showForm = $event" @saved="onTaskSaved" />
  </div>
</template>

<style scoped>
.wb-page {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-height: calc(100vh - 140px);
  padding: 2px;
  background:
    radial-gradient(1200px 320px at 15% -80px, rgba(32, 128, 240, 0.07), transparent 60%),
    radial-gradient(900px 300px at 90% -60px, rgba(19, 168, 168, 0.06), transparent 60%), #f4f6f9;
  border-radius: 12px;
}

/* ===== 顶栏 ===== */
.wb-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px 16px;
  flex-wrap: wrap;
  padding: 12px 16px;
  background: rgba(255, 255, 255, 0.72);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(235, 238, 244, 0.9);
  border-radius: 14px;
  box-shadow: 0 1px 2px rgba(16, 24, 40, 0.04);
}

.wb-head__titles {
  display: flex;
  align-items: baseline;
  gap: 12px;
  flex-wrap: wrap;
  min-width: 0;
}

.wb-head__title {
  margin: 0;
  font-size: 19px;
  font-weight: 700;
  letter-spacing: 0.5px;
  color: #1f2937;
}

.wb-head__actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

/* ===== 统计卡片 ===== */
.wb-stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

/* 标签独占首行，数值与说明并排（说明贴在数值右侧），比原来的上下三行更紧凑 */
.wb-stat {
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: baseline;
  column-gap: 8px;
  row-gap: 2px;
  padding: 12px 16px;
  background: rgba(255, 255, 255, 0.9);
  border: 1px solid rgba(235, 238, 244, 0.9);
  border-radius: 14px;
  box-shadow: 0 1px 2px rgba(16, 24, 40, 0.04);
}

.wb-stat__label {
  grid-column: 1 / -1;
  font-size: 12.5px;
  color: #6b7280;
}

.wb-stat__value {
  font-size: 26px;
  line-height: 1.2;
  font-weight: 700;
  color: #1f2937;
}

.wb-stat__value--doing {
  color: #f0a020;
}

.wb-stat__value--done {
  color: #18a058;
}

.wb-stat__value--danger {
  color: #d03050;
}

.wb-stat__hint {
  font-size: 11.5px;
  color: #9aa2ad;
}

/* ===== 筛选条（位于顶栏右侧按钮组左边，自动靠右对齐） ===== */
.wb-filters {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-left: auto;
}

.wb-filters__search {
  width: 200px;
}

.wb-filters__select {
  width: 116px;
}

/* 折叠区：条件各自有固定宽度，放不下时随外层换行（与改造前的平铺行为一致） */
.wb-filters__more {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

/*
展开 / 收起筛选按钮：与左侧搜索框同高（28px，对应 size="small"），看着是一组。
hover 只变图标色与描边、不给底色 —— 收起时右侧控件整体消失会让本按钮移位，
指针静止不重算 :hover，底色会残留成「常驻按下」（日历域 CalendarSearchBar 同款坑）。
*/
.wb-filters__toggle {
  display: flex;
  flex-shrink: 0;
  gap: 2px;
  align-items: center;
  height: 28px;
  padding: 0 8px;
  color: inherit;
  cursor: pointer;
  background-color: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 6px;
  box-sizing: border-box;
}

.wb-filters__toggle:hover {
  color: rgb(var(--primary-color, 0 122 255));
  border-color: rgb(var(--primary-color, 0 122 255) / 0.35);
}

/* 键盘导航才画焦点环，鼠标点击后不留常驻描边 */
.wb-filters__toggle:focus-visible {
  outline: 1px solid rgb(var(--primary-color, 0 122 255));
  outline-offset: -1px;
}

/* 展开态：图标用主色 */
.wb-filters__toggle.is-open {
  color: rgb(var(--primary-color, 0 122 255));
}

/* 箭头：展开后翻 180°（收起朝下＝可展开，展开朝上＝可收起） */
.wb-filters__toggle :deep(.wb-filters__toggle-arrow) {
  transition: transform 0.15s ease;
}

.wb-filters__toggle.is-open :deep(.wb-filters__toggle-arrow) {
  transform: rotate(180deg);
}

/*
收起后仍有筛选条件生效的提示点。
画在按钮上：收起态整条筛选条只剩「搜索框 + 这个按钮」，提示放这儿才看得见。
*/
.wb-filters__toggle.is-active::after {
  width: 5px;
  height: 5px;
  content: '';
  background-color: rgb(var(--primary-color, 0 122 255));
  border-radius: 50%;
}

/*
图标统一 16px。
必须走 :deep()：SvgIcon 自己带了一个空的 <style scoped>，
它渲染出的根 <svg> 只挂 svg-icon 那个组件的 scope 属性，不挂本组件的 ——
写成 .wb-filters__icon 会被编译成 .wb-filters__icon[data-v-xxx]，一条也匹配不上。
*/
.wb-filters__toggle :deep(.wb-filters__icon) {
  font-size: 16px;
}

.wb-filters__count {
  margin-left: auto;
  font-size: 12.5px;
  color: #6b7280;
}

/* ===== 列表视图 ===== */
.wb-card {
  flex: 1;
  background: rgba(255, 255, 255, 0.9);
  border: 1px solid rgba(235, 238, 244, 0.9);
  border-radius: 14px;
}

.wb-card :deep(.n-card__content) {
  padding: 12px;
}

.wb-table {
  width: 100%;
  border-collapse: collapse;
  /* 固定布局：列宽由表头决定，任务标题列拿剩余宽度并用省略号截断，
     这样单元格内容可以一律 single-line，且长标题不会把表格横向撑爆 */
  table-layout: fixed;
  font-size: 13px;
  color: #1f2937;
}

.wb-table th,
.wb-table td {
  padding: 10px 12px;
  text-align: left;
  vertical-align: middle;
  border-bottom: 1px solid rgba(235, 238, 244, 0.9);
}

/* 单元格内容一律单行：负责人、状态、日期等被挤成两行会让整张表高低不齐 */
.wb-table td {
  white-space: nowrap;
}

.wb-table th {
  font-size: 12.5px;
  font-weight: 600;
  color: #6b7280;
  white-space: nowrap;
}

.wb-table tbody tr:hover {
  background: rgba(32, 128, 240, 0.03);
}

/* 已完成的行整体减淡，让未完成的工作更容易被找到 */
.wb-table__row--done .wb-item__title {
  color: #9aa2ad;
}

/* 固定布局下这些列必须给明确宽度（写 1% 会被压成十几像素导致文字溢出） */
.wb-table__owner {
  width: 110px;
}

.wb-table__priority {
  width: 96px;
}

.wb-table__status {
  width: 90px;
}

.wb-table__progress {
  width: 150px;
}

.wb-table__due {
  width: 110px;
}

.wb-table__ops {
  width: 150px;
}

.wb-table__owner,
.wb-table__priority,
.wb-table__status,
.wb-table__due,
.wb-table__ops {
  white-space: nowrap;
}

.wb-item__title {
  overflow: hidden;
  font-weight: 600;
  color: #1f2937;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 标题可点进任务详情：给出指针与悬停反馈，让「能点」这件事可被感知 */
.wb-item__title--link {
  cursor: pointer;
}

.wb-item__title--link:hover {
  color: #2080f0;
}

/* 描述只留一行预览，避免富文本把表格撑高 */
.wb-item__note {
  margin-top: 2px;
  overflow: hidden;
  font-size: 12px;
  color: #8f959e;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.wb-progress {
  display: flex;
  align-items: center;
  gap: 8px;
}

.wb-progress__text {
  flex-shrink: 0;
  width: 34px;
  font-size: 12px;
  color: #6b7280;
}

.wb-badge {
  display: inline-block;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 12px;
  line-height: 20px;
  white-space: nowrap;
}

.wb-due--danger {
  color: #d03050;
  font-weight: 600;
}

/* ===== 看板视图 ===== */
.wb-board {
  display: flex;
  gap: 12px;
  align-items: stretch;
  overflow-x: auto;
  padding: 4px 2px 14px;
}

.wb-col {
  display: flex;
  flex-direction: column;
  flex: 1 0 240px;
  min-width: 240px;
  max-width: 100%;
  background: rgba(255, 255, 255, 0.9);
  border: 1px solid rgba(235, 238, 244, 0.9);
  border-radius: 14px;
  box-shadow: 0 1px 2px rgba(16, 24, 40, 0.04);
  transition: background 0.15s ease;
}

/* 拖动中把所有列染成浅蓝，提示「这些位置都能放」 */
.wb-col--dragging {
  background: rgba(32, 128, 240, 0.03);
}

.wb-col__head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-bottom: 1px solid rgba(235, 238, 244, 0.9);
}

.wb-col__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.wb-col__name {
  font-size: 13px;
  font-weight: 600;
  color: #1f2937;
}

.wb-col__hint {
  font-size: 11.5px;
  color: #9aa2ad;
  white-space: nowrap;
}

.wb-col__count {
  margin-left: auto;
  padding: 0 8px;
  border-radius: 999px;
  font-size: 12px;
  line-height: 20px;
  background: rgba(244, 246, 249, 0.9);
}

.wb-col__body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 10px;
  min-height: 160px;
  overflow-y: auto;
}

.wb-col__empty {
  margin: 0;
  padding: 18px 8px;
  text-align: center;
  font-size: 12px;
  color: #b4bac2;
  border: 1px dashed rgba(235, 238, 244, 0.9);
  border-radius: 10px;
}

.wb-card-item {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  background: #fff;
  border: 1px solid rgba(235, 238, 244, 0.9);
  border-radius: 10px;
  box-shadow: 0 1px 2px rgba(16, 24, 40, 0.04);
  cursor: grab;
}

.wb-card-item--dragging {
  opacity: 0.5;
  cursor: grabbing;
}

/* 落库中的卡片降透明度，提示「这一张还在等后端确认」 */
.wb-card-item--pending {
  opacity: 0.75;
}

.wb-card-item--done {
  background: rgba(24, 160, 88, 0.04);
}

.wb-card-item__head {
  display: flex;
  align-items: flex-start;
  gap: 6px;
}

.wb-card-item__title {
  font-size: 13px;
  font-weight: 600;
  line-height: 1.35;
  color: #1f2937;
  word-break: break-word;
}

/* 卡片同样只给两行描述预览，长文本不展开 */
.wb-card-item__note {
  margin: 0;
  overflow: hidden;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  font-size: 12px;
  line-height: 1.4;
  color: #8f959e;
  word-break: break-word;
}

.wb-card-item__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  color: #6b7280;
}

.wb-card-item__ops {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
}

/* ===== 窄屏：统计卡两列、看板横向滚动，避免挤压内容 ===== */
@media (max-width: 960px) {
  .wb-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .wb-filters__count {
    margin-left: 0;
  }
}
</style>
