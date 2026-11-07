/**
 * 20261107-chenweihua - 日程列表视图顶部分类分段器的数据聚合
 *
 * 列表视图除「日程」外还要能切换：流程（待办/已办）、任务、项目、目标、信息、消息。
 * 口径统一为「当前展示月份」：各模块按自己的业务时间字段过滤到当月，计数即过滤后的条目数。
 *
 * 依赖：workflow/task、collab-task、project、okr、info/article、system/notice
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
import { fetchDoneTaskList, fetchTodoTaskList } from '@/service/api/workflow/task';

/**
 * 待办/已办接口实际返回的任务字段
 *
 * 注意：`@/service/api/workflow/types` 里的 FlowTask 是另一套命名（id/instanceId/title…），
 * 与后端 `/workflow/task/todo`、`/workflow/task/done` 的真实 VO（taskId/instId/instName…）对不上，
 * 所以这里按真实响应单独声明，不做类型强转以外的猜测。
 */
interface FlowTaskRaw {
  /** 任务ID */
  taskId?: string;
  /** 实例ID */
  instId?: string;
  /** 实例/业务标题 */
  instName?: string;
  /** 流程名称 */
  processName?: string;
  /** 流程定义KEY */
  procKey?: string;
  /** 流程定义ID（带版本后缀） */
  procId?: string;
  /** 当前步骤ID */
  stepId?: string;
  /** 当前步骤名称 */
  stepName?: string;
  /** 任务创建时间 */
  createTime?: string;
  /** 实例发起时间 */
  startdate?: string;
}

/** 分段器分类 */
export type AgendaCategoryKey = 'flow' | 'task' | 'project' | 'schedule' | 'okr' | 'info' | 'notice';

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
  const okrItems = ref<AgendaCategoryItem[]>([]);
  const infoItems = ref<AgendaCategoryItem[]>([]);
  const noticeItems = ref<AgendaCategoryItem[]>([]);

  /** 请求序号：翻月/重进列表视图会并发触发 reload，只有最后一次的结果可以落库 */
  let requestSeq = 0;

  /**
   * 流程当月：待办 + 已办
   *
   * 后端 `/workflow/task/todo`、`/workflow/task/done` 不认日期参数（传了也不生效），
   * 因此按实例发起时间（startdate，缺失则回退任务创建时间）在客户端过滤到当月。
   */
  async function loadFlow(monthDate: Date) {
    const toItem = (task: FlowTaskRaw, flowTab: AgendaFlowTab): AgendaCategoryItem => {
      const instanceId = task.instId || '';
      const definitionId = task.procKey || task.procId || '';
      const query = new URLSearchParams({
        instanceId,
        procId: definitionId,
        stepId: task.stepId || '',
        taskId: task.taskId || ''
      });
      query.set('view', 'true');
      return {
        id: `${flowTab}-${task.taskId}`,
        title: task.instName || task.processName || '流程实例',
        // 流程名与业务标题重复时不重复展示
        meta: [task.processName !== task.instName ? task.processName : '', task.stepName].filter(Boolean).join(' · '),
        time: fmtTime(task.startdate || task.createTime),
        color: COLORS.flow,
        // 与日程列表里流程条的跳转保持同一路径
        url: `/workflow/form-detail/${encodeURIComponent(instanceId)}/${encodeURIComponent(definitionId)}?${query}`,
        external: true,
        flowTab
      };
    };
    const params = { pageNum: 1, pageSize: 100 };
    const [todo, done] = await Promise.all([fetchTodoTaskList(params), fetchDoneTaskList(params)]);
    const inMonth = (task: FlowTaskRaw) => isInMonth(task.startdate || task.createTime, monthDate);
    // 接口返回的真实字段与前端声明类型不一致，此处按后端 VO 收窄
    const rawTodo = (todo.data?.list || []) as unknown as FlowTaskRaw[];
    const rawDone = (done.data?.list || []) as unknown as FlowTaskRaw[];
    return {
      todo: rawTodo.filter(inMonth).map(item => toItem(item, 'todo')),
      done: rawDone.filter(inMonth).map(item => toItem(item, 'done'))
    };
  }

  /** 任务当月：按计划开始/创建/计划结束任一命中当月（数据源与任务看板同一接口） */
  async function loadTasks(monthDate: Date) {
    const data = (await fetchTaskPage({ page: 1, pageSize: 100 }))?.data?.list || [];
    return data
      .filter(task => isInMonth(task.planStart || task.createTime || task.planEnd, monthDate))
      .map<AgendaCategoryItem>(task => ({
        id: `task-${task.id}`,
        title: task.title,
        meta: [TASK_STATUS_TEXT[task.status] || task.status, task.projectName || task.assigneeName]
          .filter(Boolean)
          .join(' · '),
        time: fmtTime(task.planStart || task.createTime),
        color: COLORS.task,
        url: `/collab-task/report/detail/${task.id}`
      }));
  }

  /** 项目当月 */
  async function loadProjects(monthDate: Date) {
    const data = (await fetchProjectList({ page: 1, pageSize: 100 }))?.data || [];
    return data
      .filter(project => isInMonth(project.startDate || project.createTime || project.deadline, monthDate))
      .map<AgendaCategoryItem>(project => ({
        id: `project-${project.id}`,
        title: project.title || project.name || '(无标题)',
        meta: [PROJECT_STATUS_TEXT[project.status] || project.status, project.leaderName].filter(Boolean).join(' · '),
        time: fmtTime(project.startDate || project.createTime),
        color: COLORS.project,
        url: '/project/management'
      }));
  }

  /** 目标当月 */
  async function loadOkr(monthDate: Date) {
    const data = (await fetchObjectives({ pageNum: 1, pageSize: 500 }))?.data || [];
    return data
      .filter(objective => isInMonth(objective.createTime, monthDate))
      .map<AgendaCategoryItem>(objective => ({
        id: `okr-${objective.id}`,
        title: objective.title,
        meta: [OKR_STATUS_TEXT[objective.status] || objective.status, objective.ownerName].filter(Boolean).join(' · '),
        time: fmtTime(objective.createTime),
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
    // 非列表视图不拉数据（切换月份也只是日历翻页，不该顺带打 6 个接口）
    if (!month.value || !enabledRef.value) return;
    const seq = requestSeq + 1;
    requestSeq = seq;
    loading.value = true;
    error.value = '';
    const monthDate = month.value;
    const results = await Promise.allSettled([
      loadFlow(monthDate),
      loadTasks(monthDate),
      loadProjects(monthDate),
      loadOkr(monthDate),
      loadInfo(monthDate),
      loadNotice(monthDate)
    ]);
    // 期间又翻了一次月或重进了列表视图：本次结果已不是最新，丢弃，避免旧数据覆盖新月份
    if (seq !== requestSeq) return;

    const [flow, tasks, projects, okr, info, notice] = results;
    flowTodoItems.value = flow.status === 'fulfilled' ? flow.value.todo : [];
    flowDoneItems.value = flow.status === 'fulfilled' ? flow.value.done : [];
    taskItems.value = tasks.status === 'fulfilled' ? tasks.value : [];
    projectItems.value = projects.status === 'fulfilled' ? projects.value : [];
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

  /** 7 个分类的计数（日程由调用方传入当月日程条数） */
  function categoryMetas(scheduleCount: number): AgendaCategoryMeta[] {
    return [
      { key: 'flow', label: 'calendar.flow', count: flowTodoItems.value.length + flowDoneItems.value.length },
      { key: 'task', label: 'calendar.task', count: taskItems.value.length },
      { key: 'project', label: 'calendar.project', count: projectItems.value.length },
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
