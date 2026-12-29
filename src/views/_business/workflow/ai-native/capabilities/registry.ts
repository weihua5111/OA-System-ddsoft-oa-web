/**
 * 流程域能力注册表（纯 TS，不依赖 Vue/router/DOM）。
 * 仅登记后端 spec/actions 中已存在的 action：workflow.* 18 个 + d30101/102/103 7 个，共 25 个。
 * agent_allowed=false 的 L3/L2/L1 写动作 handoffOnly，不进入 /action/invoke。
 */
import { WORKFLOW_CLASSIC_ROUTES } from '../semantic/objects';
import type { WorkflowCapability } from './types';

export interface CapabilityInputValidation {
  ok: boolean;
  errors: string[];
  args: Record<string, unknown>;
}

const CAPABILITY_DEFS: WorkflowCapability[] = [
  /* ---------------- READ（L0，真实只读查询） ---------------- */
  {
    id: 'workflow.todo.list',
    title: '查看我的待办',
    description: '查询当前员工尚未办理的流程待办任务（只读，返回任务名称、流程实例、业务类型与到达时间）。',
    kind: 'READ',
    riskLevel: 0,
    requiresConfirmation: false,
    requiresHumanApproval: false,
    handoffOnly: false,
    inputs: [{ name: 'limit', label: '最多返回条数', type: 'integer', min: 1, max: 30 }],
    fallbackRoute: WORKFLOW_CLASSIC_ROUTES.task,
    resultKind: 'list',
    keywords: ['查看我的待办', '我的待办', '待办列表', '待办任务', '待我办理', 'todo list']
  },
  {
    id: 'workflow.done.list',
    title: '查看我已办流程',
    description: '查询当前员工最近已处理的流程任务（只读，含已办结与已驳回任务）。',
    kind: 'READ',
    riskLevel: 0,
    requiresConfirmation: false,
    requiresHumanApproval: false,
    handoffOnly: false,
    inputs: [{ name: 'limit', label: '最多返回条数', type: 'integer', min: 1, max: 30 }],
    fallbackRoute: WORKFLOW_CLASSIC_ROUTES.task,
    resultKind: 'list',
    keywords: ['查看我已办流程', '我的已办', '我已办', '已办流程', '已办任务', 'done list']
  },
  {
    id: 'workflow.initiated.list',
    title: '查看我发起的流程',
    description: '查询当前员工发起的流程实例列表（只读，含流程名称、状态、当前步骤与发起时间）。',
    kind: 'READ',
    riskLevel: 0,
    requiresConfirmation: false,
    requiresHumanApproval: false,
    handoffOnly: false,
    inputs: [{ name: 'limit', label: '最多返回条数', type: 'integer', min: 1, max: 30 }],
    fallbackRoute: WORKFLOW_CLASSIC_ROUTES.mine,
    resultKind: 'list',
    keywords: ['查看我发起的流程', '我发起的流程', '我发起的', '发起记录', '我的申请流程', 'initiated list']
  },
  {
    id: 'workflow.inst.detail',
    title: '查看流程详情',
    description: '按流程实例 ID 查看流程基本信息、步骤进度与审批意见（只读，仅限本人发起或参与的流程）。',
    kind: 'READ',
    riskLevel: 0,
    requiresConfirmation: false,
    requiresHumanApproval: false,
    handoffOnly: false,
    inputs: [{ name: 'instId', label: '流程实例 ID', type: 'string', required: true }],
    fallbackRoute: WORKFLOW_CLASSIC_ROUTES.mine,
    resultKind: 'detail',
    keywords: ['查看流程详情', '流程详情', '实例详情', '审批记录', '流程进度', 'inst detail']
  },

  /* -------- W5 流程超级智能化：5 个 READ（走 /action/invoke，动作码即 action） -------- */
  {
    id: 'workflow.form.prefill',
    title: '智能发起预填',
    description:
      '把自然语言申请描述确定性抽取为表单草稿字段、置信度与推荐流程模板（只读 L0，不调用模型、不伪造模板；查不到模板时 dataReady=false 并提示回经典发起页）。',
    kind: 'READ',
    riskLevel: 0,
    requiresConfirmation: false,
    requiresHumanApproval: false,
    handoffOnly: false,
    inputs: [
      {
        name: 'text',
        label: '申请描述文本',
        type: 'string',
        required: true,
        minLength: 1,
        maxLength: 4000,
        description: '1~4000 字，来自用户原始输入'
      },
      {
        name: 'formKey',
        label: '流程表单 Key',
        type: 'string',
        maxLength: 64,
        description: '可选，≤64 字符'
      },
      { name: 'limit', label: '候选模板数量', type: 'integer', min: 1, max: 20 }
    ],
    fallbackRoute: WORKFLOW_CLASSIC_ROUTES.start,
    resultKind: 'detail',
    keywords: [
      '智能发起预填',
      '智能发起',
      '表单预填',
      '帮我预填',
      '预填',
      '帮我填单',
      '帮我填写',
      '智能填单',
      '填单',
      'prefill'
    ]
  },
  {
    id: 'workflow.precheck',
    title: '流程预审',
    description:
      '提交前按确定性规则预审金额阈值、预算、拆分嫌疑、三单匹配、重复申请等风险（只读 L0，每条结论带 ruleRef；无数据源的检查项如实标记 UNAVAILABLE）。',
    kind: 'READ',
    riskLevel: 0,
    requiresConfirmation: false,
    requiresHumanApproval: false,
    handoffOnly: false,
    inputs: [
      { name: 'formKey', label: '流程表单 Key', type: 'string', maxLength: 64 },
      { name: 'amount', label: '申请金额', type: 'number', min: 0 },
      { name: 'title', label: '申请标题', type: 'string', maxLength: 200 },
      { name: 'formData', label: '表单数据（JSON 对象）', type: 'object' }
    ],
    fallbackRoute: WORKFLOW_CLASSIC_ROUTES.start,
    resultKind: 'detail',
    keywords: [
      '流程预审',
      '预审',
      '帮我检查这单',
      '帮我检查',
      '有没有风险',
      '提交前检查',
      '风险检查',
      '预检',
      'precheck'
    ]
  },
  {
    id: 'workflow.task.brief',
    title: '审批摘要',
    description:
      '为指定待办任务生成一页式决策摘要：一句话结论、风险点、预审结果、历史相似单与确定性建议（只读 L0，仅办理人/发起人/管理员可查看）。',
    kind: 'READ',
    riskLevel: 0,
    requiresConfirmation: false,
    requiresHumanApproval: false,
    handoffOnly: false,
    inputs: [{ name: 'taskId', label: '待办任务 ID', type: 'string', required: true, minLength: 1, maxLength: 64 }],
    fallbackRoute: WORKFLOW_CLASSIC_ROUTES.approval,
    resultKind: 'detail',
    keywords: [
      '审批摘要',
      '这单要不要批',
      '怎么建议',
      '审批建议',
      '任务摘要',
      '待办摘要',
      '审批一页纸',
      '帮我看看这个任务',
      'task brief'
    ]
  },
  {
    id: 'workflow.route.evaluate',
    title: '路由预演',
    description:
      '按金额、预审风险分与历史驳回率确定性计算风险等级、审批路径、会走哪些审批人及低风险直通资格（只读 L0，策略版本 smart-route-v1，不实际流转）。',
    kind: 'READ',
    riskLevel: 0,
    requiresConfirmation: false,
    requiresHumanApproval: false,
    handoffOnly: false,
    inputs: [
      { name: 'formKey', label: '流程表单 Key', type: 'string', maxLength: 64 },
      { name: 'amount', label: '申请金额', type: 'number', min: 0 },
      { name: 'riskScore', label: '预审风险分（0~100）', type: 'number', min: 0, max: 100 },
      { name: 'historyRejectRate', label: '历史驳回率（0~1）', type: 'number', min: 0, max: 1 },
      { name: 'crossOrg', label: '是否跨组织', type: 'boolean' },
      { name: 'urgent', label: '是否紧急', type: 'boolean' }
    ],
    fallbackRoute: WORKFLOW_CLASSIC_ROUTES.approval,
    resultKind: 'detail',
    keywords: [
      '路由预演',
      '路由评估',
      '风险动态路由',
      '会走哪些审批人',
      '审批路由',
      '风险等级',
      '走什么审批',
      '审批节点',
      'route evaluate'
    ]
  },
  {
    id: 'workflow.post.status',
    title: '审批后执行台账',
    description:
      '查询审批通过后的下游执行台账（台账分录、合同草稿、通知、退回说明等幂等消费记录，只读 L0；无记录时 dataReady=false 并提示）。',
    kind: 'READ',
    riskLevel: 0,
    requiresConfirmation: false,
    requiresHumanApproval: false,
    handoffOnly: false,
    inputs: [
      { name: 'instanceId', label: '流程实例 ID', type: 'string', maxLength: 64 },
      { name: 'limit', label: '最多返回条数', type: 'integer', min: 1, max: 50 }
    ],
    fallbackRoute: WORKFLOW_CLASSIC_ROUTES.monitor,
    resultKind: 'list',
    keywords: ['审批后执行台账', '执行台账', '审批后执行情况', '审批后执行', '下游执行记录', '执行情况', 'post status']
  },

  /* ---------------- WRITE（L1/L2，agent_allowed=true，经真实 Action Gateway） ---------------- */
  {
    id: 'workflow.instance.start',
    title: '发起流程',
    description:
      '以当前员工身份发起一个已发布流程（L2 写操作，提交后由网关生成确认单；procId 与 procKey 至少填写一个，复杂表单字段请回经典页填写）。',
    kind: 'WRITE',
    riskLevel: 2,
    requiresConfirmation: true,
    requiresHumanApproval: false,
    handoffOnly: false,
    inputs: [
      { name: 'title', label: '申请标题', type: 'string', required: true },
      { name: 'procId', label: '流程定义 ID', type: 'string' },
      { name: 'procKey', label: '流程定义 Key', type: 'string' },
      { name: 'businessType', label: '业务类型', type: 'string' },
      { name: 'variables', label: '流程变量（JSON 对象）', type: 'object' }
    ],
    fallbackRoute: WORKFLOW_CLASSIC_ROUTES.start,
    resultKind: 'write',
    keywords: ['发起流程', '新建流程', '提交申请', '发起申请', 'start instance']
  },
  {
    id: 'workflow.ai.step',
    title: 'AI 步骤委派',
    description: '把旧 AI 工作流的一个 AI 步骤委派为 Agent OS 任务（L1，只建任务，不隐式执行业务写操作）。',
    kind: 'WRITE',
    riskLevel: 1,
    // G-16：对齐 spec/actions/workflow.ai.step.json 的 requires_confirmation=false（网关标志）。
    // 前端工作台对非 handoff WRITE 仍由 runtime 统一走本地 HITL 确认流，二者不是同一层开关。
    requiresConfirmation: false,
    requiresHumanApproval: false,
    handoffOnly: false,
    inputs: [
      { name: 'goal', label: '步骤目标', type: 'string', required: true },
      { name: 'taskType', label: '任务类型', type: 'string' },
      { name: 'inputs', label: '步骤输入（JSON 对象）', type: 'object' },
      { name: 'budgets', label: '预算约束（JSON 对象）', type: 'object' },
      { name: 'instanceKey', label: '实例 Key', type: 'string' },
      { name: 'intent', label: '意图', type: 'string' },
      { name: 'maxSteps', label: '最大步数', type: 'integer', min: 1, max: 50 },
      { name: 'feature', label: '特性标识', type: 'string' },
      { name: 'legacyRoute', label: '旧路由', type: 'string' },
      { name: 'correlationId', label: '关联 ID', type: 'string' }
    ],
    fallbackRoute: WORKFLOW_CLASSIC_ROUTES.aiWorkflow,
    resultKind: 'delegation',
    keywords: ['ai 步骤委派', '流程 ai 步骤', '委派 agent 任务', '工作流 ai 步骤', 'ai step']
  },
  {
    id: 'd30101.save',
    title: '保存流程模型草案',
    description: '保存流程模型 JSON 草案（L1，网关依据 aiOriginated 标记来源；发布需人工回经典页确认）。',
    kind: 'WRITE',
    riskLevel: 1,
    // G-16：对齐 spec/actions/d30101.save.json requires_confirmation=false；前端本地确认流不由此字段关闭。
    requiresConfirmation: false,
    requiresHumanApproval: false,
    handoffOnly: false,
    inputs: [
      { name: 'modelJson', label: '模型 JSON', type: 'jsonString', required: true },
      { name: 'requestKey', label: '幂等键', type: 'string' },
      { name: 'aiOriginated', label: 'AI 发起标记', type: 'boolean' }
    ],
    fallbackRoute: WORKFLOW_CLASSIC_ROUTES.definition,
    resultKind: 'write',
    keywords: ['保存流程模型', '保存模型', '模型草案保存', 'd30101.save']
  },
  {
    id: 'd30102.start',
    title: '启动流程运行实例',
    description: '按模型启动一个流程运行实例并指派办理人（L1，写操作经网关确认与幂等闸门）。',
    kind: 'WRITE',
    riskLevel: 1,
    // G-16：对齐 spec/actions/d30102.start.json requires_confirmation=false；前端本地确认流不由此字段关闭。
    requiresConfirmation: false,
    requiresHumanApproval: false,
    handoffOnly: false,
    inputs: [
      { name: 'instanceKey', label: '实例 Key', type: 'string', required: true },
      { name: 'modelKey', label: '模型 Key', type: 'string', required: true },
      { name: 'assignee', label: '办理人 ID', type: 'integer', required: true, min: 1 },
      { name: 'toUserId', label: '目标员工 ID', type: 'integer', min: 1 },
      { name: 'comment', label: '备注', type: 'string' },
      { name: 'requestKey', label: '幂等键', type: 'string' },
      { name: 'title', label: '标题', type: 'string' },
      { name: 'id', label: '记录 ID', type: 'integer' }
    ],
    fallbackRoute: WORKFLOW_CLASSIC_ROUTES.start,
    resultKind: 'write',
    keywords: ['d30102.start', 'd30102 启动', '启动流程运行实例', '启动运行实例']
  },
  {
    id: 'd30103.save',
    title: '保存 AI 编排方案',
    description: '保存 AI 流程编排方案（L1，写操作经网关确认与幂等闸门；生效需人工确认）。',
    kind: 'WRITE',
    riskLevel: 1,
    // G-16：对齐 spec/actions/d30103.save.json requires_confirmation=false；前端本地确认流不由此字段关闭。
    requiresConfirmation: false,
    requiresHumanApproval: false,
    handoffOnly: false,
    inputs: [
      { name: 'bizKey', label: '业务 Key', type: 'string', required: true },
      { name: 'id', label: '记录 ID', type: 'integer' },
      { name: 'action', label: '动作', type: 'string' },
      { name: 'payloadJson', label: '载荷 JSON', type: 'jsonString' },
      { name: 'requestKey', label: '幂等键', type: 'string' },
      { name: 'aiOriginated', label: 'AI 发起标记', type: 'boolean' }
    ],
    fallbackRoute: WORKFLOW_CLASSIC_ROUTES.aiWorkflow,
    resultKind: 'write',
    keywords: ['保存编排方案', '保存 ai 编排', 'ai 编排草案', 'd30103.save']
  },

  /* ---------------- WRITE（L3，agent_allowed=false，handoffOnly） ---------------- */
  {
    id: 'workflow.task.approve',
    title: '审批通过',
    description: '审批通过指定待办任务（L3 写操作，后端 agent_allowed=false，需人工到经典页核对表单与意见后办理）。',
    kind: 'WRITE',
    riskLevel: 3,
    requiresConfirmation: true,
    requiresHumanApproval: true,
    handoffOnly: true,
    handoffReason:
      '后端契约为 L3 且 agent_allowed=false，审批意见与动态表单需在经典页面人工核对确认，工作台不调用 /action/invoke。',
    inputs: [
      { name: 'taskId', label: '待办任务 ID', type: 'string', required: true },
      { name: 'opinion', label: '审批意见', type: 'string' },
      { name: 'variables', label: '流程变量（JSON 对象）', type: 'object' }
    ],
    fallbackRoute: WORKFLOW_CLASSIC_ROUTES.approval,
    resultKind: 'handoff',
    keywords: ['审批通过', '同意审批', '审批同意', '通过流程', '通过待办', 'approve task']
  },
  {
    id: 'workflow.task.reject',
    title: '驳回',
    description: '驳回指定待办任务（L3 写操作，后端 agent_allowed=false，需人工到经典页确认办理）。',
    kind: 'WRITE',
    riskLevel: 3,
    requiresConfirmation: true,
    requiresHumanApproval: true,
    handoffOnly: true,
    handoffReason:
      '后端契约为 L3 且 agent_allowed=false，驳回原因与业务表单需在经典页面人工核对确认，工作台不调用 /action/invoke。',
    inputs: [
      { name: 'taskId', label: '待办任务 ID', type: 'string', required: true },
      { name: 'opinion', label: '驳回意见', type: 'string' }
    ],
    fallbackRoute: WORKFLOW_CLASSIC_ROUTES.approval,
    resultKind: 'handoff',
    keywords: ['驳回待办', '审批驳回', '驳回任务', '拒绝审批', '驳回', 'reject task']
  },
  {
    id: 'workflow.task.transfer',
    title: '转办',
    description: '把待办任务转办给其他员工（L3 写操作，后端 agent_allowed=false，需人工到经典页确认办理）。',
    kind: 'WRITE',
    riskLevel: 3,
    requiresConfirmation: true,
    requiresHumanApproval: true,
    handoffOnly: true,
    handoffReason:
      '后端契约为 L3 且 agent_allowed=false，需在经典页面选择目标办理人并确认转办，工作台不调用 /action/invoke。',
    inputs: [
      { name: 'taskId', label: '待办任务 ID', type: 'string', required: true },
      { name: 'targetUserId', label: '目标员工 ID', type: 'string', required: true }
    ],
    fallbackRoute: WORKFLOW_CLASSIC_ROUTES.approval,
    resultKind: 'handoff',
    keywords: ['转办待办', '任务转办', '转办', '转交他人', 'transfer task']
  },
  {
    id: 'workflow.instance.withdraw',
    title: '撤回流程',
    description: '撤回本人发起的流程实例（L3 写操作，后端 agent_allowed=false，需人工到经典页确认办理）。',
    kind: 'WRITE',
    riskLevel: 3,
    requiresConfirmation: true,
    requiresHumanApproval: true,
    handoffOnly: true,
    handoffReason:
      '后端契约为 L3 且 agent_allowed=false，撤回影响流程状态，需在经典页面人工确认后办理，工作台不调用 /action/invoke。',
    inputs: [
      { name: 'instId', label: '流程实例 ID', type: 'string', required: true },
      { name: 'opinion', label: '撤回原因', type: 'string' }
    ],
    fallbackRoute: WORKFLOW_CLASSIC_ROUTES.mine,
    resultKind: 'handoff',
    keywords: ['撤回流程', '撤回已发起', '撤销流程', '撤回申请', '撤回', 'withdraw']
  },
  {
    id: 'd30101.publish',
    title: '发布流程模型',
    description: '发布流程模型版本（L3 写操作，后端 agent_allowed=false，需人工到经典设计页面确认发布）。',
    kind: 'WRITE',
    riskLevel: 3,
    requiresConfirmation: true,
    requiresHumanApproval: true,
    handoffOnly: true,
    handoffReason:
      '后端契约为 L3 且 agent_allowed=false，发布模型影响线上流程，需在经典流程定义/设计页面人工确认，工作台不调用 /action/invoke。',
    inputs: [
      { name: 'id', label: '模型 ID', type: 'integer', required: true, min: 1 },
      { name: 'aiOriginated', label: 'AI 发起标记', type: 'boolean' }
    ],
    fallbackRoute: WORKFLOW_CLASSIC_ROUTES.definition,
    resultKind: 'handoff',
    keywords: ['发布流程模型', '发布模型', '模型发布', 'd30101.publish']
  },
  {
    id: 'd30102.decide',
    title: '流程实例决策',
    description: '对流程运行实例作出审批决策（L3 写操作，后端 agent_allowed=false，需人工到经典页确认办理）。',
    kind: 'WRITE',
    riskLevel: 3,
    requiresConfirmation: true,
    requiresHumanApproval: true,
    handoffOnly: true,
    handoffReason:
      '后端契约为 L3 且 agent_allowed=false，实例决策影响流程流转，需在经典待办/审批页面人工确认，工作台不调用 /action/invoke。',
    inputs: [
      { name: 'id', label: '实例 ID', type: 'integer', required: true, min: 1 },
      { name: 'instanceKey', label: '实例 Key', type: 'string' },
      { name: 'modelKey', label: '模型 Key', type: 'string' },
      { name: 'assignee', label: '办理人 ID', type: 'integer', min: 1 },
      { name: 'toUserId', label: '目标员工 ID', type: 'integer', min: 1 },
      { name: 'comment', label: '意见', type: 'string' },
      { name: 'decision', label: '决策', type: 'string' },
      { name: 'requestKey', label: '幂等键', type: 'string' }
    ],
    fallbackRoute: WORKFLOW_CLASSIC_ROUTES.task,
    resultKind: 'handoff',
    keywords: ['d30102.decide', '流程实例决策', '实例审批决策']
  },
  {
    id: 'd30102.transfer',
    title: '流程实例转办',
    description: '转办流程运行实例（L3 写操作，后端 agent_allowed=false，需人工到经典页确认办理）。',
    kind: 'WRITE',
    riskLevel: 3,
    requiresConfirmation: true,
    requiresHumanApproval: true,
    handoffOnly: true,
    handoffReason:
      '后端契约为 L3 且 agent_allowed=false，需在经典页面选择目标办理人并确认转办，工作台不调用 /action/invoke。',
    inputs: [
      { name: 'id', label: '实例 ID', type: 'integer', required: true, min: 1 },
      { name: 'instanceKey', label: '实例 Key', type: 'string' },
      { name: 'modelKey', label: '模型 Key', type: 'string' },
      { name: 'assignee', label: '办理人 ID', type: 'integer', min: 1 },
      { name: 'toUserId', label: '目标员工 ID', type: 'integer', min: 1 },
      { name: 'comment', label: '备注', type: 'string' },
      { name: 'requestKey', label: '幂等键', type: 'string' }
    ],
    fallbackRoute: WORKFLOW_CLASSIC_ROUTES.task,
    resultKind: 'handoff',
    keywords: ['d30102.transfer', '流程实例转办', '实例转交']
  },
  {
    id: 'd30103.act',
    title: '执行 AI 编排方案',
    description: '使 AI 编排方案生效/执行（L3 写操作，后端 agent_allowed=false，需人工到经典编排页确认）。',
    kind: 'WRITE',
    riskLevel: 3,
    requiresConfirmation: true,
    requiresHumanApproval: true,
    handoffOnly: true,
    handoffReason:
      '后端契约为 L3 且 agent_allowed=false，编排方案生效影响流程执行，需在经典 AI 编排页面人工确认，工作台不调用 /action/invoke。',
    inputs: [
      { name: 'id', label: '记录 ID', type: 'integer', required: true, min: 1 },
      { name: 'bizKey', label: '业务 Key', type: 'string' },
      { name: 'action', label: '动作', type: 'string' },
      { name: 'payloadJson', label: '载荷 JSON', type: 'jsonString' },
      { name: 'requestKey', label: '幂等键', type: 'string' },
      { name: 'aiOriginated', label: 'AI 发起标记', type: 'boolean' }
    ],
    fallbackRoute: WORKFLOW_CLASSIC_ROUTES.aiWorkflow,
    resultKind: 'handoff',
    keywords: ['d30103.act', '发布编排方案', '执行编排方案', '编排方案生效']
  },

  /* -------- W5 流程超级智能化：agent_allowed=false 的 L1/L2 动作，handoffOnly 不直调 -------- */
  {
    id: 'workflow.autoapprove.apply',
    title: '低风险直通申请',
    description:
      '规则驱动的低风险流程自动直通（L2 写操作，后端 agent_allowed=false，由策略引擎/管理员触发；工作台不调用 /action/invoke，引导经典审批页或管理员处理）。',
    kind: 'WRITE',
    riskLevel: 2,
    requiresConfirmation: true,
    requiresHumanApproval: false,
    handoffOnly: true,
    handoffReason:
      '后端契约为 L2 且 agent_allowed=false，直通审批需策略引擎/管理员按 smart-route-v1 规则触发，工作台不调用 /action/invoke，请在经典审批页或由管理员处理。',
    inputs: [
      { name: 'taskId', label: '待办任务 ID', type: 'string', required: true, minLength: 1, maxLength: 64 },
      { name: 'amount', label: '申请金额', type: 'number', min: 0 },
      { name: 'dryRun', label: '仅预览不写入', type: 'boolean' },
      { name: 'reason', label: '申请原因', type: 'string', maxLength: 200 }
    ],
    fallbackRoute: WORKFLOW_CLASSIC_ROUTES.approval,
    resultKind: 'handoff',
    keywords: ['低风险直通', '自动审批直通', '直通申请', '一键直通', 'autoapprove apply', 'auto approve']
  },
  {
    id: 'workflow.autoapprove.rollback',
    title: '直通回滚登记',
    description:
      '对已自动直通的任务在回滚窗口内登记回滚（L2 写操作，后端 agent_allowed=false；若经典审批服务不支持撤销，仅登记回滚并引导人工复核，工作台不直调）。',
    kind: 'WRITE',
    riskLevel: 2,
    requiresConfirmation: true,
    requiresHumanApproval: false,
    handoffOnly: true,
    handoffReason:
      '后端契约为 L2 且 agent_allowed=false，回滚影响已审批流程，需管理员在经典审批页人工复核办理，工作台不调用 /action/invoke。',
    inputs: [
      { name: 'recordId', label: '直通记录 ID', type: 'string', required: true, minLength: 1, maxLength: 64 },
      { name: 'reason', label: '回滚原因', type: 'string', required: true, minLength: 1, maxLength: 200 }
    ],
    fallbackRoute: WORKFLOW_CLASSIC_ROUTES.approval,
    resultKind: 'handoff',
    keywords: ['直通回滚', '回滚自动审批', '撤销直通', 'autoapprove rollback']
  },
  {
    id: 'workflow.post.dispatch',
    title: '审批后执行派发',
    description:
      '幂等消费已办结流程并派生台账/合同草稿/通知等下游执行项（L1 系统消费者/管理员触发，后端 agent_allowed=false；工作台不调用 /action/invoke，引导管理员在经典监控/台账页处理）。',
    kind: 'WRITE',
    riskLevel: 1,
    requiresConfirmation: false,
    requiresHumanApproval: false,
    handoffOnly: true,
    handoffReason:
      '后端契约为 L1 且 agent_allowed=false，审批后派发由系统消费者/管理员幂等触发，工作台不调用 /action/invoke，请在经典流程监控/执行台账页由管理员处理。',
    inputs: [
      { name: 'instanceId', label: '流程实例 ID', type: 'string', maxLength: 64 },
      { name: 'taskId', label: '待办任务 ID', type: 'string', maxLength: 64 },
      { name: 'limit', label: '最多处理条数', type: 'integer', min: 1, max: 50 }
    ],
    fallbackRoute: WORKFLOW_CLASSIC_ROUTES.monitor,
    resultKind: 'handoff',
    keywords: ['审批后执行派发', '派发执行台账', '审批后派发', '触发审批后执行', 'post dispatch']
  }
];

const registry = new Map<string, WorkflowCapability>();

export function registerCapability(capability: WorkflowCapability): void {
  if (!capability || typeof capability.id !== 'string' || !capability.id.trim()) {
    throw new Error('能力注册失败：缺少 id');
  }
  registry.set(capability.id, capability);
}

for (const def of CAPABILITY_DEFS) registerCapability(def);

export function listCapabilities(): WorkflowCapability[] {
  return Array.from(registry.values());
}

export function getCapability(id: string): WorkflowCapability | undefined {
  return registry.get(id);
}

export function listCapabilitySummaries(): Array<{ id: string; title: string; description: string; kind: string }> {
  return listCapabilities().map(item => ({
    id: item.id,
    title: item.title,
    description: item.description,
    kind: item.kind
  }));
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

type CapabilityInputDef = WorkflowCapability['inputs'][number];

interface CoercedInput {
  error?: string;
  present: boolean;
  value?: unknown;
}

function isEmptyValue(raw: unknown): boolean {
  return raw === undefined || raw === null || (typeof raw === 'string' && raw.trim() === '');
}

function toInteger(raw: unknown): number {
  if (typeof raw === 'number') return raw;
  if (typeof raw === 'string' && /^-?\d+$/.test(raw.trim())) return Number(raw.trim());
  return Number.NaN;
}

function coerceStringInput(input: CapabilityInputDef, raw: unknown): CoercedInput {
  if (typeof raw !== 'string' && typeof raw !== 'number') {
    return { present: false, error: `「${input.label}」必须为字符串` };
  }
  const value = typeof raw === 'string' ? raw.trim() : String(raw);
  // 长度约束仅在能力声明了 minLength/maxLength 时生效（当前仅 W5 新增 8 个能力对齐后端 schema）
  if (input.minLength !== undefined && value.length < input.minLength) {
    return { present: false, error: `「${input.label}」长度不能少于 ${input.minLength} 个字符` };
  }
  if (input.maxLength !== undefined && value.length > input.maxLength) {
    return { present: false, error: `「${input.label}」长度不能超过 ${input.maxLength} 个字符` };
  }
  return { present: true, value };
}

function coerceIntegerInput(input: CapabilityInputDef, raw: unknown): CoercedInput {
  const num = toInteger(raw);
  if (!Number.isInteger(num)) return { present: false, error: `「${input.label}」必须为整数` };
  if (input.min !== undefined && num < input.min) {
    return { present: false, error: `「${input.label}」不能小于 ${input.min}` };
  }
  if (input.max !== undefined && num > input.max) {
    return { present: false, error: `「${input.label}」不能大于 ${input.max}` };
  }
  return { present: true, value: num };
}

function coerceNumberInput(input: CapabilityInputDef, raw: unknown): CoercedInput {
  const num = typeof raw === 'number' ? raw : Number(String(raw).trim().replace(/,/g, ''));
  if (!Number.isFinite(num)) return { present: false, error: `「${input.label}」必须为数字` };
  if (input.min !== undefined && num < input.min) {
    return { present: false, error: `「${input.label}」不能小于 ${input.min}` };
  }
  if (input.max !== undefined && num > input.max) {
    return { present: false, error: `「${input.label}」不能大于 ${input.max}` };
  }
  return { present: true, value: num };
}

function coerceBooleanInput(input: CapabilityInputDef, raw: unknown): CoercedInput {
  if (typeof raw === 'boolean') return { present: true, value: raw };
  const text = String(raw).trim().toLowerCase();
  if (text === 'true' || text === '1' || text === '是') return { present: true, value: true };
  if (text === 'false' || text === '0' || text === '否') return { present: true, value: false };
  return { present: false, error: `「${input.label}」必须为 true 或 false` };
}

function coerceObjectInput(input: CapabilityInputDef, raw: unknown): CoercedInput {
  if (isPlainObject(raw)) return { present: true, value: raw };
  if (typeof raw === 'string') {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (isPlainObject(parsed)) return { present: true, value: parsed };
    } catch {
      /* 非法 JSON 走下方错误 */
    }
  }
  return { present: false, error: `「${input.label}」必须为 JSON 对象` };
}

function coerceJsonStringInput(input: CapabilityInputDef, raw: unknown): CoercedInput {
  if (typeof raw === 'string') return { present: true, value: raw };
  if (isPlainObject(raw) || Array.isArray(raw)) return { present: true, value: JSON.stringify(raw) };
  return { present: false, error: `「${input.label}」必须为 JSON 字符串` };
}

function coerceInput(input: CapabilityInputDef, raw: unknown): CoercedInput {
  if (isEmptyValue(raw)) {
    if (input.required) return { present: false, error: `请填写「${input.label}」` };
    return { present: false };
  }
  switch (input.type) {
    case 'string':
      return coerceStringInput(input, raw);
    case 'integer':
      return coerceIntegerInput(input, raw);
    case 'number':
      return coerceNumberInput(input, raw);
    case 'boolean':
      return coerceBooleanInput(input, raw);
    case 'object':
      return coerceObjectInput(input, raw);
    case 'jsonString':
      return coerceJsonStringInput(input, raw);
    default:
      return { present: false, error: `「${input.label}」类型不支持` };
  }
}

/**
 * 按能力入参定义校验并归一化参数：
 * 只保留 action input schema 声明的字段（additionalProperties:false），
 * 必填缺失 / 类型错误返回可读错误，不把脏参数发往网关。
 */
export function validateCapabilityInput(
  capability: WorkflowCapability,
  rawInput: Record<string, unknown> = {}
): CapabilityInputValidation {
  const errors: string[] = [];
  const args: Record<string, unknown> = {};
  const source = isPlainObject(rawInput) ? rawInput : {};
  for (const input of capability.inputs) {
    const coerced = coerceInput(input, source[input.name]);
    if (coerced.error) {
      errors.push(coerced.error);
    } else if (coerced.present) {
      args[input.name] = coerced.value;
    }
  }
  return { ok: errors.length === 0, errors, args };
}
