/**
 * 20261107-chenweihua - 日程列表视图顶部分类分段器的数据聚合
 *
 * 列表视图除「日程」外还要能切换：流程（待办/已办）、任务、项目、合同、目标、信息、消息。
 * 各模块按自己的业务时间字段过滤到当月，计数即过滤后的条目数；
 * 流程待办/已办是待处理队列，不做月份过滤（否则历史遗留的待办会被隐藏）。
 *
 * 依赖：workflow/tableFlowData、collab-task、project、contract、okr、info/article、system/notice
 * 被依赖：components/CalendarAgendaView.vue（展示）、index.vue（装配）
 * 约束：
 *  1. 任何一个数据源失败都不影响其它分类：每个数据源一条独立链路自取自落，
 *     失败只把该类清空并记录提示，不抛到页面；
 *  2. 各模块时间字段不统一，过滤逻辑集中在 isInMonth，避免每个分类各写一套；
 *  3. 列表统一成 AgendaCategoryItem，组件层不感知各模块原始结构；
 *  4. 20261112-chenweihua：数据源「回来一个就上屏一个」，不再等七类全齐才赋值。
 *     理由见 reload 内部注释；调用方按 categoryPending(key) 决定该类是否显示加载态。
 */
import { computed, ref, watch } from 'vue';
import type { Ref } from 'vue';
import { fetchObjectives } from '@/service/api/okr';
import { fetchInfoArticlePage } from '@/service/api/info/article';
import { fetchProjectList } from '@/service/api/project';
import { fetchTaskPage } from '@/service/api/collab-task';
import { fetchGetNoticeList } from '@/service/api/system/notice';
import { fetchDoneList, fetchTodoList } from '@/service/api/workflow/tableFlowData';
import type { FlowApprovalData } from '@/service/api/workflow/tableFlowData';
import { fetchContractListWithPage } from '@/views/_business/contract/contract/api';
import { CONTRACT_STATUS_MAP, CONTRACT_TYPE_MAP } from '@/views/_business/contract/contract/types';
import type { ContractDetail, ContractStatus, ContractType } from '@/views/_business/contract/contract/types';

/** 分段器分类 */
export type AgendaCategoryKey = 'flow' | 'task' | 'project' | 'contract' | 'schedule' | 'okr' | 'info' | 'notice';

/** 流程分类内的二级页签 */
export type AgendaFlowTab = 'todo' | 'done';

/** 分段器条目：组件只认这几个字段 */
export interface AgendaCategoryItem {
  id: string;
  title: string;
  /** 副标题（状态 · 发起人/负责人 等） */
  meta?: string;
  /** 展示用时间（MM-DD HH:mm） */
  time?: string;
  /** 主题色（左侧色条） */
  color?: string;
  /** 点击跳转地址（页面层统一在新窗口打开） */
  url?: string;
  /** 流程分类专用：待办 / 已办 */
  flowTab?: AgendaFlowTab;
  /**
   * 流程分类专用：紧急程度，只有「紧急 / 非常紧急」才赋值。
   * 20261112-chenweihua-「一般」保持 undefined 不出标签：列表里绝大多数条目都是一般，
   * 全部打上灰标签只会让标签失去提醒作用（与工作台待办列表同口径）。
   */
  urgency?: 'urgent' | 'very_urgent';
  /**
   * 20261202-chenweihua：流程分类专用——流程实例 ID / 定义 ID / taskId。
   * 显式暴露出来让 handleSelectCategoryItem 自己拼 URL，
   * 不用只靠 item.url 黑盒（url 可能因为 instanceId 为空拼出无效路径）。
   * 与 CalendarItem.source='flow' + item.flow 的口径保持一致。
   */
  instId?: string;
  procKey?: string;
  taskId?: string;
  viewOnly?: boolean;
}

/** 分段器分类元信息（含计数） */
export interface AgendaCategoryMeta {
  key: AgendaCategoryKey;
  /** 文案的国际化 key（由组件层 $t 渲染） */
  label: string;
  count: number;
}

/** 是否落在目标月份（只取 yyyy-MM 比较，兼容 'yyyy-MM-dd HH:mm:ss' 与 ISO） */
function isInMonth(value: string | undefined | null, month: Date): boolean {
  if (!value) return false;
  const [year, monthIndex] = value.slice(0, 10).split('-').map(Number);
  return year === month.getFullYear() && monthIndex === month.getMonth() + 1;
}

/**
 * 任一候选时间命中当月即视为当月数据。
 *
 * 注意不能用 `a || b || c`：创建时间往往存在但不在当月，或运算会短路到创建时间，
 * 后面的「本月更新」永远没机会命中（20261107-chenweihua 实测踩过）。
 */
function isInMonthAny(values: Array<string | undefined | null>, month: Date): boolean {
  return values.some(value => isInMonth(value, month));
}

/** 取第一个落在当月的候选时间；都不在当月时退回第一个有效值（仅用于展示） */
function pickMonthTime(values: Array<string | undefined | null>, month: Date): string | undefined {
  const valid = values.filter(Boolean) as string[];
  return valid.find(value => isInMonth(value, month)) || valid[0];
}

/** 展示用时间：2026-11-07 09:30:00 → 11-07 09:30 */
function fmtTime(value?: string | null): string {
  if (!value) return '';
  return value.replace('T', ' ').slice(5, 16);
}
/** 协同任务状态文案（与任务看板同一套枚举） */
const TASK_STATUS_TEXT: Record<string, string> = {
  DRAFT: '草稿',
  TODO: '待开始',
  DOING: '进行中',
  SUBMITTED: '待提交',
  AUDITING: '待验收',
  DONE: '已完成'
};
/** 目标状态文案 */
const OKR_STATUS_TEXT: Record<string, string> = {
  draft: '草稿',
  active: '进行中',
  completed: '已完成',
  abandoned: '已废弃'
};
/** 通知公告类型文案（sys_notice_type：1 通知 / 2 公告 / 3 公示） */
const NOTICE_TYPE_TEXT: Record<string, string> = {
  '1': '通知',
  '2': '公告',
  '3': '公示'
};
/** 项目状态文案（与项目列表页同一套枚举） */
const PROJECT_STATUS_TEXT: Record<string, string> = {
  '1': '进行中',
  '2': '已完成',
  '3': '已暂停'
};
/** 分类主题色（与日程列表色条一致的低饱和色） */
const COLORS = {
  flow: '#0e62ff',
  task: '#00a76b',
  project: '#9c27b0',
  contract: '#d46b08',
  okr: '#ec407a',
  info: '#13c2c2',
  notice: '#e6a23c'
} as const;
/** 单个数据源失败时的统一提示（其余分类照常展示已到手的数据） */
const PARTIAL_ERROR_TEXT = '部分分类数据加载失败，已展示其余可用数据';
/** 全部分类的在途计数归零 */
function emptyPendingCounts(): Record<AgendaCategoryKey, number> {
  return { flow: 0, task: 0, project: 0, contract: 0, schedule: 0, okr: 0, info: 0, notice: 0 };
}
/**
 * 聚合各分类当月数据。
 * @param month 当前展示月份（列表视图跟随日历月份）
 * @param enabled 是否启用（仅列表视图打开时才拉取，避免进日历页就发 6 个请求）
 */
export function useAgendaCategories(month: Ref<Date>, enabled?: Ref<boolean>) {
  /** 未传 enabled 时始终启用 */
  const enabledRef = enabled ?? ref(true);
  const error = ref('');
  /**
   * 各分类在途的数据源条数（>0 即该类还没全部回来）。
   * 用计数而不是布尔：流程有「待办 + 已办」两条独立请求，
   * 两条都落地才算就绪，任意一条先回来时另一条仍在途。
   */
  const pendingCounts = ref<Record<AgendaCategoryKey, number>>(emptyPendingCounts());
  const flowTodoItems = ref<AgendaCategoryItem[]>([]);
  const flowDoneItems = ref<AgendaCategoryItem[]>([]);
  const taskItems = ref<AgendaCategoryItem[]>([]);
  const projectItems = ref<AgendaCategoryItem[]>([]);
  const contractItems = ref<AgendaCategoryItem[]>([]);
  const okrItems = ref<AgendaCategoryItem[]>([]);
  const infoItems = ref<AgendaCategoryItem[]>([]);
  const noticeItems = ref<AgendaCategoryItem[]>([]);
  /** 请求序号：翻月/重进列表视图会并发触发 reload，只有最后一次的结果可以落库 */
  let requestSeq = 0;
  /**
   * 流程条目转换：后端审批列表结构 → 分段器条目
   *
   * 20261107-chenweihua-修复：原先直接调 `/workflow/task/todo|done` 且未带 userId，
   * PostgreSQL 下后端按 "WHERE user_id = NULL" 查询会返回空集，导致明明有一个待办却显示 0。
   * 改用审批列表页同源的 fetchTodoList / fetchDoneList（内部带 userId 并完成字段适配）；
   * 同时不做「当前月」过滤 —— 待办是待处理队列，历史遗留的待办也必须可见。
   *
   * 20261112-chenweihua：条目转换补充紧急程度标签（只透出「紧急 / 非常紧急」），
   * 样式与工作台待办列表一致。
   *
   * 20261202-chenweihua-改：跳转目标由「审批中心对应 Tab（?tab=&focus=）」改回「流程表单详情页」。
   * 用户点这里的条目就是想直接看/处理这一条流程，落到审批列表还要再找一次、多一步；
   * URL 拼法与审批列表页 handleView 完全同源：
   *   /workflow/form-detail/{instanceId}/{definitionId}?instanceId=..&procId=..&stepId=..&taskId=..
   * - definitionId 取适配层的 definitionId（= procKey ?? procId），与审批列表同源；
   * - stepId 有值就带，详情页自身还有 profile.curStepId 兜底；
   * - 已办只读（view=true），与审批列表「非待办 Tab 才带 view」的口径一致。
   */
  function flowItemOf(task: FlowApprovalData, flowTab: AgendaFlowTab): AgendaCategoryItem {
    const urgency = task.urgency === 'urgent' || task.urgency === 'very_urgent' ? task.urgency : undefined;
    // adaptTaskToApproval 已经把 instId → instanceId 、procKey/procId → definitionId 映射好了
    const instanceId = task.instanceId || task.dataId || task.instId || '';
    const procKey = task.definitionId || task.procId || '';
    const taskId = task.taskId || '';
    const query = new URLSearchParams({
      instanceId,
      procId: procKey,
      stepId: task.stepId || '',
      taskId
    });
    if (flowTab === 'done') query.set('view', 'true');
    return {
      id: `${flowTab}-${task.taskId || task.id}`,
      title: task.title || task.businessTitle || '流程实例',
      // 流程名与业务标题重复时不重复展示
      meta: [task.businessTitle !== task.title ? task.businessTitle : '', task.stepName || task.currentStepName]
        .filter(Boolean)
        .join(' · '),
      time: fmtTime(task.startdate || task.createTime),
      color: COLORS.flow,
      url: `/workflow/form-detail/${encodeURIComponent(instanceId)}/${encodeURIComponent(procKey)}?${query}`,
      flowTab,
      urgency,
      // 20261202-chenweihua：显式暴露流程关键字段，让 handleSelectCategoryItem 自己拼 URL 打开详情
      instId: instanceId,
      procKey,
      taskId,
      viewOnly: flowTab === 'done'
    };
  }

  /** 流程「待办」条目（默认二级页签，与已办分开发请求、各自落地） */
  async function loadFlowTodo(): Promise<AgendaCategoryItem[]> {
    return (await fetchTodoList()).map(task => flowItemOf(task, 'todo'));
  }

  /** 流程「已办」条目 */
  async function loadFlowDone(): Promise<AgendaCategoryItem[]> {
    return (await fetchDoneList()).map(task => flowItemOf(task, 'done'));
  }

  /** 任务当月：计划开始/结束、创建或本月有变更的任一命中当月（数据源与任务看板同一接口） */
  async function loadTasks(monthDate: Date) {
    const data = (await fetchTaskPage({ page: 1, pageSize: 100 }))?.data?.list || [];
    return data
      .filter(task => isInMonthAny([task.planStart, task.planEnd, task.createTime, task.updateTime], monthDate))
      .map<AgendaCategoryItem>(task => ({
        id: `task-${task.id}`,
        title: task.title,
        meta: [TASK_STATUS_TEXT[task.status] || task.status, task.projectName || task.assigneeName]
          .filter(Boolean)
          .join(' · '),
        time: fmtTime(pickMonthTime([task.planStart, task.createTime, task.updateTime], monthDate)),
        color: COLORS.task,
        url: `/collab-task/report/detail/${task.id}`
      }));
  }

  /** 项目当月：开始/截止/创建或本月有变更的任一命中当月 */
  async function loadProjects(monthDate: Date) {
    const data = (await fetchProjectList({ pageNo: 1, pageSize: 100 }))?.data || [];
    return data
      .filter(project =>
        isInMonthAny([project.startDate, project.deadline, project.createTime, project.updateDate], monthDate)
      )
      .map<AgendaCategoryItem>(project => ({
        id: `project-${project.id}`,
        title: project.title || project.name || '(无标题)',
        meta: [PROJECT_STATUS_TEXT[project.status] || project.status, project.leaderName].filter(Boolean).join(' · '),
        time: fmtTime(pickMonthTime([project.startDate, project.createTime, project.updateDate], monthDate)),
        color: COLORS.project,
        // 20261128-chenweihua：旧项目详情页随模块下线，改跳新 PM 项目详情
        url: `/pm/projects/detail/${project.id}`
      }));
  }

  /**
   * 合同列表：不做月份过滤
   *
   * 合同是长期有效的登记数据，按自然月过滤会让往月创建、当前仍在履约的合同
   * 在合同 tab 里直接消失（用户反馈「合同 tab 数据不显示」）。
   * 日期兼容前端别名与后端原始字段（createTime/signTime/startTime），仅用于展示。
   */
  async function loadContracts() {
    const res = await fetchContractListWithPage({ pageNum: 1, pageSize: 100 });
    const list = res?.data?.list || [];
    /** 合同日期候选：前端字段别名 → 后端原始字段 */
    const timesOf = (contract: ContractDetail) => [
      contract.createDate,
      (contract as ContractDetail & { createTime?: string }).createTime,
      contract.signingDate,
      contract.signTime,
      contract.startDate,
      contract.startTime,
      contract.updateTime
    ];
    return list.map<AgendaCategoryItem>(contract => ({
      id: `contract-${contract.id}`,
      title: contract.name || contract.contractName || '(无标题)',
      meta: [
        CONTRACT_STATUS_MAP[contract.status as ContractStatus]?.label || '',
        CONTRACT_TYPE_MAP[contract.type as ContractType]?.label || ''
      ]
        .filter(Boolean)
        .join(' · '),
      time: fmtTime(timesOf(contract).find(Boolean)),
      color: COLORS.contract,
      // 合同详情页
      url: `/oa/contract/detail/${contract.id}`
    }));
  }

  /** 目标当月：创建或本月有变更 */
  async function loadOkr(monthDate: Date) {
    const data = (await fetchObjectives({ pageNum: 1, pageSize: 500 }))?.data || [];
    return data
      .filter(objective => isInMonthAny([objective.createTime, objective.updateTime], monthDate))
      .map<AgendaCategoryItem>(objective => ({
        id: `okr-${objective.id}`,
        title: objective.title,
        meta: [OKR_STATUS_TEXT[objective.status] || objective.status, objective.ownerName].filter(Boolean).join(' · '),
        time: fmtTime(pickMonthTime([objective.createTime, objective.updateTime], monthDate)),
        color: COLORS.okr,
        // 目标详情页（详情页通过 query.id 定位）
        url: `/okr/objective/detail?id=${objective.id}`
      }));
  }

  /** 信息（资讯文章）当月 */
  async function loadInfo(monthDate: Date) {
    const data = (await fetchInfoArticlePage({ pageNo: 1, pageSize: 100, queryType: 'portal' }))?.data;
    return (data?.list || [])
      .filter(article => isInMonth(article.createTime, monthDate))
      .map<AgendaCategoryItem>(article => ({
        id: `info-${article.id}`,
        title: article.articleTitle || '(无标题)',
        meta: [article.columnName || article.className, article.userName].filter(Boolean).join(' · '),
        time: fmtTime(article.createTime),
        color: COLORS.info,
        // 资讯详情页；_full=1 让 BaseLayout 走全屏模式（新窗口里不显示导航框架）
        url: `/info/news/detail/${article.id}?_full=1`
      }));
  }

  /** 消息（系统通知）当月 */
  async function loadNotice(monthDate: Date) {
    const data = (await fetchGetNoticeList({ pageNum: 1, pageSize: 100 }))?.data;
    return (data?.rows || [])
      .filter(notice => isInMonth(notice.createTime, monthDate))
      .map<AgendaCategoryItem>(notice => ({
        id: `notice-${notice.noticeId}`,
        title: notice.noticeTitle,
        meta: NOTICE_TYPE_TEXT[`${notice.noticeType}`] || '',
        time: fmtTime(notice.createTime),
        color: COLORS.notice,
        url: '/info/system/notice'
      }));
  }

  /**
   * 重新聚合各分类数据：一个数据源回来就上屏一个，失败只影响它自己。
   *
   * 20261112-chenweihua-改为渐进落地（原先是 Promise.allSettled 等七类全齐才赋值）：
   * 实测后端 todo/done/任务/项目/合同/目标/信息/消息 各自只有 17~173ms，合计约 800ms，
   * 但九发请求在浏览器侧被摊开了 8 秒才陆续到达 —— 同源 HTTP/1.1 只有 6 条连接，
   * 页面常驻的 SSE 与企微 IM WebSocket 还要各长期占用一条，请求实际是分批串行的。
   * 只要还等全齐，落地时间就等于最慢那一发（合同/目标/公告），
   * 已经拿到手的流程也会被一起压在「加载中」后面 —— 这正是「流程特别慢」的成因。
   * 现在每条链路自取自落，分类的加载态由 categoryPending 单独判定。
   */
  function reload() {
    // 非列表视图不拉数据（切换月份也只是日历翻页，不该顺带打 8 个接口）
    if (!month.value || !enabledRef.value) return;
    const seq = requestSeq + 1;
    requestSeq = seq;
    const monthDate = month.value;
    error.value = '';
    // 翻月/重进列表视图：先清掉上一轮的数据与计数，避免旧月份结果被当成新结果展示
    flowTodoItems.value = [];
    flowDoneItems.value = [];
    taskItems.value = [];
    projectItems.value = [];
    contractItems.value = [];
    okrItems.value = [];
    infoItems.value = [];
    noticeItems.value = [];
    pendingCounts.value = emptyPendingCounts();

    /**
     * 派发一条数据源：回来就写自己的 ref，失败只记提示、不连累其它分类。
     * 用 seq 兜底——翻月后仍在途的旧请求回来时不能覆盖新一轮的数据。
     */
    const run = (
      key: AgendaCategoryKey,
      target: Ref<AgendaCategoryItem[]>,
      job: () => Promise<AgendaCategoryItem[]>
    ) => {
      pendingCounts.value[key] += 1;
      job()
        .then(value => {
          if (seq === requestSeq) target.value = value;
        })
        .catch(() => {
          if (seq === requestSeq) error.value = PARTIAL_ERROR_TEXT;
        })
        .finally(() => {
          if (seq === requestSeq) pendingCounts.value[key] -= 1;
        });
    };

    // 流程是默认页签且要两发请求，先入队让它抢到最早空闲的连接；
    // 其余分类紧跟着入队即可，浏览器按 FIFO 分配连接，不需要串行等待流程返回。
    run('flow', flowTodoItems, loadFlowTodo);
    run('flow', flowDoneItems, loadFlowDone);
    run('task', taskItems, () => loadTasks(monthDate));
    run('project', projectItems, () => loadProjects(monthDate));
    run('contract', contractItems, loadContracts);
    run('okr', okrItems, () => loadOkr(monthDate));
    run('info', infoItems, () => loadInfo(monthDate));
    run('notice', noticeItems, () => loadNotice(monthDate));
  }

  // 月份变化或首次进入列表视图时重取；immediate 让进入列表视图即有数据
  watch([month, enabledRef], reload, { immediate: true });

  /** 8 个分类的计数（日程由调用方传入当月日程条数） */
  function categoryMetas(scheduleCount: number): AgendaCategoryMeta[] {
    return [
      { key: 'flow', label: 'calendar.flow', count: flowTodoItems.value.length + flowDoneItems.value.length },
      { key: 'task', label: 'calendar.task', count: taskItems.value.length },
      { key: 'project', label: 'calendar.project', count: projectItems.value.length },
      { key: 'contract', label: 'calendar.contract', count: contractItems.value.length },
      { key: 'schedule', label: 'calendar.schedule', count: scheduleCount },
      { key: 'okr', label: 'calendar.goal', count: okrItems.value.length },
      { key: 'info', label: 'calendar.info', count: infoItems.value.length },
      { key: 'notice', label: 'calendar.message', count: noticeItems.value.length }
    ];
  }

  /** 指定分类的列表（流程返回待办+已办，由组件按二级页签过滤） */
  function categoryItems(key: AgendaCategoryKey): AgendaCategoryItem[] {
    const map: Record<AgendaCategoryKey, AgendaCategoryItem[]> = {
      flow: [...flowTodoItems.value, ...flowDoneItems.value],
      task: taskItems.value,
      project: projectItems.value,
      contract: contractItems.value,
      schedule: [],
      okr: okrItems.value,
      info: infoItems.value,
      notice: noticeItems.value
    };
    return map[key];
  }

  /**
   * 指定分类是否还有在途的数据源。
   * 渐进上屏后不能再用一个整页 loading：已回来的分类先展示，未回来的各自转自己的加载态。
   * 调用方需同时判断「当前分类是否已有可见条目」，有数据就直接渲染，别把已到手的挡住。
   */
  function categoryPending(key: AgendaCategoryKey): boolean {
    return pendingCounts.value[key] > 0;
  }

  /** 流程二级页签计数 */
  const flowCounts = computed(() => ({
    todo: flowTodoItems.value.length,
    done: flowDoneItems.value.length
  }));

  return {
    error,
    flowCounts,
    categoryMetas,
    categoryItems,
    categoryPending,
    reload
  };
}
