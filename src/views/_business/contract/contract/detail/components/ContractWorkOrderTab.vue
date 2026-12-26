<script setup lang="ts">
/**
 * 合同工单管理 Tab 组件
 *
 * 功能说明：
 * 1. 工单列表 - 按 contractId 向后端拉取，前端分页展示
 * 2. 新建工单 - 抽屉表单：类型、描述、优先级、期望处理时间
 * 3. 工单处理 - 接单、完成、关闭、删除（后端无独立的状态接口，状态变更走整行覆盖）
 * 4. 满意度评价 - 星级评分 + 评价内容
 * 5. SLA超时预警 - 超时标签高亮（用后端下发的 slaOverdue）
 * 6. 处理进展时间轴 - 任何人都能反复回复，NTimeline 按时间正序展示
 * 7. 是否完成 - 详情抽屉头部给出「已完成 / 未完成 / 已终止」标识
 *
 * 20261104-chenweihua 数据源改造说明：
 * 本组件原先的工单与评论都是写死在组件里的假数据，动作按钮只 emit 给父组件；
 * 而父组件 detail/index.vue 是以 <component :is> 动态渲染、只传 contract-id，
 * 这些事件根本没有绑定，所以「接单/完成/关闭/评价/提交工单」点了没有任何真实效果。
 * 现在四个动作全部直接调用 ../api.ts 的工单接口（列表/保存/删除/评价），
 * 数据由组件自己按 props.contractId 拉取，父组件无需任何改动。
 * 工单评论后端未提供资源（api.ts 未声明、库里无对应表），评论区块整体不再渲染。
 *
 * 20261105-chenweihua 需求「合同工单任何人都可以一直回复工单、回复是时间轴的方式显示，
 * 工单要有状态是否完成」：后端补了 sys_contract_work_order_reply 表与
 * GET /workOrder/{id}/replies、POST /workOrder/{id}/reply 两个只验登录的接口，
 * 上面那句「评论区块不再渲染」已作废 —— 详情抽屉里的「处理进展」时间轴就是它，
 * 表格里那个恒为 0 的「评论」列则不是（它取的是工单行上的 commentCount，后端没有下发）。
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
  NIcon,
  NInput,
  NPagination,
  NPopconfirm,
  NRate,
  NSelect,
  NSpace,
  NSpin,
  NTag,
  NText,
  NTimeline,
  NTimelineItem,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
// 20261104-chenweihua 图标必须显式 import：渲染函数里的 PersonOutline / AlertCircleOutline /
// ChatbubbleOutline 是模块作用域的裸标识符，项目没有全局注册 ionicons5，缺 import 就是
// ReferenceError（整张表渲染不出来），模板里的 :component="Xxx" 同理只会拿到 undefined。
import {
  AddOutline,
  AlertCircleOutline,
  ChatbubbleOutline,
  CheckmarkCircleOutline,
  CloseCircleOutline,
  DocumentTextOutline,
  PersonOutline,
  StarOutline,
  TimeOutline
} from '@vicons/ionicons5';
import type {
  WorkOrderFormData,
  WorkOrderItem,
  WorkOrderPriority,
  WorkOrderReplyItem,
  WorkOrderStatus
} from '../../types';
import { WORK_ORDER_PRIORITY_MAP, WORK_ORDER_STATUS_MAP, WORK_ORDER_TYPE_OPTIONS } from '../../types';
import {
  addWorkOrderReply,
  deleteWorkOrder,
  evaluateWorkOrder,
  fetchWorkOrderList,
  fetchWorkOrderReplies,
  saveWorkOrder
} from '../../api';

const props = withDefaults(defineProps<Props>(), {
  canCreate: true
});

/**
 * 共享状态字典含 'processing' 语义色，而当前 naive-ui 的 NTag type 不支持该值。
 * 在组件边界归一化为 'info'（仅标签配色映射，工单状态码与文案不变）。
 */
function toTagType(type: string): 'default' | 'primary' | 'info' | 'success' | 'warning' | 'error' {
  return type === 'processing' ? 'info' : (type as 'default' | 'primary' | 'info' | 'success' | 'warning' | 'error');
}

/** 优先级选项 */

const PRIORITY_OPTIONS: Array<{
  label: string;
  value: WorkOrderPriority;
  type: 'default' | 'info' | 'warning' | 'error';
}> = [
  { label: '低', value: 'low', type: 'default' },
  { label: '中', value: 'medium', type: 'info' },
  { label: '高', value: 'high', type: 'warning' },
  { label: '紧急', value: 'urgent', type: 'error' }
];

/** Props */

interface Props {
  /** 合同ID：列表的唯一查询条件，父组件由 route.query.id 传入 */
  contractId: string;
  /** 是否可新建工单 */
  canCreate?: boolean;
}

/** 状态 */

const message = useMessage();

/**
 * 20261104-chenweihua 工单列表：唯一数据源是 fetchWorkOrderList，
 * 组件内不再保留任何写死的工单，也不再生成 wo_x 这种自造 id
 * （后端主键是雪花ID且运行时为字符串，本地造出来的 id 拿去删/评必然 404）。
 */
const workOrderList = ref<WorkOrderItem[]>([]);

/** 列表加载态，驱动模板里的 NSpin */
const loading = ref(false);

/** 抽屉状态 */
const drawerVisible = ref(false);
const drawerTitle = ref('新建工单');

/** 当前查看/处理的工单 */
const currentWorkOrder = ref<WorkOrderItem | null>(null);

/** 评价弹窗 */
const rateDrawerVisible = ref(false);
const rateScore = ref(5);
const rateComment = ref('');

/** 工单回复（处理进展时间轴） */

/**
 * 20261105-chenweihua 需求「合同工单任何人都可以一直回复工单」：
 * 这组状态刻意不与 canCreate 发生关系——新建工单才需要编辑权，回复只是留痕，
 * 后端两个接口也只验登录。所以这里不判权限、不限条数、也不限「只能回一次」。
 */

/** 当前工单的回复列表，服务端已按 create_time 正序下发（最早的在最上面），前端不再排序 */
const replyList = ref<WorkOrderReplyItem[]>([]);

/** 时间轴加载中 */
const replyLoading = ref(false);

/** 回复草稿 */
const replyDraft = ref('');

/** 提交中：既驱动按钮 loading，也顺带挡住连点写出的重复回复 */
const replySubmitting = ref(false);

/**
 * 「是否完成」标识：只把后端已有的 status 归成三档展示，不新增状态码、不改枚举值。
 * 分档口径与统计卡一模一样（completed=已完成、closed/cancelled=已关闭、其余=处理中），
 * 这里只是把同一份判断在详情头部说清楚，避免出现第二套真相。
 * 细粒度状态文案仍用后端下发的 statusName、配色仍用 WORK_ORDER_STATUS_MAP。
 */
const completionMark = computed<{ label: string; type: 'success' | 'warning' | 'default' } | null>(() => {
  const status = currentWorkOrder.value?.status;
  if (!status) return null;
  if (status === 'completed') return { label: '已完成', type: 'success' };
  if (status === 'closed' || status === 'cancelled') return { label: '已终止', type: 'default' };
  return { label: '未完成', type: 'warning' };
});

/** 表单数据 */
const formData = ref<WorkOrderFormData>({
  type: 'consult',
  title: '',
  description: '',
  priority: 'medium',
  expectTime: undefined
});

const formRef = ref();
const formRules = {
  title: { required: true, message: '请输入工单标题', trigger: 'blur' }
};

/** 分页 */
const page = ref(1);
const pageSize = ref(10);

/** 状态筛选 */
const statusFilter = ref<WorkOrderStatus | 'all'>('all');

/** 按状态筛选后的全量行（分页与总数都以它为准） */
const statusFilteredList = computed(() => {
  if (statusFilter.value === 'all') {
    return workOrderList.value;
  }
  return workOrderList.value.filter(item => item.status === statusFilter.value);
});

/**
 * 20261104-chenweihua 当前页要渲染的行。工单列表接口一次返回该合同的全部工单
 * （后端 /workOrder/{contractId} 没有分页参数），分页只能在本地切，
 * 否则翻页控件会变成点了没反应的摆设。模板仍用 filteredList 这个名字，渲染结构不动。
 */
const filteredList = computed(() =>
  statusFilteredList.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value)
);

/** 分页总数：原来自 props.total，现在取本地筛选后的条数 */
const total = computed(() => statusFilteredList.value.length);

/** 统计数据 */
const statistics = computed(() => {
  const count = workOrderList.value.length;
  const processing = workOrderList.value.filter(item => ['assigned', 'processing'].includes(item.status)).length;
  const completed = workOrderList.value.filter(item => item.status === 'completed').length;
  const closed = workOrderList.value.filter(item => ['closed', 'cancelled'].includes(item.status)).length;
  return { total: count, processing, completed, closed };
});

/** 表格列定义 */

const columns: DataTableColumns<WorkOrderItem> = [
  {
    title: '工单编号',
    key: 'id',
    width: 100,
    ellipsis: { tooltip: true },
    render(row) {
      return h('span', { class: 'work-order-id' }, `${row.id.substring(0, 8)}...`);
    }
  },
  {
    title: '标题',
    key: 'title',
    width: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: '类型',
    key: 'typeName',
    width: 80,
    align: 'center'
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    align: 'center',
    render(row) {
      // 20261104-chenweihua 文案直接用后端算好的 statusName，本地 map 只负责标签配色，不再前端翻译
      const status = WORK_ORDER_STATUS_MAP[row.status];
      return h(
        NTag,
        {
          type: toTagType(status.type),
          size: 'small',
          round: true,
          bordered: false
        },
        { default: () => row.statusName }
      );
    }
  },
  {
    title: '优先级',
    key: 'priority',
    width: 80,
    align: 'center',
    render(row) {
      // 20261104-chenweihua 同上：优先级名称由后端下发，本地 map 只给颜色
      const priority = WORK_ORDER_PRIORITY_MAP[row.priority];
      return h(
        NTag,
        {
          type: priority.type,
          size: 'small',
          round: true,
          bordered: false
        },
        { default: () => row.priorityName }
      );
    }
  },
  {
    title: '处理人',
    key: 'handlerName',
    width: 100,
    align: 'center',
    render(row) {
      if (row.handlerName) {
        return h(
          NSpace,
          { size: 'small', align: 'center' },
          {
            default: () => [
              h(
                NAvatar,
                { size: 'small', src: row.handlerAvatar, round: true },
                {
                  default: () => h(NIcon, { component: PersonOutline, size: 14 })
                }
              ),
              h('span', {}, row.handlerName)
            ]
          }
        );
      }
      return h(NText, { depth: 3 }, { default: () => '待分配' });
    }
  },
  {
    title: '期望时间',
    key: 'expectTime',
    width: 120,
    render(row) {
      if (!row.expectTime) return '-';
      const time = row.expectTime.substring(0, 16);
      if (row.slaOverdue) {
        return h(
          NSpace,
          { size: 'small', align: 'center' },
          {
            default: () => [
              h(NIcon, { component: AlertCircleOutline, color: '#f56c6c', size: 14 }),
              h('span', { class: 'sla-overdue' }, time)
            ]
          }
        );
      }
      return time;
    }
  },
  {
    title: 'SLA',
    key: 'slaOverdue',
    width: 80,
    align: 'center',
    render(row) {
      if (row.slaOverdue) {
        return h(NTag, { type: 'error', size: 'small' }, { default: () => '已超时' });
      }
      return h(NText, { depth: 3 }, { default: () => '-' });
    }
  },
  {
    title: '评论',
    key: 'commentCount',
    width: 70,
    align: 'center',
    render(row) {
      return h(
        NSpace,
        { size: 'small', align: 'center' },
        {
          default: () => [
            h(NIcon, { component: ChatbubbleOutline, size: 14, depth: 3 }),
            h('span', { depth: 3 }, row.commentCount || 0)
          ]
        }
      );
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 180,
    fixed: 'right',
    render(row) {
      return h(
        NSpace,
        { size: 'small' },
        {
          default: () => {
            const actions: Array<ReturnType<typeof h>> = [];

            actions.push(
              h(
                NButton,
                {
                  size: 'small',
                  type: 'info',
                  text: true,
                  onClick: () => handleViewDetail(row)
                },
                { default: () => '查看' }
              )
            );

            if (row.status === 'assigned') {
              actions.push(
                h(
                  NButton,
                  {
                    size: 'small',
                    type: 'success',
                    text: true,
                    onClick: () => handleProcess(row, 'accept')
                  },
                  { default: () => '接单' }
                )
              );
            }

            if (row.status === 'processing') {
              actions.push(
                h(
                  NButton,
                  {
                    size: 'small',
                    type: 'warning',
                    text: true,
                    onClick: () => handleProcess(row, 'complete')
                  },
                  { default: () => '完成' }
                )
              );
            }

            // 20261104-chenweihua 「未评价」是 undefined、「0 分」是 0，两者都必须能进评价入口，
            // 所以判 == null，不能再用 !row.satisfactionScore（那样 0 分会被当成没评价）。
            if (row.status === 'completed' && row.satisfactionScore == null) {
              actions.push(
                h(
                  NButton,
                  {
                    size: 'small',
                    type: 'primary',
                    text: true,
                    onClick: () => handleOpenRate(row)
                  },
                  { default: () => '评价' }
                )
              );
            }

            if (!['closed', 'cancelled', 'completed'].includes(row.status)) {
              actions.push(
                h(
                  NPopconfirm,
                  {
                    onPositiveClick: () => handleProcess(row, 'close')
                  },
                  {
                    trigger: () => h(NButton, { size: 'small', type: 'error', text: true }, { default: () => '关闭' }),
                    default: () => '确定关闭该工单？'
                  }
                )
              );
            }

            // 20261104-chenweihua 删除入口对接 deleteWorkOrder（原来只有 emit，父组件没绑定等于没功能）；
            // 走二次确认，删除成功后由 loadWorkOrders 重新拉列表，不在本地 splice 假删
            actions.push(
              h(
                NPopconfirm,
                {
                  onPositiveClick: () => handleDelete(row)
                },
                {
                  trigger: () => h(NButton, { size: 'small', text: true }, { default: () => '删除' }),
                  default: () => '删除后不可恢复，确定删除该工单？'
                }
              )
            );

            return actions;
          }
        }
      );
    }
  }
];

/** 方法 */

/**
 * 20261104-chenweihua 毫秒时间戳 -> 后端要求的 'yyyy-MM-dd HH:mm:ss'。
 * 必须是这个格式：后端 LocalDateTime 走严格解析，
 * 直接提交 NDatePicker 给的 number（时间戳）或 toISOString() 产出的
 * '2026-11-04T06:00:00.000Z'（UTC 偏移 + Z 后缀）都会 400。
 * 这里取本地时间手工补零，不引 dayjs，避免为一个格式化再动全局配置。
 */
function toBackendTime(ts: number): string {
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(
    d.getSeconds()
  )}`;
}

/**
 * 20261104-chenweihua 拉工单列表。
 * contractId 为空（详情路由没带上 id）就不发请求，直接空列表，
 * 否则会打到 /workOrder/undefined 这种必然失败的接口。
 * api.ts 的 request 已经把异常收敛成 { code: '-1', message }，永不 reject，
 * 所以这里只 try/finally 收尾 loading，不再叠一层 catch。
 */
async function loadWorkOrders(): Promise<void> {
  const contractId = props.contractId;
  if (!contractId) {
    workOrderList.value = [];
    return;
  }
  loading.value = true;
  try {
    const res = await fetchWorkOrderList(contractId);
    // 请求返回时合同已经切走：这批行不属于当前合同，丢掉，不覆盖界面
    if (props.contractId !== contractId) return;
    if (res.code === '0') {
      workOrderList.value = res.data;
      // 删除或改完状态后当前页可能越界，回到第一页，避免出现「有数据却是空表」
      if ((page.value - 1) * pageSize.value >= statusFilteredList.value.length) page.value = 1;
    } else {
      message.error(res.message);
    }
  } finally {
    loading.value = false;
  }
}

// 20261104-chenweihua immediate：挂载即拉一次，contractId 变化时自动重拉，
// 一个触发口 cover「挂载」和「切换合同」两种时机，不再额外写 onMounted。
watch(
  () => props.contractId,
  () => void loadWorkOrders(),
  { immediate: true }
);

/** 打开新建工单抽屉 */
function handleOpenCreate() {
  drawerTitle.value = '新建工单';
  currentWorkOrder.value = null;
  formData.value = {
    type: 'consult',
    title: '',
    description: '',
    priority: 'medium',
    expectTime: undefined
  };
  drawerVisible.value = true;
}

/** 查看工单详情（纯本地取当前行渲染抽屉，详情接口后端未提供，列表已带回全部字段） */
function handleViewDetail(item: WorkOrderItem) {
  currentWorkOrder.value = item;
  drawerTitle.value = '工单详情';
  drawerVisible.value = true;
  // 打开详情就拉处理进展。不 await：抽屉要先弹出来，时间轴自己有 loading，
  // await 会让点击到抽屉出现之间空出一段没有任何反馈的等待
  void loadWorkOrderReplies(item.id);
}

/**
 * 20261105-chenweihua 拉某工单的回复时间轴（正序，最早的在最上面）。
 *
 * workOrderId 全程按字符串透传：主键是雪花ID，运行时是 19 位数字，
 * 一旦 Number() 就会在第 17 位起丢精度，丢完再拿去查就是「回复明明写了却查不到」
 * 这种最难复现的 bug，所以这里不做任何数值化。
 */
async function loadWorkOrderReplies(workOrderId: string): Promise<void> {
  // 先清空：否则从别的工单切过来时，会先闪一下上一张工单的进展
  replyList.value = [];
  replyLoading.value = true;
  try {
    const res = await fetchWorkOrderReplies(workOrderId);
    // 请求返回时用户已经切看别的工单：这批回复不属于当前工单，丢掉，不覆盖界面
    if (currentWorkOrder.value?.id !== workOrderId) return;
    if (res.code === '0') {
      replyList.value = res.data ?? [];
    } else {
      message.error(res.message);
    }
  } finally {
    replyLoading.value = false;
  }
}

/**
 * 提交回复。这里不做任何权限判断：后端两个接口只验登录，需求就是「任何人都可以一直回复」。
 *
 * 成功后重拉时间轴，而不是本地 push 一条自造对象——作者、时间、id 全由服务端写入，
 * 本地拼出来的那份和接口真实返回的不是一回事，下次刷新就会露馅。
 * 失败时保留草稿，不让用户把刚写的内容重打一遍。
 */
async function handleSubmitReply(): Promise<void> {
  const item = currentWorkOrder.value;
  if (!item) return;
  const content = replyDraft.value.trim();
  if (!content) {
    message.warning('请输入回复内容');
    return;
  }
  replySubmitting.value = true;
  try {
    const res = await addWorkOrderReply({ workOrderId: item.id, content });
    if (res.code === '0') {
      replyDraft.value = '';
      message.success('回复成功');
      await loadWorkOrderReplies(item.id);
    } else {
      message.error(res.message);
    }
  } finally {
    replySubmitting.value = false;
  }
}

/**
 * 20261104-chenweihua 动作 -> 目标状态。
 * 后端没有单独的改状态接口，改状态就是 saveWorkOrder 整行覆盖，
 * 因此提交时必须把这一行其余字段原样带上（漏传即等于把该字段清掉），
 * id 也用原值，主键由后端生成这点只对「新增」成立。
 * status 只允许 created/assigned/processing/completed/closed/cancelled，越界值后端会直接报错。
 */
const PROCESS_TARGET_STATUS: Record<'accept' | 'handle' | 'complete' | 'close', WorkOrderStatus> = {
  accept: 'processing',
  handle: 'processing',
  complete: 'completed',
  close: 'closed'
};

/** 工单处理：接单 / 完成 / 关闭 */
async function handleProcess(item: WorkOrderItem, action: 'accept' | 'handle' | 'complete' | 'close'): Promise<void> {
  const res = await saveWorkOrder({
    ...item,
    status: PROCESS_TARGET_STATUS[action],
    // 完成时补完成时间，同样是 'yyyy-MM-dd HH:mm:ss'；其余动作保持后端原值
    completeTime: action === 'complete' ? toBackendTime(Date.now()) : item.completeTime
  });
  if (res.code === '0') {
    message.success('操作成功');
    await loadWorkOrders();
  } else {
    message.error(res.message);
  }
}

/** 删除工单：成功后重新拉列表，不本地删除 */
async function handleDelete(item: WorkOrderItem): Promise<void> {
  const res = await deleteWorkOrder(item.id);
  if (res.code === '0') {
    message.success('删除成功');
    await loadWorkOrders();
  } else {
    message.error(res.message);
  }
}

/** 打开评价抽屉 */
function handleOpenRate(item: WorkOrderItem) {
  currentWorkOrder.value = item;
  rateScore.value = 5;
  rateComment.value = '';
  rateDrawerVisible.value = true;
}

/** 提交满意度评价：id 用后端下发的雪花ID字符串，不做任何 Number() 转换 */
async function handleSubmitRate(): Promise<void> {
  const item = currentWorkOrder.value;
  if (!item) return;
  const res = await evaluateWorkOrder(item.id, rateScore.value, rateComment.value.trim());
  if (res.code === '0') {
    rateDrawerVisible.value = false;
    message.success('评价成功');
    await loadWorkOrders();
  } else {
    message.error(res.message);
  }
}

/**
 * 20261104-chenweihua 提交新建工单。
 * 新增不带 id（主键由后端生成），必须带 contractId，否则后端报「缺少合同ID」；
 * expectTime 由时间戳转成后端格式；status 用合法初值 created，其余字段（处理人、
 * 完成时间、满意度等）交给后端，前端不自造。
 * 成功后重新拉列表取回真实 id，绝不本地 push 一个自造对象。
 */
async function submitWorkOrder(): Promise<void> {
  const payload = {
    contractId: props.contractId,
    title: formData.value.title.trim(),
    type: formData.value.type,
    description: formData.value.description,
    priority: formData.value.priority,
    status: 'created' as WorkOrderStatus,
    expectTime: formData.value.expectTime ? toBackendTime(formData.value.expectTime) : undefined
  };
  const res = await saveWorkOrder(payload as WorkOrderItem);
  if (res.code === '0') {
    drawerVisible.value = false;
    message.success('工单创建成功');
    await loadWorkOrders();
  } else {
    message.error(res.message);
  }
}

/** 提交新建工单（先过表单校验） */
function handleSubmitForm(): void {
  formRef.value?.validate(async (errors: unknown) => {
    if (errors) return;
    if (!props.contractId) {
      message.error('缺少合同ID');
      return;
    }
    await submitWorkOrder();
  });
}

/** 页码变化：本地切片，无需请求后端 */
function handlePageChange(newPage: number) {
  page.value = newPage;
}

/** 每页条数变化：回到第一页，避免停在一个已经不存在的页码 */
function handlePageSizeChange(size: number) {
  pageSize.value = size;
  page.value = 1;
}

/** 状态筛选变化 */
function handleStatusFilterChange(value: WorkOrderStatus | 'all') {
  statusFilter.value = value;
  page.value = 1;
}
</script>

<template>
  <NCard title="工单管理" :bordered="false" class="work-order-tab">
    <template #header-extra>
      <NButton v-if="canCreate" size="small" type="primary" @click="handleOpenCreate">
        <template #icon>
          <NIcon :component="AddOutline" aria-hidden="true" />
        </template>
        新建工单
      </NButton>
    </template>

    <!-- 统计数据卡片 -->
    <div class="stats-row">
      <div class="stat-item stat-total">
        <NIcon :component="DocumentTextOutline" size="24" aria-hidden="true" />
        <div class="stat-info">
          <span class="stat-value">{{ statistics.total }}</span>
          <span class="stat-label">工单总数</span>
        </div>
      </div>
      <div class="stat-item stat-processing">
        <NIcon :component="TimeOutline" size="24" aria-hidden="true" />
        <div class="stat-info">
          <span class="stat-value">{{ statistics.processing }}</span>
          <span class="stat-label">处理中</span>
        </div>
      </div>
      <div class="stat-item stat-completed">
        <NIcon :component="CheckmarkCircleOutline" size="24" aria-hidden="true" />
        <div class="stat-info">
          <span class="stat-value">{{ statistics.completed }}</span>
          <span class="stat-label">已完成</span>
        </div>
      </div>
      <div class="stat-item stat-closed">
        <NIcon :component="CloseCircleOutline" size="24" aria-hidden="true" />
        <div class="stat-info">
          <span class="stat-value">{{ statistics.closed }}</span>
          <span class="stat-label">已关闭</span>
        </div>
      </div>
    </div>

    <!-- 操作栏 -->
    <div class="action-bar">
      <NSpace>
        <NButtonGroup size="small">
          <NButton :type="statusFilter === 'all' ? 'primary' : 'default'" @click="handleStatusFilterChange('all')">
            全部
          </NButton>
          <NButton
            :type="statusFilter === 'processing' ? 'primary' : 'default'"
            @click="handleStatusFilterChange('processing')"
          >
            处理中
          </NButton>
          <NButton
            :type="statusFilter === 'completed' ? 'primary' : 'default'"
            @click="handleStatusFilterChange('completed')"
          >
            已完成
          </NButton>
          <NButton
            :type="statusFilter === 'closed' ? 'primary' : 'default'"
            @click="handleStatusFilterChange('closed')"
          >
            已关闭
          </NButton>
        </NButtonGroup>
      </NSpace>
    </div>

    <!-- 工单列表 -->
    <NSpin :show="loading">
      <NDataTable
        :columns="columns"
        :data="filteredList"
        :pagination="false"
        :row-key="(row: WorkOrderItem) => row.id"
        size="small"
        striped
        :scroll-x="1000"
      />

      <NEmpty v-if="filteredList.length === 0 && !loading" description="暂无工单数据" />

      <!-- 分页 -->
      <!--
 20261105-chenweihua 修复：NPagination 没有 total 这个 prop（只有 itemCount / pageCount），
           原来传 :total 是无效属性，分页永远只有 1 页，第 2 页之后的工单在界面上翻不出来
-->
      <div v-if="filteredList.length > 0" class="pagination-wrapper">
        <NPagination
          v-model:page="page"
          :page-size="pageSize"
          :page-sizes="[10, 20, 50]"
          :item-count="total"
          show-quick-jumper
          show-size-picker
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        />
      </div>
    </NSpin>

    <!-- 工单详情/新建抽屉 -->
    <NDrawer v-model:show="drawerVisible" :width="560" placement="right">
      <NDrawerContent :title="drawerTitle" closable>
        <!-- 底部操作区：具名插槽必须是 NDrawerContent 的直接子节点，不可嵌在 v-if 模板内 -->
        <template #footer>
          <NSpace justify="end">
            <NButton @click="drawerVisible = false">取消</NButton>
            <NButton v-if="!currentWorkOrder" type="primary" @click="handleSubmitForm">提交工单</NButton>
          </NSpace>
        </template>
        <!-- 新建工单表单 -->
        <template v-if="!currentWorkOrder">
          <NForm ref="formRef" :model="formData" :rules="formRules" label-placement="top">
            <NFormItem label="工单类型" path="type">
              <NSelect v-model:value="formData.type" :options="WORK_ORDER_TYPE_OPTIONS" placeholder="请选择工单类型" />
            </NFormItem>

            <NFormItem label="工单标题" path="title">
              <NInput v-model:value="formData.title" placeholder="请输入工单标题" maxlength="100" show-count />
            </NFormItem>

            <NFormItem label="工单描述" path="description">
              <NInput
                v-model:value="formData.description"
                type="textarea"
                placeholder="请详细描述工单内容"
                :rows="4"
                maxlength="500"
                show-count
              />
            </NFormItem>

            <NFormItem label="优先级" path="priority">
              <NButtonGroup size="small">
                <NButton
                  v-for="opt in PRIORITY_OPTIONS"
                  :key="opt.value"
                  :type="formData.priority === opt.value ? opt.type : 'default'"
                  @click="formData.priority = opt.value"
                >
                  {{ opt.label }}
                </NButton>
              </NButtonGroup>
            </NFormItem>

            <NFormItem label="期望处理时间" path="expectTime">
              <NDatePicker
                v-model:value="formData.expectTime"
                type="datetime"
                clearable
                placeholder="选择期望处理时间"
                style="width: 100%"
              />
            </NFormItem>
          </NForm>
        </template>

        <!-- 工单详情 -->
        <template v-else>
          <!--
 20261105-chenweihua「工单要有状态是否完成」：抽屉头部一眼给出结论。
               左边是「已完成 / 未完成 / 已终止」三档判断，右边仍原样展示后端下发的
               statusName，配色也仍取 WORK_ORDER_STATUS_MAP——细粒度状态的唯一真相还是那一份，
               这里只是替读者把「到底完没完成」算清楚，不新增状态码、不改枚举值。
-->
          <div class="detail-header">
            <NTag v-if="completionMark" :type="completionMark.type" size="large" round>
              {{ completionMark.label }}
            </NTag>
            <NTag :type="toTagType(WORK_ORDER_STATUS_MAP[currentWorkOrder.status].type)" size="large">
              {{ currentWorkOrder.statusName }}
            </NTag>
            <NText depth="3" class="detail-header-no">工单号 {{ currentWorkOrder.id }}</NText>
          </div>

          <NAlert v-if="currentWorkOrder.slaOverdue" type="error" class="sla-alert">
            <template #icon>
              <NIcon :component="AlertCircleOutline" aria-hidden="true" />
            </template>
            此工单已超过SLA约定时间，请尽快处理！
          </NAlert>

          <NDivider>基本信息</NDivider>

          <div class="detail-info">
            <div class="detail-row">
              <span class="detail-label">工单编号：</span>
              <span class="detail-value">{{ currentWorkOrder.id }}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">工单类型：</span>
              <span class="detail-value">{{ currentWorkOrder.typeName }}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">工单状态：</span>
              <NTag :type="toTagType(WORK_ORDER_STATUS_MAP[currentWorkOrder.status].type)" size="small">
                {{ currentWorkOrder.statusName }}
              </NTag>
            </div>
            <div class="detail-row">
              <span class="detail-label">优先级：</span>
              <NTag :type="WORK_ORDER_PRIORITY_MAP[currentWorkOrder.priority].type" size="small">
                {{ currentWorkOrder.priorityName }}
              </NTag>
            </div>
            <div class="detail-row">
              <span class="detail-label">期望时间：</span>
              <span class="detail-value" :class="{ 'sla-overdue': currentWorkOrder.slaOverdue }">
                {{ currentWorkOrder.expectTime || '-' }}
              </span>
            </div>
            <div class="detail-row">
              <span class="detail-label">处理人：</span>
              <span class="detail-value">{{ currentWorkOrder.handlerName || '待分配' }}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">创建时间：</span>
              <span class="detail-value">{{ currentWorkOrder.createTime || '-' }}</span>
            </div>
          </div>

          <NDivider>工单描述</NDivider>
          <div class="detail-description">
            {{ currentWorkOrder.description || '暂无描述' }}
          </div>

          <!--
            20261105-chenweihua「工单任何人都可以一直回复、回复是时间轴的方式显示」：
            处理进展用 NTimeline 而不是表格——需求要的是「这张单子一路怎么处理的」，
            表格是把记录当台账，时间轴才是把记录当过程；条目按服务端正序直接铺，
            最早的在最上面，读的人顺着往下就能看到当前进展。
            输入框常驻在时间轴下方，任何人都能提交，不判 canCreate、也不判是不是处理人。
          -->
          <NDivider>处理进展</NDivider>
          <NSpin :show="replyLoading">
            <div class="reply-timeline">
              <NTimeline v-if="replyList.length">
                <NTimelineItem v-for="reply in replyList" :key="reply.id" color="#2080f0" :time="reply.createTime">
                  <div class="reply-item">
                    <div class="reply-item-head">
                      <NAvatar v-if="reply.userAvatar" :src="reply.userAvatar" :size="22" round />
                      <NIcon v-else :component="PersonOutline" :size="18" aria-hidden="true" />
                      <NText strong class="reply-item-name">{{ reply.userName || '匿名' }}</NText>
                    </div>
                    <div class="reply-item-content">{{ reply.content }}</div>
                  </div>
                </NTimelineItem>
              </NTimeline>
              <NEmpty v-else-if="!replyLoading" description="还没有处理进展，可在下方补充第一条回复" size="small" />
            </div>
          </NSpin>

          <div class="reply-editor">
            <NInput
              v-model:value="replyDraft"
              type="textarea"
              :autosize="{ minRows: 3, maxRows: 6 }"
              maxlength="1000"
              show-count
              placeholder="填写本次处理进展，任何人都可以回复"
            />
            <NSpace justify="end" class="reply-editor-actions">
              <NButton
                type="primary"
                :loading="replySubmitting"
                :disabled="!replyDraft.trim()"
                @click="handleSubmitReply"
              >
                <template #icon>
                  <NIcon :component="ChatbubbleOutline" aria-hidden="true" />
                </template>
                提交回复
              </NButton>
            </NSpace>
          </div>

          <!--
 满意度评价：后端没评价时 satisfactionScore 是 undefined，0 分是 0，
               用 != null 判定，0 分的评价内容才不会整块消失
-->
          <template v-if="currentWorkOrder.satisfactionScore != null">
            <NDivider>满意度评价</NDivider>
            <div class="satisfaction-info">
              <NRate :value="currentWorkOrder.satisfactionScore" readonly />
              <div v-if="currentWorkOrder.satisfactionComment" class="satisfaction-comment">
                {{ currentWorkOrder.satisfactionComment }}
              </div>
            </div>
          </template>

          <!--
 20261104-chenweihua 工单评论后端未提供（api.ts 没有工单评论接口、库里也没有对应表），
               故隐藏评论列表与新增评论入口，避免出现「写完刷新即丢失」的假象。
               原先这里渲染的是组件内写死的两条假评论（张三/李四），已连同 loadComments、
               handleSubmitComment 一起删除；不要改成借道任务评论接口（fetchTaskCommentList /
               addTaskComment）凑数，那是 task 的资源，工单 id 传进去只会写出一批脏数据。
-->
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 评价抽屉 -->
    <NDrawer v-model:show="rateDrawerVisible" :width="400" placement="right">
      <NDrawerContent title="满意度评价" closable>
        <div class="rate-form">
          <div class="rate-score-label">
            <NIcon :component="StarOutline" size="20" aria-hidden="true" />
            <span>请对本次服务评分</span>
          </div>
          <NRate v-model:value="rateScore" />
          <div class="rate-score-hint">
            {{ ['', '非常不满意', '不满意', '一般', '满意', '非常满意'][rateScore] }}
          </div>

          <NDivider />

          <NInput
            v-model:value="rateComment"
            type="textarea"
            placeholder="请输入评价内容（选填）"
            :rows="4"
            maxlength="200"
            show-count
          />
        </div>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="rateDrawerVisible = false">取消</NButton>
            <NButton type="primary" @click="handleSubmitRate">提交评价</NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>
  </NCard>
</template>

<style scoped>
.work-order-tab {
  margin-top: 16px;
}

.stats-row {
  display: flex;
  gap: 16px;
  margin-bottom: 16px;
}

.stat-item {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  border-radius: 8px;
  background: var(--surface-bg-color);
}

.stat-item .n-icon {
  color: var(--text-2);
}

.stat-info {
  display: flex;
  flex-direction: column;
}

.stat-value {
  font-size: 24px;
  font-weight: 600;
  line-height: 1.2;
  color: var(--text-1);
}

.stat-label {
  font-size: 13px;
  color: var(--text-3);
}

.stat-total {
  background: linear-gradient(135deg, #e6f7ff 0%, #bae7ff 100%);
}
.stat-total .n-icon {
  color: rgb(var(--primary-color));
}

.stat-processing {
  background: linear-gradient(135deg, #fff7e6 0%, #ffd591 100%);
}
.stat-processing .n-icon {
  color: #fa8c16;
}

.stat-completed {
  background: linear-gradient(135deg, #f6ffed 0%, #b7eb8f 100%);
}
.stat-completed .n-icon {
  color: #52c41a;
}

.stat-closed {
  background: linear-gradient(135deg, #f5f5f5 0%, #d9d9d9 100%);
}
.stat-closed .n-icon {
  color: var(--text-3);
}

.action-bar {
  margin-bottom: 16px;
}

.pagination-wrapper {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

.work-order-id {
  font-family: var(--font-mono);
  color: var(--text-2);
}

.sla-overdue {
  color: #f56c6c;
}

.sla-alert {
  margin-bottom: 16px;
}

.detail-info {
  padding: 0 8px;
}

.detail-row {
  display: flex;
  align-items: center;
  margin-bottom: 12px;
}

.detail-label {
  width: 90px;
  color: var(--text-3);
  font-size: 14px;
}

.detail-value {
  flex: 1;
  color: var(--text-1);
  font-size: 14px;
}

.detail-description {
  padding: 12px;
  background: var(--surface-bg-color);
  border-radius: 6px;
  color: var(--text-2);
  line-height: 1.6;
  white-space: pre-wrap;
}

/*
 * 20261105-chenweihua 详情抽屉头部「是否完成」一行：
 * 三档结论与后端状态标签并排，工单号用 margin-left:auto 推到最右弱化成辅助信息。
 */
.detail-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;
}

.detail-header-no {
  margin-left: auto;
  font-size: 12px;
}

/*
 * 回复时间轴容器给最小高度：空态也要占位，否则第一次拉到数据时
 * 下方的输入框会被突然撑开的内容顶得跳一下。
 */
.reply-timeline {
  min-height: 56px;
  padding: 4px 8px 0;
}

.reply-item-head {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 4px;
}

.reply-item-name {
  font-size: 13px;
}

/* 处理进展常是分点写的，white-space: pre-wrap 才保得住换行；长句靠 break-word 折行 */
.reply-item-content {
  color: var(--text-2);
  line-height: 1.6;
  word-break: break-word;
  white-space: pre-wrap;
}

.reply-editor {
  margin-top: 12px;
}

.reply-editor-actions {
  margin-top: 8px;
}

.satisfaction-info {
  text-align: center;
}

.satisfaction-info .n-rate {
  justify-content: center;
  margin-bottom: 8px;
}

.satisfaction-comment {
  color: var(--text-2);
  font-size: 14px;
  line-height: 1.6;
}

/* 20261104-chenweihua 评论区块（.comment-* 一组样式）随工单评论一并删除：后端无该资源，模板已不再渲染 */

.rate-form {
  padding: 16px 0;
}

.rate-score-label {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  color: var(--text-1);
  font-size: 14px;
}

.rate-score-hint {
  text-align: center;
  color: var(--text-2);
  font-size: 14px;
  margin-top: 8px;
}

:deep(.n-card-header) {
  padding-bottom: 8px;
}
</style>
