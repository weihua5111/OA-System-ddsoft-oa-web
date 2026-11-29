/**
 * 搜索结果详情入口映射
 * 搜索接口按业务分组返回、同一分组内混有多张表，因此按 source 细分跳转目标；
 * 没有注册详情路由的域统一退回列表页，避免拼出不存在的地址。
 */

const ROUTES = {
  definitionList: '/workflow/workflow/definition',
  instanceList: '/workflow/workflow/approval',
  articleList: '/info/news/list',
  articleDetail: '/info/news/detail',
  crmTaskList: '/crms/office/task',
  crmTaskDetail: '/crms/office/task/detail',
  collabTaskDetail: '/collab-task/report/detail',
  meetingList: '/meeting/meeting',
  meetingDetail: '/meeting/meeting/meeting-detail',
  meetingRoomList: '/meeting/meeting/room',
  studioHome: '/studio',
  studioEditor: '/studio/editor',
  designEditor: '/design/editor',
  // 20261128-chenweihua：旧项目详情页随模块下线，改指向新 PM 项目详情
  projectDetail: '/pm/projects/detail',
  contractList: '/oa/contract/list',
  contractDetail: '/oa/contract/detail',
  okrObjectiveList: '/okr/objective',
  okrObjectiveDetail: '/okr/objective/detail',
  okrKeyResultDetail: '/okr/key-result/detail',
  calendar: '/rili-calendar',
  crmScheduleList: '/crms/office/schedule',
  fileList: '/filemanager/filemanager',
  userList: '/svc/user',
  formMarketList: '/form-market/form-market',
  noticeList: '/info/system/notice',
  // 20261126-chenweihua：后端 community 搜索分支的旧问答表已删（T11），现仅搜 community_weibo，
  // 列表兜底改指微博页；原问答列表页已随旧问答前端下线
  communityList: '/community/weibo'
} as const;

interface ResultRow {
  source?: string;
  id?: string | number;
  bizId?: string | number;
  procId?: string;
}

function enc(value: string | number | undefined | null): string {
  return encodeURIComponent(String(value ?? ''));
}

/** 无有效主键时返回 null，调用方据此退回列表页而不是拼出带空 id 的地址 */
function idOf(row: ResultRow): string | null {
  const value = row.id;
  if (value === undefined || value === null || String(value) === '') {
    return null;
  }
  return enc(value);
}

/** 签到、流程定义等记录本身不是详情页主键，优先用 bizId */
function targetIdOf(row: ResultRow): string {
  return enc(row.bizId ?? row.procId ?? row.id);
}

function workflowUrl(row: ResultRow): string | null {
  if (row.source === 'wf_def') {
    return `${ROUTES.definitionList}?definitionId=${targetIdOf(row)}`;
  }
  if (row.source === 'wf_inst' || row.source === 'flowable_inst') {
    return ROUTES.instanceList;
  }
  return ROUTES.definitionList;
}

function documentUrl(row: ResultRow): string | null {
  const id = idOf(row);
  return row.source === 'info' && id !== null ? `${ROUTES.articleDetail}/${id}` : ROUTES.articleList;
}

function taskUrl(row: ResultRow): string | null {
  const id = idOf(row);
  if (row.source === 'crm' && id !== null) {
    return `${ROUTES.crmTaskDetail}?id=${id}`;
  }
  if (row.source === 'collab' && id !== null) {
    return `${ROUTES.collabTaskDetail}/${id}`;
  }
  return row.source === 'contract_task' ? ROUTES.contractList : ROUTES.crmTaskList;
}

function meetingUrl(row: ResultRow): string | null {
  const id = idOf(row);
  if (row.source === 'oa' && id !== null) {
    return `${ROUTES.meetingDetail}?id=${id}`;
  }
  return row.source === 'minutes' ? ROUTES.meetingList : ROUTES.meetingRoomList;
}

function projectUrl(row: ResultRow): string | null {
  const id = idOf(row);
  if (id === null) {
    return ROUTES.studioHome;
  }
  if (row.source === 'studio') {
    return `${ROUTES.studioEditor}/${id}`;
  }
  if (row.source === 'design') {
    return `${ROUTES.designEditor}/${id}`;
  }
  return `${ROUTES.projectDetail}/${id}`;
}

function contractUrl(row: ResultRow): string | null {
  const id = idOf(row);
  return row.source !== 'change' && id !== null ? `${ROUTES.contractDetail}/${id}` : ROUTES.contractList;
}

function objectiveUrl(row: ResultRow): string | null {
  if (row.source === 'okr_kr') {
    return `${ROUTES.okrKeyResultDetail}?id=${targetIdOf(row)}`;
  }
  if (row.source === 'okr_objective' || row.source === 'okr_checkin') {
    return `${ROUTES.okrObjectiveDetail}?id=${targetIdOf(row)}`;
  }
  return ROUTES.okrObjectiveList;
}

function scheduleUrl(row: ResultRow): string | null {
  return row.source === 'crm_schedule' ? ROUTES.crmScheduleList : ROUTES.calendar;
}

const RESOLVERS: Record<string, (row: ResultRow) => string | null> = {
  workflow: workflowUrl,
  document: documentUrl,
  task: taskUrl,
  meeting: meetingUrl,
  project: projectUrl,
  contract: contractUrl,
  objective: objectiveUrl,
  schedule: scheduleUrl,
  file: () => ROUTES.fileList,
  user: () => ROUTES.userList,
  form: () => ROUTES.formMarketList,
  notice: () => ROUTES.noticeList,
  community: () => ROUTES.communityList,
  note: () => null
};

/** 返回可直接交给 router.push 的地址；null 表示该类型没有可用页面 */
export function resolveResultUrl(kind: string, item: object): string | null {
  const resolver = RESOLVERS[kind];
  return resolver ? resolver(item as ResultRow) : null;
}
