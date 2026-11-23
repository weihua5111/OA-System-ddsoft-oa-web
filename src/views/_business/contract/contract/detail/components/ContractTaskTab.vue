<script setup lang="ts">
/**
 * 合同任务管理Tab组件
 *
 * 20261105-chenweihua 去 mock、接真实接口（/system/contract/task 与 /task/{taskId}/comment）。
 * 下面每一条都是打后端实测钉死的约束，改代码前先看，别凭直觉回退成 mock 时代的写法：
 *  1) 数据自持：列表由本组件用 fetchTaskList(contractId) 拉取，不再接收父层的 taskList prop，
 *     也不再 emit create/update/delete/addComment。父层原来的处理函数只往内存数组里 push/splice，
 *     刷新即全丢；它自造的 task_x 主键拿去调后端必然 404。
 *  2) 整行覆盖语义：POST /task 带 id 即 updateById 全列覆盖，请求体里没出现的列会被写成 NULL
 *     （实测 description / assigneeName / dueDate 被抹平、progress 归 0、completedDate 丢失）。
 *     所以「编辑」必须把该行所有列回填后再提交；只改状态走 PUT /task/{id}/status，它只动状态列。
 *  3) 日期：startDate / dueDate / completedDate 后端是 LocalDate，只认 'yyyy-MM-dd'。
 *     提交 toISOString() 产出的 2026-11-04T00:00:00.000Z 会被直接判 400，故禁用，统一手工补零。
 *  4) status 白名单只有 pending / processing / completed / cancelled，越界值后端报错；
 *     置 completed 时服务端强制 progress=100 并补 completedDate，前端不要自己算也不必回传。
 *  5) 文案：任务实体没有任何 *Name 派生列（工单、变更才有 typeName/statusName），
 *     状态与优先级文案只能本地映射。
 *  6) 评论：列表接口已批量带回 commentCount（仅用于显示条数），正文要点开详情再
 *     GET /task/{taskId}/comment。评论人由服务端按登录态写入，前端传的 userId/userName 不采信；
 *     后端没有删除评论的接口，所以界面不提供删评论入口。
 *  7) 负责人：改用项目标准人员选择器 UserSelector（与合同表单 ParticipantForm 同一套），
 *     不再用写死的 mock 用户。返回的 userId 是雪花字符串，全程按字符串透传，严禁 Number()（19 位丢精度）。
 *  8) 分页：/task/{contractId} 没有分页参数，一次返回该合同全部任务，只能本地切片。
 *     原来在 computed 里写 pagination.total 属于「计算属性带副作用」，现已拆成纯切片 + filteredTotal；
 *     NPagination 也没有 total 这个 prop（只有 itemCount / pageCount），原来传 total 是无效的。
 *  9) 需求7「超时」：超时不是后端状态，是 dueDate + status 现算出来的展示态，只在渲染层加标签，
 *     绝不回写后端；状态仍然只用 pending / processing / completed / cancelled 四个白名单值。
 *     本仓库检索下来没有「可指定接收人的站内信发送接口」（/admin/oanotice/* 只有查询与已读、
 *     /system/contract/* 没有提醒端点），所以「提醒合同负责人」落成页内常驻提醒 + 一条真实落库的
 *     汇报评论，不做点了没动静的假按钮。
 */
import { computed, h, ref, watch } from 'vue';
import {
  NAlert,
  NAvatar,
  NButton,
  NButtonGroup,
  NCard,
  NDataTable,
  NDatePicker,
  NDivider,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputNumber,
  NPagination,
  NPopconfirm,
  NPopover,
  NProgress,
  NSelect,
  NSpace,
  NTag,
  NText,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  AddOutline,
  AlertCircleOutline,
  BarChartOutline,
  ChatbubbleOutline,
  CheckmarkCircleOutline,
  CreateOutline,
  ListOutline,
  TimeOutline,
  TrashOutline
} from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import type { ContractDetail, TaskComment, TaskItem, TaskPriority, TaskStatus } from '../../types';
import { addTaskComment, deleteTask, fetchTaskCommentList, fetchTaskList, saveTask, updateTaskStatus } from '../../api';

/** ========== 类型定义 ========== */

/**
 * UserSelector confirm 回调项
 * 20261105-chenweihua 该组件是 <script setup>，内部的 UserItem 并没有 export，
 * 所以不能 `import type { SelectedUser } from '.../UserSelector/index.vue'`（编译期直接 TS2614）。
 * 这里与合同表单 ParticipantForm 一样，按本组件用到的字段声明最小结构类型。
 * 注意字段名是 id / name / photo / dept，不是接口里常见的 userId / nickName / avatar；
 * 按后端字段名取值会静默拿到 undefined，负责人就成了「undefined」。
 */
interface SelectedUser {
  id: string | number;
  name: string;
  photo?: string;
  dept?: string;
}

/** ========== Props ========== */

interface Props {
  /** 合同ID：详情路由 query.id 传入，是列表的唯一查询条件 */
  contractId: string;
  /**
   * 是否可编辑（新建/编辑/删除/改状态）
   * 20261105-chenweihua 默认值由 false 改为 true：父层现在通过通用 <component :is>
   * 只传 contract-id，不再显式传 editable，留 false 会让「新建任务」永远点不到。
   */
  editable?: boolean;
  /**
   * 合同详情（父页通用分支 index.vue 已把 contractDetail 传给所有页签，这里只需声明接收）
   * 20261105-chenweihua 需求7：超时提醒的文案要写「请合同负责人 X 跟进」，
   * 而任务接口只带任务自己的 assignee，拿不到合同层面的负责人，必须靠这份详情数据。
   * 父页详情是异步加载的，加载中会先传 null，所以类型如实标可空，取值处再兜底。
   */
  contractData?: ContractDetail | null;
}

const props = withDefaults(defineProps<Props>(), {
  editable: true,
  contractData: null
});

/** ========== 常量定义 ========== */

/** 无头像时的占位图，与合同成员、工单保持同一张 */
const DEFAULT_AVATAR = '/image/touxiang.svg';

/** 任务状态映射（后端不下发 statusName，文案与配色都在这里） */
const TASK_STATUS_MAP: Record<
  TaskStatus,
  { label: string; type: 'default' | 'success' | 'warning' | 'error' | 'info'; color: string }
> = {
  pending: { label: '待处理', type: 'default', color: '#909399' },
  processing: { label: '进行中', type: 'info', color: '#0088fe' },
  completed: { label: '已完成', type: 'success', color: '#67c23a' },
  cancelled: { label: '已取消', type: 'error', color: '#f56c6c' }
};

/** 优先级映射 */
const TASK_PRIORITY_MAP: Record<
  TaskPriority,
  { label: string; type: 'default' | 'info' | 'warning' | 'error'; color: string }
> = {
  low: { label: '低', type: 'default', color: '#909399' },
  medium: { label: '中', type: 'info', color: '#0088fe' },
  high: { label: '高', type: 'warning', color: '#e6a23c' },
  urgent: { label: '紧急', type: 'error', color: '#f56c6c' }
};

/** 表格内快速改状态的下拉选项，顺序即白名单顺序 */
const STATUS_OPTIONS = (Object.keys(TASK_STATUS_MAP) as TaskStatus[]).map(status => ({
  label: TASK_STATUS_MAP[status].label,
  value: status
}));

/** ========== 表单模型 ========== */

/** 新建/编辑抽屉的表单：日期存 NDatePicker 的毫秒时间戳，提交前才转成后端要的 'yyyy-MM-dd' */
interface TaskFormData {
  title: string;
  description: string;
  priority: TaskPriority;
  progress: number;
  assigneeId: string | null;
  assigneeName: string;
  assigneeAvatar: string;
  startDate: number | null;
  dueDate: number | null;
}

/** 空表单，新建与「编辑」共用一个初始化口，避免两处字面量各写各的 */
function emptyForm(): TaskFormData {
  return {
    title: '',
    description: '',
    priority: 'medium',
    progress: 0,
    assigneeId: null,
    assigneeName: '',
    assigneeAvatar: '',
    startDate: null,
    dueDate: null
  };
}

/**
 * 提交给后端的任务整行
 * 20261105-chenweihua 字段必须齐：POST /task 带 id 是全列覆盖，缺列即清列（见文件头第 2 条）。
 * 可空字段一律给 null 而不是 undefined，让「清空描述」这种操作能真正落库。
 */
interface TaskPayload {
  id?: string;
  contractId: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  assigneeId: string | null;
  assigneeName: string | null;
  assigneeAvatar: string | null;
  startDate: string | null;
  dueDate: string | null;
  progress: number;
  completedDate: string | null;
}

/** ========== 状态 ========== */

const message = useMessage();

/** 当前视图模式 */
const viewMode = ref<'list' | 'gantt'>('list');

/** 任务列表：唯一数据源是 fetchTaskList */
const taskData = ref<TaskItem[]>([]);

/** 列表加载态，驱动表格 loading */
const loading = ref(false);

/** 正在改状态的行ID：让该行下拉在请求期间置灰，防止连点提交两个状态 */
const statusUpdatingId = ref('');

/** 分页状态（total 不再放这里，改由 filteredTotal 计算，见文件头第 8 条） */
const pagination = ref({
  page: 1,
  pageSize: 10
});

/** 筛选状态 */
const filterStatus = ref<TaskStatus | 'all'>('all');
const filterPriority = ref<TaskPriority | 'all'>('all');

/** 新建/编辑抽屉 */
const drawerVisible = ref(false);
const drawerTitle = ref('新建任务');
const editingTask = ref<TaskItem | null>(null);

/** 详情抽屉 */
const detailDrawerVisible = ref(false);
const detailTask = ref<TaskItem | null>(null);
const taskComments = ref<TaskComment[]>([]);
const newComment = ref('');
const commentSubmitting = ref(false);

/**
 * 负责人汇报（20261105-chenweihua 需求7）
 * reportSubmitting 与表格里的 statusUpdatingId 是同一个防连点思路，只是这里是「一条任务的两个动作」
 * 共用一个闸门，比按行记 id 更简单，也不会和表格快速改状态互相踩。
 */
const reportSubmitting = ref(false);
/** 未完成汇报的原因输入；展开与否单独用 reportFormVisible，避免点「未按时完成」就直接写库 */
const overdueReason = ref('');
const reportFormVisible = ref(false);

/** 表单数据 */
const formData = ref<TaskFormData>(emptyForm());

/** 人员选择器：limit=1，负责人只选一个 */
const assigneeSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

/** ========== 计算属性 ========== */

/** 过滤后的任务列表（甘特图和分页都以它为准） */
const filteredTaskList = computed(() => {
  let list = taskData.value;
  if (filterStatus.value !== 'all') {
    list = list.filter(t => t.status === filterStatus.value);
  }
  if (filterPriority.value !== 'all') {
    list = list.filter(t => t.priority === filterPriority.value);
  }
  return list;
});

/** 筛选后的总条数 */
const filteredTotal = computed(() => filteredTaskList.value.length);

/** 当前页要渲染的行：纯切片，不再有写 pagination 的副作用 */
const paginatedTaskList = computed(() => {
  const start = (pagination.value.page - 1) * pagination.value.pageSize;
  return filteredTaskList.value.slice(start, start + pagination.value.pageSize);
});

/** 任务统计 */
const taskStats = computed(() => {
  const list = taskData.value;
  return {
    total: list.length,
    processing: list.filter(t => t.status === 'processing').length,
    completed: list.filter(t => t.status === 'completed').length,
    // 需求7：超时口径就是派生的 isOverdue（未完成、未取消且已过截止日），
    // 与列表标签、顶部提醒同源于一个函数，三处不会出现「数字对不上标签」。
    overdue: list.filter(t => isOverdue(t)).length
  };
});

/**
 * 合同负责人姓名（20261105-chenweihua 需求7）
 * 任务接口只带任务自己的 assigneeName，合同层面的负责人只能从父页传下来的 contractData 取
 * （字段是 principalName，与合同表单同一个来源）。详情没加载完或后端没给这个字段时兜底 '-'，
 * 宁可显示占位符也不编一个名字出来。
 */
const contractPrincipalName = computed(() => props.contractData?.principalName?.trim() || '-');

/**
 * 详情里的「汇报」入口是否展示（需求7）
 * completed / cancelled 已是终态，再给一个「汇报完成」按钮只会把已定型的任务又盖一次，所以直接隐藏。
 * 权限沿用本页既有约定 props.editable：不额外做「必须是任务负责人本人」的判断——
 * 本组件没有登录态用户ID可比对，硬加判断只会让按钮永远点不出来。
 */
const canReportTask = computed(() => {
  const task = detailTask.value;
  if (!task) return false;
  return props.editable && (task.status === 'pending' || task.status === 'processing');
});

/** 甘特图时间范围（本月） */
const ganttDateRange = computed(() => {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getTime();
  return { start: startOfMonth, end: endOfMonth };
});

/** ========== 日期工具 ========== */

/**
 * 毫秒时间戳 -> 后端要的 'yyyy-MM-dd'
 * 20261105-chenweihua 用本地时间取年月日并补零，不能用 toISOString()：
 * 那是 UTC，东八区 0 点到 8 点之间会少一天，且带 Z 后缀会被后端判 400。
 */
function toBackendDate(ts: number): string {
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** 'yyyy-MM-dd' -> 本地零点时间戳，供 NDatePicker 回填；空值或脏值返回 null */
function dateStrToTs(s?: string | null): number | null {
  if (!s) return null;
  const [y, m, d] = s.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d).getTime();
}

/** 今天的 'yyyy-MM-dd'，逾期判断用 */
function todayStr(): string {
  return toBackendDate(Date.now());
}

/** ========== 方法 ========== */

/** 获取状态配置 */
function getStatusConfig(status: TaskStatus) {
  return TASK_STATUS_MAP[status] || TASK_STATUS_MAP.pending;
}

/** 获取优先级配置 */
function getPriorityConfig(priority: TaskPriority) {
  return TASK_PRIORITY_MAP[priority] || TASK_PRIORITY_MAP.medium;
}

/** 甘特图条形的配色，与状态标签同源 */
function getTaskColor(status: TaskStatus): string {
  return getStatusConfig(status).color;
}

/** 获取头像URL */
function getAvatarUrl(image?: string): string {
  return image || DEFAULT_AVATAR;
}

/** 判断是否逾期：无截止日、已完成、已取消都不算逾期 */
function isOverdue(task: TaskItem): boolean {
  if (!task.dueDate || task.status === 'completed' || task.status === 'cancelled') {
    return false;
  }
  // 'yyyy-MM-dd' 是定长补零格式，字符串比较即日期比较，不必再 new Date() 走时区
  return task.dueDate < todayStr();
}

/**
 * 超时天数（20261105-chenweihua 需求7）
 * 提醒文案要写清「已经拖了几天」，只给一个截止日期让合同负责人自己心算不友好。
 * 两个日期都先归一到本地零点再相减，避免 dueDate 带时间部分时算出 0.6 天这种数；
 * 结果再 Math.max(...,1) 夹一次：isOverdue 为真时至少是 1 天，不会输出 0 天这种自相矛盾的文案。
 */
function overdueDays(task: TaskItem): number {
  const due = dateStrToTs(task.dueDate);
  const today = dateStrToTs(todayStr());
  if (due === null || today === null) return 0;
  return Math.max(Math.floor((today - due) / 86400000), 1);
}

/**
 * 拉任务列表。
 * contractId 为空就不发请求，否则会打到 /task/undefined 这种必然失败的接口。
 * api.ts 的 request 已把异常收敛成 { code: '-1' }，永不 reject，所以这里只 try/finally 收尾 loading。
 */
async function loadTaskList(): Promise<void> {
  const contractId = props.contractId;
  if (!contractId) {
    taskData.value = [];
    return;
  }
  loading.value = true;
  try {
    const res = await fetchTaskList(contractId);
    // 请求返回时合同已经切走：这批行不属于当前合同，直接丢弃，不覆盖界面
    if (props.contractId !== contractId) return;
    if (res.code === '0') {
      taskData.value = res.data ?? [];
      // 删除或筛完以后当前页可能越界，回到第一页，避免「有数据却是空表」
      if ((pagination.value.page - 1) * pagination.value.pageSize >= filteredTotal.value) {
        pagination.value.page = 1;
      }
      // 抽屉里挂着的是行的旧引用，重新拉取后必须指向新对象，
      // 否则详情显示的是改前的状态、编辑又会拿旧值去整行覆盖
      detailTask.value = rebind(detailTask.value);
      editingTask.value = rebind(editingTask.value);
    } else {
      message.error(res.message);
    }
  } finally {
    loading.value = false;
  }
}

/** 在最新列表里找到同一 id 的行；找不到（已被删除）返回 null */
function rebind(row: TaskItem | null): TaskItem | null {
  if (!row) return null;
  return taskData.value.find(t => t.id === row.id) ?? null;
}

// 20261105-chenweihua immediate：挂载即拉一次，contractId 变化自动重拉，
// 一个触发口 cover「挂载」和「切换合同」两种时机，不再另写 onMounted。
watch(
  () => props.contractId,
  () => void loadTaskList(),
  { immediate: true }
);

// 筛选条件一变就回到第一页，否则会停在一个已经不存在的页码上显示空表
watch([filterStatus, filterPriority], () => {
  pagination.value.page = 1;
});

/** 打开新建抽屉 */
function openCreateDrawer() {
  drawerTitle.value = '新建任务';
  editingTask.value = null;
  formData.value = emptyForm();
  drawerVisible.value = true;
}

/**
 * 暴露给父层（详情页顶部「快捷操作」下拉，需求4）
 * <script setup> 默认全封闭，父层拿不到任何内部方法，必须显式 defineExpose。
 */
defineExpose({ openCreateDrawer });

/** 打开编辑抽屉：把后端行回填成表单形态（日期串 -> 时间戳，雪花ID -> 字符串） */
function openEditDrawer(task: TaskItem) {
  drawerTitle.value = '编辑任务';
  editingTask.value = task;
  formData.value = {
    title: task.title ?? '',
    description: task.description ?? '',
    priority: task.priority ?? 'medium',
    progress: task.progress ?? 0,
    assigneeId: task.assigneeId == null ? null : String(task.assigneeId),
    assigneeName: task.assigneeName ?? '',
    assigneeAvatar: task.assigneeAvatar ?? '',
    startDate: dateStrToTs(task.startDate),
    dueDate: dateStrToTs(task.dueDate)
  };
  drawerVisible.value = true;
}

/** 打开详情抽屉，并按需拉评论 */
function openDetailDrawer(task: TaskItem) {
  detailTask.value = task;
  taskComments.value = [];
  newComment.value = '';
  // 需求7：汇报表单是任务级的临时状态，切到另一条任务必须清干净，
  // 否则上一条填的原因会带进这一条的汇报评论里（评论没有删除接口，写错就撤不回来）。
  overdueReason.value = '';
  reportFormVisible.value = false;
  detailDrawerVisible.value = true;
  void loadTaskComments(task.id);
}

/**
 * 拉某条任务的评论。
 * 详情抽屉里可以连续点开不同任务，await 之后必须再核对一次 id，
 * 否则慢的那次响应会把评论灌到当前正在看的任务上。
 */
async function loadTaskComments(taskId: string): Promise<void> {
  const res = await fetchTaskCommentList(taskId);
  if (detailTask.value?.id !== taskId) return;
  if (res.code === '0') {
    taskComments.value = res.data ?? [];
  } else {
    message.error(res.message);
  }
}

/** 组装提交报文：编辑以原行为底，新建以空行为底，表单字段覆盖上去 */
function buildTaskPayload(): TaskPayload {
  const base = editingTask.value;
  const form = formData.value;
  return {
    id: base?.id,
    contractId: props.contractId,
    title: form.title.trim(),
    description: form.description.trim() || null,
    // 状态不在表单里改（走表格下拉），编辑时原样带回，否则整行覆盖会把状态打回 pending
    status: base?.status ?? 'pending',
    priority: form.priority,
    assigneeId: form.assigneeId,
    assigneeName: form.assigneeName || null,
    assigneeAvatar: form.assigneeAvatar || null,
    startDate: form.startDate != null ? toBackendDate(form.startDate) : null,
    dueDate: form.dueDate != null ? toBackendDate(form.dueDate) : null,
    progress: form.progress,
    // completedDate 由后端在置 completed 时写入，编辑其它字段时必须原样带回，否则会被覆盖成 NULL
    completedDate: base?.completedDate ?? null
  };
}

/** 保存任务（新建/编辑） */
async function handleSaveTask() {
  if (!props.contractId) {
    message.error('缺少合同ID');
    return;
  }
  if (!formData.value.title.trim()) {
    message.warning('请输入任务标题');
    return;
  }
  const isEdit = Boolean(editingTask.value);
  const res = await saveTask(buildTaskPayload() as unknown as TaskItem);
  if (res.code === '0') {
    drawerVisible.value = false;
    message.success(isEdit ? '保存成功' : '创建成功');
    await loadTaskList();
  } else {
    message.error(res.message);
  }
}

/**
 * 表格内快速改状态：走 PUT /task/{id}/status。
 * 20261105-chenweihua 不要改用 saveTask：那是整行覆盖，这里手上只有列表行，
 * 一旦漏带列就等于清空（文件头第 2 条）。改完重拉列表，让服务端的
 * progress=100 / completedDate 这些联动值以接口为准，不在本地猜。
 */
async function handleStatusChange(task: TaskItem, status: TaskStatus): Promise<void> {
  if (status === task.status || statusUpdatingId.value) return;
  statusUpdatingId.value = task.id;
  try {
    const res = await updateTaskStatus(task.id, status);
    if (res.code === '0') {
      message.success('状态已更新');
      await loadTaskList();
    } else {
      message.error(res.message);
    }
  } finally {
    statusUpdatingId.value = '';
  }
}

/** 删除任务：成功后重拉列表，不本地 splice 假删 */
async function handleDeleteTask(task: TaskItem) {
  const res = await deleteTask(task.id);
  if (res.code === '0') {
    message.success('删除成功');
    detailDrawerVisible.value = false;
    drawerVisible.value = false;
    detailTask.value = null;
    editingTask.value = null;
    taskComments.value = [];
    await loadTaskList();
  } else {
    message.error(res.message);
  }
}

/** 发布评论：只提交正文，评论人由服务端按登录态写入 */
async function handleAddComment() {
  const task = detailTask.value;
  const content = newComment.value.trim();
  if (!task || !content || commentSubmitting.value) return;
  commentSubmitting.value = true;
  try {
    const res = await addTaskComment({ taskId: task.id, content });
    if (res.code === '0') {
      newComment.value = '';
      await loadTaskComments(task.id);
      // 列表上的评论数也是服务端算的，加完重拉一次，数字才对得上
      await loadTaskList();
    } else {
      message.error(res.message);
    }
  } finally {
    commentSubmitting.value = false;
  }
}

/**
 * 负责人汇报「已完成」（20261105-chenweihua 需求7）
 * 走已有的 PUT /task/{id}/status + completed：这条接口只动状态列，服务端会连带把 progress 置 100、
 * 补 completedDate。绝不能用 saveTask 整行覆盖（手上只有详情行，漏列即清列，见文件头第 2 条），
 * 也不能自造 overdue / reported 这类状态——后端白名单只有 pending/processing/completed/cancelled。
 */
async function handleReportComplete(): Promise<void> {
  const task = detailTask.value;
  if (!task || reportSubmitting.value) return;
  reportSubmitting.value = true;
  try {
    const res = await updateTaskStatus(task.id, 'completed');
    if (res.code === '0') {
      message.success('已汇报：任务完成');
      // 联动值（progress / completedDate）以服务端为准，改完重拉；
      // loadTaskList 内部会把 detailTask 重新指向新对象，抽屉里的状态标签同步刷新
      await loadTaskList();
    } else {
      message.error(res.message);
    }
  } finally {
    reportSubmitting.value = false;
  }
}

/**
 * 负责人汇报「未按时完成」（需求7）
 * 后端没有「汇报」这张表，也没有可指定接收人的站内信接口，所以把汇报落成一条真实评论：
 * 评论是唯一能持久化「谁在什么时候说了没做完、为什么没做完」的通道，合同负责人打开任务就能看到。
 * 提交顺序是先写评论、后推进状态：评论失败就整体不成立（宁可状态不动，也不能出现
 * 「状态变了却查不到汇报记录」的对不上账）；评论成功而状态推进失败时单独告警，如实说明。
 */
async function handleReportIncomplete(): Promise<void> {
  const task = detailTask.value;
  const reason = overdueReason.value.trim();
  if (!task || reportSubmitting.value) return;
  if (!reason) {
    message.warning('请填写未完成原因');
    return;
  }
  reportSubmitting.value = true;
  try {
    const overdueTip = isOverdue(task) ? `，已超时 ${overdueDays(task)} 天` : '';
    const content = [
      `负责人汇报：未按时完成（截止时间 ${task.dueDate || '未设置'}${overdueTip}）`,
      `未完成原因：${reason}`,
      `请合同负责人 ${contractPrincipalName.value} 及时跟进。`
    ].join('\n');
    const res = await addTaskComment({ taskId: task.id, content });
    if (res.code !== '0') {
      message.error(res.message);
      return;
    }
    // 报「没做完」本身就是任务在推进的信号，所以只在 pending 时顺带推进成 processing；
    // 已经是 processing 就不多打一次无意义的 PUT，completed / cancelled 走不到这里（入口已隐藏）。
    let advanced = true;
    if (task.status === 'pending') {
      const statusRes = await updateTaskStatus(task.id, 'processing');
      advanced = statusRes.code === '0';
      if (!advanced) message.warning(`汇报已记录，但状态推进失败：${statusRes.message}`);
    }
    if (advanced) message.success('汇报已提交');
    overdueReason.value = '';
    reportFormVisible.value = false;
    await loadTaskComments(task.id);
    await loadTaskList();
  } finally {
    reportSubmitting.value = false;
  }
}

/** 收起未完成汇报表单并丢弃已填原因：评论一旦提交就删不掉，所以给「取消」但不给「撤回」 */
function handleCancelReport(): void {
  overdueReason.value = '';
  reportFormVisible.value = false;
}

/** 切换优先级 */
function handlePriorityChange(priority: TaskPriority) {
  formData.value.priority = priority;
}

/**
 * 打开人员选择器，把当前负责人回填成已选状态。
 *
 * 20261105-chenweihua show() 的入参是 UserItem[]（至少要有 id + name），不是 id 数组：
 * 原来传 [assigneeId] 只在运行时被 normalizeUser 兜住（user.name 取不到 → undefined），
 * 弹窗里已选人员的姓名是空的，vue-tsc 也直接报 TS2345。这里显式带上姓名，
 * 选择器内部的「已选」列表才有可读的展示。
 */
function handleOpenAssignee() {
  const id = formData.value.assigneeId;
  assigneeSelectorRef.value?.show(id ? [{ id, name: formData.value.assigneeName ?? '' }] : []);
}

/** 人员选择器确认：limit=1，取第一个；清空后重新选择等于替换 */
function handleAssigneeConfirm(users: SelectedUser[]) {
  const user = users[0];
  if (!user) {
    handleClearAssignee();
    return;
  }
  formData.value.assigneeId = String(user.id);
  formData.value.assigneeName = user.name || '';
  formData.value.assigneeAvatar = user.photo || '';
}

/** 清除负责人（后端允许 assigneeId 为空，表示任务尚未分派） */
function handleClearAssignee() {
  formData.value.assigneeId = null;
  formData.value.assigneeName = '';
  formData.value.assigneeAvatar = '';
}

/** ========== 表格列定义 ========== */

const columns: DataTableColumns<TaskItem> = [
  {
    type: 'selection',
    width: 50,
    fixed: 'left'
  },
  {
    title: '任务标题',
    key: 'title',
    minWidth: 200,
    ellipsis: { tooltip: true },
    render(row) {
      return h(
        'span',
        {
          class: 'task-title-link',
          onClick: () => openDetailDrawer(row)
        },
        row.title
      );
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 110,
    align: 'center',
    render(row) {
      const config = getStatusConfig(row.status);
      if (!props.editable) {
        return h(NTag, { type: config.type, size: 'small', round: true }, { default: () => config.label });
      }
      // 快速改状态：整行覆盖有风险，所以这里只调 PUT /task/{id}/status（见 handleStatusChange 注释）
      return h(NSelect, {
        value: row.status,
        size: 'small',
        options: STATUS_OPTIONS,
        loading: statusUpdatingId.value === row.id,
        disabled: statusUpdatingId.value === row.id,
        'onUpdate:value': (v: TaskStatus) => void handleStatusChange(row, v)
      });
    }
  },
  {
    title: '优先级',
    key: 'priority',
    width: 80,
    align: 'center',
    render(row) {
      const config = getPriorityConfig(row.priority);
      return h(
        NTag,
        {
          type: config.type,
          size: 'small',
          round: true
        },
        { default: () => config.label }
      );
    }
  },
  {
    title: '负责人',
    key: 'assignee',
    width: 120,
    render(row) {
      if (!row.assigneeName) {
        return h(NText, { depth: 3 }, { default: () => '-' });
      }
      return h(
        NPopover,
        { trigger: 'hover' },
        {
          trigger: () =>
            h(
              NSpace,
              { size: 'small' },
              {
                default: () => [
                  h(NAvatar, {
                    size: 24,
                    round: true,
                    src: getAvatarUrl(row.assigneeAvatar)
                  }),
                  h(NText, { size: 'small' }, { default: () => row.assigneeName })
                ]
              }
            ),
          default: () => h('div', { class: 'user-popover' }, [h('div', { class: 'popover-name' }, row.assigneeName)])
        }
      );
    }
  },
  {
    title: '截止日期',
    key: 'dueDate',
    width: 110,
    align: 'center',
    render(row) {
      if (!row.dueDate) {
        return h(NText, { depth: 3 }, { default: () => '-' });
      }
      if (!isOverdue(row)) {
        return h(NText, {}, { default: () => row.dueDate });
      }
      // 20261105-chenweihua 需求7：超时标签挂在截止日期下面——日期和「超时」是同一个事实的两种呈现，
      // 分开放会让用户以为标签是另一个字段。这里刻意用内联样式而不只是 class：
      // 表格单元格由子组件 NDataTable 渲染，scoped 样式不一定贴得到这些 vnode（沿用原来日期飘红的写法）。
      // 「超时」只在渲染层算，不写回后端（状态白名单里没有这个值）。
      return h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px' } }, [
        h(NText, { class: 'overdue-text', style: { color: '#f56c6c' } }, { default: () => row.dueDate }),
        h(NTag, { type: 'error', size: 'small', round: true }, { default: () => '超时' })
      ]);
    }
  },
  {
    title: '进度',
    key: 'progress',
    width: 120,
    render(row) {
      const percent = row.progress || 0;
      const status = row.status === 'completed' ? 'success' : row.status === 'processing' ? 'active' : 'default';
      return h(NProgress, {
        type: 'line',
        percentage: percent,
        status,
        showIndicator: false,
        height: 6,
        borderRadius: 3
      });
    }
  },
  {
    title: '评论',
    key: 'commentCount',
    width: 70,
    align: 'center',
    render(row) {
      const count = row.commentCount || 0;
      return h(
        NSpace,
        { size: 'small', align: 'center' },
        {
          default: () => [
            h(NIcon, { component: ChatbubbleOutline, size: 14 }),
            h(NText, { size: 'small' }, { default: () => count })
          ]
        }
      );
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    fixed: 'right',
    render(row) {
      if (!props.editable) {
        return null;
      }
      return h(
        NSpace,
        { size: 'small' },
        {
          default: () => [
            h(
              NButton,
              {
                size: 'small',
                type: 'primary',
                text: true,
                onClick: () => openEditDrawer(row)
              },
              { default: () => '编辑' }
            ),
            // 20261105-chenweihua 删除加二次确认：原实现一点就删，任务连评论一起没（后端是级联删）
            h(
              NPopconfirm,
              { onPositiveClick: () => handleDeleteTask(row) },
              {
                trigger: () => h(NButton, { size: 'small', type: 'error', text: true }, { default: () => '删除' }),
                default: () => '删除后评论一并清除，确定删除该任务？'
              }
            )
          ]
        }
      );
    }
  }
];

/** ========== 甘特图方法 ========== */

/** 计算任务在甘特图中的位置 */
function getGanttBarStyle(task: TaskItem) {
  const range = ganttDateRange.value;
  const span = range.end - range.start;

  let startPos = 0;
  let width = 100;

  if (task.startDate) {
    const start = new Date(`${task.startDate}T00:00:00`).getTime();
    if (start >= range.start) {
      startPos = ((start - range.start) / span) * 100;
    }
  }

  if (task.dueDate) {
    const end = new Date(`${task.dueDate}T00:00:00`).getTime();
    if (end <= range.end) {
      width = ((end - range.start) / span) * 100 - startPos;
    }
  }

  return {
    left: `${startPos}%`,
    width: `${Math.max(width, 5)}%`,
    backgroundColor: getTaskColor(task.status)
  };
}
</script>

<template>
  <div class="contract-task-tab">
    <!-- 任务统计卡片 -->
    <NGrid :cols="4" :x-gap="16" :y-gap="12" class="task-stats">
      <NGi>
        <NCard size="small" class="stat-card">
          <div class="stat-content">
            <NIcon :component="ListOutline" size="24" color="#909399" aria-hidden="true" />
            <div class="stat-info">
              <div class="stat-value">{{ taskStats.total }}</div>
              <div class="stat-label">任务总数</div>
            </div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" class="stat-card">
          <div class="stat-content">
            <NIcon :component="TimeOutline" size="24" color="#0088fe" aria-hidden="true" />
            <div class="stat-info">
              <div class="stat-value">{{ taskStats.processing }}</div>
              <div class="stat-label">进行中</div>
            </div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" class="stat-card">
          <div class="stat-content">
            <NIcon :component="CheckmarkCircleOutline" size="24" color="#67c23a" aria-hidden="true" />
            <div class="stat-info">
              <div class="stat-value">{{ taskStats.completed }}</div>
              <div class="stat-label">已完成</div>
            </div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" class="stat-card" :class="{ overdue: taskStats.overdue > 0 }">
          <div class="stat-content">
            <NIcon :component="AlertCircleOutline" size="24" :color="taskStats.overdue > 0 ? '#f56c6c' : '#909399'" />
            <div class="stat-info">
              <div class="stat-value">{{ taskStats.overdue }}</div>
              <!-- 20261105-chenweihua 需求7：口径不变（仍是派生的 isOverdue 计数），只把文案统一成「超时」，与列表标签、顶部提醒同一说法 -->
              <div class="stat-label">超时未完成</div>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!--
      20261105-chenweihua 需求7「提醒合同负责人」
      本仓库没有可指定接收人的站内信/待办发送接口（/admin/oanotice/* 只有列表与已读，
      /system/contract/* 也没有提醒端点），所以这里不做「点了没动静的假按钮」，
      把提醒落成页内常驻可见的告警：谁在看这个页签，谁就能看到有几条超时、该找谁跟进。
      要真正推送到合同负责人的消息中心，需要后端补一个「按 userId 发送站内信/待办」的接口。
    -->
    <NAlert v-if="taskStats.overdue > 0" type="error" show-icon class="overdue-alert">
      {{ taskStats.overdue }} 项任务已超时未完成，请合同负责人 {{ contractPrincipalName }} 及时跟进。
      打开任务详情即可由负责人汇报完成情况。
    </NAlert>

    <!-- 操作栏 -->
    <div class="task-toolbar">
      <NSpace align="center">
        <!-- 视图切换 -->
        <NButtonGroup size="small">
          <NButton :type="viewMode === 'list' ? 'primary' : 'default'" @click="viewMode = 'list'">
            <template #icon>
              <NIcon :component="ListOutline" aria-hidden="true" />
            </template>
            列表
          </NButton>
          <NButton :type="viewMode === 'gantt' ? 'primary' : 'default'" @click="viewMode = 'gantt'">
            <template #icon>
              <NIcon :component="BarChartOutline" aria-hidden="true" />
            </template>
            甘特图
          </NButton>
        </NButtonGroup>

        <!-- 筛选 -->
        <NSelect
          v-model:value="filterStatus"
          :options="[
            { label: '全部状态', value: 'all' },
            { label: '待处理', value: 'pending' },
            { label: '进行中', value: 'processing' },
            { label: '已完成', value: 'completed' },
            { label: '已取消', value: 'cancelled' }
          ]"
          size="small"
          style="width: 120px"
          placeholder="状态筛选"
        />
        <NSelect
          v-model:value="filterPriority"
          :options="[
            { label: '全部优先级', value: 'all' },
            { label: '低', value: 'low' },
            { label: '中', value: 'medium' },
            { label: '高', value: 'high' },
            { label: '紧急', value: 'urgent' }
          ]"
          size="small"
          style="width: 120px"
          placeholder="优先级筛选"
        />
      </NSpace>

      <NButton v-if="editable" type="primary" size="small" @click="openCreateDrawer">
        <template #icon>
          <NIcon :component="AddOutline" aria-hidden="true" />
        </template>
        新建任务
      </NButton>
    </div>

    <!-- 列表视图 -->
    <NCard v-if="viewMode === 'list'" size="small" class="task-list-card">
      <NDataTable
        :columns="columns"
        :data="paginatedTaskList"
        :pagination="false"
        :loading="loading"
        :row-key="(row: TaskItem) => row.id"
        size="small"
        striped
      />

      <div v-if="!loading && paginatedTaskList.length === 0" class="empty-container">
        <NEmpty description="暂无任务数据">
          <template #icon>
            <NIcon :component="CreateOutline" size="48" aria-hidden="true" />
          </template>
          <template #extra>
            <NButton v-if="editable" type="primary" size="small" @click="openCreateDrawer">创建第一个任务</NButton>
          </template>
        </NEmpty>
      </div>

      <!-- 分页：后端一次返回全部任务，这里本地切片翻页 -->
      <div v-if="filteredTotal > pagination.pageSize" class="pagination-wrapper">
        <NPagination
          v-model:page="pagination.page"
          v-model:page-size="pagination.pageSize"
          :item-count="filteredTotal"
          :page-sizes="[10, 20, 50]"
          show-size-picker
          show-quick-jumper
        />
      </div>
    </NCard>

    <!-- 甘特图视图 -->
    <NCard v-else size="small" class="gantt-card">
      <template #header>
        <span>{{ new Date().toLocaleDateString(getLocale(), { year: 'numeric', month: 'long' }) }} 甘特图</span>
      </template>

      <div v-if="filteredTaskList.length === 0" class="empty-container">
        <NEmpty description="暂无任务数据" />
      </div>

      <div v-else class="gantt-container">
        <!-- 时间轴头部 -->
        <div class="gantt-timeline">
          <div class="gantt-label-header">任务名称</div>
          <div class="gantt-time-header">
            <span>
              {{ new Date(ganttDateRange.start).toLocaleDateString(getLocale(), { month: 'short', day: 'numeric' }) }}
            </span>
            <span>
              {{ new Date(ganttDateRange.end).toLocaleDateString(getLocale(), { month: 'short', day: 'numeric' }) }}
            </span>
          </div>
        </div>

        <!-- 甘特图主体 -->
        <div class="gantt-body">
          <div v-for="task in filteredTaskList" :key="task.id" class="gantt-row">
            <div
              class="gantt-label"
              role="button"
              tabindex="0"
              @click="openDetailDrawer(task)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <NTag :type="getStatusConfig(task.status).type" size="tiny" round>
                {{ getStatusConfig(task.status).label }}
              </NTag>
              <span class="gantt-task-title">{{ task.title }}</span>
            </div>
            <div class="gantt-bar-container">
              <div
                class="gantt-bar"
                :style="getGanttBarStyle(task)"
                :title="`${task.title} (${task.progress || 0}%)`"
                role="button"
                tabindex="0"
                @click="openDetailDrawer(task)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <span class="gantt-bar-text">{{ task.progress || 0 }}%</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </NCard>

    <!-- 新建/编辑抽屉 -->
    <NDrawer v-model:show="drawerVisible" :width="480" placement="right">
      <NDrawerContent :title="drawerTitle" closable>
        <template #header>
          <span>{{ drawerTitle }}</span>
        </template>

        <NForm :model="formData" label-placement="top" class="task-form">
          <NFormItem label="任务标题" path="title" required>
            <NInput v-model:value="formData.title" placeholder="请输入任务标题" maxlength="100" show-count />
          </NFormItem>

          <NFormItem label="任务描述" path="description">
            <NInput
              v-model:value="formData.description"
              type="textarea"
              placeholder="请输入任务描述"
              :rows="3"
              maxlength="500"
              show-count
            />
          </NFormItem>

          <NFormItem label="负责人" path="assigneeId">
            <!--
 20261105-chenweihua 换成项目标准人员选择器（与合同表单 ParticipantForm 同一套）。
                 原来的 NSelect 选项来自写死的 mock 用户，选出来的 id 对不上真实 sys_user，落库即脏数据。 
-->
            <NSpace align="center">
              <template v-if="formData.assigneeName">
                <NAvatar :size="24" round :src="getAvatarUrl(formData.assigneeAvatar)" />
                <NText>{{ formData.assigneeName }}</NText>
              </template>
              <NText v-else depth="3">未指定</NText>
              <NButton size="small" @click="handleOpenAssignee">选择</NButton>
              <NButton v-if="formData.assigneeName" size="small" text type="error" @click="handleClearAssignee">
                清除
              </NButton>
            </NSpace>
          </NFormItem>

          <NGrid :cols="2" :x-gap="12">
            <NGi>
              <NFormItem label="开始日期" path="startDate">
                <NDatePicker v-model:value="formData.startDate" type="date" style="width: 100%" clearable />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="截止日期" path="dueDate">
                <NDatePicker v-model:value="formData.dueDate" type="date" style="width: 100%" clearable />
              </NFormItem>
            </NGi>
          </NGrid>

          <NFormItem label="优先级" path="priority">
            <NButtonGroup>
              <NButton
                v-for="(config, key) in TASK_PRIORITY_MAP"
                :key="key"
                :type="formData.priority === key ? config.type : 'default'"
                @click="handlePriorityChange(key as TaskPriority)"
              >
                {{ config.label }}
              </NButton>
            </NButtonGroup>
          </NFormItem>

          <NFormItem label="进度" path="progress">
            <NInputNumber v-model:value="formData.progress" :min="0" :max="100" style="width: 100%">
              <template #suffix>%</template>
            </NInputNumber>
          </NFormItem>
        </NForm>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="drawerVisible = false">取消</NButton>
            <NButton type="primary" @click="handleSaveTask">保存</NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 任务详情抽屉 -->
    <NDrawer v-model:show="detailDrawerVisible" :width="560" placement="right">
      <NDrawerContent v-if="detailTask" closable>
        <template #header>
          <span>任务详情</span>
        </template>

        <div class="task-detail">
          <!-- 任务基本信息 -->
          <div class="detail-section">
            <h3 class="detail-title">{{ detailTask.title }}</h3>
            <NSpace align="center" class="detail-tags">
              <NTag :type="getStatusConfig(detailTask.status).type" round>
                {{ getStatusConfig(detailTask.status).label }}
              </NTag>
              <NTag :type="getPriorityConfig(detailTask.priority).type" round>
                {{ getPriorityConfig(detailTask.priority).label }}优先级
              </NTag>
              <!-- 20261105-chenweihua 需求7：与列表标签统一叫「超时」，同样由 isOverdue 派生，不是后端状态 -->
              <NTag v-if="isOverdue(detailTask)" type="error" size="small" round>超时</NTag>
            </NSpace>
          </div>

          <NDivider />

          <!-- 任务详情信息 -->
          <div class="detail-info">
            <div class="info-row">
              <span class="info-label">负责人：</span>
              <NSpace v-if="detailTask.assigneeName" align="center">
                <NAvatar :size="20" round :src="getAvatarUrl(detailTask.assigneeAvatar)" />
                <span>{{ detailTask.assigneeName }}</span>
              </NSpace>
              <span v-else class="info-empty">未指定</span>
            </div>
            <div class="info-row">
              <span class="info-label">开始日期：</span>
              <span>{{ detailTask.startDate || '未设置' }}</span>
            </div>
            <div class="info-row">
              <span class="info-label">截止日期：</span>
              <span :class="isOverdue(detailTask) ? 'overdue-text' : ''">
                {{ detailTask.dueDate || '未设置' }}
              </span>
            </div>
            <div class="info-row">
              <span class="info-label">完成进度：</span>
              <NProgress
                type="line"
                :percentage="detailTask.progress || 0"
                :status="detailTask.status === 'completed' ? 'success' : 'default'"
                style="width: 200px"
              />
            </div>
            <div v-if="detailTask.description" class="info-row">
              <span class="info-label">任务描述：</span>
              <div class="info-description">{{ detailTask.description }}</div>
            </div>
          </div>

          <!--
            20261105-chenweihua 需求7：负责人汇报入口（任务负责人在这里回报到底完没完成）
            汇报完成  -> PUT /task/{id}/status 置 completed，progress / completedDate 由服务端联动；
            未按时完成 -> 走评论接口真实落库一条汇报（含原因），并在 pending 时顺带推进成 processing。
            两个动作都只用后端状态白名单里的值；终态任务不显示这个入口（见 canReportTask）。
          -->
          <div v-if="canReportTask" class="report-section">
            <div class="report-header">
              <NText strong>负责人汇报</NText>
              <NText v-if="isOverdue(detailTask)" class="overdue-text">
                已超时 {{ overdueDays(detailTask) }} 天，请尽快给出结论
              </NText>
            </div>

            <NSpace align="center">
              <NButton
                type="success"
                size="small"
                :loading="reportSubmitting"
                :disabled="reportSubmitting"
                @click="handleReportComplete"
              >
                <template #icon>
                  <NIcon :component="CheckmarkCircleOutline" aria-hidden="true" />
                </template>
                汇报完成
              </NButton>
              <!-- 点「未按时完成」只展开原因输入，不直接写库：评论没有删除接口，必须先让人确认内容 -->
              <NButton v-if="!reportFormVisible" type="warning" size="small" @click="reportFormVisible = true">
                未按时完成
              </NButton>
            </NSpace>

            <div v-if="reportFormVisible" class="report-form">
              <NInput
                v-model:value="overdueReason"
                type="textarea"
                placeholder="填写未完成原因，汇报会作为评论记录在该任务下"
                :rows="2"
                maxlength="200"
                show-count
              />
              <!-- 这里用普通 div 排两个按钮，不用 NSpace：NSpace 是子组件，scoped 样式贴不到它内部的包裹层 -->
              <div class="report-actions">
                <NButton size="small" :disabled="reportSubmitting" @click="handleCancelReport">取消</NButton>
                <NButton
                  type="primary"
                  size="small"
                  :loading="reportSubmitting"
                  :disabled="!overdueReason.trim()"
                  @click="handleReportIncomplete"
                >
                  提交汇报
                </NButton>
              </div>
            </div>
          </div>

          <NDivider />

          <!-- 评论列表 -->
          <div class="comment-section">
            <h4 class="section-title">
              <NIcon :component="ChatbubbleOutline" aria-hidden="true" />
              评论 ({{ taskComments.length }})
            </h4>

            <div class="comment-list">
              <div v-for="comment in taskComments" :key="comment.id" class="comment-item">
                <NAvatar :size="32" round :src="getAvatarUrl(comment.userAvatar)" />
                <div class="comment-content">
                  <div class="comment-header">
                    <span class="comment-user">{{ comment.userName }}</span>
                    <span class="comment-time">{{ comment.createTime }}</span>
                  </div>
                  <div class="comment-text">{{ comment.content }}</div>
                </div>
              </div>

              <NEmpty v-if="taskComments.length === 0" description="暂无评论" size="small" />
            </div>

            <!-- 添加评论 -->
            <div class="add-comment">
              <NInput v-model:value="newComment" type="textarea" placeholder="添加评论..." :rows="2" />
              <NButton
                type="primary"
                size="small"
                :loading="commentSubmitting"
                :disabled="!newComment.trim()"
                @click="handleAddComment"
              >
                发布评论
              </NButton>
            </div>
          </div>
        </div>

        <template #footer>
          <NSpace justify="space-between">
            <!-- 20261105-chenweihua 删除加二次确认：后端删任务会级联删掉它的全部评论，误点不可恢复 -->
            <NPopconfirm v-if="editable" @positive-click="handleDeleteTask(detailTask!)">
              <template #trigger>
                <NButton type="error">
                  <template #icon>
                    <NIcon :component="TrashOutline" aria-hidden="true" />
                  </template>
                  删除任务
                </NButton>
              </template>
              删除后该任务的评论一并清除，确定删除？
            </NPopconfirm>
            <div v-else />
            <NButton v-if="editable" type="primary" @click="openEditDrawer(detailTask!)">
              <template #icon>
                <NIcon :component="CreateOutline" aria-hidden="true" />
              </template>
              编辑任务
            </NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!--
      人员选择器：放在抽屉之外，两个抽屉共用同一个实例。
      UserSelector 内部是 NModal，嵌进 NDrawerContent 会形成遮罩套遮罩，关闭时焦点与滚动锁互相打架。
      20261105-chenweihua z-index 抬到 2000：它是从编辑抽屉里唤起的，
      不给高于 NDrawer 的层级就会被抽屉盖住（与 ParticipantForm 同一处理）。
    -->
    <UserSelector ref="assigneeSelectorRef" :limit="1" :z-index="2000" @confirm="handleAssigneeConfirm" />
  </div>
</template>

<style scoped>
.contract-task-tab {
  padding: 16px;
}

/* 统计卡片 */
.task-stats {
  margin-bottom: 16px;
}

.stat-card {
  cursor: default;
}

.stat-card.overdue {
  border-color: #fef0f0;
  background: #fff5f5;
}

.stat-content {
  display: flex;
  align-items: center;
  gap: 12px;
}

.stat-info {
  display: flex;
  flex-direction: column;
}

.stat-value {
  font-size: 24px;
  font-weight: 600;
  color: var(--text-1);
  line-height: 1.2;
}

.stat-label {
  font-size: 12px;
  color: var(--text-2);
  margin-top: 2px;
}

/* 需求7：超时提醒条——后端暂无推送接口，页内常驻提醒是它现在的落点 */
.overdue-alert {
  margin-bottom: 16px;
}

/* 操作栏 */
.task-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  padding: 12px 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

/* 列表卡片 */
.task-list-card {
  min-height: 300px;
}

.empty-container {
  padding: 48px 0;
  text-align: center;
}

.pagination-wrapper {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--line-color);
}

/* 甘特图卡片 */
.gantt-card {
  min-height: 300px;
}

.gantt-container {
  overflow-x: auto;
}

.gantt-timeline {
  display: flex;
  align-items: center;
  padding: 8px 0;
  border-bottom: 1px solid var(--line-color);
  margin-bottom: 8px;
}

.gantt-label-header {
  width: 200px;
  flex-shrink: 0;
  font-weight: 600;
  color: var(--text-1);
  padding-left: 8px;
}

.gantt-time-header {
  flex: 1;
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--text-2);
}

.gantt-body {
  min-height: 200px;
}

.gantt-row {
  display: flex;
  align-items: center;
  height: 40px;
  border-bottom: 1px solid #f5f5f5;
}

.gantt-row:hover {
  background: var(--hover-bg-color);
}

.gantt-label {
  width: 200px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  padding-left: 8px;
  cursor: pointer;
}

.gantt-task-title {
  font-size: 13px;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.gantt-bar-container {
  flex: 1;
  height: 24px;
  position: relative;
  background: var(--hover-bg-color);
  border-radius: 4px;
  margin: 0 8px;
}

.gantt-bar {
  position: absolute;
  height: 100%;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  min-width: 30px;
}

.gantt-bar:hover {
  filter: brightness(1.1);
  transform: scaleY(1.1);
}

.gantt-bar-text {
  font-size: 11px;
  color: #fff;
  font-weight: 500;
}

/* 抽屉表单 */
.task-form {
  padding: 16px 0;
}

/* 详情抽屉 */
.task-detail {
  padding: 8px 0;
}

.detail-section {
  margin-bottom: 16px;
}

.detail-title {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1);
  margin: 0 0 12px 0;
}

.detail-tags {
  margin-top: 8px;
}

.detail-info {
  padding: 8px 0;
}

.info-row {
  display: flex;
  align-items: flex-start;
  margin-bottom: 12px;
  font-size: 14px;
}

.info-label {
  width: 80px;
  flex-shrink: 0;
  color: var(--text-2);
}

.info-empty {
  color: var(--text-3);
  font-style: italic;
}

.info-description {
  flex: 1;
  color: var(--text-1);
  line-height: 1.6;
  background: var(--hover-bg-color);
  padding: 8px 12px;
  border-radius: 4px;
  margin-top: 4px;
}

.overdue-text {
  color: #f56c6c !important;
  font-weight: 500;
}

/* 需求7：负责人汇报区，紧贴任务信息下面，让「看任务」和「报进度」在同一个视线里 */
.report-section {
  margin-top: 16px;
  padding: 12px;
  border: 1px solid var(--line-color);
  border-radius: 8px;
  background: var(--hover-bg-color);
}

.report-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
  font-size: 13px;
}

.report-form {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 10px;
}

.report-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

/* 评论区域 */
.comment-section {
  margin-top: 16px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  margin: 0 0 16px 0;
}

.comment-list {
  max-height: 300px;
  overflow-y: auto;
  margin-bottom: 16px;
}

.comment-item {
  display: flex;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid #f5f5f5;
}

.comment-item:last-child {
  border-bottom: none;
}

.comment-content {
  flex: 1;
}

.comment-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}

.comment-user {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
}

.comment-time {
  font-size: 12px;
  color: var(--text-3);
}

.comment-text {
  font-size: 13px;
  color: var(--text-2);
  line-height: 1.5;
}

.add-comment {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 12px;
  border-top: 1px solid var(--line-color);
}

.add-comment .n-button {
  align-self: flex-end;
}

/* 表格内样式 */
.task-title-link {
  color: rgb(var(--primary-color));
  cursor: pointer;
}

.task-title-link:hover {
  text-decoration: underline;
}

.user-popover {
  padding: 4px 0;
}

.popover-name {
  font-weight: 600;
  font-size: 14px;
  color: var(--text-1);
}

/* 深色主题适配 */
:deep(.n-card) {
  --n-border-radius: 8px;
}

:deep(.n-data-table) {
  --n-border-radius: 8px;
}
</style>
