/**
 * AI 工作台页面助手桥接定义。20261230-chenweihua：
 * 统一维护 /ai/dashboard 的权限点快照、可打开页面清单与可穿透动作，
 * 所有动作在注册与执行时都按当前用户权限二次校验，保证 AI 与页面按钮能力一致。
 */
import type { AiPageActionDef } from '../embed/pageBridge';
import { AI_PERMS } from '../perms';

/** 用量统计面板的 6 个统计维度页签 */
export const USAGE_TABS = ['date', 'model', 'agent', 'dept', 'user', 'failures'] as const;
export type UsageTab = (typeof USAGE_TABS)[number];

export function isUsageTab(value: string): value is UsageTab {
  return (USAGE_TABS as readonly string[]).includes(value);
}

/** 页面权限快照：全部由 hasAuth 实时派生，上下文只展示有权限的部分 */
export interface DashboardPerms {
  overview: boolean;
  assistant: boolean;
  personal: boolean;
  agent: boolean;
  knowledge: boolean;
  workflowList: boolean;
  workflowAdd: boolean;
  workflowPublish: boolean;
  capability: boolean;
  approval: boolean;
  run: boolean;
  automation: boolean;
}

export function readDashboardPerms(hasAuth: (code: string) => boolean): DashboardPerms {
  return {
    overview: hasAuth(AI_PERMS.overviewList.code),
    assistant: hasAuth(AI_PERMS.assistantList.code),
    personal: hasAuth(AI_PERMS.personalList.code),
    agent: hasAuth(AI_PERMS.agentList.code),
    knowledge: hasAuth(AI_PERMS.knowledgeList.code),
    workflowList: hasAuth(AI_PERMS.workflowList.code),
    workflowAdd: hasAuth(AI_PERMS.workflowAdd.code),
    workflowPublish: hasAuth(AI_PERMS.workflowPublish.code),
    capability: hasAuth(AI_PERMS.capabilityList.code),
    approval: hasAuth(AI_PERMS.approvalList.code),
    run: hasAuth(AI_PERMS.runList.code),
    automation: hasAuth(AI_PERMS.automationList.code)
  };
}

/** 页面快捷入口与穿透目标：perm 为空表示登录即可访问 */
export interface DashboardPageTarget {
  key: string;
  path: string;
  label: string;
  perm?: keyof DashboardPerms;
}

export const DASHBOARD_PAGE_TARGETS: DashboardPageTarget[] = [
  { key: 'assistant', path: '/ai/assistant', label: '智能助手', perm: 'assistant' },
  { key: 'personal', path: '/ai/personal', label: '个人空间', perm: 'personal' },
  { key: 'agent', path: '/ai/agent', label: '智能体', perm: 'agent' },
  { key: 'knowledge', path: '/ai/knowledge', label: '知识库', perm: 'knowledge' },
  { key: 'workflow', path: '/ai/workflow', label: '工作流', perm: 'workflowList' },
  { key: 'capability', path: '/ai/capability', label: '能力与权限', perm: 'capability' },
  { key: 'approval', path: '/ai/approval', label: '写操作审批', perm: 'approval' },
  { key: 'run', path: '/ai/run', label: '运行记录', perm: 'run' },
  { key: 'automation', path: '/ai/automation', label: '自动化', perm: 'automation' },
  { key: 'system-registry', path: '/ai/system-registry', label: '系统接入台账', perm: 'overview' },
  { key: 'team-space', path: '/ai/team-space', label: '团队空间与模板' }
];

export function allowedPageTargets(perms: DashboardPerms): DashboardPageTarget[] {
  return DASHBOARD_PAGE_TARGETS.filter(item => !item.perm || perms[item.perm]);
}

/** 工作台动作执行器：由页面注入真实组件方法，动作本身只做参数解析与权限校验 */
export interface DashboardActionHandlers {
  /** 切换概览/智能对话页签 */
  switchTab: (tab: 'overview' | 'chat') => string;
  /** 打开允许访问的智能功能页 */
  openPath: (target: DashboardPageTarget) => string;
  /** 刷新当前工作台全部已挂载数据 */
  refresh: () => Promise<string>;
  /** 热门问题生成工作流草稿 */
  draftWorkflow: (question: string) => Promise<string>;
  /** 热门问题一键固化并发布工作流 */
  crystallizeWorkflow: (question: string) => Promise<string>;
  /** 用量统计按日期范围查询 */
  usageQuery: (from?: string, to?: string) => Promise<string>;
  /** 切换用量统计维度页签 */
  usageTab: (tab: string) => Promise<string>;
  /** 导出用量统计 CSV */
  usageExport: () => Promise<string>;
  /** 刷新治理总览 */
  governanceRefresh: () => Promise<string>;
}

const NO_DRAFT_PERM = '当前账号无工作流新增权限，无法生成草稿';
const NO_CRYSTALLIZE_PERM = '当前账号无工作流发布权限，无法一键固化';
const NO_OVERVIEW_PERM = '当前账号无运营概览权限，无法操作用量统计';

/** 构建工作台可执行动作：无权限的动作不注册，模型不可见也不可执行 */
export function buildDashboardActions(
  hasAuth: (code: string) => boolean,
  handlers: DashboardActionHandlers
): AiPageActionDef[] {
  const perms = readDashboardPerms(hasAuth);
  const pageText = allowedPageTargets(perms)
    .map(item => `${item.key}（${item.label}）`)
    .join('、');
  const actions: AiPageActionDef[] = [
    {
      code: 'dashboard.open_assistant',
      name: '打开智能助手',
      description: '切换到当前工作台的「智能对话」页签并展示智能助手，参数：{}',
      confirmText: '确认切换到智能对话页签？',
      run: () => handlers.switchTab('chat')
    },
    {
      code: 'dashboard.switch_tab',
      name: '切换工作台页签',
      description: '切换当前工作台页签，参数：{"tab":"overview|chat"}（overview=工作台概览，chat=智能对话）',
      run: args => {
        const tab = String(args.tab ?? '').trim();
        if (tab !== 'overview' && tab !== 'chat') throw new Error('tab 仅支持 overview / chat');
        return handlers.switchTab(tab);
      }
    },
    {
      code: 'dashboard.open_page',
      name: '打开智能功能页',
      description: `按权限跳转到智能功能页面，参数：{"page":"页面标识"}；当前账号可打开：${pageText}（assistant 会切换到本页智能对话页签）`,
      run: args => {
        const key = String(args.page ?? '').trim();
        if (key === 'assistant') return handlers.switchTab('chat');
        const allowed = allowedPageTargets(readDashboardPerms(hasAuth));
        const target = allowed.find(item => item.key === key);
        if (target) return handlers.openPath(target);
        if (DASHBOARD_PAGE_TARGETS.some(item => item.key === key)) {
          throw new Error(`当前账号无权打开「${key}」对应页面`);
        }
        throw new Error(`page 仅支持：${allowed.map(item => item.key).join(' / ')}`);
      }
    },
    {
      code: 'dashboard.refresh',
      name: '刷新工作台数据',
      description: '重新加载当前工作台概览、用量统计与治理总览数据，参数：{}',
      confirmText: '确认刷新工作台数据？',
      run: () => handlers.refresh()
    }
  ];

  if (perms.workflowAdd) {
    actions.push({
      code: 'dashboard.draft_workflow',
      name: '热门问题生成工作流草稿',
      description:
        '对当前页面「热门问题」列表中的某个问题生成工作流草稿并打开工作流编辑页，参数：{"question":"热门问题原文"}',
      confirmText: '确认根据该热门问题生成工作流草稿？',
      run: async args => {
        if (!hasAuth(AI_PERMS.workflowAdd.code)) throw new Error(NO_DRAFT_PERM);
        const question = String(args.question ?? '').trim();
        if (!question) throw new Error('question 不能为空，请传入热门问题原文');
        return handlers.draftWorkflow(question);
      }
    });
  }
  if (perms.workflowAdd && perms.workflowPublish) {
    actions.push({
      code: 'dashboard.crystallize_workflow',
      name: '热门问题一键固化工作流',
      description:
        '把当前页面「热门问题」列表中的某个问题一键固化并发布为直达工作流，参数：{"question":"热门问题原文"}',
      confirmText: '确认一键固化并发布该问题对应的工作流？',
      run: async args => {
        if (!hasAuth(AI_PERMS.workflowAdd.code)) throw new Error(NO_DRAFT_PERM);
        if (!hasAuth(AI_PERMS.workflowPublish.code)) throw new Error(NO_CRYSTALLIZE_PERM);
        const question = String(args.question ?? '').trim();
        if (!question) throw new Error('question 不能为空，请传入热门问题原文');
        return handlers.crystallizeWorkflow(question);
      }
    });
  }
  if (perms.overview) {
    actions.push(
      {
        code: 'dashboard.usage_query',
        name: '用量统计按日期查询',
        description:
          '按日期范围查询用量统计（使用统计与费用面板），参数：{"from":"YYYY-MM-DD","to":"YYYY-MM-DD"}；from/to 同时留空表示清空日期筛选',
        run: async args => {
          if (!hasAuth(AI_PERMS.overviewList.code)) throw new Error(NO_OVERVIEW_PERM);
          return handlers.usageQuery(
            args.from === undefined || args.from === null ? undefined : String(args.from).trim(),
            args.to === undefined || args.to === null ? undefined : String(args.to).trim()
          );
        }
      },
      {
        code: 'dashboard.usage_tab',
        name: '切换用量统计维度',
        description:
          '切换使用统计与费用面板的统计维度，参数：{"tab":"date|model|agent|dept|user|failures"}（按日期/按模型/按智能体/按部门/按用户/失败分类）',
        run: async args => {
          if (!hasAuth(AI_PERMS.overviewList.code)) throw new Error(NO_OVERVIEW_PERM);
          return handlers.usageTab(String(args.tab ?? '').trim());
        }
      },
      {
        code: 'dashboard.usage_export',
        name: '导出用量统计 CSV',
        description: '导出当前日期范围内的用量统计 CSV 文件，参数：{}',
        confirmText: '确认导出用量统计 CSV？',
        run: async () => {
          if (!hasAuth(AI_PERMS.overviewList.code)) throw new Error(NO_OVERVIEW_PERM);
          return handlers.usageExport();
        }
      },
      {
        code: 'dashboard.governance_refresh',
        name: '刷新 AI 治理总览',
        description: '重新加载 AI 治理总览（Action 契约、本体语义资产、网关统计、部门成本与数据源提示），参数：{}',
        confirmText: '确认刷新 AI 治理总览？',
        run: async () => {
          if (!hasAuth(AI_PERMS.overviewList.code)) throw new Error(NO_OVERVIEW_PERM);
          return handlers.governanceRefresh();
        }
      }
    );
  }
  return actions;
}
