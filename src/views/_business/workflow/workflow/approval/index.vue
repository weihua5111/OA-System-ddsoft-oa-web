<script setup lang="ts">
/**
 * 流程审批 - 待办审批列表页面
 * 对应旧系统前端 tableFlowDataTabs.vue
 *
 * 20260522-对齐说明:
 * 1. 5个Tab: 待我审批、我的申请、抄送我的、我已办理、全部
 * 2. 左侧分类树（20260625-添加，与task页面对齐）
 * 3. 筛选表单（关键词、时间范围、分类）
 * 4. 审批数据表格
 * 5. 快捷操作（查看详情、催办等）
 * 6. 调用新接口 getUserTaskNum 获取Tab角标统计（基于 formId 过滤）
 * 7. 异常处理对齐 FormDesignResponseInfoUtils 错误码体系
 */
import { defineOptions } from 'vue';
import { computed, h, nextTick, onMounted, reactive, ref, watch } from 'vue';
import type { VNode } from 'vue';
import { onBeforeRouteUpdate, useRoute, useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NEmpty,
  NIcon,
  NInput,
  NSpace,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  NTree,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, TreeOption } from 'naive-ui';
import { BellOutlined, ClockCircleOutlined, EyeOutlined, UndoOutlined } from '@vicons/antd';
import {
  type FlowApprovalData,
  fetchAllList,
  fetchCCList,
  fetchDoneList,
  fetchGetUserTaskNum,
  fetchMyApplyList,
  fetchSentCcList,
  fetchTodoList,
  fetchUrgent
} from '@/service/api/workflow/tableFlowData';
import { fetchWithdrawProcess } from '@/service/api/workflow/task';
import { fetchApprovalCounts, fetchCategoryInstTree, fetchMarkCCRead } from '@/service/api/workflow';
import type { FlowCategory } from '@/service/api/workflow/types';
import { useAuthStore } from '@/store/modules/auth';
import { measureActionColumn as measureActionColumnWidth } from '@/utils/workflow/actionColumnWidth';
import { $t } from '@/locales';
import TableSiderLayout from '@/components/advanced/table-sider-layout.vue';
import TableColumnSetting from '@/components/advanced/table-column-setting.vue';
// 20261127-chenweihua：操作列宽自适应（与我的流程/流程定义/业务监控共用同一套算法）

/** 视图行类型：服务层 FlowApprovalData 未声明、但后端 TaskVO/旧页面仍会返回的标题与业务类型别名字段 */
type ApprovalRow = FlowApprovalData & {
  instName?: string;
  processName?: string;
  name?: string;
  businessType?: string;
  business_type?: string;
};

/** 角标统计返回（/workflow/task/counts 与 /counts/formId 同构，服务层未导出该形状） */
interface TaskCountResult {
  todoCount?: number;
  doneCount?: number;
  myApplyCount?: number;
  myApplyRunningCount?: number;
  doneRunningCount?: number;
  ccCount?: number;
  myCcCount?: number;
  ccUnreadCount?: number;
  myCcUnreadCount?: number;
  ccRunningCount?: number;
  myCcRunningCount?: number;
  allRunningCount?: number;
  allCount?: number;
}

defineOptions({ name: 'WorkflowApprovalIndex' });

const router = useRouter();
/**
 * 20261112-chenweihua：本页面新增「外部带参定位」能力，需要读当前路由 query。
 * 日历「流程」分类的条目就是本页 fetchTodoList / fetchDoneList 的同一批数据，
 * 点它带 ?tab=todo&focus=<行id> 进来时，要落到对应 Tab 并翻到那一行。
 */
const route = useRoute();
const message = useMessage();
const dialog = useDialog();
const authStore = useAuthStore();

// 状态
const isMounted = ref(false);
const activeTab = ref<string>('todo');
const loading = ref(false);
const treeLoading = ref(false);
const tableData = ref<ApprovalRow[]>([]);
/**
 * 20261127-chenweihua：操作列的实测宽度（px）。
 * 表格渲染完成后测量本页所有操作单元格一行按钮的真实宽度，取最大值回填，
 * 这样列宽刚好容纳所有按钮且不换行，也不会留下大片空白。
 */
const actionColWidth = ref(400);
/** 表格容器 ref：测量只在审批页自己的表格里做，避免误测到页面上其他表格 */
const tableWrapRef = ref<HTMLElement | null>(null);
const pagination = reactive({
  page: 1,
  pageSize: 20,
  showSizePicker: true,
  pageSizes: [10, 20, 50, 100],
  onChange: (page: number) => {
    pagination.page = page;
    loadData();
  },
  onUpdatePageSize: (size: number) => {
    pagination.pageSize = size;
    pagination.page = 1;
    loadData();
  }
});
const total = ref(0);

// 20260522-对齐旧系统：统计数量（基于 formId 过滤）
const taskCounts = ref({
  todoCount: 0,
  doneCount: 0,
  myApplyCount: 0,
  myApplyRunningCount: 0, // 20260803-新增：我申请的运行中实例数（用于【我的申请】tab角标）
  doneRunningCount: 0, // 20260803-新增：我已办理中运行中的实例数（用于【我已办理】tab角标）
  ccCount: 0,
  myCcCount: 0,
  // 20261204-chenweihua：【抄送我的】【我抄送的】角标 = 抄送未被阅读的条数，读过后立即消除
  ccUnreadCount: 0,
  myCcUnreadCount: 0,
  // 20260804-新增：抄送相关 / 全部 三个 tab 的"运行中"实例数
  ccRunningCount: 0, // 抄送我的中运行中的实例数
  myCcRunningCount: 0, // 我抄送的中运行中的实例数
  allRunningCount: 0, // 全部 tab 运行中实例数合集
  allCount: 0
});

/**
 * 20261022-角标文本收敛：与 /wecom 子 Tab 角标同一套规则，超过 99 显示 "99+"。
 * 三位及以上数字会把 16px 高的胶囊撑得过宽，挤占同一行右侧的筛选区。
 * 只影响展示，taskCounts 里的真实计数不动；配套的 .is-many 负责把字号/内边距压小一档。
 */
function badgeText(n: number): string {
  return n > 99 ? '99+' : String(n);
}

/**
 * 20261216-chenweihua：修「深链打开时 bar 滑块停错 tab」。
 *
 * 角标数字是异步拉的（fetchApprovalCounts），首帧 taskCounts 全 0、`v-if` 不渲染角标，
 * naive 就在这帧算完 bar 的 left/width；随后角标出现，前面每个 tab 宽出约 20px，
 * 当前 tab 整体右移，滑块却留在老位置 —— 深链 ?tab=cc 时看着就是左偏一格，停在「我的申请」下面。
 *
 * naive 自己不会补算：Tabs.mjs 的 _handleNavResize 里 nav 宽度没变化就直接 return，
 * 且只有 firstTimeUpdatePosition / justifyContent 以 space 开头时才重定位。
 * 所以计数落定后手动调一次公开方法 syncBarPosition()（nextTick 等 DOM 宽度生效）。
 */
const approvalTabsRef = ref<{ syncBarPosition: () => void } | null>(null);
watch(taskCounts, async () => {
  await nextTick();
  approvalTabsRef.value?.syncBarPosition();
});

// 20260625-添加：分类树
const categoryTree = ref<FlowCategory[]>([]);
const expandedKeys = ref<string[]>([]);
const selectedCategoryId = ref<string | null>(null);

// 筛选条件（20260522-对齐旧系统：添加 formId 过滤）
const searchForm = reactive({
  keyword: '',
  startDateFrom: null as number | null,
  startDateTo: null as number | null,
  formId: null as number | null
});

/**
 * 20261112-chenweihua：URL 带参定位（日历流程条目 → 本列表对应 Tab 的具体一行）
 *
 * 数据口径：日历「流程」分类调的就是下面的 fetchTodoList / fetchDoneList，
 * 两边的行 id 都由 tableFlowData 统一生成为 `taskId || instId`，
 * 所以 ?focus= 直接用行 id 比对即可，不需要额外的映射表。
 * 分页口径：本列表是一次拉全、由 NDataTable 前端切片，因此可以直接用下标算出目标行在第几页，
 * 不必为定位多发一次请求。
 */
/** 6 个 Tab 的合法 name：只认白名单，避免脏 ?tab= 把表格切到没有面板的 Tab 上显示空白 */
const APPROVAL_TAB_NAMES = ['todo', 'done', 'myApply', 'cc', 'myCc', 'all'];
/** 待定位的行 id（来自 ?focus=），数据落地后消费一次即清空 */
const pendingFocusId = ref('');
/** 已定位成功的行 id，交给 rowClassName 持续高亮，直到下一次跳转带来新的 focus */
const highlightedRowId = ref('');
/** 已消费过的 ?focus= 值：同一个值不重复定位，防止 KeepAlive 复用时被无关刷新再触发一遍 */
let appliedFocus = '';

/**
 * 读取 query 上的 tab / focus 并落到状态里。
 * 参数取 unknown：vue-router 的 query 值是 string | string[] | null，这里只关心单值，
 * 非字符串（数组）一律视为没传，省掉调用方每一处都写 String()。
 * @returns false 表示这次 query 与定位无关，调用方据此决定要不要重新取数
 */
function applyRouteQuery(tab: unknown, focus: unknown): boolean {
  const hitTab = typeof tab === 'string' && APPROVAL_TAB_NAMES.includes(tab);
  const hitFocus = typeof focus === 'string' && Boolean(focus) && focus !== appliedFocus;
  if (!hitTab && !hitFocus) return false;
  if (hitTab) activeTab.value = tab as string;
  if (hitFocus) {
    pendingFocusId.value = focus as string;
    appliedFocus = focus as string;
  }
  return true;
}

/**
 * 把 ?focus= 指定的那行翻到当前页并滚动到视口中间。
 * 找不到（流程已流转出该 Tab、或不在当前筛选结果里）时静默放弃：
 * Tab 已经切对了，行不在只说明它刚被处理掉，弹提示反而打扰。
 */
async function locateFocusedRow() {
  const id = pendingFocusId.value;
  if (!id) return;
  pendingFocusId.value = '';
  const index = tableData.value.findIndex(row => String(row.id) === id);
  if (index < 0) return;
  highlightedRowId.value = id;
  pagination.page = Math.floor(index / pagination.pageSize) + 1;
  // 等 NDataTable 按新页码重绘完，再拿真实 DOM 定位
  await nextTick();
  document.querySelector('.approval-card .row-focus')?.scrollIntoView({ block: 'center' });
}

/**
 * 20261127-chenweihua：紧急程度 → 着色类名（一般的档位不返回类名，保持默认配色）。
 * 口径与流程详情页顶栏一致：紧急=warning 档、非常紧急=error 档；
 * urgency 已由 tableFlowData.normalizeUrgency 归一化成英文枚举，这里只认两档非一般值。
 */
function urgencyClassOf(urgency?: string): string {
  if (urgency === 'very_urgent') return 'is-very-urgent';
  if (urgency === 'urgent') return 'is-urgent';
  return '';
}

/**
 * 目标行加 .row-focus 类名（naive 会把该返回值挂到对应 tr 上），样式见文末。
 * 20261127-chenweihua：同时带上紧急程度类名 —— 整行底色与标题色按档位着色
 * （规则同流程详情页顶栏：--warn-soft/--danger-soft + --warn-text/--danger-text）。
 */
function rowClassName(row: FlowApprovalData) {
  const classes: string[] = [];
  const urgencyClass = urgencyClassOf(row.urgency);
  if (urgencyClass) classes.push(urgencyClass);
  if (String(row.id) === highlightedRowId.value) classes.push('row-focus');
  return classes.join(' ');
}

// 20261112-chenweihua：读 query 必须留在 setup 阶段、取数之前。
// 脚本末尾有个 immediate watch，它虽然在 onMounted 之前就被触发，但首屏那次会被
// "!isMounted 就直接返回" 拦掉，真正的第一次 loadData 来自 onMounted —— 只要这里
// 比 onMounted 早执行就能保证 Tab 用的是 URL 上的值，不会出现「先闪一下待办再跳到已办」。
applyRouteQuery(route.query.tab, route.query.focus);

/**
 * 判断当前用户是否是该任务的待办人（主办人或经办人）
 * @param row 流程审批数据行
 * @returns true 表示当前用户是待办人，可以显示"办理/加签/委托"按钮
 *
 * 说明：
 * - 待办(Todo)列表：本身都是当前用户需要处理的任务，应返回 true
 * - 已办(Done)列表：当前用户已处理过；本流程若再次轮回到当前用户（如驳回后重审）也可能为 true
 * - 我的申请(MyApply)列表：当前用户发起的流程；只有再次轮到发起人办理时才为 true
 * - 抄送(CC)列表：抄送给当前用户的流程；抄送人不参与审批，通常为 false
 * - 全部(All)列表：综合上述所有 Tab 的并集
 *
 * 该函数同时控制【操作列】中"办理""加签""委托"三个按钮的显隐：
 *   - isHandler=true  → 显示 办理/加签/委托 + 收回/催办/查看
 *   - isHandler=false → 只显示 收回/催办/查看
 * 其余按钮（收回/催办/查看）与是否本人待办无关，原样显示。
 *
 * 20260801-修复：移除对 row.userName 的判定。
 *   原因：userName 字段在「我的申请」「全部」路由里存的是【流程发起人/starter】，不是待办人。
 *   比如 admin 自己发起的流程已结束(status=3)，这条 row.userName='1' 等于 currentUserId='1'，
 *   旧逻辑会判定为 isHandler=true，错误地渲染"办理/加签/委托"按钮（用户截图反馈）。
 *   申请人/发起人 ≠ 当前任务的待办人，必须剔除该分支。
 *   只保留 approvalUserId（主办人）和 currentHandler（经办人）两个真正的"待办人"字段。
 */
function isCurrentUserHandler(row: FlowApprovalData): boolean {
  const currentUserId = authStore.userInfo?.user?.userId;
  if (!currentUserId) return false;

  // 1) 主办人 approvalUserId（fe_wf_step_sign_user.user_type=1 的 user_id）
  if (row.approvalUserId && String(row.approvalUserId) === String(currentUserId)) {
    return true;
  }
  // 2) 经办人 currentHandler（fe_wf_step_sign_user.user_type=2 的 user_id，后端 curhandler 拼好回填）
  if (row.currentHandler && String(row.currentHandler) === String(currentUserId)) {
    return true;
  }

  return false;
}

// 表格列定义（全量）：列设置只在这份全量列上做「显示/隐藏 + 排序」，操作列固定显示
const allColumns = computed<DataTableColumns<ApprovalRow>>(() => [
  {
    title: '序号',
    key: 'index',
    width: 60,
    render: (_row, index) => {
      return (pagination.page - 1) * pagination.pageSize + index + 1;
    }
  },
  {
    /**
     * 20260723-兜底：业务标题通常来自 inst_info.process_name/name。
     * 旧数据/某些流程定义缺 process_name 只填了 name("55"那种)，
     * 这里把 name / instName / processName / title 全列兜底，避免显示 -。
     */
    title: '业务标题',
    key: 'businessTitle',
    minWidth: 200,
    ellipsis: { tooltip: true },
    /**
     * 20261127-chenweihua：标题文字按紧急程度着色，与流程详情页顶栏标题同口径；
     * 一般的档位不加类、保持表格默认文字色。单行由列的 ellipsis 保证（超长只截断）。
     */
    render: row => {
      const title = row.businessTitle || row.title || row.instName || row.processName || row.name || '-';
      const urgencyClass = urgencyClassOf(row.urgency);
      return h('span', { class: urgencyClass ? `flow-title ${urgencyClass}` : 'flow-title' }, title);
    }
  },
  {
    title: '流水号',
    key: 'businessKey',
    width: 150,
    ellipsis: { tooltip: true },
    render: row => row.businessKey || row.sn || '-'
  },
  {
    title: '当前办理人',
    key: 'currentHandler',
    width: 140,
    ellipsis: { tooltip: true },
    /**
     * 20260801-修复：流程已结束（status=3/9/99 或 isEnd=1）时没有"当前办理人"，
     * 直接显示 "—"，不做任何兜底。
     *
     * 旧实现的 bug:
     *   - 兜底链 currentHandler → curhandler → userName → approvalUserName → userId
     *   - row.userName 是 inst_info.starter（流程发起人），不是当前办理人
     *   - 流程已结束时，前端把"发起人 admin" 当成了"当前办理人"渲染，造成"已结束还显示有办理人"。
     *
     * 修法：
     *   - 命中 isEnd=1 或 status=3/9/99 → 直接 "—"
     *   - 否则按 currentHandler → curhandler 顺序取（这些才是真正的"当前办理人"字段）
     *   - 仍为空 → "—"（不再兜底到 userName/starter——避免把发起人当成当前办理人）
     */
    render: row => {
      const ended =
        row.isEnd === 1 ||
        (typeof row.status === 'number' && (row.status === 3 || row.status === 9 || row.status === 99));
      if (ended) return '-';
      /**
       * 20261112-chenweihua：优先显示后端解析好的办理人姓名 currentHandlerName。
       * currentHandler / curhandler 是引擎原始 deal_user（形如 sys_user:1，多人逗号分隔），
       * 直接渲染会把内部标示露出来（用户反馈的「这里要显示人员，不是 sys_user:1」）。
       * 这两个字段必须原样保留 —— isCurrentUserHandler 要用它和当前用户 ID 比对，
       * 决定「办理/加签/委托」按钮显隐，所以姓名只能另走新字段，不能就地覆盖。
       * 姓名取不到时（后端未升级、用户已删除等）退回原值，保证不出现空白格。
       */
      const handler = row.currentHandlerName || row.currentHandler || row.curhandler;
      return handler && String(handler).trim() !== '' ? handler : '-';
    }
  },
  {
    title: '步骤',
    key: 'stepName',
    width: 120,
    ellipsis: { tooltip: true },
    /**
     * 20260723-兜底：步骤名 = 当前节点名称。后端在 TaskVO 里同时填充 curstep/currentStepName/stepName，
     * 之前只读 stepName 有时为空；这里读多个兜底字段。
     */
    render: row => row.stepName || row.currentStepName || row.curstep || row.definitionName || '-'
  },
  {
    /**
     * 20260723-新增：业务类型 = 后端从 workflow_model.category_id 取的"业务分类"。
     * 当前端读到的是分类 ID(数字/字符串)时直接显示；后续可以接字典转换显示中文名。
     */
    title: '业务类型',
    key: 'businessType',
    width: 120,
    ellipsis: { tooltip: true },
    render: row => row.businessType || row.business_type || '-'
  },
  {
    title: '紧急程度',
    key: 'urgency',
    width: 100,
    render: row => {
      const urgencyMap: Record<string, { type: 'default' | 'warning' | 'error'; label: string }> = {
        general: { type: 'default', label: '一般' },
        urgent: { type: 'warning', label: '紧急' },
        very_urgent: { type: 'error', label: '非常紧急' }
      };
      const config = urgencyMap[row.urgency as string] || urgencyMap.general;
      return h(NTag, { type: config.type, size: 'small' }, () => config.label);
    }
  },
  {
    title: '审批状态',
    key: 'approvalStatus',
    width: 100,
    render: row => {
      /**
       * 20260801-修复：审批状态列改为读"流程实例 status"（fe_wf_inst_info.status），
       * 与 detail.vue / FormBody.vue / StepSelector.vue 的全项目约定一致：
       *   1 = 进行中（运行/审批中）
       *   2 = 办理中（挂起另由 hold_up_status=1 表达，不占 status 码位）
       *   3 = 已完成
       *   9 = 已结束
       *   99 = 已作废
       *   缺失或 0 视为进行中
       *
       * 旧实现（错）: row.approvalStatus === dealStatus（step_sign_user 维度，0/1 待办/已办）。
       * 旧实现造成的 bug:
       *   - "我的申请" tab：流程已结束(status=3)，旧实现走 t.dealStatus ?? 0 兜底为 0 → 渲染"待审批"
       *   - "全部" tab 同上
       *   - 旧的 statusMap 把 3 翻译成"已委托"是另一个错（3 在项目里=已完成，不是已委托）
       *
       * 仍保留 row.approvalStatus 兜底：极少数老接口可能只给 dealStatus，此时映射为"待办/已办"。
       */
      const flowStatus = row.status;
      let label: string;
      let type: 'default' | 'success' | 'warning' | 'info' | 'error';

      // 1) 优先用流程实例 status（fe_wf_inst_info.status）
      if (flowStatus === 3 || row.isEnd === 1) {
        label = '已完成';
        type = 'success';
      } else if (flowStatus === 9) {
        label = '已结束';
        type = 'error';
      } else if (flowStatus === 99) {
        label = '已作废';
        type = 'error';
      } else if (flowStatus === 2) {
        label = '办理中';
        type = 'info';
      } else if (row.holdUpStatus === 1) {
        label = '已挂起';
        type = 'info';
      } else if (flowStatus === 1) {
        label = '进行中';
        type = 'warning';
      } else if (flowStatus === undefined || flowStatus === null) {
        // 2) 没有 inst_info.status 时，回退到 dealStatus（个人待办维度）
        const ds = row.approvalStatus;
        if (ds === 1) {
          label = '已办';
          type = 'success';
        } else if (ds === 0 || ds === undefined || ds === null) {
          label = '待办';
          type = 'warning';
        } else {
          label = '进行中';
          type = 'warning';
        }
      } else {
        label = '进行中';
        type = 'warning';
      }

      return h(NTag, { type, size: 'small' }, () => label);
    }
  },
  {
    title: '申请人',
    key: 'userName',
    width: 100,
    ellipsis: { tooltip: true },
    render: row => {
      /**
       * 20260723-修复：申请人必须是发起人，不能回退到当前待办人 userName。
       * 业务规则（用户 9:25 明确指出）："申请人" = 流程发起人(inst_info.starter)，
       * 不管这条待办是发到谁手上的，都要看发起人。
       * 后端 enrichTasks 已经 join sys_user 写入 starterName / starter。
       * 顺序：starterName -> starter -> '-'。
       */
      const u = row.starterName || row.starter || row.applicantLoginName || row.approvalUserName;
      return u ? String(u) : '-';
    }
  },
  {
    title: '申请时间',
    key: 'createTime',
    width: 170,
    ellipsis: { tooltip: true },
    render: row => {
      const v = row.createTime;
      if (!v) return '-';
      const d = new Date(v);
      if (Number.isNaN(d.getTime())) return v;
      const pad = (n: number) => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }
  },
  {
    title: '操作',
    key: 'actions',
    /**
     * 20261127-chenweihua：操作列宽不再写死 400。
     * 各 Tab / 各行的按钮个数不同（办理+加签+委托+催办+收回+查看，最多 6 个），
     * 写死 400 会出现「按钮被挤到第二行」或「右边一大片空白」两种极端。
     * 现在由 measureActionColumn() 测量本页最宽一行的实际内容宽度后回填，
     * 初始值仅作为首帧未测量前的占位。
     */
    width: actionColWidth.value,
    fixed: 'right',
    render: row => {
      const buttons: VNode[] = [];
      // 是否当前用户是该流程的待办人（用于控制"办理/加签/委托"按钮显示）
      const isHandler = isCurrentUserHandler(row);
      /**
       * 20260801-业务规则：流程已结束（status 3/9/99 或 isEnd=1）→ 不能催办、不能收回。
       * 催办 / 收回都是"对未完成任务"的操作；流程已结束这些操作没业务意义，
       * 点了后端也会报"流程已结束"或操作无效。
       * 剩下的"查看"按钮对已结束流程仍要保留（要能查看详情）。
       *
       * 20261127-chenweihua：收回按钮改由后端 canWithdraw 单独判定（见下方 push 处的注释），
       * isEnded 现在只用于办理 / 催办；收回口径包含"流程未结束"，无需再叠 isEnded。
       */
      // 20261130-chenweihua：4=已取消是终态，不应再渲染办理/加签/委托/催办
      const isEnded = row.isEnd === 1 || (typeof row.status === 'number' && [3, 4, 9, 99].includes(row.status));

      /**
       * 20260801-业务规则："办理"、"加签"、"委托"三个按钮【仅当当前用户是本流程的待办人】
       * (即 isHandler === true) 时才渲染。其他按钮（收回、催办、查看）按 Tab 原语义显示。
       *
       * 设计动机：
       *   1. 业务语义——只有真正"轮到当前用户办"的任务，办理 / 加签 / 委托才有意义；
       *      其他 Tab（已办 / 我的申请 / 抄送我的 / 我抄送的 / 全部）若仍展示这三个按钮，
       *      用户会误以为可以代他人审批，点了后端会报"你不是当前任务办理人"错误。
       *   2. 一致性——所有 Tab 共用同一套规则，"是否本人待办"由 isCurrentUserHandler() 单一函数判定，
       *      避免每个 case 重复判断逻辑（之前 todo / done case 完全不判断，是 bug）。
       *   3. Tab 差异——todo Tab 本身就是当前用户待办，但保留 isHandler 判定作为兜底（数据越界时）。
       *   4. 不影响——收回（由 canWithdraw 判定） / 催办 / 查看 与"是否本人待办"无关，原样保留。
       */

      /**
       * 20261127-chenweihua：流程已结束（已完成 status=3 / 已结束 9 / 已作废 99 / isEnd=1）
       * 时，操作列不再出现【办理】。
       *
       * 原因：办理是「打开当前待办任务」的入口，已结束流程没有任何待办任务，
       * 点进去只会落到一个已办完的步骤，后端也没有可提交的任务；而 isHandler 只看
       * sign_user 里是否还留着自己（历史办理记录不会因流程结束而清空），
       * 所以 admin 自己发起/办理过的已完成流程会继续显示【办理】——用户反馈的就是这个。
       * 收回 / 催办 原本已按 isEnded 收敛，这里把【办理】并入同一口径。
       */

      // 根据不同 Tab 显示不同按钮
      switch (activeTab.value) {
        case 'todo':
          // 待办：本人待办→办理/加签/委托/收回/催办/查看；非本人待办→只显示收回/催办/查看
          if (isHandler) {
            if (!isEnded) {
              buttons.push(
                h(NButton, { size: 'small', type: 'primary', onClick: () => handleView(row) }, () => '办理')
              );
            }
            buttons.push(h(NButton, { size: 'small', onClick: () => handleAddSign(row) }, () => '加签'));
            buttons.push(h(NButton, { size: 'small', onClick: () => handleEntrust(row) }, () => '委托'));
          }
          /**
           * 20261127-chenweihua（收回规则变更）：收回按钮不再看 isEnded 单独判断，
           * 改由后端的 canWithdraw（实例级）决定：只有「实际把流程下推到当前步骤的人」
           * 在「下一步骤主办人/经办人还没阅读」且「流程未结束」时才是 true。
           * 不能收回的一律不渲染按钮（不是置灰）。
           */
          if (row.canWithdraw === true) {
            buttons.push(h(NButton, { size: 'small', onClick: () => handleWithdraw(row) }, () => '收回'));
          }
          if (!isEnded) {
            buttons.push(h(NButton, { size: 'small', onClick: () => handleUrge(row) }, () => '催办'));
          }
          buttons.push(h(NButton, { size: 'small', onClick: () => handleView(row) }, () => '查看'));
          break;

        case 'done':
          // 已办：已处理过的任务，不再显示加签/委托（只有待办人才有权操作）
          // 只显示收回/催办/查看；本人再次待办时才显示办理按钮（流程已结束则不再显示）
          if (isHandler && !isEnded) {
            buttons.push(h(NButton, { size: 'small', type: 'primary', onClick: () => handleView(row) }, () => '办理'));
          }
          /**
           * 20261127-chenweihua（收回规则变更）：收回按钮不再看 isEnded 单独判断，
           * 改由后端的 canWithdraw（实例级）决定：只有「实际把流程下推到当前步骤的人」
           * 在「下一步骤主办人/经办人还没阅读」且「流程未结束」时才是 true。
           * 不能收回的一律不渲染按钮（不是置灰）。
           */
          if (row.canWithdraw === true) {
            buttons.push(h(NButton, { size: 'small', onClick: () => handleWithdraw(row) }, () => '收回'));
          }
          if (!isEnded) {
            buttons.push(h(NButton, { size: 'small', onClick: () => handleUrge(row) }, () => '催办'));
          }
          buttons.push(h(NButton, { size: 'small', onClick: () => handleView(row) }, () => '查看'));
          break;

        case 'myApply':
        case 'myCc':
        case 'cc':
        case 'all':
        default:
          // 我的申请 / 我抄送的 / 抄送我的 / 全部：
          // 本人待办→办理/加签/委托/收回/催办/查看；非本人待办→只显示收回/催办/查看
          if (isHandler) {
            if (!isEnded) {
              buttons.push(
                h(NButton, { size: 'small', type: 'primary', onClick: () => handleView(row) }, () => '办理')
              );
            }
            buttons.push(h(NButton, { size: 'small', onClick: () => handleAddSign(row) }, () => '加签'));
            buttons.push(h(NButton, { size: 'small', onClick: () => handleEntrust(row) }, () => '委托'));
          }
          /**
           * 20261127-chenweihua（收回规则变更）：收回按钮不再看 isEnded 单独判断，
           * 改由后端的 canWithdraw（实例级）决定：只有「实际把流程下推到当前步骤的人」
           * 在「下一步骤主办人/经办人还没阅读」且「流程未结束」时才是 true。
           * 不能收回的一律不渲染按钮（不是置灰）。
           */
          if (row.canWithdraw === true) {
            buttons.push(h(NButton, { size: 'small', onClick: () => handleWithdraw(row) }, () => '收回'));
          }
          if (!isEnded) {
            buttons.push(h(NButton, { size: 'small', onClick: () => handleUrge(row) }, () => '催办'));
          }
          buttons.push(h(NButton, { size: 'small', onClick: () => handleView(row) }, () => '查看'));
          break;
      }

      // 20261127-chenweihua：wrap=false 保证一行显示完，配合 measureActionColumn 量出所需宽度
      /*
       * 20261127-chenweihua：按钮间距 8 → 6，配合操作列按钮/单元格 padding 压紧，
       * 让「待我办理」这类按钮多的行不再把操作列撑宽。
       * 列宽由 measureActionColumn 按首尾按钮真实跨度测量，间距改了也能量准。
       */
      return h(NSpace, { size: 6, wrap: false }, () => buttons);
    }
  }
]);

/**
 * 20261127-chenweihua：列设置（可显示/隐藏列，可拖动排序）
 *
 * 用的是系统统一组件 TableColumnSetting（右上角齿轮 → 列设置面板），
 * 状态形态沿用 NaiveUI.TableColumnCheck：checked = 表格里是否显示，visible = 面板里是否置灰。
 *
 * 持久化只放 localStorage：列显隐是「这台电脑这个浏览器」的显示偏好，不是业务数据，
 * 放后端要多一套用户偏好表与接口，收益不抵成本。
 * 存档里的失效 key（列被删、旧版本残留）在读取时直接丢掉，否则会出现勾了却不出列的幽灵项。
 */
const FIXED_COLUMN_KEYS = ['actions'];
const COLUMN_SETTING_KEY = 'workflow:approval:column-setting';

/** 默认列设置：除固定列外全部显示，顺序即列定义顺序 */
function defaultColumnChecks(): NaiveUI.TableColumnCheck[] {
  const checks: NaiveUI.TableColumnCheck[] = [];
  allColumns.value.forEach(column => {
    if (!('key' in column)) return;
    const key = String(column.key);
    if (FIXED_COLUMN_KEYS.includes(key)) return;
    // 面板文案：本页所有列都是字符串标题；万一将来改成渲染函数，用列 key 兜底而不是空行
    const title = 'title' in column && typeof column.title === 'string' ? column.title : key;
    checks.push({ key, title, checked: true, visible: true });
  });
  return checks;
}

/** 读取列设置：以当前列定义为准，套用存档里的勾选与顺序 */
function loadColumnChecks(): NaiveUI.TableColumnCheck[] {
  const defaults = defaultColumnChecks();
  try {
    const raw = localStorage.getItem(COLUMN_SETTING_KEY);
    if (!raw) return defaults;
    const saved = JSON.parse(raw) as { checks?: NaiveUI.TableColumnCheck[] } | null;
    const stored = Array.isArray(saved?.checks) ? saved.checks : [];
    if (!stored.length) return defaults;
    const byKey = new Map(defaults.map(item => [item.key, item]));
    const restored: NaiveUI.TableColumnCheck[] = [];
    stored.forEach(item => {
      const def = item?.key ? byKey.get(String(item.key)) : undefined;
      if (!def) return;
      def.checked = item.checked !== false;
      restored.push(def);
      byKey.delete(def.key);
    });
    // 后来新增的列在存档里不存在，补到末尾并默认显示
    byKey.forEach(def => restored.push(def));
    return restored;
  } catch {
    return defaults;
  }
}

/** 保存列设置（隐私模式/配额满时写不进去，退化成「本次会话有效」即可） */
function saveColumnChecks(checks: NaiveUI.TableColumnCheck[]) {
  try {
    localStorage.setItem(COLUMN_SETTING_KEY, JSON.stringify({ checks }));
  } catch {
    /* ignore */
  }
}

const columnChecks = ref<NaiveUI.TableColumnCheck[]>(loadColumnChecks());
watch(columnChecks, saveColumnChecks, { deep: true });

/** 表格实际列：按列设置过滤 + 排序，固定列（操作）始终排在最后 */
const columns = computed<DataTableColumns<ApprovalRow>>(() => {
  const all = allColumns.value;
  const fixed = all.filter(column => 'key' in column && FIXED_COLUMN_KEYS.includes(String(column.key)));
  const byKey = new Map<string, DataTableColumns<ApprovalRow>[number]>();
  all.forEach(column => {
    if ('key' in column && !FIXED_COLUMN_KEYS.includes(String(column.key))) {
      byKey.set(String(column.key), column);
    }
  });
  const ordered: DataTableColumns<ApprovalRow> = [];
  columnChecks.value.forEach(check => {
    const column = byKey.get(check.key);
    if (column && check.checked) ordered.push(column);
  });
  return [...ordered, ...fixed];
});

/**
 * 20261127-chenweihua：测量并自适应「操作」列宽度。
 * 具体算法见 @/utils/workflow/actionColumnWidth（四个列表页共用，含残余空白纠正）。
 */
function measureActionColumn() {
  measureActionColumnWidth(tableWrapRef, actionColWidth);
}

/**
 * 表格横向滚动宽度 = 当前显示列的宽度之和。
 *
 * 20261127-chenweihua：原来写死 1800（全量列宽之和 + 留白）。接上列设置后，
 * 用户隐藏几列时写死的 1800 会让表格右边留一大片空白、固定在最右的「操作」列被顶到很远，
 * 所以改成跟着实际显示的列走（与 CRM 各列表页同一个口径）。
 * 列宽优先 width，没有则用 minWidth；两者都没写的列按 0 计，由浏览器自适应。
 */
const scrollX = computed(() => columns.value.reduce((sum, column) => sum + columnWidth(column), 0));

/** 取一列的宽度（px）：优先 width，其次 minWidth，都没有按 0 交回浏览器自适应 */
function columnWidth(column: DataTableColumns<ApprovalRow>[number]): number {
  const width = 'width' in column ? Number.parseFloat(String(column.width ?? '')) : Number.NaN;
  if (Number.isFinite(width)) return width;
  const minWidth = 'minWidth' in column ? Number.parseFloat(String(column.minWidth ?? '')) : Number.NaN;
  return Number.isFinite(minWidth) ? minWidth : 0;
}

// 20260625-添加：分类树计算属性
const treeDataWithCount = computed(() => {
  const addCount = (nodes: FlowCategory[]): TreeOption[] => {
    return nodes
      .filter(node => Boolean(node?.id) && Boolean(node?.name))
      .map(node => {
        /**
         * 20260801-修复：左侧树节点右侧的角标显示。
         * 后端 /workflow/category/instTree 实际写入节点的是 count 字段（不是 todoCount），
         * 旧实现 node.todoCount 永远 undefined，导致角标 N 永远不显示。
         * 兜底顺序：node.count → node.todoCount → 0。
         * 注：后端 countInstByCategory() 的统计口径本身也有 bug（每个分类填同一个全局总数），
         *      这是另一个独立的修复点，等用户确认是否一起修。
         */
        const c = (node as any).count ?? node.todoCount ?? 0;
        const n = typeof c === 'number' ? c : Number(c) || 0;
        return {
          key: String(node.id),
          label: node.name + (n > 0 ? ` (${n})` : ''),
          isLeaf: !node.children || node.children.length === 0,
          children: node.children ? addCount(node.children) : undefined
        };
      });
  };
  return addCount(categoryTree.value);
});

const hasCategoryTreeData = computed(() => treeDataWithCount.value.length > 0);

// 方法

/** 加载分类树 */
async function loadCategoryTree() {
  treeLoading.value = true;
  try {
    const res = await fetchCategoryInstTree();
    categoryTree.value = res.data || [];
  } catch {
    message.error($t('workflow.fail'));
  } finally {
    treeLoading.value = false;
  }
}

/** 分类树选择 */
function handleTreeSelect(keys: Array<string | number>, _option: Array<TreeOption | null>) {
  selectedCategoryId.value = keys[0] === undefined || keys[0] === null ? null : String(keys[0]);
  pagination.page = 1;
  loadData();
}

/** 加载数据 */
/** 后端全局把 Number 序列化成字符串，状态码必须转回数字再参与 === 判断 */
function toStatusCode(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

/** 终态判断、状态文案都按数字口径，列表入口统一归一化 */
function normalizeRows(rows: any[]): any[] {
  return rows.map(row => ({
    ...row,
    status: toStatusCode(row.status),
    holdUpStatus: toStatusCode(row.holdUpStatus ?? 0),
    deleteStatus: toStatusCode(row.deleteStatus ?? 0)
  }));
}

/**
 * 20261204-chenweihua：紧急程度排序权重，数字越小越靠前。
 * urgency 已在表适配层 normalizeUrgency 归一化成这三个英文枚举，未知值一律按「一般」处理。
 */
const URGENCY_ORDER: Record<string, number> = { very_urgent: 0, urgent: 1, general: 2 };

/** 一组数据的排序口径（只影响本页展示，不改接口返回顺序，也不影响其它页面取同一批数据） */
function sortRowsByTab(tab: string, rows: FlowApprovalData[]): FlowApprovalData[] {
  /**
   * 待我办理：紧急程度高的排最前面（非常紧急 > 紧急 > 一般）。
   * 同档位内保持接口原有先后（V8 的 sort 是稳定排序），不会把最新申请打乱。
   */
  if (tab === 'todo') {
    return [...rows].sort(
      (a, b) => (URGENCY_ORDER[a.urgency ?? 'general'] ?? 2) - (URGENCY_ORDER[b.urgency ?? 'general'] ?? 2)
    );
  }
  /**
   * 我已办理 / 我的申请：流程「进行中」（status=1）的排最前面。
   * 这两个 tab 的角标统计的就是进行中数量，列表顺序与角标口径保持一致，方便对账。
   * status 已由 normalizeRows 转成数字，这里可以直接判等。
   */
  if (tab === 'done' || tab === 'myApply') {
    return [...rows].sort((a, b) => (a.status === 1 ? 0 : 1) - (b.status === 1 ? 0 : 1));
  }
  // 全部 tab 的「待办优先」由后端 /task/all 排序保证，其余 tab 维持接口顺序
  return rows;
}

async function loadData() {
  loading.value = true;
  try {
    let res: FlowApprovalData[];

    switch (activeTab.value) {
      case 'todo':
        res = await fetchTodoList(searchForm.keyword);
        break;
      case 'done':
        res = await fetchDoneList(searchForm.keyword);
        break;
      case 'myApply':
        res = await fetchMyApplyList(searchForm.keyword);
        break;
      case 'cc':
        res = await fetchCCList(searchForm.keyword);
        break;
      case 'myCc':
        // 20261204-chenweihua：改用带适配的 fetchSentCcList，与其它 Tab 同一套行结构
        // （row.id / instanceId / readTime / ccId 齐全，查看、定位、角标口径才不会各走一套）
        res = await fetchSentCcList(searchForm.keyword);
        break;
      case 'all':
        res = await fetchAllList(searchForm.keyword);
        break;
      default:
        res = [];
    }

    tableData.value = sortRowsByTab(activeTab.value, normalizeRows(res || []));
    total.value = tableData.value.length;

    // 更新统计数量
    updateCounts();
  } catch {
    message.error('加载数据失败');
  } finally {
    loading.value = false;
    // 20261112-chenweihua：数据落地后再定位目标行（各 Tab 取数已统一收口，一处即可覆盖）
    await locateFocusedRow();
    // 20261127-chenweihua：数据/按钮变化后重新测量操作列宽（列宽需能容下最宽那一行）
    measureActionColumn();
  }
}

/**
 * 20260522-对齐旧系统：更新统计数量
 * 调用新接口 getUserTaskNum，基于 formId 过滤
 * 对齐旧系统 /admin/tableData/getUserTaskNum
 */
async function updateCounts() {
  try {
    if (!searchForm.formId) {
      // 20260801-性能优化：直接调批量计数接口，1 次请求替代 6 次全量列表拉取。
      // 20260804-关键修复：必须传 userId，否则后端按 null 过滤 → 全 0 → 角标全不显示
      // 20260804-关键修复2：request<T>() 包装后返回值是 { data, error, response } 整体，
      //                   真实业务数据在 result.data，必须 .data 之后再取字段
      // 20260804-关键修复3：authStore.userInfo 的结构是 { user: { userId, ... } }，
      //                   真实 userId 在 .user.userId
      // 20260804-最终策略：完全用后端 /counts 的 6 个数字字段，前端不二次拉列表。
      //                   需求：角标 = 该 tab 列表中 status===1（进行中）的行数。
      //                   由后端保证 6 个字段口径一致，前端只负责显示，避免闪烁。
      const currentUserId = String(authStore.userInfo?.user?.userId ?? '');
      const wrapper = await fetchApprovalCounts(currentUserId || undefined);
      const result = (wrapper?.data ?? {}) as TaskCountResult;
      taskCounts.value = {
        todoCount: result.todoCount || 0,
        doneCount: result.doneCount || 0,
        myApplyCount: result.myApplyCount || 0,
        myApplyRunningCount: result.myApplyRunningCount || 0, // 保留备用
        doneRunningCount: result.doneRunningCount || 0, // 保留备用
        ccCount: result.ccCount || 0,
        myCcCount: result.myCcCount || 0,
        // 20261204-chenweihua：抄送角标改用「未读条数」，接收人读过后该数字立即消失
        ccUnreadCount: result.ccUnreadCount || 0,
        myCcUnreadCount: result.myCcUnreadCount || 0,
        ccRunningCount: result.ccRunningCount || 0, // 保留备用
        myCcRunningCount: result.myCcRunningCount || 0, // 保留备用
        allRunningCount: result.allRunningCount || 0,
        allCount: result.allCount || 0
      };
    } else {
      // 20260804-改为调 /workflow/task/counts/formId（新接口），返回 6 路运行中实例数
      const wrapper = await fetchGetUserTaskNum(searchForm.formId, 1);
      const result = (wrapper?.data ?? {}) as TaskCountResult;
      taskCounts.value = {
        todoCount: result.todoCount || 0,
        doneCount: result.doneCount || 0,
        myApplyCount: result.myApplyCount || 0,
        myApplyRunningCount: result.myApplyRunningCount || 0,
        doneRunningCount: result.doneRunningCount || 0,
        ccCount: result.ccCount || 0,
        myCcCount: result.myCcCount || 0,
        // 20261204-chenweihua：同上，按表单筛选时也用未读口径
        ccUnreadCount: result.ccUnreadCount || 0,
        myCcUnreadCount: result.myCcUnreadCount || 0,
        ccRunningCount: result.ccRunningCount || 0,
        myCcRunningCount: result.myCcRunningCount || 0,
        allRunningCount: result.allRunningCount || 0,
        allCount: result.allCount || 0
      };
    }
  } catch (error: any) {
    // 20260804-打印完整请求信息，方便定位 backend 是否上线了新接口
    const url = !searchForm.formId ? '/workflow/task/counts' : '/workflow/task/counts/formId';
    const status = error?.response?.status;
    const respBody = error?.response?.data;
    console.groupCollapsed(
      '%c[updateCounts] ❌ 请求失败',
      'color:#fff;background:#ff4d4f;padding:2px 6px;border-radius:3px;font-weight:bold;'
    );
    console.error({
      url,
      params: { userId: authStore.userInfo?.user?.userId, formId: searchForm.formId },
      status,
      respBody,
      message: error?.message
    });
    console.groupEnd();
    // 20260804-未登录时静默，不弹错误（避免用户登录后看到这个错）
    const detail = status ? `(${status})` : '(network)';
    if (error?.message && !String(error.message).includes('Network Error') && status !== 'canceled') {
      message.error(`统计角标失败 ${detail}: ${error?.message || ''}`);
    }
  }
}

/** Tab切换 */
function handleTabChange(key: string) {
  activeTab.value = key;
  pagination.page = 1;
  total.value = 0;
  loadData();
}

/** 搜索 */
function handleSearch() {
  pagination.page = 1;
  loadData();
}

/** 重置筛选（20260522-对齐旧系统：重置 formId） */
function handleReset() {
  searchForm.keyword = '';
  searchForm.startDateFrom = null;
  searchForm.startDateTo = null;
  searchForm.formId = null;
  pagination.page = 1;
  loadData();
  updateCounts();
}

/**
 * 20261204-chenweihua：打开一条抄送即视为「已阅读」，回写后刷新角标。
 *
 * 判定三条，缺一不可：
 *   1) ccId 有值 —— 只有抄送来源的行才有抄送记录ID；
 *   2) readTime 为空 —— 已读过的不重复回写（减少一次请求，也避免刷新阅读时间）；
 *   3) ccToUserId 等于当前登录人 —— 只回写「抄给我的」那条，
 *      否则在「我抄送的」tab 点开记录会把接收人的未读状态误清掉。
 * 回写失败不打断查看：角标下一次刷新（切 Tab / 手动刷新）会自动按库里的真实状态纠正。
 */
async function markCcReadIfNeeded(row: FlowApprovalData) {
  if (!row.ccId || row.readTime) return;
  const currentUserId = String(authStore.userInfo?.user?.userId ?? '');
  if (!currentUserId || String(row.ccToUserId ?? '') !== currentUserId) return;
  // request 封装把失败放在 error 里而不是抛出，这里按 error 判断是否刷新角标
  const { error } = await fetchMarkCCRead(String(row.ccId));
  if (error) return;
  // 本行标记已读：同一行再点一次时不再重复回写
  row.readTime = new Date().toISOString();
  updateCounts();
}

/** 查看详情 - 无导航窗口打开 */
function handleView(row: FlowApprovalData) {
  // 20261204-chenweihua：先回写抄送已读（不 await，打开新窗口不被接口耗时阻塞）
  markCcReadIfNeeded(row);
  const instanceId = row.instanceId || row.dataId;
  const definitionId = (row as any).definitionId || '';
  const isReadOnly = activeTab.value !== 'todo';
  const query = new URLSearchParams({
    instanceId,
    procId: definitionId,
    stepId: (row as any).stepId || '',
    taskId: (row as any).taskId || ''
  });
  if (isReadOnly) query.set('view', 'true');
  window.open(
    `${window.location.origin}/workflow/form-detail/${encodeURIComponent(instanceId)}/${encodeURIComponent(definitionId)}?${query}`,
    '_blank'
  );
}

/** 催办 */
async function handleUrge(row: FlowApprovalData) {
  try {
    await fetchUrgent({ instId: row.instanceId || row.instId || row.dataId, stepId: row.stepId });
    message.success('催办成功');
  } catch {
    message.error('催办失败');
  }
}

/** 加签 - 无导航窗口打开 */
function handleAddSign(row: FlowApprovalData) {
  const instanceId = row.instanceId || row.dataId;
  const definitionId = (row as any).definitionId || '';
  const query = new URLSearchParams({
    instanceId,
    procId: definitionId,
    stepId: (row as any).stepId || '',
    taskId: (row as any).taskId || '',
    action: 'addSign'
  });
  window.open(
    `${window.location.origin}/workflow/form-detail/${encodeURIComponent(instanceId)}/${encodeURIComponent(definitionId)}?${query}`,
    '_blank'
  );
}

/** 委托 - 无导航窗口打开 */
function handleEntrust(row: FlowApprovalData) {
  const instanceId = row.instanceId || row.dataId;
  const definitionId = (row as any).definitionId || '';
  const query = new URLSearchParams({
    instanceId,
    procId: definitionId,
    stepId: (row as any).stepId || '',
    taskId: (row as any).taskId || '',
    action: 'entrust'
  });
  window.open(
    `${window.location.origin}/workflow/form-detail/${encodeURIComponent(instanceId)}/${encodeURIComponent(definitionId)}?${query}`,
    '_blank'
  );
}

/** 收回 - 撤回当前任务 */
async function handleWithdraw(row: FlowApprovalData) {
  try {
    await dialog.warning({
      title: '确认收回',
      content: '确定要收回该任务吗？收回后任务将返回给您处理。',
      positiveText: '确定',
      negativeText: '取消',
      onPositiveClick: async () => {
        try {
          /**
           * 20261127-chenweihua：兼容「我抄送的」Tab —— 那一列数据来自 /workflow/task/copy，
           * 是后端 TaskVO 原样返回（字段名叫 instId），没有 instanceId / dataId 别名，
           * 只取前两个会拿到 undefined 导致收回接口空参报错，这里补上 instId 兜底。
           */
          const instanceId = row.instanceId || row.instId || row.dataId;
          if (!instanceId) {
            message.error('缺少流程实例ID，无法收回');
            return;
          }
          await fetchWithdrawProcess({ instanceId });
          message.success('收回成功');
          loadData();
        } catch {
          message.error('收回失败');
        }
      }
    });
  } catch {
    message.error('收回失败');
  }
}

/** 刷新 */
function handleRefresh() {
  if (!isMounted.value) return;
  loadData();
  updateCounts();
}

// 生命周期
onMounted(() => {
  isMounted.value = true;
  loadCategoryTree();
  /**
   * 20261111-chenweihua-性能优化：删除这里多余的 updateCounts()。
   * loadData() 结束时会自己调一次 updateCounts()，两处都调等于首屏同时打两次
   * /workflow/task/counts（后端日志里能看到两条并发的 counts 请求）。
   * 该接口内部是 10 条统计 SQL，重复一次就多一倍开销，直接把首屏拖慢。
   */
  loadData();
});

/**
 * 20261112-chenweihua：从日历再次点进来（同路由只换 ?focus=）时的定位补发。
 * 本页在 router-view 外层的 KeepAlive 里，第二次进入不会重跑 setup / onMounted，
 * 只改 query 的话前面 setup 阶段那次 applyRouteQuery 已经用不上。
 * 选 onBeforeRouteUpdate 而不是 watch(route.query)：它只在本路由自身更新时触发，
 * 跳去别的页面不会连带把这份取数逻辑带到隐藏缓存的实例上跑一遍。
 */
onBeforeRouteUpdate(to => {
  if (!applyRouteQuery(to.query.tab, to.query.focus)) return;
  pagination.page = 1;
  total.value = 0;
  loadData();
});
</script>

<template>
  <!-- 20261111：左侧分类栏收窄到 200，与「发起流程」页保持一致 -->
  <TableSiderLayout :sider-title="$t('workflow.category')" :sider-width="200">
    <!-- 左侧分类树 -->
    <template #sider>
      <NSpin :show="treeLoading">
        <NTree
          v-if="hasCategoryTreeData"
          v-model:expanded-keys="expandedKeys"
          :data="treeDataWithCount"
          :selected-keys="selectedCategoryId ? [selectedCategoryId] : []"
          block-line
          selectable
          @update:selected-keys="handleTreeSelect"
        />
        <NEmpty v-else-if="!treeLoading" :description="$t('workflow.noCategoryData')" class="py-8" />
      </NSpin>
    </template>

    <!-- 右侧主内容 -->
    <NCard :bordered="false" class="approval-card h-full" content-class="approval-card-content">
      <!-- 顶部Tab + 筛选表单（同一行，顶部对齐） -->
      <!--
 20261202-chenweihua：justify-between 让 Tab 和筛选拉到容器两头，中间大片空白。
           改 gap-2 justify-start：两边紧挨、间距紧凑，与流程详情页顶栏布局一致 
-->
      <div class="flex items-start gap-2">
        <!-- 左侧Tab -->
        <NTabs
          ref="approvalTabsRef"
          v-model:value="activeTab"
          type="bar"
          animated
          class="approval-tabs pt-1"
          @update:value="handleTabChange"
        >
          <NTabPane name="todo">
            <template #tab>
              <span class="flex items-center gap-1">
                <span>待我办理</span>
                <!-- 20260804-角标字段：todoCount 直接 = 该 tab 列表里 status=1（进行中）的行数 -->
                <!--
 20261022-角标样式：由 NTag 换成与 /wecom 子 Tab 同款的红底白字胶囊（样式见文末 .tab-badge），
                     数量超过 99 收敛为 99+ 并加 .is-many 压小一档，规则同 badgeText()
-->
                <span
                  v-if="taskCounts.todoCount > 0"
                  class="tab-badge"
                  :class="{ 'is-many': taskCounts.todoCount > 99 }"
                >
                  {{ badgeText(taskCounts.todoCount) }}
                </span>
              </span>
            </template>
          </NTabPane>
          <NTabPane name="done">
            <template #tab>
              <span class="flex items-center gap-1">
                <span>我已办理</span>
                <!-- 20260804-角标字段：doneCount = 该 tab 列表里 status=1 的行数 -->
                <!-- 20261022-唯一用绿色的角标：其余都是「等你处理」= 红，这一项是「已办结存量」= 绿 -->
                <span
                  v-if="taskCounts.doneCount > 0"
                  class="tab-badge tab-badge--green"
                  :class="{ 'is-many': taskCounts.doneCount > 99 }"
                >
                  {{ badgeText(taskCounts.doneCount) }}
                </span>
              </span>
            </template>
          </NTabPane>
          <NTabPane name="myApply">
            <template #tab>
              <span class="flex items-center gap-1">
                <span>我的申请</span>
                <!-- 20260804-角标字段：myApplyCount = 该 tab 列表里 status=1 的行数 -->
                <span
                  v-if="taskCounts.myApplyCount > 0"
                  class="tab-badge"
                  :class="{ 'is-many': taskCounts.myApplyCount > 99 }"
                >
                  {{ badgeText(taskCounts.myApplyCount) }}
                </span>
              </span>
            </template>
          </NTabPane>
          <NTabPane name="cc">
            <template #tab>
              <span class="flex items-center gap-1">
                <span>抄送我的</span>
                <!-- 20260804-角标字段：ccCount = 该 tab 列表里 status=1 的行数 -->
                <!-- 20261204-chenweihua：角标改为「抄送我的未读条数」，接收人读过即消失 -->
                <span
                  v-if="taskCounts.ccUnreadCount > 0"
                  class="tab-badge"
                  :class="{ 'is-many': taskCounts.ccUnreadCount > 99 }"
                >
                  {{ badgeText(taskCounts.ccUnreadCount) }}
                </span>
              </span>
            </template>
          </NTabPane>
          <NTabPane name="myCc">
            <template #tab>
              <span class="flex items-center gap-1">
                <span>我抄送的</span>
                <!-- 20260804-角标字段：myCcCount = 该 tab 列表里 status=1 的行数 -->
                <!-- 20261204-chenweihua：角标改为「我抄送出去、接收人还没读的条数」 -->
                <span
                  v-if="taskCounts.myCcUnreadCount > 0"
                  class="tab-badge"
                  :class="{ 'is-many': taskCounts.myCcUnreadCount > 99 }"
                >
                  {{ badgeText(taskCounts.myCcUnreadCount) }}
                </span>
              </span>
            </template>
          </NTabPane>
          <NTabPane name="all">
            <template #tab>
              <span class="flex items-center gap-1">
                <span>全部</span>
                <!-- 20260804-角标字段：allRunningCount = 该 tab 列表里 status=1 的行数（5 路并集去重后） -->
                <span
                  v-if="taskCounts.allRunningCount > 0"
                  class="tab-badge"
                  :class="{ 'is-many': taskCounts.allRunningCount > 99 }"
                >
                  {{ badgeText(taskCounts.allRunningCount) }}
                </span>
              </span>
            </template>
          </NTabPane>
        </NTabs>

        <!-- 右侧搜索筛选 -->
        <div class="mt-1 flex items-center gap-3" style="background: transparent">
          <NInput
            v-model:value="searchForm.keyword"
            placeholder="搜索业务标题/流水号"
            clearable
            style="width: 140px"
            @keyup.enter="handleSearch"
          />
          <NDatePicker
            v-model:value="searchForm.startDateFrom"
            type="daterange"
            clearable
            style="width: 200px"
            placeholder="日期范围"
          />
          <NButton type="primary" size="small" @click="handleSearch">搜索</NButton>
          <NButton size="small" @click="handleReset">重置</NButton>
          <!-- 列设置：显示/隐藏列、拖动调整列序（操作列固定显示，不参与配置） -->
          <TableColumnSetting v-model:columns="columnChecks" />
        </div>
      </div>

      <!-- 数据表格 -->
      <!--
 20260804-说明：表格滚动条已统一在 styles/css/global.css 里全局处理，
           全局样式保证：外层 layout 不被表格撑大，滚动条只在表格内。
 20261127-说明：scroll-x 由 scrollX 计算属性给出（当前显示列的宽度之和），
           不再写死 1800 —— 列设置里隐藏列后，写死值会在表格右侧留下空白，
           并把固定在最右的「操作」列顶到很远的位置。
-->
      <!-- 数据表格：flex-height 让表体在卡片剩余高度内滚动，数据多时不再撑出页面 -->
      <div ref="tableWrapRef" class="table-wrap mt-4">
        <NDataTable
          v-model:loading="loading"
          flex-height
          :columns="columns"
          :data="tableData"
          :pagination="pagination"
          :row-key="(row: FlowApprovalData) => row.id"
          :row-class-name="rowClassName"
          :scroll-x="scrollX"
          striped
        />

        <NEmpty v-if="!loading && tableData.length === 0" description="暂无数据" class="empty-tip mt-8" />
      </div>
    </NCard>
  </TableSiderLayout>
</template>

<style scoped>
/**
 * 20261022-Tab 角标：与 /wecom 消息子 Tab 的 .chat-sub-badge 同款（红底白字胶囊）。
 *
 * 换掉 NTag 的原因：六条 Tab 上原先混了自定义绿 / warning / info / success 四种配色，
 * 看着像「状态标签」而不是「数量提醒」，同一列 Tab 颜色越杂，越没人去看数字。
 * 统一成胶囊角标后只剩两种语义：红 = 还有事项等你处理，绿（仅「我已办理」）= 已办结存量。
 *
 * 为什么这里颜色写死而不用变量：global.css 的 :root / html.dark 里没有语义色变量；
 * --n-error-color 这类 --n-* 只由 naive-ui 注入在组件实例上，普通 span 取到的是空值
 * （border-color 会退化到 currentcolor、background 直接失效），所以沿用 wecom 的实色写法，
 * 两端保持一致。红 #ef4444 与 wecom 角标同色，绿 #22c55e 取自本页原 NTag 的描边色。
 *
 * 为什么是行内跟随文字而不是绝对定位：naive 的 .n-tabs-nav-scroll-wrapper 是 overflow:hidden，
 * 绝对定位压在 Tab 上沿外的角标会被裁掉。
 *
 * 与 wecom 版的唯一差异：外层标签已带 unocss 的 gap-1（4px）负责间距，故不再加 margin-left，
 * 避免两层间距叠加。尺寸、圆角、字号、行高、以及 99+ 时的 .is-many 缩档全部与 wecom 一致；
 * 数字超过 99 由模板里的 badgeText() 收敛成 "99+"，不会再出现三位数撑宽胶囊的情况。
 */
.tab-badge {
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: #ef4444;
  color: #ffffff;
  font-size: 10px;
  font-weight: 600;
  border-radius: 8px;
  line-height: 16px;
  flex-shrink: 0;
  box-sizing: border-box;
}

/* 数量 > 99（显示为 99+）时压小一档：与 wecom 的 .chat-sub-badge.is-many 同值。
   两个字符位换成三个字符位，收掉内边距并把字号减 1px，胶囊宽度基本维持在原尺寸附近。 */
.tab-badge.is-many {
  padding: 0 3px;
  font-size: 9px;
}

/* 「我已办理」专用：绿色表示已办结的存量，不是待处理事项 */
.tab-badge--green {
  background: #22c55e;
}

/*
 * 20261111-chenweihua：列表页高度约束
 * 卡片纵向 flex + 内容区/表格区逐级 flex:1，配合 NDataTable 的 flex-height，
 * 表格撑满卡片剩余高度并在内部滚动，避免数据多时表格把卡片撑高、溢出到页面外。
 */
.approval-card {
  display: flex;
  flex-direction: column;
}

:deep(.approval-card-content) {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

/*
 * 20261112-chenweihua-卡片内容区上下内边距 16px → 4px（用户指定，只动这一处、不动 global.css）。
 * global.css 里是 .n-card > .n-card-content { padding: 16px 18px 18px }，权重 (0,2,0)；
 * 这里编译成 .approval-card[data-v-*] .n-card-content，权重 (0,3,0) 稳压它，
 * 且只命中本页这张卡片，其它页面的 NCard 不受影响。
 * 20261229-chenweihua：恢复上下 16px 内边距，避免 Tab 与表格贴住卡片上下边缘。
 */
.approval-card :deep(.n-card-content) {
  padding-top: 16px;
  padding-bottom: 16px;
}

/*
 * 20261112-chenweihua-Tab 间距收窄（用户反馈"间距不要那么大"）。
 * naive 的 bar 型 Tab 自身左右没有内边距，相邻两项之间的空隙全部由占位的
 * .n-tabs-tab-pad 提供（宽度取自 --n-tab-gap，默认偏宽），6 项带角标排开后
 * 一直顶到右侧筛选区。定 16px：够分开"文字 + 角标"，又不至于让 6 个 Tab 铺满整行。
 * 权重 (0,3,0)，压过 naive 的 .n-tabs .n-tabs-tab-pad。
 */
.approval-tabs :deep(.n-tabs-tab-pad) {
  width: 16px;
}

/*
 * 20261127-chenweihua：操作列留白压紧（用户反馈「待我办理」列宽仍偏大）。
 *
 * 列宽本身是 measureActionColumn 量出来的（见 utils/workflow/actionColumnWidth），
 * 它量的是「按钮真实宽度 + 单元格 computedStyle 的左右 padding」，所以这里只压两处留白，
 * 量宽逻辑不用改、也不会和 CSS 打架：
 *   1) 单元格左右 padding 10 → 6；
 *   2) 按钮左右 padding 10 → 6。naive 小按钮的 padding 来自行内 --n-padding，
 *      普通声明压不住，只能直接覆盖 padding 属性（用 !important），
 *      不去改 --n-padding，避免影响其它形态按钮的取值。
 * 只作用于操作列（td[data-col-key="actions"]），其它列、其它列表页都不受影响。
 */
.approval-card :deep(td[data-col-key='actions']) {
  padding-left: 6px !important;
  padding-right: 6px !important;
}

.approval-card :deep(td[data-col-key='actions'] .n-button) {
  padding-left: 6px !important;
  padding-right: 6px !important;
}

/*
  20261202-chenweihua：操作列按钮白底。
  naive 默认 --n-color: #0000（全透明），表格行底色透出来像没背景。
  default-type 按钮（加签/委托/收回/催办/查看等非 primary 蓝底的）统一给白底 + hover 稍灰，
  与 naive default-type 的语义一致但视觉上更像"实心按钮"。只作用于操作列，其它页面不受影响。
*/
.approval-card :deep(td[data-col-key='actions'] .n-button--default-type) {
  background-color: #fff !important;
}
.approval-card :deep(td[data-col-key='actions'] .n-button--default-type:hover) {
  background-color: rgba(247, 247, 250, 1) !important;
}

/*
 * 20261127-chenweihua：紧急程度着色（与流程详情页顶栏同口径）。
 * 底色：紧急=--warn-soft、非常紧急=--danger-soft（详情页顶栏用的就是这两个令牌）。
 * 为什么必须 !important：本页表格开了 striped，naive 的斑马线规则
 * .n-data-table.n-data-table--striped .n-data-table-tr:nth-child(2n) > .n-data-table-td
 * 与本选择器权重相当且注入时机更晚，普通声明会被偶数行的底色吃掉
 * （与下方 row-focus 高亮同一处理方式）。
 * 必须同时压 tr 与「> td」：naive 把底色写在 tr 和 td 两处，只压一处仍会透出另一处。
 * 本块写在 .row-focus 之前：日历跳转定位行的蓝色高亮优先级不变。
 */
.approval-card :deep(.n-data-table-tr.is-urgent),
.approval-card :deep(.n-data-table-tr.is-urgent > .n-data-table-td) {
  background-color: var(--warn-soft) !important;
}

.approval-card :deep(.n-data-table-tr.is-very-urgent),
.approval-card :deep(.n-data-table-tr.is-very-urgent > .n-data-table-td) {
  background-color: var(--danger-soft) !important;
}

/*
 * 20261127-chenweihua：业务标题文字色（流程详情页顶栏标题同色）。
 * 单行由下面三条（nowrap + overflow + 省略号）保证：列上虽然开了 ellipsis，
 * 但单元格内容换成了 span，省略号必须写在 span 自己身上才会出现「…」；
 * max-width:100% 让它不撑出单元格，长标题只截断、不换行。
 */
.approval-card :deep(.flow-title) {
  display: inline-block;
  max-width: 100%;
  vertical-align: bottom;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.approval-card :deep(.flow-title.is-urgent) {
  color: var(--warn-text);
}

.approval-card :deep(.flow-title.is-very-urgent) {
  color: var(--danger-text);
}

/*
 * 20261112-chenweihua-日历跳转过来的目标行高亮。
 * 底色走 global.css 的 --active-bg-color（亮 rgba(0,122,255,.1) / 暗 rgba(10,132,255,.2)），
 * 两种主题都是既有的"选中蓝底"语义，不新造颜色。
 * 必须 !important：本页表格开了 striped，naive 的斑马线规则
 * .n-data-table.n-data-table--striped .n-data-table-tr:nth-child(2n) > .n-data-table-td
 * 权重与本选择器相当且注入时机更晚，普通声明会被偶数行的底色吃掉。
 *
 * 20261112-chenweihua-固定列（操作列）在选中行上"透出后面文字"的修复：
 * 触发：--active-bg-color 是半透明蓝（rgba(0,122,255,.1)），直接铺在每个 td 上；
 *       普通 td 背后就是表格自身，透不透都看不出问题，但 fixed-left / fixed-right
 *       是 position:sticky 悬浮在横向滚动内容之上的，naive 靠 td 自身的不透明底色
 *       盖住底下滚过来的列；这里用半透明色把它顶掉，于是"当前办理人/标题"等列
 *       从操作列底下透出来，和按钮叠成花字（本次反馈的问题）。
 * 修复：固定列恢复不透明底色 var(--n-merged-td-color)（naive 原值，亮/暗/弹层都自适应），
 *       半透明高亮改铺在 background-image 的渐变层上 —— 先实色打底再叠蓝色，
 *       视觉上与普通列完全一致，同时 sticky 单元重新具备遮挡能力。
 */
.approval-card :deep(.n-data-table-tr.row-focus > .n-data-table-td) {
  background-color: var(--active-bg-color) !important;
}

.approval-card :deep(.n-data-table-tr.row-focus > .n-data-table-td--fixed-left),
.approval-card :deep(.n-data-table-tr.row-focus > .n-data-table-td--fixed-right) {
  background-color: var(--n-merged-td-color) !important;
  background-image: linear-gradient(var(--active-bg-color), var(--active-bg-color)) !important;
}

.table-wrap {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.table-wrap :deep(.n-data-table) {
  flex: 1 1 auto;
  min-height: 0;
}

/* 空数据提示不参与压缩，避免被表格挤没 */
.empty-tip {
  flex: 0 0 auto;
}
</style>
