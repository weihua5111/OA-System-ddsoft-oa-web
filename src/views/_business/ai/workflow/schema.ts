/**
 * 工作流节点属性 schema：统一声明 28 类节点的全部可配置项，属性面板与校验共用。20261229-chenweihua
 */
import type { EditorNodeConfig } from './types';

/**
 * 字段键：已知 EditorNodeConfig 键保留字面量提示；`string & {}` 允许 schema 先行声明、
 * 但 types.ts 尚未补齐的扩展字段（如 approverPosts），避免在本文件用 as any 掩盖。
 * 待 types.ts 补齐后可收窄回 keyof EditorNodeConfig。
 */
type SchemaConfigKey = keyof EditorNodeConfig | (string & {});

export type SchemaFieldKind = 'text' | 'textarea' | 'number' | 'select' | 'switch' | 'json' | 'stringList';

export type DynamicOptions = 'models' | 'tools' | 'kb' | 'workflows' | 'nodes' | 'skills';

export interface SchemaOption {
  label: string;
  value: string | number | boolean;
}

export interface SchemaField {
  key: SchemaConfigKey;
  label: string;
  kind: SchemaFieldKind;
  placeholder?: string;
  help?: string;
  options?: SchemaOption[];
  dynamic?: DynamicOptions;
  multiple?: boolean;
  min?: number;
  max?: number;
  step?: number;
  rows?: number;
  required?: boolean;
  showWhen?: { key: SchemaConfigKey; values: Array<string | number | boolean> };
  showWhenEmpty?: { key: SchemaConfigKey; empty: boolean };
}

const opts = (...items: string[]): SchemaOption[] => items.map(value => ({ label: value || '全部', value }));
const pairOpts = (...items: Array<[string, string]>): SchemaOption[] =>
  items.map(([label, value]) => ({ label, value }));

const text = (key: SchemaConfigKey, label: string, extra: Partial<SchemaField> = {}): SchemaField => ({
  key,
  label,
  kind: 'text',
  ...extra
});
const area = (key: SchemaConfigKey, label: string, extra: Partial<SchemaField> = {}): SchemaField => ({
  key,
  label,
  kind: 'textarea',
  rows: 3,
  ...extra
});
const num = (key: SchemaConfigKey, label: string, extra: Partial<SchemaField> = {}): SchemaField => ({
  key,
  label,
  kind: 'number',
  ...extra
});
const sw = (key: SchemaConfigKey, label: string, extra: Partial<SchemaField> = {}): SchemaField => ({
  key,
  label,
  kind: 'switch',
  ...extra
});
function sel(
  key: SchemaConfigKey,
  label: string,
  ...rest: [SchemaOption[], Partial<SchemaField>?]
): SchemaField {
  const [options, extra = {}] = rest;
  return { key, label, kind: 'select', options, ...extra };
}
const json = (key: SchemaConfigKey, label: string, extra: Partial<SchemaField> = {}): SchemaField => ({
  key,
  label,
  kind: 'json',
  rows: 3,
  ...extra
});
const lines = (key: SchemaConfigKey, label: string, extra: Partial<SchemaField> = {}): SchemaField => ({
  key,
  label,
  kind: 'stringList',
  rows: 2,
  ...extra
});

const COMMON_FIELDS: SchemaField[] = [
  text('outputAlias', '输出变量别名', { placeholder: '可选，如 last_answer' }),
  sw('retryEnabled', '启用失败重试'),
  num('retryMaxAttempts', '最大重试次数', {
    min: 1,
    max: 5,
    step: 1,
    showWhen: { key: 'retryEnabled', values: [true] }
  }),
  num('retryBackoffMs', '重试间隔（毫秒）', {
    min: 0,
    max: 60000,
    step: 100,
    showWhen: { key: 'retryEnabled', values: [true] }
  }),
  sel(
    'errorStrategy',
    '失败处理策略',
    pairOpts(['终止流程', 'TERMINATE'], ['继续执行下一节点', 'CONTINUE'], ['跳转到指定节点', 'FALLBACK'])
  ),
  sel('errorFallbackNodeId', '异常跳转节点', [], {
    dynamic: 'nodes',
    showWhen: { key: 'errorStrategy', values: ['FALLBACK'] }
  }),
  area('errorDefaultOutput', '失败兜底输出', { rows: 2, showWhen: { key: 'errorStrategy', values: ['CONTINUE'] } }),
  num('timeoutMs', '节点超时（毫秒，0 不限）', { min: 0, max: 600000, step: 500 })
];

const LLM_FIELDS: SchemaField[] = [
  sel(
    'modelOperation',
    '多模态模型操作',
    pairOpts(['不启用', ''], ['OCR 图片识别', 'OCR'], ['ASR 语音识别', 'ASR'], ['TTS 语音合成', 'TTS'])
  ),
  text('mediaInput', '媒体输入表达式', {
    placeholder: '如 {{input}} 或文件 Data URI',
    showWhenEmpty: { key: 'modelOperation', empty: false }
  }),
  text('voice', '合成音色', { placeholder: '仅 TTS 生效', showWhen: { key: 'modelOperation', values: ['TTS'] } }),
  sel('promptMode', '提示词模式', pairOpts(['简单模式', 'simple'], ['消息列表', 'messages'])),
  area('prompt', '提示词', {
    rows: 5,
    placeholder: '输入提示词，支持 {{input}}、{{last}} 等变量',
    showWhen: { key: 'promptMode', values: ['simple'] }
  }),
  json('messages', '消息列表（JSON）', {
    rows: 5,
    placeholder: '[\n  {"role":"system","content":"你是办公助手"},\n  {"role":"user","content":"{{input}}"}\n]',
    showWhen: { key: 'promptMode', values: ['messages'] },
    help: 'role 支持 system / user / assistant，内容支持模板变量'
  }),
  area('systemPrompt', '系统提示词', {
    rows: 3,
    placeholder: '留空则使用提示词字段',
    showWhen: { key: 'promptMode', values: ['simple'] }
  }),
  area('userPrompt', '用户提示词', {
    rows: 3,
    placeholder: '{{input}}',
    showWhen: { key: 'promptMode', values: ['simple'] }
  }),
  sel('modelId', '指定模型', [], { dynamic: 'models', placeholder: '跟随工作流默认模型' }),
  num('temperature', '温度', { min: 0, max: 2, step: 0.1 }),
  num('maxTokens', '最大 Token', { min: 1, max: 32768, step: 100 }),
  json('modelParams', '扩展模型参数（JSON）', { rows: 2, placeholder: '{"topP":1,"seed":42,"stop":["STOP"]}' }),
  lines('contextVariables', '上下文变量', { rows: 2, placeholder: '每行一个变量名，如 input / last' }),
  sel('outputFormat', '输出格式', pairOpts(['纯文本', 'text'], ['JSON', 'json'])),
  sw('structuredOutput', '启用结构化输出'),
  sw('strictJsonSchema', '严格 JSON Schema 校验', { showWhen: { key: 'structuredOutput', values: [true] } }),
  num('schemaRepairRetries', '结构化修复重试次数', {
    min: 0,
    max: 5,
    step: 1,
    showWhen: { key: 'structuredOutput', values: [true] }
  }),
  json('outputSchema', '输出字段定义（JSON）', {
    rows: 3,
    placeholder: '[{"name":"summary","type":"string","required":true,"description":"摘要"}]',
    showWhen: { key: 'structuredOutput', values: [true] }
  }),
  sw('visionEnabled', '启用视觉输入'),
  lines('visionInputs', '视觉输入表达式列表', {
    rows: 2,
    placeholder: '每行一个图片/文件表达式',
    showWhen: { key: 'visionEnabled', values: [true] }
  }),
  sw('memoryEnabled', '启用对话记忆'),
  num('memoryWindowSize', '记忆窗口条数', {
    min: 1,
    max: 50,
    step: 1,
    showWhen: { key: 'memoryEnabled', values: [true] }
  }),
  sel('agentTools', '可用工具列表', [], { dynamic: 'tools', multiple: true }),
  num('maxToolIterations', '最大工具调用轮次', { min: 1, max: 10, step: 1 })
];

const KNOWLEDGE_FIELDS: SchemaField[] = [
  sel('kbIds', '关联知识库', [], { dynamic: 'kb', multiple: true, required: true }),
  text('query', '检索问题', { placeholder: '{{input}}' }),
  num('topK', '召回片段数', { min: 1, max: 20, step: 1 }),
  num('similarityThreshold', '相似度阈值（0 不限制）', { min: 0, max: 1, step: 0.05 }),
  sel(
    'searchMode',
    '检索模式',
    pairOpts(['默认', ''], ['混合检索', 'hybrid'], ['向量检索', 'vector'], ['全文检索', 'fulltext'])
  ),
  sw('rerankEnabled', '启用重排序'),
  sel('evidencePolicy', '证据策略', pairOpts(['必须命中证据', 'REQUIRED'], ['允许无证据', 'OPTIONAL'])),
  json('metadataFilters', '元数据过滤条件（JSON）', {
    rows: 2,
    placeholder: '[{"field":"fileName","op":"contains","value":"制度"}]',
    help: '支持字段 name/fileName/sourceType/ext/docId；操作符 eq/ne/contains/in/regex 等，多个条件以字段数组或字段键值对象配置'
  }),
  sel('metadataFilterLogic', '元数据条件逻辑', pairOpts(['全部满足（AND）', 'AND'], ['任一满足（OR）', 'OR'])),
  num('contextWindowChunks', '扩展上下文片段数', { min: 0, max: 3, step: 1 }),
  sw('queryRewriteEnabled', '启用查询改写'),
  num('maxRewriteQueries', '最大改写查询数', {
    min: 1,
    max: 5,
    step: 1,
    showWhen: { key: 'queryRewriteEnabled', values: [true] }
  }),
  sel('queryRewriteModelId', '查询改写模型', [], {
    dynamic: 'models',
    showWhen: { key: 'queryRewriteEnabled', values: [true] }
  })
];

const ASSIGN_FIELDS: SchemaField[] = [
  text('assignName', '变量名', { placeholder: '如 result', required: true }),
  sel(
    'assignOperator',
    '赋值方式',
    pairOpts(
      ['覆盖（set）', 'set'],
      ['追加（append）', 'append'],
      ['扩展列表（extend）', 'extend'],
      ['清空（clear）', 'clear'],
      ['自增（increment）', 'increment'],
      ['自减（decrement）', 'decrement'],
      ['乘法（multiply）', 'multiply'],
      ['除法（divide）', 'divide']
    )
  ),
  text('assignValue', '变量值', { placeholder: '{{last}}' }),
  json('assignOperations', '批量赋值操作（JSON）', {
    rows: 3,
    placeholder: '[{"target":"result","operator":"set","value":"{{last}}"}]',
    help: '配置后优先按批量操作执行，可覆盖单变量配置'
  })
];

const APPROVAL_FIELDS: SchemaField[] = [
  text('approvalTitle', '审批标题', { required: true }),
  area('approvalSummary', '确认内容摘要', { rows: 3 }),
  num('approvalTimeoutSeconds', '超时时间（秒）', { min: 60, max: 2592000, step: 60 }),
  sel('approverMode', '审批人模式', pairOpts(['流程发起人确认', 'RUNNER'], ['指定审批人', 'ASSIGNED'])),
  lines('approverUsers', '审批人列表', {
    rows: 2,
    placeholder: '每行一个用户名、昵称或用户 ID',
    showWhen: { key: 'approverMode', values: ['ASSIGNED'] }
  }),
  lines('approverRoles', '审批角色列表', {
    rows: 2,
    placeholder: '每行一个角色 ID 或角色名称',
    showWhen: { key: 'approverMode', values: ['ASSIGNED'] }
  }),
  lines('approverPosts', '审批岗位列表', {
    rows: 2,
    placeholder: '每行一个岗位 ID 或岗位名称',
    showWhen: { key: 'approverMode', values: ['ASSIGNED'] }
  }),
  sw('allowRunnerApprove', '允许发起人确认'),
  sel('approvalOnTimeout', '超时处理', pairOpts(['标记失败', 'fail'], ['按超时分支路由', 'route_timeout'])),
  sel(
    'notifyWebhookFormat',
    '通知渠道',
    pairOpts(
      ['不通知', ''],
      ['标准 Webhook', 'standard'],
      ['飞书', 'feishu'],
      ['钉钉', 'dingtalk'],
      ['企业微信', 'wecom']
    )
  ),
  text('notifyWebhookUrl', '通知地址', {
    placeholder: 'https://...',
    showWhenEmpty: { key: 'notifyWebhookFormat', empty: false }
  }),
  text('notifyWebhookSecret', '通知签名密钥', { showWhenEmpty: { key: 'notifyWebhookFormat', empty: false } })
];

const SKILL_FIELDS: SchemaField[] = [
  sel('skillMode', '执行模式', pairOpts(['AI 技能', 'AI'], ['脚本技能', 'SCRIPT'])),
  sel('skillId', 'Skill 技能', [], { dynamic: 'skills', required: true }),
  text('skillVersionId', 'Skill 版本 ID', { placeholder: '留空使用当前版本' }),
  text('scriptPath', '脚本路径', {
    placeholder: '脚本技能入口文件',
    showWhen: { key: 'skillMode', values: ['SCRIPT'] }
  }),
  text('environmentId', '运行环境 ID', { placeholder: '可选', showWhen: { key: 'skillMode', values: ['SCRIPT'] } }),
  area('inputsText', '技能输入（模板）', {
    rows: 2,
    placeholder: '{{input}}',
    showWhen: { key: 'skillMode', values: ['AI'] }
  }),
  json('skillInputs', '技能输入映射（JSON）', {
    rows: 2,
    placeholder: '{"query":"{{input}}"}',
    showWhen: { key: 'skillMode', values: ['AI'] }
  }),
  area('skillPrompt', '技能提示词覆盖', {
    rows: 2,
    placeholder: '留空使用技能自身提示词',
    showWhen: { key: 'skillMode', values: ['AI'] }
  }),
  sel('modelId', '指定模型', [], { dynamic: 'models', showWhen: { key: 'skillMode', values: ['AI'] } }),
  num('temperature', '温度', { min: 0, max: 2, step: 0.1, showWhen: { key: 'skillMode', values: ['AI'] } }),
  num('maxTokens', '最大 Token', { min: 1, max: 32768, step: 100, showWhen: { key: 'skillMode', values: ['AI'] } }),
  num('maxIterations', '最大迭代轮次', { min: 1, max: 10, step: 1 })
];

const USER_INPUT_FIELDS: SchemaField[] = [
  area('fieldsText', '输入字段（每行 名称=默认值）', { rows: 3, placeholder: 'name=\ncount=1' }),
  json('fieldSchema', '字段定义（JSON）', {
    rows: 3,
    placeholder: '[{"name":"name","type":"string","required":true,"description":"姓名"}]',
    help: '支持 string / number / boolean / date / select / textarea'
  })
];

const INTERACTION_FIELDS: SchemaField[] = [
  sel(
    'interactionType',
    '交互类型',
    pairOpts(
      ['展示输出', 'PRESENT_OUTPUT'],
      ['收集输入', 'COLLECT_INPUT'],
      ['用户选择', 'USER_CHOICE'],
      ['确认动作', 'CONFIRM_ACTION'],
      ['审阅编辑', 'REVIEW_EDIT']
    )
  ),
  text('interactionTitle', '交互标题'),
  area('interactionMessage', '交互说明', { rows: 2 }),
  area('template', '展示内容模板', { rows: 3, placeholder: '{{last}}' }),
  sel(
    'interactionComponent',
    '展示组件',
    pairOpts(
      ['卡片', 'CARD'],
      ['表单', 'FORM'],
      ['详情', 'DETAIL'],
      ['表格', 'TABLE'],
      ['列表卡片', 'LIST_CARD'],
      ['Markdown', 'MARKDOWN'],
      ['单选', 'CHOICE'],
      ['多选', 'MULTI_SELECT'],
      ['确认框', 'CONFIRM'],
      ['报表', 'REPORT'],
      ['自定义', 'CUSTOM']
    )
  ),
  json('interactionFields', '交互字段（JSON）', {
    rows: 2,
    placeholder: '[{"name":"reason","type":"string","required":true}]'
  }),
  json('interactionOptions', '选项列表（JSON）', { rows: 2, placeholder: '[{"label":"同意","value":"yes"}]' }),
  json('interactionActions', '动作按钮（JSON）', {
    rows: 2,
    placeholder: '[{"key":"confirm","label":"确认","primary":true}]'
  }),
  text('protectedAction', '受保护动作标识', { placeholder: '如 delete_project' }),
  text('dataExpression', '数据表达式', { placeholder: '{{last}}' }),
  sel(
    'presentationMode',
    '展示模式',
    pairOpts(['仅卡片', 'card_only'], ['文本+卡片', 'text_and_card'], ['仅文本', 'text_only'])
  ),
  sw('interactionBlocking', '阻塞等待用户响应'),
  sw('interactionReadonly', '只读展示'),
  json('renderSchema', '自定义渲染协议（JSON）', { rows: 2, placeholder: '{"sections":[]}' }),
  area('fieldsText', '兼容输入字段（每行 名称=默认值）', { rows: 2 }),
  area('optionsText', '兼容选项（每行 标签=值）', { rows: 2 })
];

const PAGE_ACTION_FIELDS: SchemaField[] = [
  text('pageAction', '页面动作标识', { required: true, placeholder: '如 open_form / refresh_table' }),
  text('pageActionTitle', '动作标题'),
  text('pageKey', '页面 Key'),
  text('pageProjectCode', '项目编码'),
  text('pageRoutePattern', '路由匹配表达式', { placeholder: '/project/:id' }),
  sw('pageActionConfirm', '执行前要求确认'),
  json('pageActionArgs', '动作参数（JSON）', { rows: 2, placeholder: '{"formId":"{{formId}}"}' }),
  json('pageActionMetadata', '扩展元数据（JSON）', { rows: 2 }),
  area('pageActionPayload', '兼容负载（模板）', { rows: 2, placeholder: '{{last}}' })
];

const SUB_WORKFLOW_FIELDS: SchemaField[] = [
  sel('subWorkflowId', '子流程', [], { dynamic: 'workflows', required: true }),
  text('subWorkflowVersion', '子流程版本', { placeholder: '留空使用当前发布版本' }),
  text('inputsText', '输入表达式', { placeholder: '{{input}}' }),
  area('subInputsText', '输入映射（每行 key=表达式）', { rows: 2, placeholder: 'query={{input}}' }),
  sw('allowPause', '允许子流程暂停等待')
];

const HTTP_FIELDS: SchemaField[] = [
  sel('httpMethod', '请求方法', opts('GET', 'POST', 'PUT', 'PATCH', 'DELETE')),
  text('httpUrl', '请求地址', { required: true, placeholder: 'https://api.example.com/path' }),
  area('httpQueryParams', '查询参数（每行 key=value）', { rows: 2, placeholder: 'page=1' }),
  area('httpHeaders', '请求头（每行 key=value 或 JSON）', { rows: 2, placeholder: 'Authorization=Bearer <token>' }),
  sel(
    'httpBodyType',
    '请求体类型',
    pairOpts(
      ['无', 'none'],
      ['JSON', 'json'],
      ['纯文本', 'text'],
      ['表单编码', 'form-urlencoded'],
      ['表单数据', 'form-data']
    )
  ),
  area('httpBody', '请求体', {
    rows: 3,
    placeholder: '{"query":"{{input}}"}',
    showWhen: { key: 'httpBodyType', values: ['json', 'text', 'form-urlencoded', 'form-data'] }
  }),
  num('httpTimeoutMs', '请求超时（毫秒）', { min: 100, max: 120000, step: 500 }),
  text('httpCredentialRef', '凭证引用', { placeholder: '可选，平台凭证编码' }),
  sw('httpRetryNonIdempotent', '允许非幂等请求重试')
];

const MCP_FIELDS: SchemaField[] = [
  text('mcpUrl', 'MCP 服务地址', { required: true, placeholder: 'https://mcp.example.com/sse' }),
  text('mcpServerRef', 'MCP 服务引用', { placeholder: '可选，平台已登记服务编码' }),
  text('mcpTool', '工具名称', { required: true }),
  json('mcpArgs', '调用参数（JSON）', { rows: 3, placeholder: '{"query":"{{input}}"}' }),
  area('httpHeaders', '请求头（每行 key=value 或 JSON）', { rows: 2 }),
  text('mcpCredentialRef', '凭证引用'),
  num('mcpTimeoutMs', '调用超时（毫秒）', { min: 100, max: 120000, step: 500 }),
  sw('mcpRetryNonIdempotent', '允许非幂等调用重试')
];

const KNOWLEDGE_WRITE_FIELDS: SchemaField[] = [
  sel('writeKbId', '目标知识库', [], { dynamic: 'kb', required: true }),
  text('writeTitle', '文档标题', { placeholder: '{{input}}' }),
  area('writeContent', '写入内容', { rows: 4, placeholder: '{{last}}', required: true }),
  lines('writeTags', '标签列表', { rows: 2, placeholder: '每行一个标签' }),
  sel('writeMode', '写入方式', pairOpts(['直接发布', 'publish'], ['保存草稿', 'draft']))
];

const INTENT_FIELDS: SchemaField[] = [
  text('sourceExpr', '分类输入表达式', { placeholder: '{{input}}' }),
  sel(
    'intentStrategy',
    '分类策略',
    pairOpts(['混合（模型+关键词）', 'HYBRID'], ['仅模型分类', 'LLM'], ['仅关键词匹配', 'KEYWORD'])
  ),
  num('confidenceThreshold', '置信度阈值', { min: 0, max: 1, step: 0.05 }),
  area('intentPrompt', '分类提示词', { rows: 2, placeholder: '留空使用默认分类提示词' }),
  json('intentClasses', '意图类别定义（JSON）', {
    rows: 3,
    placeholder: '[{"label":"查询订单","description":"用户想查订单","keywords":["订单","物流"]}]',
    help: '未配置时按连线分支标签匹配；配置后使用 label / keywords / description'
  }),
  sel('modelId', '分类模型', [], { dynamic: 'models' }),
  json('modelParams', '模型参数（JSON）', { rows: 2 })
];

const LOOP_FIELDS: SchemaField[] = [
  sel('loopMode', '循环模式', pairOpts(['遍历列表（for-each）', 'FOREACH'], ['条件循环（while）', 'WHILE'])),
  sel('subWorkflowId', '循环体子流程（未配置内联循环体时使用）', [], { dynamic: 'workflows' }),
  text('loopItems', '集合表达式', { placeholder: '{{input}}', showWhen: { key: 'loopMode', values: ['FOREACH'] } }),
  num('loopMax', '最大循环次数', { min: 1, max: 50, step: 1 }),
  num('loopParallelism', '并发数', { min: 1, max: 8, step: 1 }),
  sel(
    'loopErrorMode',
    '单次失败处理',
    pairOpts(['终止循环', 'TERMINATE'], ['跳过继续', 'SKIP'], ['保留错误继续', 'KEEP'])
  ),
  json('breakConditions', '终止条件（JSON）', {
    rows: 2,
    placeholder: '[{"left":"{{last}}","op":"contains","right":"完成"}]'
  }),
  sel('breakLogic', '终止条件逻辑', pairOpts(['全部满足', 'AND'], ['任一满足', 'OR'])),
  json('loopVariables', '循环变量定义（JSON）', { rows: 2, placeholder: '[{"name":"total","initial":0}]' }),
  text('loopItemAlias', '当前项变量名', { placeholder: 'item' }),
  text('loopIndexAlias', '当前索引变量名', { placeholder: 'index' }),
  text('loopOutputAlias', '结果变量名', { placeholder: 'loop_results' }),
  text('loopBodyOutput', '循环体输出变量名', { placeholder: 'lastOutput' }),
  text('loopBodyEntry', '循环体入口节点 ID', { placeholder: '与出口节点一起配置即启用内联循环体' }),
  text('loopBodyExit', '循环体出口节点 ID', { placeholder: '执行到该节点后结束本次迭代' }),
  sel('loopBodyNodeIds', '循环体节点范围', [], {
    dynamic: 'nodes',
    multiple: true,
    help: '循环体内仅允许普通节点，不支持嵌套循环/并行/审批/交互节点'
  })
];

const PARALLEL_FIELDS: SchemaField[] = [
  sel('parallelMode', '并行模式', pairOpts(['静态分支', 'STATIC'], ['动态映射', 'DYNAMIC_MAP'])),
  area('parallelItemsExpr', '动态集合表达式', {
    rows: 2,
    placeholder: '{{input}}',
    showWhen: { key: 'parallelMode', values: ['DYNAMIC_MAP'] }
  }),
  text('parallelItemAlias', '当前项变量名', { placeholder: 'item' }),
  text('parallelIndexAlias', '当前索引变量名', { placeholder: 'index' }),
  num('parallelMaxItems', '最大映射元素数量', { min: 1, max: 100, step: 1 }),
  sel('parallelJoinNodeId', '汇合节点', [], { dynamic: 'nodes' }),
  num('parallelMaxConcurrency', '最大同时执行数', { min: 1, max: 32, step: 1 }),
  sel('parallelFailureMode', '分支失败策略', pairOpts(['快速失败', 'FAIL_FAST'], ['继续其他分支', 'CONTINUE']))
];

const AGGREGATE_FIELDS: SchemaField[] = [
  text('aggregateName', '输出变量名', { required: true, placeholder: 'result' }),
  sel(
    'aggregateMode',
    '聚合方式',
    pairOpts(
      ['对象（object）', 'object'],
      ['数组（array）', 'array'],
      ['文本（text）', 'text'],
      ['首个非空（first_non_empty）', 'first_non_empty'],
      ['列表（list）', 'list'],
      ['拼接（join）', 'join'],
      ['求和（sum）', 'sum'],
      ['首值（first）', 'first'],
      ['末值（last）', 'last']
    )
  ),
  area('aggregateValues', '待聚合表达式（每行一个）', { rows: 3, placeholder: '{{last}}\n{{other}}' }),
  json('aggregateItems', '聚合项定义（JSON）', { rows: 3, placeholder: '[{"name":"a","source":"{{a}}"}]' }),
  area('aggregateTemplate', '文本模板', {
    rows: 2,
    placeholder: '结果：{{last}}',
    showWhen: { key: 'aggregateMode', values: ['text'] }
  }),
  text('aggregateSeparator', '分隔符', { placeholder: ',' })
];

const LIST_FIELDS: SchemaField[] = [
  area('listExpr', '列表表达式', { rows: 2, placeholder: '{{input}}' }),
  json('listOperations', '处理步骤（JSON）', {
    rows: 3,
    placeholder:
      '[{"type":"filter","field":"status","op":"eq","value":"启用"},{"type":"sort","field":"name","order":"asc"},{"type":"limit","count":10}]',
    help: '支持 filter / sort / unique / limit / offset / select / reverse / flatten'
  }),
  text('listFilter', '兼容过滤表达式'),
  text('listSort', '兼容排序字段'),
  num('listLimit', '兼容截取数量', { min: 0, max: 1000, step: 1 }),
  text('listSelect', '兼容保留字段')
];

const CODE_FIELDS: SchemaField[] = [
  sel(
    'codeLang',
    '脚本语言',
    pairOpts(['受限表达式', 'expression'], ['JavaScript', 'javascript'], ['Python', 'python'])
  ),
  area('code', '代码 / 表达式', { rows: 5, placeholder: '{{input}}', required: true }),
  json('codeInputs', '输入变量映射（JSON）', { rows: 2, placeholder: '{"text":"{{input}}"}' }),
  json('codeOutputs', '输出变量定义（JSON）', { rows: 2, placeholder: '{"result":"string"}' }),
  num('codeTimeoutMs', '执行超时（毫秒）', { min: 100, max: 60000, step: 100 }),
  sel('codeExecutionMode', '执行模式', pairOpts(['轻量表达式', 'LIGHT'], ['沙箱', 'SANDBOX'], ['托管执行', 'MANAGED'])),
  sel('executorProvider', '执行器', pairOpts(['默认', 'CODEX'], ['OpenCode', 'OPENCODE'])),
  area('objective', '任务目标', { rows: 2, placeholder: '描述代码要完成的目标' }),
  sw('pluginProcess', '使用插件进程')
];

const FILE_INPUT_FIELDS: SchemaField[] = [
  area('fileInputExpr', '文件内容表达式', { rows: 3, placeholder: '{{input}}', required: true }),
  text('fileInputFileName', '文件名', { placeholder: '可选' })
];

const FILE_OUTPUT_FIELDS: SchemaField[] = [
  area('fileOutputContent', '文件内容表达式', { rows: 3, placeholder: '{{last}}', required: true }),
  text('fileOutputName', '文件名', { placeholder: 'result.txt' }),
  sel('fileOutputFormat', '输出格式', opts('txt', 'json', 'csv', 'md', 'xlsx', 'docx'))
];

const DOCUMENT_EXTRACT_FIELDS: SchemaField[] = [
  area('sourceExpr', '文档内容表达式', { rows: 3, placeholder: '{{last}}', required: true }),
  sel('extractFormat', '文档格式', pairOpts(['纯文本', 'text'], ['Markdown', 'markdown'], ['JSON', 'json'])),
  sel('extractMode', '抽取模式', pairOpts(['自动', 'auto'], ['JSON', 'json'], ['键值对', 'kv'], ['正则', 'regex'])),
  area('fieldsText', '抽取字段（每行 字段=正则/路径）', { rows: 2, placeholder: 'invoice_no=发票号[:：](\\S+)' }),
  json('extractFields', '字段定义（JSON）', {
    rows: 2,
    placeholder: '[{"name":"invoice_no","source":"invoice_no","required":true}]'
  }),
  num('extractMaxChars', '最大处理字符数', { min: 100, max: 200000, step: 100 })
];

const PARAM_EXTRACT_FIELDS: SchemaField[] = [
  sel('paramMode', '参数提取模式', pairOpts(['表达式规则', 'expression'], ['大模型抽取', 'llm'])),
  area('sourceExpr', '输入表达式', { rows: 3, placeholder: '{{input}}', required: true }),
  area('fieldsText', '参数字段（每行 字段=正则/路径）', { rows: 2, placeholder: 'order_no=订单号[:：](\\S+)' }),
  json('extractFields', '参数定义（JSON）', {
    rows: 2,
    placeholder: '[{"name":"order_no","type":"string","required":true,"description":"订单号"}]'
  }),
  sel('modelId', '抽取模型', [], { dynamic: 'models', showWhen: { key: 'paramMode', values: ['llm'] } }),
  area('paramSystemPrompt', '系统提示词', {
    rows: 2,
    placeholder: '你是参数抽取器，只输出 JSON',
    showWhen: { key: 'paramMode', values: ['llm'] }
  }),
  area('paramUserPrompt', '用户提示词', {
    rows: 3,
    placeholder: '{{input}}',
    showWhen: { key: 'paramMode', values: ['llm'] }
  }),
  json('modelParams', '模型参数（JSON）', { rows: 2, showWhen: { key: 'paramMode', values: ['llm'] } }),
  num('temperature', '温度', { min: 0, max: 2, step: 0.1, showWhen: { key: 'paramMode', values: ['llm'] } }),
  num('maxTokens', '最大 Token', { min: 1, max: 32768, step: 100, showWhen: { key: 'paramMode', values: ['llm'] } })
];

const TYPE_FIELDS: Record<string, SchemaField[]> = {
  START: [],
  END: [area('template', '最终输出模板', { rows: 2, placeholder: '留空使用上一步结果' })],
  LLM: LLM_FIELDS,
  TOOL: [
    sel('code', '选择工具', [], { dynamic: 'tools', required: true }),
    json('args', '调用参数（JSON）', { rows: 3, placeholder: '{"keyword":"{{input}}"}' }),
    num('maxRequestTimeMs', '调用超时（毫秒）', { min: 100, max: 300000, step: 500 }),
    text('credentialRef', '凭证引用'),
    area('mappingNote', '参数映射说明', { rows: 2 })
  ],
  KNOWLEDGE: KNOWLEDGE_FIELDS,
  CONDITION: [
    sel('conditionLogic', '条件组合逻辑', pairOpts(['全部满足（AND）', 'AND'], ['任一满足（OR）', 'OR'])),
    text('defaultRoute', '默认分支路由标识', {
      placeholder: 'else',
      help: '所有条件组均未命中时走该路由；对应连线条件或目标节点 ID'
    }),
    json('conditionGroups', '条件组定义（JSON）', {
      rows: 3,
      placeholder: '[{"id":"vip","logic":"AND","conditions":[{"left":"{{last}}","op":"contains","right":"通过"}]}]',
      help: '每个条件组 id 对应一条出边的条件标签，按顺序匹配首个命中的分支'
    })
  ],
  ASSIGN: ASSIGN_FIELDS,
  APPROVAL: APPROVAL_FIELDS,
  ANSWER: [
    area('template', '回复模板', { rows: 4, placeholder: '{{last}}', required: true }),
    sw('directAnswer', '直接作为最终回复'),
    sw('continueAfterAnswer', '回复后继续执行后续节点')
  ],
  SKILL: SKILL_FIELDS,
  USER_INPUT: USER_INPUT_FIELDS,
  INTERACTION: INTERACTION_FIELDS,
  PAGE_ACTION: PAGE_ACTION_FIELDS,
  SUB_WORKFLOW: SUB_WORKFLOW_FIELDS,
  HTTP_REQUEST: HTTP_FIELDS,
  MCP_CALL: MCP_FIELDS,
  KNOWLEDGE_WRITE: KNOWLEDGE_WRITE_FIELDS,
  INTENT: INTENT_FIELDS,
  LOOP: LOOP_FIELDS,
  PARALLEL: PARALLEL_FIELDS,
  VARIABLE_AGGREGATE: AGGREGATE_FIELDS,
  LIST_PROCESS: LIST_FIELDS,
  CODE: CODE_FIELDS,
  FILE_INPUT: FILE_INPUT_FIELDS,
  FILE_OUTPUT: FILE_OUTPUT_FIELDS,
  DOCUMENT_EXTRACT: DOCUMENT_EXTRACT_FIELDS,
  PARAM_EXTRACT: PARAM_EXTRACT_FIELDS,
  TEMPLATE_TRANSFORM: [area('template', '转换模板', { rows: 5, placeholder: '{{input}}', required: true })]
};

export function fieldsForType(type: string): SchemaField[] {
  const own = TYPE_FIELDS[type] || [];
  if (type === 'START') return [...COMMON_FIELDS];
  return [...own, ...COMMON_FIELDS];
}

export function isCommonField(field: SchemaField): boolean {
  return COMMON_FIELDS.some(item => item.key === field.key);
}

export function isFieldVisible(field: SchemaField, config: EditorNodeConfig): boolean {
  // SchemaConfigKey 含 (string & {}) 宽松键，EditorNodeConfig 无索引签名；
  // 运行时 config 即键值对象，局部按 Record 读取，保持判定逻辑不变。
  const configMap = config as unknown as Record<string, unknown>;
  if (field.showWhen) {
    const value = configMap[field.showWhen.key];
    if (!field.showWhen.values.includes(value as string | number | boolean)) return false;
  }
  if (field.showWhenEmpty) {
    const value = configMap[field.showWhenEmpty.key];
    const isEmpty = value === '' || value === null || value === undefined;
    if (isEmpty !== field.showWhenEmpty.empty) return false;
  }
  return true;
}

export function optionListForField(
  field: SchemaField,
  dynamic: Record<DynamicOptions, SchemaOption[]>
): SchemaOption[] {
  if (!field.dynamic) return field.options || [];
  return dynamic[field.dynamic] || [];
}

