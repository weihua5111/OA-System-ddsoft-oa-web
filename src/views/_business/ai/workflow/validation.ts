/**
 * 工作流本地校验：保存/发布前的配置完整性与连通性检查。20261223-chenweihua
 */
import type { EditorNode } from './types';
import { isBranchType, nodeTargets } from './types';

export type IssueLevel = 'error' | 'warning';

export interface WorkflowIssue {
  id: string;
  level: IssueLevel;
  nodeId?: string;
  message: string;
}

export interface WorkflowVariable {
  token: string;
  label: string;
  source: string;
}

type AddIssue = (level: IssueLevel, message: string, nodeId?: string) => void;

function hasOutgoing(node: EditorNode): boolean {
  if (node.type === 'END') return true;
  return nodeTargets(node).length > 0;
}

function checkBasicConfig(node: EditorNode, add: AddIssue): void {
  const name = node.name || node.type;
  if (!name.trim()) add('error', '节点名称不能为空', node.id);
  checkBasicAi(node, add);
  checkBasicIntegration(node, add);
  checkBasicData(node, add);
}

function checkLlmConfig(node: EditorNode, add: AddIssue): void {
  const name = node.name || node.type;
  const cfg = node.config;
  if (cfg.promptMode === 'messages') {
    if (!Array.isArray(cfg.messages) || cfg.messages.length === 0) {
      add('error', `大模型节点「${name}」消息列表不能为空`, node.id);
    }
  } else if (!cfg.prompt.trim() && !cfg.systemPrompt.trim() && !cfg.userPrompt.trim()) {
    add('error', `大模型节点「${name}」未填写提示词`, node.id);
  }
  if (cfg.structuredOutput && (!Array.isArray(cfg.outputSchema) || cfg.outputSchema.length === 0)) {
    add('warning', `大模型节点「${name}」开启结构化输出但未定义输出字段`, node.id);
  }
}

function checkBasicAi(node: EditorNode, add: AddIssue): void {
  const name = node.name || node.type;
  const cfg = node.config;
  if (node.type === 'LLM') checkLlmConfig(node, add);
  if (node.type === 'SKILL' && !cfg.skillId) add('error', `Skill 节点「${name}」未选择技能`, node.id);
  if (node.type === 'TOOL' && !cfg.code.trim()) add('error', `能力节点「${name}」未选择工具`, node.id);
  if (node.type === 'KNOWLEDGE' && cfg.kbIds.length === 0) add('warning', `知识节点「${name}」未选择知识库`, node.id);
  if (node.type === 'KNOWLEDGE_WRITE' && !cfg.writeKbId) add('error', `知识写入节点「${name}」未选择知识库`, node.id);
  if (node.type === 'ASSIGN' && !cfg.assignName.trim() && cfg.assignOperations.length === 0) {
    add('error', `变量赋值节点「${name}」未填写变量名`, node.id);
  }
  if (node.type === 'APPROVAL' && !cfg.approvalTitle.trim()) {
    add('error', `人工确认节点「${name}」未填写审批标题`, node.id);
  }
  if (node.type === 'ANSWER' && !cfg.template.trim()) add('warning', `回复节点「${name}」模板为空`, node.id);
}

function checkBasicIntegration(node: EditorNode, add: AddIssue): void {
  const name = node.name || node.type;
  const cfg = node.config;
  if (node.type === 'HTTP_REQUEST' && !cfg.httpUrl.trim()) add('error', `接口请求节点「${name}」未填写地址`, node.id);
  if (node.type === 'MCP_CALL' && (!cfg.mcpUrl.trim() || !cfg.mcpTool.trim())) {
    add('error', `MCP 调用节点「${name}」需要填写服务地址和工具名`, node.id);
  }
  if (node.type === 'SUB_WORKFLOW' && !cfg.subWorkflowId) add('error', `子流程节点「${name}」未选择工作流`, node.id);
  if (node.type === 'PAGE_ACTION' && !cfg.pageAction.trim())
    add('error', `页面动作节点「${name}」未填写动作名称`, node.id);
}

function checkBasicData(node: EditorNode, add: AddIssue): void {
  const name = node.name || node.type;
  const cfg = node.config;
  if (node.type === 'CODE' && !cfg.code.trim()) add('error', `代码节点「${name}」未填写表达式`, node.id);
  if (node.type === 'CODE' && cfg.codeLang !== 'expression') {
    add('warning', `代码节点「${name}」当前运行环境仅支持受限表达式，JavaScript/Python 将按表达式执行`, node.id);
  }
  if (node.type === 'LOOP') {
    if (cfg.loopMode === 'FOREACH' && !cfg.loopItems.trim()) {
      add('error', `循环节点「${name}」未填写集合表达式`, node.id);
    }
    if (!cfg.subWorkflowId && (!cfg.loopBodyEntry.trim() || !cfg.loopBodyExit.trim())) {
      add('error', `循环节点「${name}」需要选择循环体子流程，或同时配置内联循环体入口/出口节点`, node.id);
    }
  }
  if (node.type === 'LIST_PROCESS' && !cfg.listExpr.trim()) {
    add('error', `列表处理节点「${name}」未填写列表表达式`, node.id);
  }
  if (node.type === 'VARIABLE_AGGREGATE' && !cfg.aggregateName.trim()) {
    add('error', `变量聚合节点「${name}」未填写输出变量名`, node.id);
  }
  if (node.type === 'TEMPLATE_TRANSFORM' && !cfg.template.trim()) {
    add('warning', `模板转换节点「${name}」模板为空`, node.id);
  }
}

function checkConditionConfig(node: EditorNode, add: AddIssue): void {
  if (!isBranchType(node.type)) return;
  const isIntent = node.type === 'INTENT';
  const name = node.name || node.type;
  const kind = isIntent ? '意图节点' : '条件节点';
  const branches = node.config.branches.filter(b => b.target);
  if (!branches.length) {
    add('error', `${kind}「${name}」至少需要连接一个分支目标`, node.id);
    return;
  }
  if (branches.length > 30) add('error', `${kind}「${name}」分支不能超过 30 条`, node.id);
  const defaults = branches.filter(b => b.isDefault);
  const hasDefaultRoute =
    Boolean((node.config.defaultRoute || '').trim()) || branches.some(b => b.condition.trim().toLowerCase() === 'else');
  if (defaults.length === 0 && !hasDefaultRoute) add('error', `${kind}「${name}」需要设置一个默认分支`, node.id);
  if (defaults.length > 1) add('error', `${kind}「${name}」只能设置一个默认分支`, node.id);
  branches.forEach((branch, index) => {
    if (!branch.isDefault && !branch.condition.trim()) {
      add('error', `${kind}「${name}」第 ${index + 1} 条分支缺少${isIntent ? '意图标签' : '判断表达式'}`, node.id);
    }
  });
}

function checkFlowConfig(node: EditorNode, add: AddIssue): void {
  if (isBranchType(node.type)) return;
  const name = node.name || node.type;
  if (node.type === 'START' && !hasOutgoing(node)) {
    add('warning', '开始节点尚未连接下一节点', node.id);
    return;
  }
  if (node.type === 'END') return;
  if (node.config.nexts.length > 8) add('error', `节点「${name}」出边不能超过 8 条`, node.id);
  if (node.type !== 'ANSWER' && !hasOutgoing(node)) {
    add('warning', `节点「${name}」没有后续节点，流程会在此停止`, node.id);
  }
  if (node.config.nexts.length > 1 && node.type === 'APPROVAL') {
    add('error', `人工确认节点「${name}」暂不支持多路分支`, node.id);
  }
}

function checkNodeLinks(node: EditorNode, byId: Map<string, EditorNode>, add: AddIssue): void {
  const name = node.name || node.type;
  if (isBranchType(node.type)) {
    node.config.branches.forEach(branch => {
      if (branch.target && !byId.has(branch.target)) {
        add(
          'error',
          `${node.type === 'INTENT' ? '意图' : '条件'}节点「${name}」的分支指向不存在的节点：${branch.target}`,
          node.id
        );
      }
    });
    return;
  }
  if (node.type === 'END') return;
  node.config.nexts.forEach(target => {
    if (target && !byId.has(target)) add('error', `节点「${name}」的下一节点不存在：${target}`, node.id);
  });
}

function collectReachable(start: EditorNode, byId: Map<string, EditorNode>): Set<string> {
  const reached = new Set<string>();
  const queue: string[] = [start.id];
  while (queue.length) {
    const id = queue.shift();
    if (id && !reached.has(id) && byId.has(id)) {
      reached.add(id);
      const node = byId.get(id);
      if (node) {
        nodeTargets(node).forEach(nextId => {
          if (nextId && !reached.has(nextId)) queue.push(nextId);
        });
      }
    }
  }
  return reached;
}

export function validateWorkflowNodes(nodes: EditorNode[]): WorkflowIssue[] {
  const issues: WorkflowIssue[] = [];
  const add: AddIssue = (level, message, nodeId) => {
    issues.push({ id: `${level}-${issues.length + 1}`, level, message, nodeId });
  };
  if (!nodes.length) {
    add('error', '工作流至少需要一个开始节点');
    return issues;
  }
  const byId = new Map(nodes.map(n => [n.id, n]));
  const starts = nodes.filter(n => n.type === 'START');
  if (starts.length === 0) add('error', '缺少开始节点');
  if (starts.length > 1) starts.slice(1).forEach(n => add('warning', `存在多个开始节点「${n.name}」`, n.id));
  for (const node of nodes) {
    checkBasicConfig(node, add);
    checkConditionConfig(node, add);
    checkFlowConfig(node, add);
    checkNodeLinks(node, byId, add);
  }
  const start = starts[0];
  if (start) {
    const reached = collectReachable(start, byId);
    nodes.forEach(node => {
      if (!reached.has(node.id)) add('warning', `节点「${node.name}」未连接到开始节点`, node.id);
    });
  }
  const terminal = nodes.filter(n => n.type === 'ANSWER' || n.type === 'END');
  if (terminal.length === 0) add('warning', '工作流没有回复或结束节点');
  return issues;
}

export function listVariables(nodes: EditorNode[]): WorkflowVariable[] {
  const list: WorkflowVariable[] = [
    { token: '{{input}}', label: '用户输入', source: '流程入口' },
    { token: '{{last}}', label: '上一节点输出', source: '运行时自动更新' }
  ];
  const seen = new Set(list.map(v => v.token));
  const push = (token: string, label: string, source: string): void => {
    if (seen.has(token)) return;
    seen.add(token);
    list.push({ token, label, source });
  };
  for (const node of nodes) {
    if (node.type === 'ASSIGN' && node.config.assignName.trim()) {
      push(`{{${node.config.assignName.trim()}}}`, node.config.assignName.trim(), `变量赋值 · ${node.name}`);
    }
    if (node.type === 'VARIABLE_AGGREGATE' && node.config.aggregateName.trim()) {
      push(`{{${node.config.aggregateName.trim()}}}`, node.config.aggregateName.trim(), `变量聚合 · ${node.name}`);
    }
    const alias = node.config.outputAlias.trim() || node.config.outputName.trim();
    if (alias) push(`{{${alias}}}`, alias, `节点输出变量 · ${node.name}`);
    push(`{{${node.id}}}`, node.name, `节点输出 · ${node.type}`);
  }
  return list;
}
