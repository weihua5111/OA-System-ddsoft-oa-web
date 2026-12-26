<script setup lang="ts">
/**
 * 任务进度工作台（独立路由 /collab-task/workbench）
 *
 * 20261107-chenweihua：本页接管原「看板任务面板」（/collab-task/lifecycle/create/board），
 * 成为协同任务模块唯一的进度视图：
 *
 * - 读取：`fetchViewKanban()` —— 与旧看板同源，后端按状态分好组返回当前筛选下的全量任务
 *   （接口不带分页上限，统计/看板/列表都基于同一份数据）。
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
import { computed, onMounted, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NDatePicker,
  NEmpty,
  NInput,
  NModal,
  NPagination,
  NPopconfirm,
  NProgress,
  NRadioButton,
  NRadioGroup,
  NSelect,
  NSpace,
  NSpin,
  useMessage
} from 'naive-ui';
import {
  copyTask,
  deleteTask,
  fetchViewKanban,
  saveTemplateFromTask,
  updateTask,
  updateTaskStatus
} from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import { usePerms } from '@/views/collab-task/composables/usePerms';
import { getCurrentUserId } from '@/views/collab-task/composables/currentUser';
import type { Priority, Task, TaskStatus } from '@/types/api/collab-task';
import { TASK_STATUS_LABEL, TASK_STATUS_NEXT } from '@/types/api/collab-task';
import SvgIcon from '@/components/custom/svg-icon.vue';
import TaskFormDrawer from '@/views/collab-task/components/TaskFormDrawer.vue';
import TaskBoard from '@/views/collab-task/components/TaskBoard.vue';
import { useAiPageBridge } from '@/views/_business/ai/embed/pageBridge';

defineOptions({ name: 'CollabTaskWorkbench' });

const message = useMessage();
const store = useCollabTaskStore();
/** 按钮级权限（P0-03）：服务端权限集判定，无权限按钮隐藏、拖拽拦截 */
const { can } = usePerms();

/* 列定义（与后端状态一一映射） */

type ColumnKey = 'backlog' | 'todo' | 'doing' | 'review' | 'done';

interface ColumnDef {
  key: ColumnKey;
  title: string;
  hint: string;
  color: string;
}

const COLUMNS: ColumnDef[] = [
  { key: 'backlog', title: '待办池', hint: '草稿 / 已暂停', color: '#8f959e' },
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

/* 优先级徽章 */

/** 后端优先级 1低 2中 3高 4紧急 → 看板习惯的 P3/P2/P1/P0 */
const PRIORITY_META: Record<Priority, { label: string; color: string; bg: string }> = {
  4: { label: 'P0 紧急', color: '#d03050', bg: 'rgba(208, 48, 80, 0.10)' },
  3: { label: 'P1 高', color: '#f0a020', bg: 'rgba(240, 160, 32, 0.14)' },
  2: { label: 'P2 中', color: '#2080f0', bg: 'rgba(32, 128, 240, 0.10)' },
  1: { label: 'P3 低', color: '#8f959e', bg: 'rgba(143, 149, 158, 0.14)' }
};

/**
 * 优先级归一：后端接口把枚举序列化成字符串（如 "3"），而 NSelect 选项值是数字，
 * 不转数字会因严格相等匹配不到选项而直接显示原始数字，筛选也会失效。
 */
function priorityOf(task: Task): Priority {
  const n = Number(task.priority);
  return (n >= 1 && n <= 4 ? n : 2) as Priority;
}

/** 优先级可能缺失（后端列可空），缺失按「中」展示，避免徽章空白 */
function priorityMeta(priority?: number | string): { label: string; color: string; bg: string } {
  const n = Number(priority);
  return PRIORITY_META[(n >= 1 && n <= 4 ? n : 2) as Priority];
}

const PRIORITY_OPTIONS = ([4, 3, 2, 1] as Priority[]).map(value => ({
  label: PRIORITY_META[value].label,
  value
}));

function badgeStyle(meta: { color: string; bg: string }): Record<string, string> {
  return { color: meta.color, background: meta.bg };
}

/* 数据加载 */

const tasks = ref<Task[]>([]);
const loading = ref(false);
// 20261130：模块页跳转带来的关联业务预筛选（bizType/bizId）。
// 20261206-chenweihua：提前声明——load 要把它下沉到后端取数，保证拿到的是筛选后的完整集合。
const bizFilter = ref<string | null>(null);
const bizTypeFilter = ref<string | null>(null);

/**
 * 只保留能落到列里的任务（CANCELLED/VOID 丢弃）。
 * `fetchViewKanban` 返回的是「状态 → 任务数组」的分组对象，这里拍平成一维，
 * 列内顺序交给 computed 按状态过滤，省掉一份重复的响应式结构。
 *
 * 20261206-chenweihua：看板接口按「当前筛选条件」返回全量分组（后端 loadAll 不带 LIMIT），
 * 不存在 500 条截断，因此不再需要「超过单页上限」的提示；列表视图的分页是对这份全量数据的前端分页。
 */
async function load(): Promise<void> {
  loading.value = true;
  try {
    // 20261206-chenweihua：模块页跳转带来的 biz 预筛选下沉到后端，筛选后拿到的就是目标任务的完整集合
    const groups =
      (
        await fetchViewKanban({
          bizType: bizTypeFilter.value || undefined,
          bizId: bizFilter.value || undefined
        })
      ).data || {};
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
// 20261115-chenweihua 其它页签改任务后 bump()，这里不 watch 就会一直展示旧数据（多视图同源口径）
watch(() => store.version, load);

/* 视图切换与筛选 */

const viewMode = ref<'list' | 'board'>('list');
const keyword = ref('');
const columnFilter = ref<ColumnKey | null>(null);
const priorityFilter = ref<Priority | null>(null);
const ownerFilter = ref<string | null>(null);
/** 20261130-chenweihua：来源筛选（CRM 客户管理 / PM 项目管理 / COLLAB 任务中心原生） */
const sourceFilter = ref<string | null>(null);
const SOURCE_OPTIONS = [
  { label: '任务中心', value: 'COLLAB' },
  { label: 'CRM 客户管理', value: 'CRM' },
  { label: '项目管理', value: 'PM' }
];
// 20261130：支持从 CRM / 项目页跳转过来时带 ?source=CRM|PM&bizId=xxx 预筛选
{
  const params = new URLSearchParams(window.location.search);
  const fromUrl = params.get('source');
  if (fromUrl && SOURCE_OPTIONS.some(o => o.value === fromUrl)) {
    sourceFilter.value = fromUrl;
  }
  const bizId = params.get('bizId');
  if (bizId) bizFilter.value = bizId;
  const bizType = params.get('bizType');
  if (bizType) bizTypeFilter.value = bizType;
}

/** 任务范围页签（P1-08）：在已加载的全量任务集上做前端过滤 */
type ScopeKey = 'all' | 'mine' | 'created' | 'participated' | 'cc' | 'recent';
const scope = ref<ScopeKey>('all');
const SCOPE_OPTIONS: { label: string; value: ScopeKey }[] = [
  { label: '全部任务', value: 'all' },
  { label: '我负责的', value: 'mine' },
  { label: '我创建的', value: 'created' },
  { label: '我参与的', value: 'participated' },
  { label: '抄送我的', value: 'cc' },
  { label: '最近访问', value: 'recent' }
];

function inScope(task: Task): boolean {
  const me = getCurrentUserId();
  switch (scope.value) {
    case 'mine':
      return task.assigneeId === me;
    case 'created':
      return task.creatorId === me;
    case 'participated':
      return (task.participantIds || []).includes(me);
    case 'cc':
      return (task.ccIds || []).includes(me);
    case 'recent':
      return store.recentVisits.some(v => v.id === task.id);
    default:
      return true;
  }
}

/** 列表分页（P1-09） */
const page = ref(1);
const pageSize = ref(20);

/**
 * 20261108-chenweihua：折叠区（状态 / 优先级 / 负责人 / 重置）是否展开，默认收起。
 * <p>
 * 搜索框常驻，其余条件点「展开筛选」才出现；收起只是把条件移出渲染树，不清已选值，
 * 重新展开接着用。做法与 {@code TaskQueryBar} 的 collapsible 分支一致，
 * 规范见 docs/20261108-可折叠筛选条实现指南.md。
 */
const filtersOpen = ref(false);

/**
 * 负责人候选：按 assigneeId 去重（而不是姓名）——同名同姓的两个人必须能分开筛选。
 * 姓名仅用于展示；重名时追加 ID 后缀消歧。未分配任务归入空 ID 一档。
 */
const ownerOptions = computed(() => {
  const byId = new Map<string, string>();
  tasks.value.forEach(task => {
    const id = task.assigneeId || '';
    if (!byId.has(id)) byId.set(id, task.assigneeName?.trim() || (id ? `用户${id}` : '未分配'));
  });
  const nameCount = new Map<string, number>();
  byId.forEach(name => nameCount.set(name, (nameCount.get(name) || 0) + 1));
  return [...byId.entries()]
    .map(([value, name]) => ({
      label: value && (nameCount.get(name) || 0) > 1 ? `${name}（${value}）` : name,
      value
    }))
    .sort((a, b) => a.label.localeCompare(b.label, 'zh-CN'));
});

/**
 * 收起态下是否仍有筛选条件在生效（给展开按钮画主色提示点用）。
 * <p>
 * 只看折叠区里的条件：它们为空即等价于不加过滤。关键词常驻在折叠区外，
 * 界面上一直看得见，所以不计入这里，免得收起态凭空多出一个提示点。
 */
const filtersActive = computed(
  () =>
    columnFilter.value !== null ||
    priorityFilter.value !== null ||
    ownerFilter.value !== null ||
    sourceFilter.value !== null ||
    bizFilter.value !== null ||
    bizTypeFilter.value !== null
);

const hasFilter = computed(() => Boolean(keyword.value.trim()) || filtersActive.value);

function columnOf(task: Task): ColumnKey | null {
  return STATUS_TO_COLUMN[task.status] ?? null;
}

/** 下拉筛选匹配：未选（null）恒通过，选中则要求实际值相等 */
function matchFilter(selected: string | null, actual: string): boolean {
  return selected === null || actual === selected;
}

/** 单条任务是否通过当前筛选条件（范围/列/优先级/负责人/来源/业务/关键字） */
function matchesVisible(task: Task, kw: string): boolean {
  if (!inScope(task)) return false;
  if (columnFilter.value && columnOf(task) !== columnFilter.value) return false;
  if (priorityFilter.value !== null && priorityOf(task) !== priorityFilter.value) return false;
  if (!matchFilter(ownerFilter.value, task.assigneeId || '')) return false;
  if (!matchFilter(sourceFilter.value, task.source || 'COLLAB')) return false;
  if (!matchFilter(bizFilter.value, task.bizId || '')) return false;
  if (!matchFilter(bizTypeFilter.value, task.bizType || '')) return false;
  if (!kw) return true;
  return `${task.title} ${task.code ?? ''} ${task.assigneeName ?? ''}`.toLowerCase().includes(kw);
}

const visibleTasks = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  return tasks.value.filter(task => matchesVisible(task, kw));
});

/* 列表树形层级（父子任务，参考部门管理树表的组树做法） */

/** 树节点：任务本体 + 直接子节点（按 parentId 在「已筛选任务集」内组装） */
interface TaskNode {
  task: Task;
  children: TaskNode[];
}

/**
 * 把筛选后的一维任务集组装成树：
 * - parentId 能在当前集合里找到 → 挂到父节点下，子任务紧跟父任务展示；
 * - 找不到（父任务被筛掉 / 超出加载上限 / 本身是顶级）→ 作为根节点，保证筛选结果不丢行。
 * 后端已按 sortOrder,id 排序，Map 保持插入顺序，组树后同级相对顺序不变。
 */
const treeRoots = computed<TaskNode[]>(() => {
  const nodes = new Map<string, TaskNode>();
  visibleTasks.value.forEach(task => nodes.set(task.id, { task, children: [] }));
  const roots: TaskNode[] = [];
  nodes.forEach(node => {
    const parent = node.task.parentId ? nodes.get(node.task.parentId) : undefined;
    // parent !== node 防自引用；互为父子的环会整体脱离根集而不被渲染（后端限制最多 5 层，正常不会出现）
    if (parent && parent !== node) parent.children.push(node);
    else roots.push(node);
  });
  return roots;
});

/** 处于收起态的父任务 id 集合（默认全部展开，下级任务直接可见）；整体替换 Set 以触发响应式 */
const collapsedIds = ref(new Set<string>());

/** 展开 / 收起某个父任务的子树 */
function toggleExpand(id: string): void {
  const next = new Set(collapsedIds.value);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  collapsedIds.value = next;
}

/** 分页按「根任务」切片：子任务永远跟随父任务同页展示，不会被分页拆散（看板视图不分页，不受影响） */
const pagedRoots = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return treeRoots.value.slice(start, start + pageSize.value);
});

/** 表格行：深度优先拍平后的节点，带缩进深度、直接子任务数、树形连接线信息 */
interface TreeRow {
  task: Task;
  depth: number;
  childCount: number;
  /** 祖先各层的竖向连接线是否延续（长度 = depth；最后一项是父级槽位，不参与全高竖线） */
  guides: boolean[];
  /** 是否为其父节点的最后一个子任务（决定拐角竖线是否在中心处收尾） */
  isLast: boolean;
}

/**
 * 当前页的展示行 = 根任务子树深度优先拍平；收起的父任务跳过其子树。
 * guides 逐层传递：子节点继承父节点各层「是否还有后续兄弟」的竖线，并追加父节点自身的延续状态。
 */
const pagedRows = computed<TreeRow[]>(() => {
  const rows: TreeRow[] = [];
  interface WalkCtx {
    depth: number;
    guides: boolean[];
    isLast: boolean;
  }
  const walk = (node: TaskNode, ctx: WalkCtx): void => {
    rows.push({
      task: node.task,
      depth: ctx.depth,
      childCount: node.children.length,
      guides: ctx.guides,
      isLast: ctx.isLast
    });
    if (collapsedIds.value.has(node.task.id)) return;
    const total = node.children.length;
    node.children.forEach((child, i) =>
      walk(child, { depth: ctx.depth + 1, guides: [...ctx.guides, !ctx.isLast], isLast: i === total - 1 })
    );
  };
  pagedRoots.value.forEach(root => walk(root, { depth: 0, guides: [], isLast: true }));
  return rows;
});

// 筛选/范围变化回到第一页，避免停在空页
watch([scope, columnFilter, priorityFilter, ownerFilter, sourceFilter, bizFilter, bizTypeFilter, keyword], () => {
  page.value = 1;
});

// 20261206-chenweihua：biz 预筛选决定后端取数范围，清除后需回全量重新加载，否则数据仍停在项目范围内
watch([bizFilter, bizTypeFilter], load);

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

function setSourceFilter(value: string | number | null): void {
  sourceFilter.value = value === null ? null : String(value);
}

function resetFilters(): void {
  keyword.value = '';
  columnFilter.value = null;
  priorityFilter.value = null;
  ownerFilter.value = null;
  sourceFilter.value = null;
  bizFilter.value = null;
  bizTypeFilter.value = null;
}

/* 统计与展示辅助 */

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

/* 拖拽改状态（M4：统一 TaskBoard，pointer 拖拽兼容触屏） */

const BOARD_COLUMNS = COLUMNS.map(col => ({
  key: col.key,
  title: col.title,
  color: col.color,
  statuses: (col.key === 'backlog' ? ['DRAFT', 'PAUSED'] : [COLUMN_TO_STATUS[col.key]]) as TaskStatus[]
}));

/**
 * 乐观更新本地状态再调接口；失败回滚 —— 不能让界面显示后端并不认可的状态。
 * TaskBoard 以列首状态作为目标；待办池含 DRAFT/PAUSED，暂停任务拖回不改状态。
 */
async function onBoardMove(taskId: string, target: TaskStatus): Promise<void> {
  if (!can('task:update')) {
    message.warning('无任务编辑权限，无法拖拽改状态');
    return;
  }
  const task = tasks.value.find(row => row.id === taskId);
  if (!task || task.status === target) return;
  if (task.status === 'PAUSED' && target === 'DRAFT') return;

  // 「评审中」列含 待提交/待验收：进行中拖入先落「待提交」（状态机不允许 进行中 直跳 待验收），待提交再拖入才落「待验收」
  const nextStatus: TaskStatus = target === 'AUDITING' && task.status === 'DOING' ? 'SUBMITTED' : target;
  if (!TASK_STATUS_NEXT[task.status].includes(nextStatus)) {
    message.warning(
      `「${task.title}」当前为「${TASK_STATUS_LABEL[task.status]}」，不能直接移至「${TASK_STATUS_LABEL[nextStatus]}」`
    );
    return;
  }

  const previous = task.status;
  const columnTitle =
    COLUMNS.find(col => BOARD_COLUMNS.find(b => b.key === col.key)?.statuses[0] === target)?.title ?? '';
  task.status = nextStatus;
  try {
    await updateTaskStatus(task.id, nextStatus);
    store.bump();
    message.success(`「${task.title}」已移至「${columnTitle}」`);
  } catch (e) {
    task.status = previous;
    message.error(e instanceof Error ? e.message : '状态更新失败，已回滚');
  }
}

/* 新建 / 编辑 / 删除 */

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
  // 20261206-chenweihua：CRM 任务与总表同一行，评论/附件/动态仍由 CRM 详情维护，
  // 直接打开 CRM 详情，避免统一详情页出现空评论/空附件。
  if (task.source === 'CRM' && task.sourceUrl) {
    window.open(`${window.location.origin}${task.sourceUrl}`, '_blank');
    return;
  }
  window.open(`${window.location.origin}/collab-task/report/detail/${task.id}`, '_blank');
}

/** 20261130：来源标签文案 */
function sourceLabel(source?: string): string {
  if (source === 'CRM') return 'CRM';
  if (source === 'PM') return '项目';
  return '任务中心';
}

/** 20261130：点击来源标签回跳到 CRM / 项目里的原任务（新窗口，保留工作台状态） */
function openSource(task: Task): void {
  const url = task.sourceUrl;
  if (!url) return;
  window.open(`${window.location.origin}${url}`, '_blank');
}

/** TaskFormDrawer 保存成功：关弹框 + bump 触发 watch 重取（新建与编辑都走这里） */
function onTaskSaved(): void {
  showForm.value = false;
  store.bump();
}

async function removeTask(task: Task): Promise<void> {
  try {
    await deleteTask(task.id);
    store.bump();
    message.success('任务已删除（可在回收站恢复）');
  } catch (e) {
    message.error(e instanceof Error ? e.message : '删除失败，请重试');
  }
}

/** 复制任务（P1-13：默认带子树/检查项/成员） */
async function duplicateTask(task: Task): Promise<void> {
  try {
    await copyTask(task.id, true);
    store.bump();
    message.success(`「${task.title}」已复制（含子任务/检查项/成员）`);
  } catch (e) {
    message.error(e instanceof Error ? e.message : '复制失败，请重试');
  }
}

/** 行内编辑（P3-09）：优先级/计划截止直接改，免开抽屉 */
async function inlinePriority(task: Task, v: Priority) {
  try {
    await updateTask(task.id, { priority: v }, '列表行内调整优先级');
    task.priority = v;
    store.bump();
  } catch (e) {
    message.error(e instanceof Error ? e.message : '优先级更新失败');
  }
}

async function inlineDue(task: Task, v: string | null) {
  try {
    await updateTask(task.id, { planEnd: v || undefined }, '列表行内调整截止');
    task.planEnd = v || undefined;
    store.bump();
  } catch (e) {
    message.error(e instanceof Error ? e.message : '截止日更新失败');
  }
}

/** 存为模板（P2-03） */
const showTemplate = ref(false);
const templateTask = ref<Task | null>(null);
const templateName = ref('');

function openTemplate(task: Task) {
  templateTask.value = task;
  templateName.value = `${task.title} 模板`;
  showTemplate.value = true;
}

async function saveTemplate() {
  if (!templateTask.value || !templateName.value.trim()) {
    message.warning('请填写模板名称');
    return;
  }
  try {
    await saveTemplateFromTask(templateTask.value.id, templateName.value.trim());
    showTemplate.value = false;
    message.success('已保存为模板（含子任务/检查项），可在配置中心使用');
  } catch (e) {
    message.error(e instanceof Error ? e.message : '保存模板失败');
  }
}

/** 页面动作桥（W0-09）：按 id/code/title 在当前已加载任务中定位任务 */
function findTaskRow(args: Record<string, unknown>): Task {
  const id = typeof args.id === 'string' ? args.id.trim() : '';
  const title = typeof args.title === 'string' ? args.title.trim() : '';
  const target = tasks.value.find(row => (id && (row.id === id || row.code === id)) || (title && row.title === title));
  if (!target) throw new Error('当前工作台未找到该任务，请先刷新或调整筛选');
  return target;
}

useAiPageBridge({
  context: () => ({
    page: '任务进度工作台',
    viewMode: viewMode.value,
    scope: scope.value,
    keyword: keyword.value,
    taskCount: tasks.value.length,
    visibleCount: visibleTasks.value.length
  }),
  actions: [
    {
      code: 'task_workbench.filter',
      name: '筛选工作台任务',
      description:
        '按关键词、范围、状态列、优先级筛选任务，参数：{"keyword":"关键词"}，{"scope":"all|mine|created|participated|cc|recent"}，{"column":"backlog|todo|doing|review|done"}，{"priority":1|2|3|4}，留空表示清除',
      confirmText: '确认调整工作台筛选条件？',
      run: args => {
        if (typeof args.keyword === 'string') keyword.value = args.keyword.trim();
        if (typeof args.scope === 'string') {
          const next = args.scope.trim();
          if (next && !SCOPE_OPTIONS.some(opt => opt.value === next)) {
            throw new Error(`不支持的任务范围：${args.scope}，可选值 ${SCOPE_OPTIONS.map(opt => opt.value).join('/')}`);
          }
          scope.value = (next || 'all') as ScopeKey;
        }
        if (typeof args.column === 'string') {
          const next = args.column.trim();
          if (next && !COLUMN_OPTIONS.some(opt => opt.value === next)) {
            throw new Error(`不支持的状态列：${args.column}，可选值 ${COLUMN_OPTIONS.map(opt => opt.value).join('/')}`);
          }
          columnFilter.value = (next || null) as ColumnKey | null;
        }
        if (args.priority !== undefined && args.priority !== null && args.priority !== '') {
          const priority = Number(args.priority);
          if (![1, 2, 3, 4].includes(priority)) throw new Error('优先级只支持 1-4（1低 2中 3高 4紧急）');
          priorityFilter.value = priority as Priority;
        }
        return `已筛选：关键词=${keyword.value || '全部'}，范围=${scope.value}，状态列=${columnFilter.value || '全部'}，命中 ${visibleTasks.value.length} 条`;
      }
    },
    {
      code: 'task_workbench.reset_filter',
      name: '重置工作台筛选',
      description: '清空关键词、范围、状态列、优先级、来源与业务筛选，参数：{}',
      confirmText: '确认重置工作台筛选条件？',
      run: () => {
        resetFilters();
        return `已重置筛选条件，命中 ${visibleTasks.value.length} 条任务`;
      }
    },
    {
      code: 'task_workbench.refresh',
      name: '刷新工作台任务',
      description: '重新加载工作台全量任务，参数：{}',
      confirmText: '确认刷新工作台任务？',
      run: async () => {
        await load();
        return `已刷新，共 ${tasks.value.length} 条任务`;
      }
    },
    {
      code: 'task_workbench.create',
      name: '打开新建任务',
      description: '打开新建任务弹框（需要 task:create 权限），参数：{}',
      confirmText: '确认打开新建任务表单？',
      run: () => {
        if (!can('task:create')) throw new Error('当前账号无任务新建权限');
        openCreate();
        return '已打开新建任务表单';
      }
    },
    {
      code: 'task_workbench.open_edit',
      name: '编辑工作台任务',
      description:
        '按任务 ID/编号或标题打开任务编辑弹框（需要 task:update 权限），参数：{"id":"任务ID或编号"} 或 {"title":"任务标题"}',
      confirmText: '确认打开该任务的编辑表单？',
      run: args => {
        const target = findTaskRow(args);
        if (!can('task:update')) throw new Error('当前账号无任务编辑权限');
        openEdit(target);
        return `已打开「${target.title}」编辑表单`;
      }
    },
    {
      code: 'task_workbench.open_detail',
      name: '查看工作台任务详情',
      description: '按任务 ID/编号或标题在新窗口打开任务详情页，参数：{"id":"任务ID或编号"} 或 {"title":"任务标题"}',
      confirmText: '确认在新窗口打开该任务详情？',
      run: args => {
        const target = findTaskRow(args);
        openDetail(target);
        return `已在新窗口打开「${target.title}」任务详情`;
      }
    },
    {
      code: 'task_workbench.move_status',
      name: '调整任务状态',
      description:
        '按后端状态机把任务移动到目标状态（需要 task:update 权限），参数：{"id":"任务ID或编号"} 或 {"title":"任务标题"}，{"status":"DRAFT|TODO|DOING|SUBMITTED|AUDITING|DONE"}',
      confirmText: '状态更新会写入任务并通知相关人，确认更新？',
      run: async args => {
        const target = findTaskRow(args);
        const status = typeof args.status === 'string' ? args.status.trim().toUpperCase() : '';
        const allowedStatuses: TaskStatus[] = ['DRAFT', 'TODO', 'DOING', 'SUBMITTED', 'AUDITING', 'DONE'];
        if (!allowedStatuses.includes(status as TaskStatus)) {
          throw new Error(`不支持的任务状态：${status || '(空)'}，可选值 ${allowedStatuses.join('/')}`);
        }
        if (!can('task:update')) throw new Error('当前账号无任务编辑权限');
        const previous = target.status;
        if (previous === status) throw new Error('任务已处于该状态');
        await onBoardMove(target.id, status as TaskStatus);
        if (target.status === previous) {
          throw new Error(`「${target.title}」状态未变更（可能流转不合法、无权限或接口失败），请查看页面提示`);
        }
        return `已将「${target.title}」状态更新为 ${target.status}`;
      }
    }
  ]
});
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
        <NSelect
          class="wb-filters__select"
          :value="scope"
          :options="SCOPE_OPTIONS"
          size="small"
          style="width: 130px"
          @update:value="(v: ScopeKey) => (scope = v)"
        />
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
          <NSelect
            class="wb-filters__select"
            :value="sourceFilter"
            :options="SOURCE_OPTIONS"
            size="small"
            clearable
            placeholder="来源"
            @update:value="setSourceFilter"
          />
          <NButton v-if="hasFilter" size="small" tertiary @click="resetFilters">重置</NButton>
        </div>

        <span v-if="bizTypeFilter" class="wb-biz-chip" title="来自模块任务面板的预筛选，点击清除">
          {{ bizTypeFilter }}
          <span class="wb-biz-chip__x" @click="bizTypeFilter = null">✕</span>
        </span>
        <span v-if="bizFilter" class="wb-biz-chip" title="来自项目/业务页的预筛选，点击清除">
          业务 #{{ bizFilter }}
          <span class="wb-biz-chip__x" @click="bizFilter = null">✕</span>
        </span>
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
        <NButton v-if="can('task:create')" type="primary" size="small" @click="openCreate">+ 新建任务</NButton>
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
          <tr
            v-for="row in pagedRows"
            :key="row.task.id"
            :class="{ 'wb-table__row--done': row.task.status === 'DONE' }"
          >
            <td class="wb-table__task">
              <!-- 树形连接线：按层级定位、贯穿整行高度，行与行之间连续（父级下行线 + 祖先竖线 + 父级拐角线） -->
              <div
                class="wb-tree__guides"
                aria-hidden="true"
                :style="{ '--arrow-y': plainDescription(row.task) ? '21px' : '25px' }"
              >
                <!-- 父任务 → 子任务的下行连接线：从展开箭头正下方垂落到行底，与首个子任务的拐角线无缝衔接 -->
                <i
                  v-if="row.childCount && !collapsedIds.has(row.task.id)"
                  class="wb-tree__down"
                  :style="{ left: `${row.depth * 20 + 9}px` }"
                />
                <template v-for="k in row.depth" :key="k">
                  <i
                    v-if="k < row.depth && row.guides[k - 1]"
                    class="wb-tree__vline"
                    :style="{ left: `${(k - 1) * 20 + 9}px` }"
                  />
                  <i
                    v-if="k === row.depth"
                    class="wb-tree__elbow"
                    :class="{ 'is-last': row.isLast }"
                    :style="{ left: `${(k - 1) * 20 + 9}px` }"
                  />
                </template>
              </div>
              <!-- 树形缩进：每深一级左移 20px，子任务紧跟在父任务下方（参考部门管理树表） -->
              <div :style="{ paddingLeft: `${row.depth * 20}px` }">
                <div class="wb-item__head">
                  <!-- 有子任务：展开/收起箭头；叶子任务用等宽占位保持标题对齐 -->
                  <button
                    v-if="row.childCount"
                    type="button"
                    class="wb-tree__toggle"
                    :aria-expanded="!collapsedIds.has(row.task.id)"
                    :title="collapsedIds.has(row.task.id) ? '展开子任务' : '收起子任务'"
                    @click="toggleExpand(row.task.id)"
                  >
                    <SvgIcon
                      icon="mdi:chevron-down"
                      class="wb-tree__arrow"
                      :class="{ 'is-collapsed': collapsedIds.has(row.task.id) }"
                    />
                  </button>
                  <span v-else class="wb-tree__placeholder" aria-hidden="true"></span>
                  <div class="wb-item__title wb-item__title--link" @click="openDetail(row.task)">
                    {{ row.task.title }}
                  </div>
                  <!-- 20261130：外部同步任务显示来源标签，点击回跳到 CRM / 项目原任务 -->
                  <span
                    v-if="row.task.source && row.task.source !== 'COLLAB'"
                    class="wb-source-tag"
                    :class="`wb-source-tag--${String(row.task.source).toLowerCase()}`"
                    :title="`来自${sourceLabel(row.task.source)}：${row.task.bizName || ''}（点击回跳）`"
                    @click.stop="openSource(row.task)"
                  >
                    {{ sourceLabel(row.task.source) }}
                  </span>
                  <!-- 直接子任务数徽标：收起时也能知道下面挂了多少任务 -->
                  <span v-if="row.childCount" class="wb-tree__count" title="直接子任务数">{{ row.childCount }}</span>
                </div>
                <div v-if="plainDescription(row.task)" class="wb-item__note wb-item__note--indent">
                  {{ plainDescription(row.task) }}
                </div>
              </div>
            </td>
            <td>{{ row.task.assigneeName || '未分配' }}</td>
            <td>
              <NSelect
                v-if="can('task:update')"
                :value="priorityOf(row.task)"
                :options="PRIORITY_OPTIONS"
                size="tiny"
                style="width: 100%"
                @update:value="(v: Priority) => inlinePriority(row.task, v)"
              />
              <span v-else class="wb-badge" :style="badgeStyle(priorityMeta(row.task.priority))">
                {{ priorityMeta(row.task.priority).label }}
              </span>
            </td>
            <td>
              <span class="wb-badge" :style="badgeStyle(STATUS_META[row.task.status])">
                {{ STATUS_META[row.task.status].label }}
              </span>
            </td>
            <td>
              <div class="wb-progress">
                <NProgress
                  type="line"
                  :percentage="progressOf(row.task)"
                  :height="6"
                  :show-indicator="false"
                  :color="progressColor(row.task)"
                />
                <span class="wb-progress__text">{{ progressOf(row.task) }}%</span>
              </div>
            </td>
            <td :class="{ 'wb-due--danger': isOverdue(row.task) }">
              <NDatePicker
                v-if="can('task:update')"
                :formatted-value="dueDateOf(row.task) || null"
                value-format="yyyy-MM-dd"
                type="date"
                size="small"
                clearable
                style="width: 100%"
                @update:formatted-value="(v: string | null) => inlineDue(row.task, v)"
              />
              <template v-else>{{ dueDateOf(row.task) || '未排期' }}</template>
            </td>
            <td>
              <NSpace size="small" :wrap="false">
                <NButton text size="tiny" type="primary" @click="openDetail(row.task)">查看</NButton>
                <NButton v-if="can('task:update')" text size="tiny" type="primary" @click="openEdit(row.task)">
                  编辑
                </NButton>
                <NButton v-if="can('task:create')" text size="tiny" @click="duplicateTask(row.task)">复制</NButton>
                <NButton v-if="can('task:create')" text size="tiny" @click="openTemplate(row.task)">存模板</NButton>
                <NPopconfirm v-if="can('task:delete')" @positive-click="removeTask(row.task)">
                  <template #trigger>
                    <NButton text size="tiny" type="error">删除</NButton>
                  </template>
                  删除「{{ row.task.title }}」？删除后可在回收站恢复。
                </NPopconfirm>
              </NSpace>
            </td>
          </tr>
        </tbody>
      </table>
      <div v-if="visibleTasks.length" class="wb-pagination">
        <!-- 分页按根任务计数：子任务跟随父任务同页，不单独占分页名额 -->
        <NPagination
          :page="page"
          :page-size="pageSize"
          :item-count="treeRoots.length"
          :page-sizes="[20, 50, 100]"
          show-size-picker
          size="small"
          @update:page="(v: number) => (page = v)"
          @update:page-size="(v: number) => (pageSize = v)"
        />
      </div>
    </NCard>

    <!-- 看板视图：一列一个状态，卡片可拖到另一列，落库失败自动回滚 -->
    <TaskBoard
      v-else
      :tasks="visibleTasks"
      :columns="BOARD_COLUMNS"
      :can-edit="can('task:update')"
      @move="onBoardMove"
      @open="openDetail"
    />

    <!-- 新建 / 编辑复用模块既有表单：字段、校验、附件上传全部由它负责 -->
    <TaskFormDrawer :show="showForm" :task="editingTask" @update:show="showForm = $event" @saved="onTaskSaved" />

    <!-- 存为模板（P2-03） -->
    <NModal
      :show="showTemplate"
      preset="card"
      title="存为任务模板"
      style="width: 420px"
      @update:show="(v: boolean) => (showTemplate = v)"
    >
      <NInput :value="templateName" placeholder="模板名称" @update:value="(v: string) => (templateName = v)" />
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showTemplate = false">取消</NButton>
          <NButton type="primary" @click="saveTemplate">保存模板</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.wb-page {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-height: calc(100vh - 140px);
  padding: 2px;
  /* 20261115-chenweihua 不自设灰底：页面背景交给宿主布局主题，亮暗随主题联动 */
  background: transparent;
  border-radius: 12px;
}

/* 顶栏 */
.wb-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px 16px;
  flex-wrap: wrap;
  padding: 12px 16px;
  background: rgb(var(--container-bg-color, 255 255 255) / 0.72);
  backdrop-filter: blur(10px);
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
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
  color: var(--text-1);
}

.wb-head__actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

/* 统计卡片 */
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
  background: rgb(var(--container-bg-color, 255 255 255) / 0.9);
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 14px;
  box-shadow: 0 1px 2px rgba(16, 24, 40, 0.04);
}

.wb-stat__label {
  grid-column: 1 / -1;
  font-size: 12.5px;
  color: var(--text-2);
}

.wb-stat__value {
  font-size: 26px;
  line-height: 1.2;
  font-weight: 700;
  color: var(--text-1);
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
  color: var(--text-3, #9aa2ad);
}

/* 筛选条（位于顶栏右侧按钮组左边，自动靠右对齐） */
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
  color: var(--text-2);
}

/* 20261130：从项目/业务页跳转过来的预筛选提示 */
.wb-biz-chip {
  flex-shrink: 0;
  padding: 2px 8px;
  font-size: 12px;
  color: var(--primary-color, #2080f0);
  background: rgb(var(--primary-color, 32 128 240) / 0.08);
  border-radius: 999px;
}

.wb-biz-chip__x {
  margin-left: 4px;
  cursor: pointer;
}

/* 列表视图 */
.wb-card {
  flex: 1;
  background: rgb(var(--container-bg-color, 255 255 255) / 0.9);
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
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
  color: var(--text-1);
}

.wb-table th,
.wb-table td {
  padding: 10px 12px;
  text-align: left;
  vertical-align: middle;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

/* 单元格内容一律单行：负责人、状态、日期等被挤成两行会让整张表高低不齐 */
.wb-table td {
  white-space: nowrap;
}

.wb-table th {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-2);
  white-space: nowrap;
}

.wb-table tbody tr:hover {
  background: rgb(var(--primary-color, 32 128 240) / 0.04);
}

/* 已完成的行整体减淡，让未完成的工作更容易被找到 */
.wb-table__row--done .wb-item__title {
  color: var(--text-3, #9aa2ad);
}

/* 固定布局下这些列必须给明确宽度（写 1% 会被压成十几像素导致文字溢出） */
.wb-table__owner {
  width: 110px;
}

/* 优先级列内是 NSelect，宽度跟单元格（100%）；
   选项文案是「P0 紧急」这类 4~5 字，扣掉左右 padding 后要留 ~96px 才不省略号 */
.wb-table__priority {
  width: 120px;
}

.wb-table__status {
  width: 90px;
}

.wb-table__progress {
  width: 150px;
}

/* 计划结束列内是日期选择器，宽度跟单元格（100%）；
   要容下 yyyy-MM-dd + 后缀图标，110px 装不下会溢出盖住右侧「查看」按钮 */
.wb-table__due {
  width: 150px;
}

/* 操作列要容纳「查看/编辑/复制/存模板/删除」五个 tiny 文字按钮（含间距约 164px）
   加上单元格左右 padding 24px，150px 会让 NSpace 挤压换行，故放宽到 200px */
.wb-table__ops {
  width: 200px;
}

.wb-table__owner,
.wb-table__priority,
.wb-table__status,
.wb-table__due,
.wb-table__ops {
  white-space: nowrap;
}

/* 树形层级（父子任务） */
/* 任务列作为连接线定位容器；引导层从单元格左内边距起算，与内容缩进对齐 */
.wb-table td.wb-table__task {
  position: relative;
}
.wb-tree__guides {
  position: absolute;
  top: 0;
  right: 0;
  bottom: -1px;
  left: 12px;
  pointer-events: none;
}
/* 祖先层竖向延续线：贯穿整行，连接后续兄弟 */
.wb-tree__vline {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 1px;
  background: rgb(var(--base-text-color, 31 41 55) / 0.18);
}
/* 父级下行线：从展开箭头正下方（箭头中心 + 9px 半高）垂到行底，位于箭头水平中心（槽位 +9px），
   衔接首个子任务的拐角竖线，保证「父 → 子」层级线完整不断 */
.wb-tree__down {
  position: absolute;
  top: calc(var(--arrow-y, 21px) + 9px);
  bottom: 0;
  width: 1px;
  background: rgb(var(--base-text-color, 31 41 55) / 0.18);
}
/* 父级拐角线：上半段竖线（来自父级）+ 横向短线指向当前任务；非末位子任务竖线继续向下延伸 */
.wb-tree__elbow {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 11px;
  background: transparent;
}
.wb-tree__elbow::before {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: 1px;
  background: rgb(var(--base-text-color, 31 41 55) / 0.18);
  content: '';
}
/* 末位子任务：竖线在箭头水平中心处收尾（与横向短线同高），不再向下延伸 */
.wb-tree__elbow.is-last::before {
  bottom: auto;
  height: var(--arrow-y, 21px);
}
/* 横向短线对准本行箭头中心（有描述 21px / 无描述 25px），而不是整行垂直中点 */
.wb-tree__elbow::after {
  position: absolute;
  top: var(--arrow-y, 21px);
  right: 0;
  left: 0;
  height: 1px;
  background: rgb(var(--base-text-color, 31 41 55) / 0.18);
  content: '';
}
/* 标题行：展开箭头 + 标题 + 子任务数徽标 横向排布，标题拿剩余宽度并省略号截断 */
.wb-item__head {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.wb-item__head .wb-item__title {
  flex: 1;
  min-width: 0;
}

/* 展开/收起按钮：原生 button，Enter/Space 交给浏览器；只变图标色与浅底，不抢标题视觉 */
.wb-tree__toggle {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  padding: 0;
  color: var(--text-2);
  cursor: pointer;
  background: transparent;
  border: none;
  border-radius: 4px;
}

.wb-tree__toggle:hover {
  color: rgb(var(--primary-color, 32 128 240));
  background: rgb(var(--primary-color, 32 128 240) / 0.08);
}

/* SvgIcon 根节点不挂本组件 scope，必须 :deep()（与筛选条图标同理）；收起时箭头朝右 */
.wb-tree__toggle :deep(.wb-tree__arrow) {
  font-size: 16px;
  transition: transform 0.15s ease;
}

.wb-tree__toggle :deep(.wb-tree__arrow.is-collapsed) {
  transform: rotate(-90deg);
}

/* 叶子任务占位：与箭头等宽，保证同级标题左缘对齐 */
.wb-tree__placeholder {
  flex-shrink: 0;
  width: 18px;
}

/* 直接子任务数徽标 */
.wb-tree__count {
  flex-shrink: 0;
  padding: 0 6px;
  font-size: 11px;
  line-height: 16px;
  color: var(--text-2);
  background: rgb(var(--primary-color, 32 128 240) / 0.08);
  border-radius: 999px;
}

/* 20261130：外部同步任务来源标签（CRM / 项目），点击回跳原系统 */
.wb-source-tag {
  flex-shrink: 0;
  padding: 0 6px;
  font-size: 11px;
  line-height: 16px;
  color: #fff;
  cursor: pointer;
  border-radius: 999px;
  background: #2080f0;
}

.wb-source-tag--crm {
  background: #f0a020;
}

.wb-source-tag--pm {
  background: #8f56df;
}

.wb-source-tag:hover {
  filter: brightness(1.08);
}

/* 描述预览与标题文字左缘对齐（让开 18px 箭头 + 4px 间距） */
.wb-item__note--indent {
  margin-left: 22px;
}

.wb-item__title {
  overflow: hidden;
  font-weight: 600;
  color: var(--text-1);
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 标题可点进任务详情：给出指针与悬停反馈，让「能点」这件事可被感知 */
.wb-item__title--link {
  cursor: pointer;
}

.wb-item__title--link:hover {
  color: rgb(var(--primary-color, 32 128 240));
}

/* 描述只留一行预览，避免富文本把表格撑高 */
.wb-item__note {
  margin-top: 2px;
  overflow: hidden;
  font-size: 12px;
  color: var(--text-3, #8f959e);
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
  color: var(--text-2);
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

/* 列表分页 */
.wb-pagination {
  display: flex;
  justify-content: flex-end;
  padding: 12px 4px 4px;
}

/* 窄屏：统计卡两列、看板横向滚动，避免挤压内容 */
@media (max-width: 960px) {
  .wb-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .wb-filters__count {
    margin-left: 0;
  }
}
</style>
