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
 *  1. 任何一个数据源失败都不影响其它分类：用 Promise.allSettled 并发拉取，
 *     失败只把该类清空并记录提示，不抛到页面；
 *  2. 各模块时间字段不统一，过滤逻辑集中在 isInMonth，避免每个分类各写一套；
 *  3. 列表统一成 AgendaCategoryItem，组件层不感知各模块原始结构。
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
  /** 点击跳转地址 */
  url?: string;
  /** 是否新窗口打开（流程详情走 form-detail 全屏页） */
  external?: boolean;
  /** 流程分类专用：待办 / 已办 */
  flowTab?: AgendaFlowTab;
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

/**
 * 聚合各分类当月数据。
 * @param month 当前展示月份（列表视图跟随日历月份）
 * @param enabled 是否启用（仅列表视图打开时才拉取，避免进日历页就发 6 个请求）
 */
export function useAgendaCategories(month: Ref<Date>, enabled?: Ref<boolean>) {
  /** 未传 enabled 时始终启用 */
  const enabledRef = enabled ?? ref(true);
  const loading = ref(false);
  const error = ref('');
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
   * 流程：待办 + 已办（不做月份过滤）
   *
   * 20261107-chenweihua-修复：原先直接调 `/workflow/task/todo|done` 且未带 userId，
   * PostgreSQL 下后端按 "WHERE user_id = NULL" 查询会返回空集，导致明明有一个待办却显示 0。
   * 改用审批列表页同源的 fetchTodoList / fetchDoneList（内部带 userId 并完成字段适配）；
   * 同时去掉「当前月」过滤 —— 待办是待处理队列，历史遗留的待办也必须可见。
   */
  async function loadFlow() {
    const toItem = (task: FlowApprovalData, flowTab: AgendaFlowTab): AgendaCategoryItem => {
      const instanceId = task.instanceId || '';
      const definitionId = task.definitionId || task.procId || '';
      const query = new URLSearchParams({
        instanceId,
        procId: definitionId,
        stepId: task.stepId || '',
        taskId: task.taskId || ''
      });
      query.set('view', 'true');
      return {
        id: `${flowTab}-${task.taskId || task.id}`,
        title: task.title || task.businessTitle || '流程实例',
        // 流程名与业务标题重复时不重复展示
        meta: [task.businessTitle !== task.title ? task.businessTitle : '', task.stepName || task.currentStepName]
          .filter(Boolean)
          .join(' · '),
        time: fmtTime(task.startdate || task.createTime),
        color: COLORS.flow,
        // 与日程列表里流程条的跳转保持同一路径
        url: `/workflow/form-detail/${encodeURIComponent(instanceId)}/${encodeURIComponent(definitionId)}?${query}`,
        external: true,
        flowTab
      };
    };
    const [todo, done] = await Promise.all([fetchTodoList(), fetchDoneList()]);
    return {
      todo: todo.map(item => toItem(item, 'todo')),
      done: done.map(item => toItem(item, 'done'))
    };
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
    const data = (await fetchProjectList({ page: 1, pageSize: 100 }))?.data || [];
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
        url: '/project/management'
      }));
  }

  /**
   * 合同当月：创建 / 签署 / 开始 / 本月变更任一命中当月
   *
   * 后端 `/system/contract/list` 返回原始字段（createTime/signTime/startTime），
   * 而前端类型别名是 createDate/signingDate/startDate —— 两套命名都要兼容，
   * 否则取不到日期，合同 tab 会恒为 0（20261107-chenweihua 实测修复）。
   */
  async function loadContracts(monthDate: Date) {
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
    return list
      .filter(contract => isInMonthAny(timesOf(contract), monthDate))
      .map<AgendaCategoryItem>(contract => ({
        id: `contract-${contract.id}`,
        title: contract.name || contract.contractName || '(无标题)',
        meta: [
          CONTRACT_STATUS_MAP[contract.status as ContractStatus]?.label || '',
          CONTRACT_TYPE_MAP[contract.type as ContractType]?.label || ''
        ]
          .filter(Boolean)
          .join(' · '),
        time: fmtTime(pickMonthTime(timesOf(contract), monthDate)),
        color: COLORS.contract,
        url: '/oa/contract/list'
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
        url: '/okr/objective'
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
        url: '/info/news/list'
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

  /** 重新聚合当月数据；单个分类失败只清空该类，不影响其它分类 */
  async function reload() {
    // 非列表视图不拉数据（切换月份也只是日历翻页，不该顺带打 7 个接口）
    if (!month.value || !enabledRef.value) return;
    const seq = requestSeq + 1;
    requestSeq = seq;
    loading.value = true;
    error.value = '';
    const monthDate = month.value;
    const results = await Promise.allSettled([
      loadFlow(),
      loadTasks(monthDate),
      loadProjects(monthDate),
      loadContracts(monthDate),
      loadOkr(monthDate),
      loadInfo(monthDate),
      loadNotice(monthDate)
    ]);
    // 期间又翻了一次月或重进了列表视图：本次结果已不是最新，丢弃，避免旧数据覆盖新月份
    if (seq !== requestSeq) return;

    const [flow, tasks, projects, contracts, okr, info, notice] = results;
    flowTodoItems.value = flow.status === 'fulfilled' ? flow.value.todo : [];
    flowDoneItems.value = flow.status === 'fulfilled' ? flow.value.done : [];
    taskItems.value = tasks.status === 'fulfilled' ? tasks.value : [];
    projectItems.value = projects.status === 'fulfilled' ? projects.value : [];
    contractItems.value = contracts.status === 'fulfilled' ? contracts.value : [];
    okrItems.value = okr.status === 'fulfilled' ? okr.value : [];
    infoItems.value = info.status === 'fulfilled' ? info.value : [];
    noticeItems.value = notice.status === 'fulfilled' ? notice.value : [];

    // 任一分类失败都提示，但保留其余分类已加载的数据
    if (results.some(result => result.status === 'rejected')) {
      error.value = '部分分类数据加载失败，已展示其余可用数据';
    }
    loading.value = false;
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

  /** 流程二级页签计数 */
  const flowCounts = computed(() => ({
    todo: flowTodoItems.value.length,
    done: flowDoneItems.value.length
  }));

  return {
    loading,
    error,
    flowCounts,
    categoryMetas,
    categoryItems,
    reload
  };
}
