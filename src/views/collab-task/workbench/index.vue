<script setup lang="ts">
/**
 * 任务进度工作台（独立路由 /collab-task/workbench）
 *
 * 20261107-chenweihua：给「协作任务」模块加一个轻量的个人进度台账。
 *
 * 🔴 低耦合是刻意设计，不是偷懒：
 *   1. 本页只依赖 vue + naive-ui，不引用 collab-task 的 store / service / mock / 类型，
 *      也没有任何接口调用 —— 后端任务库里的数据不会出现在这里，这里改的东西也不会写回后端。
 *   2. 数据存在浏览器本地（localStorage）：换电脑、换浏览器、清缓存都会丢失；
 *      多人协作同一份看板这个版本做不到。
 *   3. 不想要时删除成本极低：删本文件 + routes/index.ts 里的一条路由 +
 *      extended-views.ts 里的一条视图登记，业务代码一行都不用回滚。
 *
 * 交互：列表 / 看板两种视图；看板支持把卡片拖到另一列来改状态；增删改全部本地即时生效。
 */
import { computed, reactive, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NDatePicker,
  NEmpty,
  NForm,
  NFormItem,
  NGrid,
  NGridItem,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NProgress,
  NRadioButton,
  NRadioGroup,
  NSelect,
  NSpace,
  useMessage
} from 'naive-ui';

defineOptions({ name: 'CollabTaskWorkbench' });

/* ======================= 状态 / 优先级词表 ======================= */

/** 看板列顺序即此数组顺序 */
const STATUS_KEYS = ['todo', 'doing', 'review', 'done', 'blocked'] as const;
type StatusKey = (typeof STATUS_KEYS)[number];

const PRIORITY_KEYS = ['P0', 'P1', 'P2', 'P3'] as const;
type PriorityKey = (typeof PRIORITY_KEYS)[number];

/** 徽章配色：颜色 + 同色系浅底，与项目里其它看板保持一致的低饱和风格 */
interface BadgeStyle {
  label: string;
  color: string;
  bg: string;
}

const STATUS_META: Record<StatusKey, BadgeStyle> = {
  todo: { label: '待开始', color: '#2080f0', bg: 'rgba(32, 128, 240, 0.10)' },
  doing: { label: '进行中', color: '#f0a020', bg: 'rgba(240, 160, 32, 0.14)' },
  review: { label: '待验收', color: '#13a8a8', bg: 'rgba(19, 168, 168, 0.10)' },
  done: { label: '已完成', color: '#18a058', bg: 'rgba(24, 160, 88, 0.10)' },
  blocked: { label: '已阻塞', color: '#d03050', bg: 'rgba(208, 48, 80, 0.10)' }
};

const PRIORITY_META: Record<PriorityKey, BadgeStyle> = {
  P0: { label: 'P0 紧急', color: '#d03050', bg: 'rgba(208, 48, 80, 0.10)' },
  P1: { label: 'P1 高', color: '#f0a020', bg: 'rgba(240, 160, 32, 0.14)' },
  P2: { label: 'P2 中', color: '#2080f0', bg: 'rgba(32, 128, 240, 0.10)' },
  P3: { label: 'P3 低', color: '#8f959e', bg: 'rgba(143, 149, 158, 0.14)' }
};

/** 下拉选项只生成一次，避免每次渲染都新建数组 */
const STATUS_OPTIONS = STATUS_KEYS.map(key => ({ label: STATUS_META[key].label, value: key }));
const PRIORITY_OPTIONS = PRIORITY_KEYS.map(key => ({ label: PRIORITY_META[key].label, value: key }));

/** 徽章样式只关心颜色两个属性，其余样式交给 CSS */
function badgeStyle(meta: BadgeStyle): Record<string, string> {
  return { color: meta.color, background: meta.bg };
}

/* ======================= 数据模型与本地存储 ======================= */

interface WorkItem {
  id: string;
  title: string;
  owner: string;
  priority: PriorityKey;
  status: StatusKey;
  /** 0-100 的整数百分比 */
  progress: number;
  /** yyyy-MM-dd；空串表示未排期 */
  dueDate: string;
  note: string;
}

/** localStorage 桶名：改版本号即可强制回到示例数据（旧数据不会被读到） */
const STORAGE_KEY = 'oa-web.collab-task-workbench.v1';

/** 首次打开时的示例工作项；想从空白开始，把这里改成 [] 即可 */
const SEED_ITEMS: WorkItem[] = [
  {
    id: 'wi_seed_1',
    title: '梳理任务进度台账字段口径',
    owner: '陈伟华',
    priority: 'P1',
    status: 'done',
    progress: 100,
    dueDate: '2026-11-05',
    note: '与业务方确认：负责人、优先级、状态、进度、截止日期五项必填，其余选填'
  },
  {
    id: 'wi_seed_2',
    title: '看板拖拽改状态的交互走查',
    owner: '陈伟华',
    priority: 'P2',
    status: 'doing',
    progress: 60,
    dueDate: '2026-11-12',
    note: '重点检查拖入「已完成」后进度是否同步、跨列后筛选是否仍然一致'
  },
  {
    id: 'wi_seed_3',
    title: '历史数据导入方案（Excel → 本地台账）',
    owner: '待定',
    priority: 'P3',
    status: 'todo',
    progress: 0,
    dueDate: '2026-11-20',
    note: ''
  },
  {
    id: 'wi_seed_4',
    title: '确认工作台是否接入后端任务库',
    owner: '产品',
    priority: 'P0',
    status: 'blocked',
    progress: 10,
    dueDate: '2026-11-10',
    note: '阻塞在权限口径：能否复用协作任务的任务实体尚未拍板'
  },
  {
    id: 'wi_seed_5',
    title: '移动端窄屏下看板横向滚动体验',
    owner: '设计',
    priority: 'P2',
    status: 'review',
    progress: 85,
    dueDate: '2026-11-15',
    note: '宽屏一行五列，窄屏改成横向滚动并对齐列宽'
  }
];

function cloneSeed(): WorkItem[] {
  return SEED_ITEMS.map(item => ({ ...item }));
}

/** 只把「能渲染」的字段收进来：localStorage 可能被手改、也可能是旧版本残留 */
function normalizeItem(raw: Record<string, unknown>): WorkItem {
  const statusRaw = String(raw.status ?? '');
  const priorityRaw = String(raw.priority ?? '');
  const progressRaw = Number(raw.progress);
  return {
    id: String(raw.id),
    title: String(raw.title),
    owner: typeof raw.owner === 'string' ? raw.owner : '',
    priority: (PRIORITY_KEYS as readonly string[]).includes(priorityRaw) ? (priorityRaw as PriorityKey) : 'P2',
    status: (STATUS_KEYS as readonly string[]).includes(statusRaw) ? (statusRaw as StatusKey) : 'todo',
    progress: Number.isFinite(progressRaw) ? Math.min(100, Math.max(0, Math.round(progressRaw))) : 0,
    dueDate: typeof raw.dueDate === 'string' ? raw.dueDate : '',
    note: typeof raw.note === 'string' ? raw.note : ''
  };
}

/** 读取本地数据；没有记录（首次打开）才落示例数据，空数组视为「用户清空了」 */
function loadItems(): WorkItem[] {
  try {
    const text = localStorage.getItem(STORAGE_KEY);
    if (!text) return cloneSeed();
    const parsed: unknown = JSON.parse(text);
    if (!Array.isArray(parsed)) return cloneSeed();
    return parsed
      .filter((row): row is Record<string, unknown> => Boolean(row) && typeof row === 'object')
      .filter(row => typeof row.id === 'string' && typeof row.title === 'string')
      .map(normalizeItem);
  } catch {
    // 隐私模式禁用存储、或 JSON 损坏：退回示例数据，页面至少可用
    return cloneSeed();
  }
}

const items = ref<WorkItem[]>(loadItems());
const message = useMessage();

/** 任一字段变化即落盘；配额满/隐私模式写失败不打断操作，只丢失持久化 */
watch(
  items,
  list => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch {
      /* 忽略写入失败，页面内的增删改仍然生效 */
    }
  },
  { deep: true }
);

/* ======================= 视图切换与筛选 ======================= */

const viewMode = ref<'list' | 'board'>('list');
const keyword = ref('');
const statusFilter = ref<StatusKey | null>(null);
const priorityFilter = ref<PriorityKey | null>(null);
const ownerFilter = ref<string | null>(null);

/** 负责人候选 = 当前台账里出现过的人名（去重排序），不依赖任何人员接口 */
const ownerOptions = computed(() => {
  const names = new Set<string>();
  items.value.forEach(item => {
    const name = item.owner.trim();
    if (name) names.add(name);
  });
  return [...names].sort().map(name => ({ label: name, value: name }));
});

const hasFilter = computed(
  () =>
    Boolean(keyword.value.trim()) ||
    statusFilter.value !== null ||
    priorityFilter.value !== null ||
    ownerFilter.value !== null
);

const visibleItems = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  return items.value.filter(item => {
    if (statusFilter.value && item.status !== statusFilter.value) return false;
    if (priorityFilter.value && item.priority !== priorityFilter.value) return false;
    if (ownerFilter.value && item.owner !== ownerFilter.value) return false;
    if (!kw) return true;
    // 标题 / 负责人 / 备注 一起做全文匹配，避免用户还要先想「这个字在哪个字段」
    return `${item.title} ${item.owner} ${item.note}`.toLowerCase().includes(kw);
  });
});

function resetFilters(): void {
  keyword.value = '';
  statusFilter.value = null;
  priorityFilter.value = null;
  ownerFilter.value = null;
}

function setViewMode(value: string | number): void {
  viewMode.value = value === 'board' ? 'board' : 'list';
}

/*
 * 筛选控件的回写函数统一放宽成 naive-ui 实际回调的联合类型再收窄：
 * NSelect 的回调签名是 (value: string | number | null)，直接声明成 StatusKey | null
 * 在 vue-tsc 的严格函数参数检查下会报不可赋值。
 */
function setKeyword(value: string): void {
  keyword.value = value;
}

function setStatusFilter(value: string | number | null): void {
  statusFilter.value = value === null ? null : (value as StatusKey);
}

function setPriorityFilter(value: string | number | null): void {
  priorityFilter.value = value === null ? null : (value as PriorityKey);
}

function setOwnerFilter(value: string | number | null): void {
  ownerFilter.value = value === null ? null : String(value);
}

/* ======================= 统计与逾期判定 ======================= */

/** 今天的 yyyy-MM-dd（本地时区），用于字符串直接比较日期大小 */
function todayText(): string {
  const now = new Date();
  const month = `${now.getMonth() + 1}`.padStart(2, '0');
  const day = `${now.getDate()}`.padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

const TODAY = todayText();

/** 未完成 + 有截止日期 + 已过今天 = 逾期 */
function isOverdue(item: WorkItem): boolean {
  return item.status !== 'done' && Boolean(item.dueDate) && item.dueDate < TODAY;
}

const totalCount = computed(() => items.value.length);
const doingCount = computed(() => items.value.filter(item => item.status === 'doing').length);
const doneCount = computed(() => items.value.filter(item => item.status === 'done').length);
const overdueCount = computed(() => items.value.filter(isOverdue).length);
/** 完成率 = 已完成 / 总数；没有工作项时按 0 展示，避免 0/0 出现 NaN */
const doneRate = computed(() => (totalCount.value ? Math.round((doneCount.value / totalCount.value) * 100) : 0));

/** 进度条配色：已完成绿、逾期红、其余蓝 */
function progressColor(item: WorkItem): string {
  if (item.status === 'done') return '#18a058';
  if (isOverdue(item)) return '#d03050';
  return '#2080f0';
}

/* ======================= 看板拖拽改状态 ======================= */

const draggingId = ref<string | null>(null);

function itemsByStatus(status: StatusKey): WorkItem[] {
  return visibleItems.value.filter(item => item.status === status);
}

function onDragStart(event: DragEvent, item: WorkItem): void {
  draggingId.value = item.id;
  event.dataTransfer?.setData('text/plain', item.id);
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
}

function onDragEnd(): void {
  draggingId.value = null;
}

/**
 * 放下时只改状态，不改其它字段（避免拖一下就把用户填的进度、备注冲掉）。
 * 唯一例外：拖进「已完成」视为收尾，进度补到 100 —— 这是看板类工具的通行预期。
 */
function onDropColumn(status: StatusKey): void {
  const id = draggingId.value;
  draggingId.value = null;
  if (!id) return;
  const target = items.value.find(item => item.id === id);
  if (!target || target.status === status) return;
  target.status = status;
  if (status === 'done') target.progress = 100;
}

/* ======================= 新建 / 编辑弹框 ======================= */

interface FormState {
  title: string;
  owner: string;
  priority: PriorityKey;
  status: StatusKey;
  progress: number;
  dueDate: string;
  note: string;
}

/** 弹框宽度：NModal 的 style 最终落在卡片上；写成常量而不是模板内联对象，避免违反 no-static-inline-styles */
const MODAL_STYLE: Record<string, string> = { width: '720px' };

const showForm = ref(false);
/** null = 新建；否则为正在编辑的工作项 id */
const editingId = ref<string | null>(null);

const form = reactive<FormState>({
  title: '',
  owner: '',
  priority: 'P2',
  status: 'todo',
  progress: 0,
  dueDate: '',
  note: ''
});

function resetForm(): void {
  form.title = '';
  form.owner = '';
  form.priority = 'P2';
  form.status = 'todo';
  form.progress = 0;
  form.dueDate = '';
  form.note = '';
}

function openCreate(): void {
  editingId.value = null;
  resetForm();
  showForm.value = true;
}

function openEdit(item: WorkItem): void {
  editingId.value = item.id;
  form.title = item.title;
  form.owner = item.owner;
  form.priority = item.priority;
  form.status = item.status;
  form.progress = item.progress;
  form.dueDate = item.dueDate;
  form.note = item.note;
  showForm.value = true;
}

function setFormTitle(value: string): void {
  form.title = value;
}

function setFormOwner(value: string): void {
  form.owner = value;
}

/* 表单下拉的回调签名同样是 string | number | null，这里收窄回枚举值 */
function setFormPriority(value: string | number | null): void {
  form.priority = (value as PriorityKey) ?? 'P2';
}

function setFormStatus(value: string | number | null): void {
  form.status = (value as StatusKey) ?? 'todo';
}

function setFormProgress(value: number | null): void {
  form.progress = value ?? 0;
}

function setFormDueDate(value: string | null): void {
  form.dueDate = value ?? '';
}

function setFormNote(value: string): void {
  form.note = value;
}

/** 保存：编辑时按 id 就地合并，新建时插到最前面（最近的在上） */
function submitForm(): void {
  const title = form.title.trim();
  if (!title) {
    message.warning('请先填写工作项标题');
    return;
  }
  const payload = {
    title,
    owner: form.owner.trim(),
    priority: form.priority,
    status: form.status,
    progress: Math.min(100, Math.max(0, Math.round(form.progress))),
    dueDate: form.dueDate,
    note: form.note.trim()
  };

  if (editingId.value) {
    const target = items.value.find(item => item.id === editingId.value);
    if (target) {
      Object.assign(target, payload);
      message.success('已保存');
    }
  } else {
    items.value.unshift({
      id: `wi_${Date.now()}_${Math.random().toString(16).slice(2, 8)}`,
      ...payload
    });
    message.success('已新建');
  }
  showForm.value = false;
}

function removeItem(item: WorkItem): void {
  items.value = items.value.filter(row => row.id !== item.id);
  message.success('已删除');
}
</script>

<template>
  <div class="wb-page">
    <!-- 顶栏：标题 + 视图切换 + 新建。说明文字把「数据只存本机」放在最显眼的位置 -->
    <header class="wb-head">
      <div class="wb-head__titles">
        <h1 class="wb-head__title">任务进度工作台</h1>
        <p class="wb-head__desc">记录工作项与推进进度；数据只保存在本机浏览器，换电脑或清理缓存后会丢失</p>
      </div>
      <div class="wb-head__actions">
        <NRadioGroup :value="viewMode" size="small" @update:value="setViewMode">
          <NRadioButton value="list">列表</NRadioButton>
          <NRadioButton value="board">看板</NRadioButton>
        </NRadioGroup>
        <NButton type="primary" size="small" @click="openCreate">+ 新建工作项</NButton>
      </div>
    </header>

    <!-- 统计卡片：总数 / 进行中 / 已完成 / 逾期 -->
    <section class="wb-stats">
      <div class="wb-stat">
        <span class="wb-stat__label">全部工作项</span>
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
        <span class="wb-stat__hint">可归档</span>
      </div>
      <div class="wb-stat">
        <span class="wb-stat__label">逾期</span>
        <strong class="wb-stat__value" :class="{ 'wb-stat__value--danger': overdueCount > 0 }">
          {{ overdueCount }}
        </strong>
        <span class="wb-stat__hint">未完成且已过截止日期</span>
      </div>
    </section>

    <!-- 筛选条：搜索 + 状态 + 优先级 + 负责人 + 重置 -->
    <section class="wb-filters">
      <NInput
        class="wb-filters__search"
        :value="keyword"
        size="small"
        round
        clearable
        placeholder="搜索标题 / 负责人 / 备注"
        @update:value="setKeyword"
      />
      <NSelect
        class="wb-filters__select"
        :value="statusFilter"
        :options="STATUS_OPTIONS"
        size="small"
        clearable
        placeholder="状态"
        @update:value="setStatusFilter"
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
      <span class="wb-filters__count">
        共 {{ visibleItems.length }} 项
        <template v-if="hasFilter">（已筛选）</template>
      </span>
    </section>

    <!-- 列表视图 -->
    <NCard v-if="viewMode === 'list'" :bordered="false" class="wb-card">
      <NEmpty v-if="!visibleItems.length" description="暂无工作项，点击右上角「新建工作项」开始记录" />
      <table v-else class="wb-table">
        <thead>
          <tr>
            <th>工作项</th>
            <th class="wb-table__owner">负责人</th>
            <th class="wb-table__priority">优先级</th>
            <th class="wb-table__status">状态</th>
            <th class="wb-table__progress">进度</th>
            <th class="wb-table__due">截止日期</th>
            <th class="wb-table__ops">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in visibleItems" :key="item.id" :class="{ 'wb-table__row--done': item.status === 'done' }">
            <td>
              <div class="wb-item__title">{{ item.title }}</div>
              <div v-if="item.note" class="wb-item__note">{{ item.note }}</div>
            </td>
            <td>{{ item.owner || '未指定' }}</td>
            <td>
              <span class="wb-badge" :style="badgeStyle(PRIORITY_META[item.priority])">
                {{ PRIORITY_META[item.priority].label }}
              </span>
            </td>
            <td>
              <span class="wb-badge" :style="badgeStyle(STATUS_META[item.status])">
                {{ STATUS_META[item.status].label }}
              </span>
            </td>
            <td>
              <div class="wb-progress">
                <NProgress
                  type="line"
                  :percentage="item.progress"
                  :height="6"
                  :show-indicator="false"
                  :color="progressColor(item)"
                />
                <span class="wb-progress__text">{{ item.progress }}%</span>
              </div>
            </td>
            <td :class="{ 'wb-due--danger': isOverdue(item) }">{{ item.dueDate || '未设截止' }}</td>
            <td>
              <NSpace size="small" :wrap="false">
                <NButton text size="tiny" type="primary" @click="openEdit(item)">编辑</NButton>
                <NPopconfirm @positive-click="removeItem(item)">
                  <template #trigger>
                    <NButton text size="tiny" type="error">删除</NButton>
                  </template>
                  删除「{{ item.title }}」？
                </NPopconfirm>
              </NSpace>
            </td>
          </tr>
        </tbody>
      </table>
    </NCard>

    <!-- 看板视图：一列一个状态，卡片可拖到另一列改状态 -->
    <div v-else class="wb-board">
      <section
        v-for="key in STATUS_KEYS"
        :key="key"
        class="wb-col"
        :class="{ 'wb-col--dragging': draggingId !== null }"
        @dragover.prevent
        @drop="onDropColumn(key)"
      >
        <header class="wb-col__head">
          <span class="wb-col__dot" :style="{ background: STATUS_META[key].color }" />
          <span class="wb-col__name">{{ STATUS_META[key].label }}</span>
          <span class="wb-col__count" :style="{ color: STATUS_META[key].color, background: STATUS_META[key].bg }">
            {{ itemsByStatus(key).length }}
          </span>
        </header>

        <div class="wb-col__body">
          <article
            v-for="item in itemsByStatus(key)"
            :key="item.id"
            class="wb-card-item"
            :class="{
              'wb-card-item--dragging': draggingId === item.id,
              'wb-card-item--done': item.status === 'done'
            }"
            draggable="true"
            @dragstart="onDragStart($event, item)"
            @dragend="onDragEnd"
          >
            <div class="wb-card-item__head">
              <span class="wb-badge" :style="badgeStyle(PRIORITY_META[item.priority])">
                {{ PRIORITY_META[item.priority].label }}
              </span>
              <span class="wb-card-item__title">{{ item.title }}</span>
            </div>
            <p v-if="item.note" class="wb-card-item__note">{{ item.note }}</p>
            <NProgress
              type="line"
              :percentage="item.progress"
              :height="5"
              :show-indicator="false"
              :color="progressColor(item)"
            />
            <div class="wb-card-item__foot">
              <span>{{ item.owner || '未指定' }}</span>
              <span :class="{ 'wb-due--danger': isOverdue(item) }">{{ item.dueDate || '未设截止' }}</span>
            </div>
            <div class="wb-card-item__ops">
              <NButton text size="tiny" type="primary" @click="openEdit(item)">编辑</NButton>
              <NPopconfirm @positive-click="removeItem(item)">
                <template #trigger>
                  <NButton text size="tiny" type="error">删除</NButton>
                </template>
                删除「{{ item.title }}」？
              </NPopconfirm>
            </div>
          </article>

          <p v-if="!itemsByStatus(key).length" class="wb-col__empty">拖到这里可改为「{{ STATUS_META[key].label }}」</p>
        </div>
      </section>
    </div>

    <!-- 新建 / 编辑弹框：两列布局，标题独占一行 -->
    <NModal
      preset="card"
      :show="showForm"
      :title="editingId ? '编辑工作项' : '新建工作项'"
      class="wb-modal"
      :style="MODAL_STYLE"
      @update:show="showForm = $event"
    >
      <NForm label-placement="left" label-width="88" :show-feedback="false">
        <NGrid :cols="2" :x-gap="16" :y-gap="12">
          <NGridItem :span="2">
            <NFormItem label="工作项" required>
              <NInput :value="form.title" placeholder="一句话说清要做什么" @update:value="setFormTitle" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="负责人">
              <NInput :value="form.owner" placeholder="姓名或岗位（可空）" @update:value="setFormOwner" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="截止日期">
              <NDatePicker
                :formatted-value="form.dueDate"
                type="date"
                value-format="yyyy-MM-dd"
                clearable
                class="wb-field"
                @update:formatted-value="setFormDueDate"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="优先级">
              <NSelect :value="form.priority" :options="PRIORITY_OPTIONS" @update:value="setFormPriority" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="状态">
              <NSelect :value="form.status" :options="STATUS_OPTIONS" @update:value="setFormStatus" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="进度">
              <NInputNumber
                :value="form.progress"
                :min="0"
                :max="100"
                :step="5"
                class="wb-field"
                @update:value="setFormProgress"
              >
                <template #suffix>%</template>
              </NInputNumber>
            </NFormItem>
          </NGridItem>
          <NGridItem :span="2">
            <NFormItem label="备注">
              <NInput
                :value="form.note"
                type="textarea"
                :rows="2"
                placeholder="背景、依赖、风险（选填）"
                @update:value="setFormNote"
              />
            </NFormItem>
          </NGridItem>
        </NGrid>
      </NForm>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="showForm = false">取消</NButton>
          <NButton type="primary" @click="submitForm">保存</NButton>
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

.wb-head__desc {
  margin: 0;
  font-size: 12.5px;
  color: #8f959e;
}

.wb-head__actions {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-left: auto;
}

/* ===== 统计卡片 ===== */
.wb-stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.wb-stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 12px 16px;
  background: rgba(255, 255, 255, 0.9);
  border: 1px solid rgba(235, 238, 244, 0.9);
  border-radius: 14px;
  box-shadow: 0 1px 2px rgba(16, 24, 40, 0.04);
}

.wb-stat__label {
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

/* ===== 筛选条 ===== */
.wb-filters {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.wb-filters__search {
  width: 240px;
}

.wb-filters__select {
  width: 132px;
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

.wb-table__owner,
.wb-table__priority,
.wb-table__status,
.wb-table__due,
.wb-table__ops {
  width: 1%;
  white-space: nowrap;
}

.wb-table__progress {
  width: 140px;
}

.wb-item__title {
  font-weight: 600;
  color: #1f2937;
}

.wb-item__note {
  margin-top: 2px;
  font-size: 12px;
  color: #8f959e;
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

.wb-col__count {
  margin-left: auto;
  padding: 0 8px;
  border-radius: 999px;
  font-size: 12px;
  line-height: 20px;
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

.wb-card-item__note {
  margin: 0;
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

/* ===== 弹框 ===== */
/* 日期选择器 / 进度输入在栅格里撑满单元格 */
.wb-field {
  width: 100%;
}

.wb-modal :deep(.n-card__content) {
  padding: 16px 20px 4px;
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
