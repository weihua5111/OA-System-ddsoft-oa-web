<script setup lang="ts">
/**
 * 任务看板面板（单独路由：/collab-task/lifecycle/create/board）
 *
 * 20261023-chenweihua: 可交互 5 列看板（待办池/待处理/进行中/评审中/已完成），
 * 参考社区作品「交互式看板」风格重制为现代 OA 面板。
 * - 数据源：优先 fetchViewKanban（真实后端 → 失败自动回退 Mock 种子任务）；
 *   接口全部不可用且 Mock 为空时，回退内置 18 张静态演示卡片（保证页面永不空白）。
 * - 交互：vuedraggable 拖拽排序 + 跨列移动（带 taskId 的卡片同步 updateTaskStatus）；
 *   顶部筛选栏支持 负责人 / 优先级 / 标题关键字；各列计数随筛选与拖拽实时联动。
 */
import { computed, onMounted, reactive, ref, h as renderH } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NInput,
  NRadioButton,
  NRadioGroup,
  NSelect,
  NSpin,
  useMessage
} from 'naive-ui';
import Draggable from 'vuedraggable';
import { fetchTaskPage, fetchViewKanban, updateTaskStatus } from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import type { Task, TaskStatus } from '@/types/api/collab-task';
import { PRIORITY_COLOR, TASK_STATUS_LABEL } from '@/types/api/collab-task';
import TaskDetailDrawer from '@/views/collab-task/components/TaskDetailDrawer.vue';
import TaskFormDrawer from '@/views/collab-task/components/TaskFormDrawer.vue';

defineOptions({ name: 'CollabTaskLifecycleCreateBoard' });

const store = useCollabTaskStore();
const message = useMessage();

/* ================= 列定义 ================= */

type ColumnKey = 'backlog' | 'todo' | 'doing' | 'review' | 'done';

interface ColumnDef {
  key: ColumnKey;
  title: string;
  hint: string;
  accent: string;
}

const COLUMNS: ColumnDef[] = [
  { key: 'backlog', title: '待办池', hint: '尚未排期的储备任务', accent: '#8f959e' },
  { key: 'todo', title: '待处理', hint: '已排期待启动', accent: '#2080f0' },
  { key: 'doing', title: '进行中', hint: '正在推进的工作', accent: '#f0a020' },
  { key: 'review', title: '评审中', hint: '已提交待验收/评审', accent: '#13a8a8' },
  { key: 'done', title: '已完成', hint: '已验收归档', accent: '#18a058' }
];

/** 列 → 后端任务状态（跨列拖拽落库用） */
const COLUMN_TO_STATUS: Record<ColumnKey, TaskStatus> = {
  backlog: 'DRAFT',
  todo: 'TODO',
  doing: 'DOING',
  review: 'AUDITING',
  done: 'DONE'
};

/** 后端任务状态 → 列 */
const STATUS_TO_COLUMN: Record<string, ColumnKey | null> = {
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

/* ================= 卡片模型 ================= */

interface BoardCard {
  id: string;
  /** 关联的后端任务 id（静态演示卡片为 null，拖拽仅本地生效） */
  taskId: string | null;
  title: string;
  description: string;
  /** 0=P0 紧急 1=P1 高 2=P2 中 3=P3 低（展示为 P0-P3 徽章） */
  priority: 0 | 1 | 2 | 3;
  assignee: string;
  categories: string[];
  due: string;
  column: ColumnKey;
  milestone?: boolean;
}

/** 任务优先级 1-4（低/中/高/紧急）→ 看板 P3-P0 */
function toBadgePriority(p?: number): 0 | 1 | 2 | 3 {
  switch (p) {
    case 4:
      return 0;
    case 3:
      return 1;
    case 2:
      return 2;
    default:
      return 3;
  }
}

/** Task.type + 标题启发式 → 分类标签（前端/后端/设计/缺陷/需求/文档/运营） */
const FRONT_RE = /前端|页面|组件|UI|样式|工作台|走查|气泡|面板/;
const BACK_RE = /接口|服务|API|数据库|后端|联调|迁移|限流|令牌|认证|流水线|CI/i;

function deriveCategories(t: Task): string[] {
  const set = new Set<string>();
  if (t.type === '需求') set.add('需求');
  else if (t.type === '设计') set.add('设计');
  else if (t.type === '测试') set.add('缺陷');
  else if (t.type === '文档') set.add('文档');
  else if (t.type === '运营') set.add('运营');
  else {
    // 开发类：按标题关键词细分前端/后端
    if (FRONT_RE.test(t.title)) set.add('前端');
    if (BACK_RE.test(t.title)) set.add('后端');
    if (!set.size) set.add('后端');
  }
  // 自定义标签中的类别词并入（去重）
  (t.tags || []).forEach(tag => {
    if (['前端', '后端', '设计', '缺陷', '需求'].includes(tag)) set.add(tag);
  });
  return [...set];
}

/* ================= 静态演示种子（接口无数据时兜底，18 张） ================= */

function dateOffset(days: number): string {
  return new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
}

function staticSeed(): BoardCard[] {
  interface SeedRow {
    id: string;
    column: ColumnKey;
    priority: 0 | 1 | 2 | 3;
    title: string;
    description: string;
    assignee: string;
    categories: string[];
    dueOffset: number;
  }
  const rows: SeedRow[] = [
    {
      id: 'k1',
      column: 'backlog',
      priority: 3,
      title: '导出 PDF 报表能力',
      description: '支持基于自定义模板将仪表盘数据导出为 PDF',
      assignee: '王强',
      categories: ['需求'],
      dueOffset: 18
    },
    {
      id: 'k2',
      column: 'backlog',
      priority: 3,
      title: '深色模式切换',
      description: '跟随系统主题的深色模式，支持用户手动覆盖',
      assignee: '赵敏',
      categories: ['前端', '设计'],
      dueOffset: 14
    },
    {
      id: 'k3',
      column: 'backlog',
      priority: 2,
      title: 'Webhook 集成能力',
      description: '允许用户为关键业务事件配置 Webhook 回调',
      assignee: '陈杰',
      categories: ['后端', '需求'],
      dueOffset: 12
    },
    {
      id: 'k4',
      column: 'backlog',
      priority: 3,
      title: '审计日志查看页',
      description: '管理员页面，可按时间、模块、用户筛选审计日志',
      assignee: '刘洋',
      categories: ['后端', '需求'],
      dueOffset: 20
    },
    {
      id: 'k5',
      column: 'todo',
      priority: 2,
      title: '移动端导航响应式修复',
      description: '移动端汉堡菜单在路由切换后无法自动关闭',
      assignee: '李娜',
      categories: ['前端', '缺陷'],
      dueOffset: 3
    },
    {
      id: 'k6',
      column: 'todo',
      priority: 2,
      title: '搭建 E2E 测试体系',
      description: '基于 Playwright 覆盖关键用户路径并接入 CI 流水线',
      assignee: '张伟',
      categories: ['后端', '需求'],
      dueOffset: 6
    },
    {
      id: 'k7',
      column: 'todo',
      priority: 2,
      title: '设计系统 Token 规范',
      description: '建立颜色、间距、字体的 CSS 自定义属性体系',
      assignee: '赵敏',
      categories: ['设计'],
      dueOffset: 2
    },
    {
      id: 'k8',
      column: 'todo',
      priority: 2,
      title: '搜索输入框智能补全',
      description: '模糊搜索 + 防抖，下拉框实时显示匹配候选',
      assignee: '李娜',
      categories: ['前端'],
      dueOffset: 4
    },
    {
      id: 'k9',
      column: 'todo',
      priority: 2,
      title: '邮件模板系统',
      description: '可复用的邮件模板，支持变量注入与预览',
      assignee: '孙丽',
      categories: ['后端'],
      dueOffset: 5
    },
    {
      id: 'k10',
      column: 'doing',
      priority: 0,
      title: '修复认证绕过严重漏洞',
      description: 'JWT 令牌校验存在安全漏洞，可能被未授权访问利用',
      assignee: '陈杰',
      categories: ['后端', '缺陷'],
      dueOffset: -2
    },
    {
      id: 'k11',
      column: 'doing',
      priority: 1,
      title: '首页 Hero 区视觉改版',
      description: '更新主视觉为新品牌素材并加入动态渐变背景',
      assignee: '赵敏',
      categories: ['前端', '设计'],
      dueOffset: 1
    },
    {
      id: 'k12',
      column: 'doing',
      priority: 1,
      title: 'API 接口限流能力',
      description: '为公开接口实现滑动窗口限流，避免恶意刷量',
      assignee: '刘洋',
      categories: ['后端', '需求'],
      dueOffset: 3
    },
    {
      id: 'k13',
      column: 'doing',
      priority: 1,
      title: '新用户引导向导',
      description: '多步骤向导 + 进度指示器，引导新用户完成初始化设置',
      assignee: '孙丽',
      categories: ['前端', '需求'],
      dueOffset: 2
    },
    {
      id: 'k14',
      column: 'review',
      priority: 0,
      title: '控制台加载性能优化',
      description: '控制台首屏加载耗时从 4 秒压缩到 1.5 秒以内',
      assignee: '张伟',
      categories: ['前端'],
      dueOffset: 0
    },
    {
      id: 'k15',
      column: 'review',
      priority: 1,
      title: '数据库迁移 v2',
      description: '将 user_sessions 表迁移至新的分区化数据结构',
      assignee: '陈杰',
      categories: ['后端'],
      dueOffset: 1
    },
    {
      id: 'k16',
      column: 'done',
      priority: 2,
      title: '图表 Tooltip 层级问题',
      description: 'Tooltip 被仪表盘弹层遮挡，z-index 已修正',
      assignee: '孙丽',
      categories: ['前端', '缺陷'],
      dueOffset: -4
    },
    {
      id: 'k17',
      column: 'done',
      priority: 1,
      title: 'CI 流水线提速',
      description: 'CI 构建耗时从 12 分钟降低到 5 分钟以内',
      assignee: '王强',
      categories: ['后端'],
      dueOffset: -6
    },
    {
      id: 'k18',
      column: 'done',
      priority: 3,
      title: '官网文案季度更新',
      description: '按新产品口径更新首页与定价页文案',
      assignee: '周涛',
      categories: ['需求'],
      dueOffset: -8
    }
  ];
  return rows.map(r => ({
    id: r.id,
    taskId: null,
    title: r.title,
    description: r.description,
    priority: r.priority,
    assignee: r.assignee,
    categories: r.categories,
    due: dateOffset(r.dueOffset),
    column: r.column
  }));
}

/* ================= 状态装载 ================= */

const loading = ref(false);
/** 每列一份可拖拽数组（vuedraggable :list 直接操作引用） */
const columns = reactive<Record<ColumnKey, BoardCard[]>>({
  backlog: [],
  todo: [],
  doing: [],
  review: [],
  done: []
});
const usingStatic = ref(false);

function taskToCard(t: Task, column: ColumnKey): BoardCard {
  return {
    id: `c-${t.id}`,
    taskId: t.id,
    title: t.title,
    description: t.description || t.projectName || '',
    priority: toBadgePriority(t.priority),
    assignee: t.assigneeName || '未分配',
    categories: deriveCategories(t),
    due: t.planEnd || '',
    column,
    milestone: t.milestone
  };
}

async function load() {
  loading.value = true;
  try {
    const groups = (await fetchViewKanban({ pageSize: 500 })).data || {};
    const cards: BoardCard[] = [];
    Object.entries(groups).forEach(([status, list]) => {
      const column = STATUS_TO_COLUMN[status];
      if (!column) return;
      (list as Task[]).forEach(t => cards.push(taskToCard(t, column)));
    });
    if (cards.length) {
      usingStatic.value = false;
      COLUMNS.forEach(c => (columns[c.key] = []));
      cards.forEach(c => columns[c.column].push(c));
    } else {
      applyStatic();
    }
  } catch {
    applyStatic();
  } finally {
    loading.value = false;
  }
}

function applyStatic() {
  usingStatic.value = true;
  COLUMNS.forEach(c => (columns[c.key] = []));
  staticSeed().forEach(c => columns[c.column].push(c));
}

onMounted(() => {
  // 20261107-chenweihua：默认列表视图，两个数据源一起取；看板数据同时用于负责人筛选项
  load();
  loadList();
});

/* ================= 详情抽屉（与 create 页同款 TaskDetailDrawer） ================= */

const showDetail = ref(false);
const detailId = ref('');

/**
 * 点击卡片打开任务详情。
 * 静态演示卡片（taskId=null）无后端任务可查，给出轻提示而非空抽屉。
 */
function openDetail(c: BoardCard) {
  if (!c.taskId) {
    message.info('「演示数据」卡片无关联任务，接入真实数据后可查看详情');
    return;
  }
  detailId.value = c.taskId;
  showDetail.value = true;
  store.visit({ id: c.taskId, title: c.title });
}

/** 详情内变更后：刷新看板与列表（状态/标题等可能被抽屉改动能落库的字段） */
function onDetailChanged() {
  store.bump();
  load();
  loadList();
}

/* ================= 筛选 ================= */

const keyword = ref('');
const assigneeFilter = ref<string | null>(null);
const priorityFilter = ref<number | null>(null);

// 20261107-chenweihua：列表行数据提前声明，负责人下拉需要并上列表里的人名
const listTasks = ref<Task[]>([]);

const assigneeOptions = computed(() => {
  const names = new Set<string>();
  COLUMNS.forEach(c => columns[c.key].forEach(k => names.add(k.assignee)));
  // 20261107-chenweihua：列表视图的人名也要并进来，否则切到列表后负责人下拉会缺项
  listTasks.value.forEach(t => names.add(t.assigneeName || '未分配'));
  return [...names].map(n => ({ label: n, value: n }));
});

const priorityOptions = [
  { label: 'P0 紧急', value: 0 },
  { label: 'P1 高', value: 1 },
  { label: 'P2 中', value: 2 },
  { label: 'P3 低', value: 3 }
];

function matchKeyword(c: BoardCard): boolean {
  const kw = keyword.value.trim().toLowerCase();
  if (!kw) return true;
  return c.title.toLowerCase().includes(kw) || c.description.toLowerCase().includes(kw);
}

/** 卡片是否命中当前筛选（用于隐藏不可见卡片；计数见 visibleCards） */
function cardVisible(c: BoardCard): boolean {
  return (
    matchKeyword(c) &&
    (!assigneeFilter.value || c.assignee === assigneeFilter.value) &&
    (priorityFilter.value === null || c.priority === priorityFilter.value)
  );
}

/** 列的可见卡片（筛选后），计数即取该数组长度 → 随筛选/拖拽自动更新 */
function visibleCards(key: ColumnKey): BoardCard[] {
  return columns[key].filter(cardVisible);
}

const totalCount = computed(() => COLUMNS.reduce((s, c) => s + visibleCards(c.key).length, 0));
const overdueCount = computed(() => {
  const today = new Date().toISOString().slice(0, 10);
  return COLUMNS.reduce(
    (s, c) => s + visibleCards(c.key).filter(k => k.due && k.due < today && k.column !== 'done').length,
    0
  );
});

function resetFilters() {
  keyword.value = '';
  assigneeFilter.value = null;
  priorityFilter.value = null;
}

/* ================= 视图切换 / 列表视图 ================= */

/**
 * 20261107-chenweihua:看板页拆成「列表 / 卡片」两种视图，默认列表。
 * 列表直接复用新建页（/collab-task/lifecycle/create）的数据源与列定义：
 * 同一套 fetchTaskPage + TASK_STATUS_LABEL，列宽、省略与中文映射口径完全一致，
 * 避免两个入口各写一份表格后列宽和状态文案慢慢跑偏。
 */
const viewMode = ref<'list' | 'card'>('list');
const listLoading = ref(false);
/** 列表是否已加载过：切回列表只在首次补拉，避免每次切换都打一次接口 */
const listLoaded = ref(false);

/** 拉取列表：与新建页同口径（前 10 条、不分页） */
async function loadList() {
  listLoading.value = true;
  try {
    listTasks.value = (await fetchTaskPage({ keyword: keyword.value || undefined, pageSize: 10 })).data.list;
    listLoaded.value = true;
  } catch {
    // 保留上一次的行：失败时清空会让已落库的新任务「消失」，错误提示由全局拦截器弹出
  } finally {
    listLoading.value = false;
  }
}

/** 关键字只在列表视图走接口；卡片视图是本地实时过滤，输入过程中无需请求 */
function onSearch() {
  if (viewMode.value === 'list') loadList();
}

/** 切换视图：首次进列表时补拉一次数据；NRadioGroup 的回调值是宽泛联合类型，这里收口 */
function onViewChange(mode: string | number | boolean) {
  const next = mode === 'card' ? 'card' : 'list';
  viewMode.value = next;
  if (next === 'list' && !listLoaded.value) loadList();
}

const listColumns = computed(() => [
  { title: '编号', key: 'code', width: 160, ellipsis: { tooltip: true } },
  {
    title: '标题',
    key: 'title',
    ellipsis: { tooltip: true },
    render: (r: Task) => renderH('a', { style: 'cursor:pointer;color:#2080f0', onClick: () => openTask(r) }, r.title)
  },
  { title: '类型', key: 'type', width: 80 },
  // status 是前端枚举字面量（TODO/…），直接渲染会显示英文，须过中文映射表
  { title: '状态', key: 'status', width: 90, render: (r: Task) => TASK_STATUS_LABEL[r.status] },
  { title: '创建时间', key: 'createTime', width: 170, ellipsis: { tooltip: true } }
]);

/** 点列表标题：在新窗口打开任务详情页（与日历列表里的任务条目一致，不覆盖当前看板） */
function openTask(t: Task) {
  window.open(`${window.location.origin}/collab-task/report/detail/${t.id}`, '_blank');
  store.visit(t);
}

/** 列表按负责人/优先级本地过滤，与看板筛选用同一套 P0-P3 语义 */
const visibleTasks = computed(() =>
  listTasks.value.filter(
    t =>
      (!assigneeFilter.value || (t.assigneeName || '未分配') === assigneeFilter.value) &&
      (priorityFilter.value === null || toBadgePriority(t.priority) === priorityFilter.value)
  )
);

/** 新建任务：与新建页共用 TaskFormDrawer，保存后两个视图一起刷新 */
const showForm = ref(false);

function openCreate() {
  showForm.value = true;
}

function onTaskSaved() {
  store.bump();
  load();
  loadList();
}

/* ================= 拖拽 ================= */

/**
 * 拖拽结束：找出「落在本列但原属它列」的卡片，改本地列；
 * 有后端任务 id 的同步 updateTaskStatus（失败仅提示，不回滚 UI——与 Mock 兜底策略一致）。
 */
async function onDrop(key: ColumnKey) {
  const moved = columns[key].filter(c => c.column !== key);
  if (!moved.length) return;
  const colTitle = COLUMNS.find(c => c.key === key)!.title;
  moved.forEach(c => (c.column = key));
  await Promise.allSettled(
    moved.map(async c => {
      if (!c.taskId) return;
      try {
        await updateTaskStatus(c.taskId, COLUMN_TO_STATUS[key]);
      } catch {
        message.warning(`「${c.title}」状态落库失败，本地已移动`);
      }
    })
  );
  if (moved.some(c => c.taskId)) store.bump();
  message.success(`已移动 ${moved.length} 张卡片至「${colTitle}」`);
}

/* ================= 展示辅助 ================= */

const PRIORITY_META: Record<number, { label: string; color: string; bg: string }> = {
  0: { label: 'P0', color: '#d03050', bg: 'rgba(208,48,80,0.10)' },
  1: { label: 'P1', color: PRIORITY_COLOR[3], bg: 'rgba(240,160,32,0.12)' },
  2: { label: 'P2', color: PRIORITY_COLOR[2], bg: 'rgba(32,128,240,0.10)' },
  3: { label: 'P3', color: PRIORITY_COLOR[1], bg: 'rgba(144,147,153,0.12)' }
};

const CATEGORY_COLORS: Record<string, { color: string; bg: string }> = {
  前端: { color: '#2080f0', bg: 'rgba(32,128,240,0.08)' },
  后端: { color: '#13a8a8', bg: 'rgba(19,168,168,0.08)' },
  设计: { color: '#d03050', bg: 'rgba(208,48,80,0.07)' },
  缺陷: { color: '#f0a020', bg: 'rgba(240,160,32,0.10)' },
  需求: { color: '#18a058', bg: 'rgba(24,160,88,0.08)' },
  文档: { color: '#8f959e', bg: 'rgba(143,149,158,0.10)' },
  运营: { color: '#6a9bcc', bg: 'rgba(106,155,204,0.10)' }
};

/** 头像底色：按姓名哈希取 8 色色板，同一负责人颜色稳定 */
const AVATAR_PALETTE = ['#2080f0', '#18a058', '#f0a020', '#13a8a8', '#d03050', '#6a9bcc', '#788c5d', '#8a7bb8'];
function avatarColor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i += 1) h = (h * 31 + name.charCodeAt(i)) % 4294967296;
  return AVATAR_PALETTE[h % AVATAR_PALETTE.length];
}

function dueMeta(c: BoardCard): { text: string; danger: boolean } {
  if (!c.due) return { text: '未排期', danger: false };
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(`${c.due}T00:00:00`);
  const diff = Math.round((due.getTime() - today.getTime()) / 86400000);
  const md = `${due.getMonth() + 1}月${due.getDate()}日`;
  if (c.column === 'done') return { text: md, danger: false };
  if (diff < 0) return { text: `${md} · 逾期${-diff}天`, danger: true };
  if (diff === 0) return { text: `${md} · 今天`, danger: true };
  if (diff <= 3) return { text: `${md} · 剩${diff}天`, danger: false };
  return { text: md, danger: false };
}
</script>

<template>
  <div class="kb-page">
    <!-- 顶部单行工具条：标题 + 列表/卡片切换 + 统计 + 筛选 + 新建任务 -->
    <header class="kb-topbar">
      <div class="kb-topbar__left">
        <div class="kb-title">
          <span class="kb-title__mark" />
          任务管理
          <span v-if="usingStatic" class="kb-title__demo">演示数据</span>
        </div>
        <!-- 20261107-chenweihua：列表 = 新建页同款表格，卡片 = 原看板，默认列表 -->
        <NRadioGroup :value="viewMode" size="small" @update:value="onViewChange">
          <NRadioButton value="list">列表</NRadioButton>
          <NRadioButton value="card">卡片</NRadioButton>
        </NRadioGroup>
        <div class="kb-sub">
          <template v-if="viewMode === 'list'">
            共
            <b>{{ visibleTasks.length }}</b>
            条任务
          </template>
          <template v-else>
            共
            <b>{{ totalCount }}</b>
            张可见卡片 · 逾期
            <b :class="{ danger: overdueCount > 0 }">{{ overdueCount }}</b>
          </template>
          <template v-if="keyword || assigneeFilter !== null || priorityFilter !== null">（已筛选）</template>
        </div>
      </div>
      <div class="kb-topbar__right">
        <div class="kb-topbar__filters">
          <NInput
            v-model:value="keyword"
            class="kb-search"
            placeholder="搜索任务标题 / 编号…"
            clearable
            size="small"
            round
            @keyup.enter="onSearch"
            @clear="onSearch"
          >
            <template #prefix>
              <span class="kb-search__icon">⌕</span>
            </template>
          </NInput>
          <NSelect
            v-model:value="assigneeFilter"
            :options="assigneeOptions"
            placeholder="负责人"
            size="small"
            clearable
            filterable
            style="width: 140px"
          />
          <NSelect
            v-model:value="priorityFilter"
            :options="priorityOptions"
            placeholder="优先级"
            size="small"
            clearable
            style="width: 120px"
          />
          <NButton size="small" tertiary @click="resetFilters">重置</NButton>
        </div>
        <NButton type="primary" size="small" @click="openCreate">新建任务</NButton>
      </div>
    </header>

    <!-- 列表视图：与新建页同款表格（列定义/取数口径一致，仅去掉重复的标题栏） -->
    <NCard v-if="viewMode === 'list'" :bordered="false" class="kb-list-card">
      <NSpin :show="listLoading">
        <NDataTable size="small" :bordered="false" :columns="listColumns" :data="visibleTasks" :pagination="false" />
        <NEmpty v-if="!listLoading && visibleTasks.length === 0" description="暂无任务" />
      </NSpin>
    </NCard>

    <NSpin v-else :show="loading" content-class="kb-spin">
      <main class="kb-board">
        <section v-for="col in COLUMNS" :key="col.key" class="kb-col">
          <div class="kb-col__accent" :style="{ background: col.accent }" />
          <div class="kb-col__head">
            <span class="kb-col__dot" :style="{ background: col.accent }" />
            <span class="kb-col__name">{{ col.title }}</span>
            <span class="kb-col__count" :style="{ color: col.accent, background: `${col.accent}1a` }">
              {{ visibleCards(col.key).length }}
            </span>
          </div>
          <div class="kb-col__hint">{{ col.hint }}</div>

          <Draggable
            :list="columns[col.key]"
            group="kb-board"
            item-key="id"
            class="kb-col__list"
            :animation="180"
            ghost-class="kb-ghost"
            chosen-class="kb-chosen"
            drag-class="kb-dragging"
            @end="onDrop(col.key)"
          >
            <template #item="{ element }">
              <article
                v-show="cardVisible(element)"
                class="kb-card"
                role="button"
                tabindex="0"
                :aria-label="`查看任务详情：${element.title}`"
                @click="openDetail(element)"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
              >
                <div class="kb-card__top">
                  <span
                    class="kb-badge"
                    :style="{
                      color: PRIORITY_META[element.priority].color,
                      background: PRIORITY_META[element.priority].bg
                    }"
                    :title="['紧急', '高', '中', '低'][element.priority]"
                  >
                    {{ PRIORITY_META[element.priority].label }}
                  </span>
                  <span v-if="element.milestone" class="kb-milestone">里程碑</span>
                  <span class="kb-card__spacer" />
                  <span class="kb-due" :class="{ danger: dueMeta(element).danger }">{{ dueMeta(element).text }}</span>
                </div>
                <h4 class="kb-card__title">{{ element.title }}</h4>
                <p class="kb-card__desc">{{ element.description }}</p>
                <div class="kb-card__tags">
                  <span
                    v-for="cat in element.categories"
                    :key="cat"
                    class="kb-chip"
                    :style="{
                      color: (CATEGORY_COLORS[cat] || CATEGORY_COLORS['文档']).color,
                      background: (CATEGORY_COLORS[cat] || CATEGORY_COLORS['文档']).bg
                    }"
                  >
                    {{ cat }}
                  </span>
                </div>
                <footer class="kb-card__foot">
                  <span class="kb-avatar" :style="{ background: avatarColor(element.assignee) }">
                    {{ element.assignee.slice(0, 1) }}
                  </span>
                  <span class="kb-owner">{{ element.assignee }}</span>
                  <span class="kb-handle" aria-hidden="true">⠿</span>
                </footer>
              </article>
            </template>
          </Draggable>

          <div v-if="!visibleCards(col.key).length" class="kb-col__empty">
            <NEmpty size="small" :description="keyword ? '无匹配卡片' : '拖入任务'" />
          </div>
        </section>
      </main>
    </NSpin>

    <!-- 任务详情：与任务新建页共用同一抽屉组件 -->
    <TaskDetailDrawer v-model:show="showDetail" :task-id="detailId" @changed="onDetailChanged" />
    <!-- 新建任务：与新建页同一个表单弹框，保存后看板与列表一起刷新 -->
    <TaskFormDrawer v-model:show="showForm" :task="null" @saved="onTaskSaved" />
  </div>
</template>

<style scoped>
.kb-page {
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
/*
 * 20261107-chenweihua：顶栏原来「标题/统计」竖排两块 + 筛选栏，视觉上是两行高度。
 * 改为横向单行：标题、列表/卡片切换、统计、筛选、新建任务全部居中对齐，
 * 窄屏放不下时才由 flex-wrap 折行，正常宽度下必须保持一行。
 */
.kb-topbar {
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
.kb-topbar__left {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
}
.kb-topbar__right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-left: auto;
}
.kb-title {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 19px;
  font-weight: 700;
  letter-spacing: 0.5px;
  color: #1f2937;
}
.kb-title__mark {
  width: 10px;
  height: 10px;
  border-radius: 3px;
  background: linear-gradient(135deg, #2080f0, #13a8a8);
  box-shadow: 0 0 0 4px rgba(32, 128, 240, 0.12);
}
.kb-title__demo {
  font-size: 11px;
  font-weight: 500;
  color: #8f959e;
  background: rgba(143, 149, 158, 0.12);
  border-radius: 999px;
  padding: 2px 8px;
}
.kb-sub {
  font-size: 12.5px;
  color: #6b7280;
}
.kb-sub b {
  color: #1f2937;
}
.kb-sub b.danger {
  color: #d03050;
}
.kb-topbar__filters {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.kb-search {
  width: 240px;
}
.kb-search__icon {
  color: #9aa2ad;
}

/* ===== 列表视图 ===== */
/* 20261107-chenweihua：列表卡片跟随页面纵向撑满，与看板区视觉边界一致 */
.kb-list-card {
  flex: 1;
  background: rgba(255, 255, 255, 0.9);
  border: 1px solid rgba(235, 238, 244, 0.9);
  border-radius: 14px;
}
.kb-list-card :deep(.n-card__content) {
  padding: 12px;
}

/* ===== 看板 ===== */
.kb-spin {
  flex: 1;
}
.kb-board {
  display: flex;
  gap: 14px;
  align-items: stretch;
  overflow-x: auto;
  padding: 4px 2px 14px;
}
.kb-col {
  position: relative;
  flex: 1 0 260px;
  min-width: 260px;
  max-width: 100%;
  display: flex;
  flex-direction: column;
  background: rgba(248, 250, 252, 0.9);
  border: 1px solid #e8ebf0;
  border-radius: 14px;
  padding: 14px 10px 10px;
  overflow: hidden;
}
.kb-col__accent {
  position: absolute;
  inset: 0 0 auto 0;
  height: 3px;
}
.kb-col__head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 4px;
}
.kb-col__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}
.kb-col__name {
  font-size: 14px;
  font-weight: 650;
  color: #374151;
}
.kb-col__count {
  margin-left: auto;
  font-size: 12px;
  font-weight: 600;
  min-width: 22px;
  text-align: center;
  border-radius: 999px;
  padding: 1px 8px;
}
.kb-col__hint {
  font-size: 11.5px;
  color: #9aa2ad;
  padding: 2px 4px 8px;
}
.kb-col__list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 120px;
  flex: 1;
  overflow-y: auto;
}
.kb-col__empty {
  padding: 12px 0 4px;
  opacity: 0.75;
}

/* ===== 卡片 ===== */
.kb-card {
  background: #fff;
  border: 1px solid #eaeef3;
  border-radius: 12px;
  padding: 12px 12px 10px;
  cursor: grab;
  display: flex;
  flex-direction: column;
  gap: 7px;
  box-shadow: 0 1px 2px rgba(16, 24, 40, 0.05);
  transition:
    box-shadow 0.18s ease,
    transform 0.18s ease,
    border-color 0.18s ease;
}
.kb-card:hover {
  border-color: #d5dce6;
  box-shadow: 0 6px 18px -6px rgba(16, 24, 40, 0.16);
  transform: translateY(-1px);
}
.kb-card__top {
  display: flex;
  align-items: center;
  gap: 6px;
}
.kb-card__spacer {
  flex: 1;
}
.kb-badge {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.5px;
  border-radius: 6px;
  padding: 2px 7px;
  line-height: 1.4;
}
.kb-milestone {
  font-size: 10.5px;
  color: #d97757;
  border: 1px dashed rgba(217, 119, 87, 0.55);
  border-radius: 6px;
  padding: 1px 6px;
}
.kb-due {
  font-size: 11.5px;
  color: #8a93a0;
  font-variant-numeric: tabular-nums;
}
.kb-due.danger {
  color: #d03050;
  font-weight: 600;
}
.kb-card__title {
  margin: 0;
  font-size: 13.5px;
  font-weight: 650;
  color: #1f2937;
  line-height: 1.45;
  word-break: break-all;
}
.kb-card__desc {
  margin: 0;
  font-size: 12px;
  color: #6b7280;
  line-height: 1.55;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.kb-card__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.kb-chip {
  font-size: 11px;
  font-weight: 550;
  border-radius: 6px;
  padding: 2px 8px;
}
.kb-card__foot {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-top: 2px;
  padding-top: 8px;
  border-top: 1px solid #f1f4f8;
}
.kb-avatar {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  color: #fff;
  font-size: 12px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
}
.kb-owner {
  font-size: 12px;
  color: #4b5563;
}
.kb-handle {
  margin-left: auto;
  color: #c4cad3;
  font-size: 14px;
  user-select: none;
}

/* 拖拽态 */
.kb-ghost {
  opacity: 0.35;
  border-style: dashed !important;
  background: #eef4fb !important;
}
.kb-chosen {
  border-color: #2080f0 !important;
}
.kb-dragging {
  cursor: grabbing;
  transform: rotate(1.5deg) scale(1.02);
  box-shadow: 0 14px 28px -8px rgba(16, 24, 40, 0.28);
}

/* 滚动条 */
.kb-board::-webkit-scrollbar,
.kb-col__list::-webkit-scrollbar {
  height: 8px;
  width: 6px;
}
.kb-board::-webkit-scrollbar-thumb,
.kb-col__list::-webkit-scrollbar-thumb {
  background: #d7dde5;
  border-radius: 999px;
}

@media (prefers-reduced-motion: reduce) {
  .kb-card,
  .kb-card:hover {
    transition: none;
    transform: none;
  }
}
</style>
