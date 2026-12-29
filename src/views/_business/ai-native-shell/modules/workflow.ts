import type { ModuleAiNativeConfig } from '../moduleEntry';

/**
 * 流程模块（/workflow/**）AI 原生语义入口配置（20261228-chenweihua）。
 * 读动作复用 workflow.todo.list / workflow.done.list / workflow.initiated.list / workflow.inst.detail
 * （后端 Action Mesh 只读直供，入参对齐 spec/schema/action/workflow.*.input.json）；
 * 写动作仅接入 agent_allowed=true 的 L1/L2 动作（workflow.ai.step / workflow.instance.start），
 * L3 且 agent_allowed=false 的审批/驳回/转办/撤回统一 handoffOnly 回经典页人工确认，不在抽屉直接执行。
 */
export const WORKFLOW_AI_UI_SCHEMA_ID = 'workflow';
export const WORKFLOW_AI_FEATURE_ID = 'WORKFLOW';
export const WORKFLOW_AI_FALLBACK_ROUTE = '/workflow/workflow/task';
export const WORKFLOW_AI_FALLBACK_COMPONENT = 'src/views/_business/workflow/workflow/task/index.vue';

/** 后端契约 agent_allowed=false 的 L3 写动作：禁止 Agent 自动执行，统一人工回经典页确认。 */
export const WORKFLOW_L3_HANDOFF_ACTIONS = [
  'workflow.task.approve',
  'workflow.task.reject',
  'workflow.task.transfer',
  'workflow.instance.withdraw'
] as const;

/** 动作显示名（只读镜像 spec/actions/workflow.*.json 的 display_name，仅用于兜底文案）。 */
export const WORKFLOW_ACTION_LABELS: Readonly<Record<string, string>> = {
  'workflow.todo.list': '我的待办',
  'workflow.done.list': '我的已办',
  'workflow.initiated.list': '我发起的流程',
  'workflow.inst.detail': '流程详情与审批记录',
  'workflow.ai.step': '工作流 AI 步骤委派',
  'workflow.instance.start': '发起流程',
  'workflow.task.approve': '审批通过',
  'workflow.task.reject': '审批驳回',
  'workflow.task.transfer': '转办任务',
  'workflow.instance.withdraw': '撤回流程',
  // W5 流程超级智能化：工作台内（workflow/ai-native）登记的新动作显示名镜像。
  // 注意：shell 抽屉 intents 与 ACTION_WHITELIST 由 shell 既有契约/测试冻结，
  // 新 READ/hand-off 动作的入口在 workflow/ai-native 工作台承载，此处仅补兜底文案。
  'workflow.form.prefill': '智能发起预填',
  'workflow.precheck': '流程预审',
  'workflow.task.brief': '审批摘要',
  'workflow.route.evaluate': '路由预演',
  'workflow.post.status': '审批后执行台账',
  'workflow.autoapprove.apply': '低风险直通申请（转人工）',
  'workflow.autoapprove.rollback': '直通回滚登记（转人工）',
  'workflow.post.dispatch': '审批后执行派发（转人工）'
};

export function workflowActionLabel(action: string): string {
  return WORKFLOW_ACTION_LABELS[action] || action;
}

export const workflowAiNativeConfig: ModuleAiNativeConfig = {
  moduleId: 'workflow',
  uiSchemaId: WORKFLOW_AI_UI_SCHEMA_ID,
  featureId: WORKFLOW_AI_FEATURE_ID,
  title: '流程管理',
  classicRoute: WORKFLOW_AI_FALLBACK_ROUTE,
  classicComponent: WORKFLOW_AI_FALLBACK_COMPONENT,
  // 20261228-chenweihua：流程 AI 原生工作台（新增路由，不改经典默认入口与重定向）
  workspaceRoute: '/workflow/workflow/workspace',
  // 统一按 /workflow 命中：覆盖 /workflow/workflow/task|mine|approval|definition|start
  // 以及独立外壳 /workflow/workflow/starts/*（starts-shell 内同样挂载入口组件）。
  routePrefixes: ['/workflow'],
  intents: [
    {
      id: 'workflow-todo-list',
      label: '查看我的待办',
      utterance: '查看我的待办',
      keywords: ['我的待办', '待办列表', '待办任务', '待我办理'],
      action: 'workflow.todo.list',
      description: '查询当前员工尚未办理的流程待办任务（只读，返回任务名、流程实例、业务类型与到达时间）。',
      riskLevel: 0,
      inputs: [{ name: 'limit', label: '最多返回条数', numeric: true, placeholder: '1~30，默认 10' }],
      resultHint: 'list',
      resultColumns: ['taskId', 'taskName', 'processInstanceId', 'businessType', 'businessKey', 'createTime']
    },
    {
      id: 'workflow-done-list',
      label: '查看我已办流程',
      utterance: '查看我已办流程',
      keywords: ['我已办', '已办流程', '已办任务', '我的已办'],
      action: 'workflow.done.list',
      description: '查询当前员工最近已处理的流程任务（只读，含已办结与已驳回任务）。',
      riskLevel: 0,
      inputs: [{ name: 'limit', label: '最多返回条数', numeric: true, placeholder: '1~30，默认 10' }],
      resultHint: 'list',
      resultColumns: ['taskId', 'taskName', 'processInstanceId', 'status', 'endTime']
    },
    {
      id: 'workflow-initiated-list',
      label: '查看我发起的流程',
      utterance: '查看我发起的流程',
      keywords: ['我发起的', '发起记录', '我的申请流程', '我发起的流程'],
      action: 'workflow.initiated.list',
      description: '查询当前员工发起的流程实例列表（只读，含流程名称、状态、当前步骤与发起时间）。',
      riskLevel: 0,
      inputs: [{ name: 'limit', label: '最多返回条数', numeric: true, placeholder: '1~30，默认 10' }],
      resultHint: 'list',
      resultColumns: ['instId', 'name', 'processName', 'sn', 'status', 'currentStepName', 'businessType', 'startTime']
    },
    {
      id: 'workflow-inst-detail',
      label: '查看流程详情',
      utterance: '查看流程详情',
      keywords: ['流程详情', '实例详情', '审批记录', '流程进度'],
      action: 'workflow.inst.detail',
      description: '按流程实例 ID 查看流程基本信息、步骤进度与审批意见（只读，仅限本人发起或参与的流程）。',
      riskLevel: 0,
      inputs: [{ name: 'instId', label: '流程实例 ID', required: true, placeholder: '流程实例 ID' }],
      resultHint: 'detail',
      resultColumns: [
        'instId',
        'name',
        'processName',
        'sn',
        'starter',
        'status',
        'currentStepName',
        'businessType',
        'startTime'
      ]
    },
    {
      id: 'workflow-instance-start',
      label: '发起流程',
      utterance: '发起流程',
      keywords: ['发起流程', '新建流程', '提交申请', '发起申请'],
      action: 'workflow.instance.start',
      description:
        '以当前员工身份发起一个已发布流程（L2 写操作，提交后由网关生成确认单；procId 与 procKey 至少填写一个，复杂表单字段请回经典页填写）。',
      riskLevel: 2,
      inputs: [
        { name: 'title', label: '申请标题', required: true, placeholder: '不超过 200 字' },
        { name: 'procId', label: '流程定义 ID', placeholder: '流程定义 ID 或模型 ID，与 procKey 二选一' },
        { name: 'procKey', label: '流程定义 Key', placeholder: '流程定义 Key，与 procId 二选一' },
        { name: 'businessType', label: '业务类型', placeholder: '可空' },
        { name: 'variables', label: '流程变量', json: true, placeholder: 'JSON 对象，如 {"days":3}，可空' }
      ],
      resultHint: 'detail'
    },
    {
      id: 'workflow-ai-step',
      label: 'AI 步骤委派',
      utterance: '把流程 AI 步骤委派为任务',
      keywords: ['AI 步骤委派', '流程 AI 步骤', '委派 Agent 任务', '工作流 AI 步骤'],
      action: 'workflow.ai.step',
      description: '把旧 AI 工作流的一个 AI 步骤委派为 Agent OS 任务（L1，只建任务，不隐式执行业务写操作）。',
      riskLevel: 1,
      inputs: [
        { name: 'goal', label: '步骤目标', required: true, placeholder: '步骤目标，不超过 200 字' },
        { name: 'taskType', label: '任务类型', placeholder: '可空，缺省 workflow' },
        { name: 'inputs', label: '步骤输入', json: true, placeholder: 'JSON 对象，可空' },
        { name: 'budgets', label: '预算约束', json: true, placeholder: 'JSON 对象，可空' }
      ],
      resultHint: 'detail'
    },
    {
      id: 'workflow-task-approve',
      label: '审批通过',
      utterance: '审批通过待办任务',
      keywords: ['审批通过', '同意审批', '通过流程', '同意'],
      action: 'workflow.task.approve',
      description:
        '审批通过指定待办任务（L3 写操作，后端 agent_allowed=false，需人工到经典页核对表单与意见后确认办理）。',
      riskLevel: 3,
      handoffOnly: true,
      handoffReason:
        '后端契约为 L3 且 agent_allowed=false，审批意见与动态表单需在经典页面人工核对确认，不通过抽屉直接执行。',
      inputs: [
        { name: 'taskId', label: '待办任务 ID', required: true, placeholder: '待办任务 ID' },
        { name: 'opinion', label: '审批意见', placeholder: '不超过 500 字，可空' },
        { name: 'variables', label: '流程变量', json: true, placeholder: 'JSON 对象，可空' }
      ],
      resultHint: 'detail'
    },
    {
      id: 'workflow-task-reject',
      label: '驳回',
      utterance: '驳回待办任务',
      keywords: ['驳回', '拒绝审批', '退回', '审批驳回'],
      action: 'workflow.task.reject',
      description: '驳回指定待办任务（L3 写操作，后端 agent_allowed=false，需人工到经典页确认办理）。',
      riskLevel: 3,
      handoffOnly: true,
      handoffReason:
        '后端契约为 L3 且 agent_allowed=false，驳回原因与业务表单需在经典页面人工核对确认，不通过抽屉直接执行。',
      inputs: [
        { name: 'taskId', label: '待办任务 ID', required: true, placeholder: '待办任务 ID' },
        { name: 'opinion', label: '驳回意见', placeholder: '不超过 500 字，可空' }
      ],
      resultHint: 'detail'
    },
    {
      id: 'workflow-task-transfer',
      label: '转办',
      utterance: '转办待办任务',
      keywords: ['转办', '转交', '转给他人', '任务转办'],
      action: 'workflow.task.transfer',
      description: '把待办任务转办给其他员工（L3 写操作，后端 agent_allowed=false，需人工到经典页确认办理）。',
      riskLevel: 3,
      handoffOnly: true,
      handoffReason: '后端契约为 L3 且 agent_allowed=false，需在经典页面选择目标办理人并确认转办，不通过抽屉直接执行。',
      inputs: [
        { name: 'taskId', label: '待办任务 ID', required: true, placeholder: '待办任务 ID' },
        { name: 'targetUserId', label: '目标员工 ID', required: true, placeholder: '转办目标员工 ID' }
      ],
      resultHint: 'detail'
    },
    {
      id: 'workflow-instance-withdraw',
      label: '撤回',
      utterance: '撤回已发起流程',
      keywords: ['撤回流程', '撤销流程', '撤回申请', '撤回'],
      action: 'workflow.instance.withdraw',
      description: '撤回本人发起的流程实例（L3 写操作，后端 agent_allowed=false，需人工到经典页确认办理）。',
      riskLevel: 3,
      handoffOnly: true,
      handoffReason:
        '后端契约为 L3 且 agent_allowed=false，撤回影响流程状态，需在经典页面人工确认后办理，不通过抽屉直接执行。',
      inputs: [
        { name: 'instId', label: '流程实例 ID', required: true, placeholder: '流程实例 ID' },
        { name: 'opinion', label: '撤回原因', placeholder: '不超过 500 字，可空' }
      ],
      resultHint: 'detail'
    }
  ]
};
