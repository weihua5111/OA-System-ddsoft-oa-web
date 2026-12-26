/**
 * 工作流 Studio 节点注册表与新建模板目录。20261223-chenweihua：
 * 统一维护节点类型、分组、图标、说明与语气色，供节点面板、卡片和配置面板共用。
 */
import type { Component } from 'vue';
import {
  ArrowUndoOutline,
  BookOutline,
  ChatbubbleEllipsesOutline,
  CheckmarkDoneOutline,
  CloudUploadOutline,
  CodeSlashOutline,
  ConstructOutline,
  CreateOutline,
  DocumentOutline,
  DocumentTextOutline,
  FlashOutline,
  GitBranchOutline,
  GitNetworkOutline,
  HandLeftOutline,
  HeadsetOutline,
  LayersOutline,
  LinkOutline,
  ListOutline,
  PlayCircleOutline,
  RepeatOutline,
  RibbonOutline,
  ShieldCheckmarkOutline,
  ShuffleOutline,
  SparklesOutline,
  TerminalOutline
} from '@vicons/ionicons5';
import type { AiWorkflowGraph } from '@/types/api/ai';
import { blankWorkflowGraph, workflowTemplate } from './types';

export type NodeTone = 'success' | 'primary' | 'info' | 'warning' | 'error' | 'neutral';
export type NodeCategoryKey = 'ai' | 'interaction' | 'integration' | 'knowledge' | 'control' | 'data';

export interface NodeTypeMeta {
  type: string;
  label: string;
  shortLabel: string;
  category: NodeCategoryKey;
  tone: NodeTone;
  icon: Component;
  hint: string;
  creatable: boolean;
  hasTarget: boolean;
  hasSource: boolean;
}

export interface NodeCategoryMeta {
  key: NodeCategoryKey;
  title: string;
}

export const NODE_CATEGORIES: NodeCategoryMeta[] = [
  { key: 'ai', title: '智能与推理' },
  { key: 'interaction', title: '人机交互' },
  { key: 'integration', title: '业务与集成' },
  { key: 'knowledge', title: '知识与检索' },
  { key: 'control', title: '流程控制' },
  { key: 'data', title: '数据与变量' }
];

export const NODE_TYPE_META: Record<string, NodeTypeMeta> = {
  START: {
    type: 'START',
    label: '开始',
    shortLabel: '入口',
    category: 'control',
    tone: 'success',
    icon: PlayCircleOutline,
    hint: '流程入口，接收用户输入并作为 {{input}} 传入后续节点。',
    creatable: false,
    hasTarget: false,
    hasSource: true
  },
  END: {
    type: 'END',
    label: '结束',
    shortLabel: '出口',
    category: 'control',
    tone: 'neutral',
    icon: CheckmarkDoneOutline,
    hint: '流程到达后直接结束，并以当前累积输出作为结果。',
    creatable: false,
    hasTarget: true,
    hasSource: false
  },
  LLM: {
    type: 'LLM',
    label: '大模型节点',
    shortLabel: '推理',
    category: 'ai',
    tone: 'primary',
    icon: SparklesOutline,
    hint: '调用对话模型完成推理、总结、规划或生成文本。',
    creatable: true,
    hasTarget: true,
    hasSource: true
  },
  TOOL: {
    type: 'TOOL',
    label: '能力节点',
    shortLabel: '能力',
    category: 'integration',
    tone: 'info',
    icon: ConstructOutline,
    hint: '调用平台已注册工具或 OA 业务能力，支持入参模板映射。',
    creatable: true,
    hasTarget: true,
    hasSource: true
  },
  KNOWLEDGE: {
    type: 'KNOWLEDGE',
    label: '知识节点',
    shortLabel: '知识',
    category: 'knowledge',
    tone: 'success',
    icon: BookOutline,
    hint: '从关联知识库检索相关资料，拼接后写入节点输出。',
    creatable: true,
    hasTarget: true,
    hasSource: true
  },
  CONDITION: {
    type: 'CONDITION',
    label: '条件分支',
    shortLabel: '条件',
    category: 'control',
    tone: 'warning',
    icon: GitBranchOutline,
    hint: '根据表达式结果选择 true / false 两条出边之一。',
    creatable: true,
    hasTarget: true,
    hasSource: true
  },
  ASSIGN: {
    type: 'ASSIGN',
    label: '变量赋值',
    shortLabel: '变量',
    category: 'data',
    tone: 'info',
    icon: CreateOutline,
    hint: '把输入、上游输出或常量写入流程变量，后续节点可引用。',
    creatable: true,
    hasTarget: true,
    hasSource: true
  },
  APPROVAL: {
    type: 'APPROVAL',
    label: '人工确认',
    shortLabel: '审批',
    category: 'interaction',
    tone: 'warning',
    icon: ShieldCheckmarkOutline,
    hint: '流程暂停并生成审批单，人工通过后继续执行。',
    creatable: true,
    hasTarget: true,
    hasSource: true
  },
  ANSWER: {
    type: 'ANSWER',
    label: '回复节点',
    shortLabel: '输出',
    category: 'interaction',
    tone: 'success',
    icon: ChatbubbleEllipsesOutline,
    hint: '组装最终回复并写入流程答案，可继续连接后续节点。',
    creatable: true,
    hasTarget: true,
    hasSource: true
  },
  SKILL: {
    type: 'SKILL',
    label: 'Skill 节点',
    shortLabel: '技能',
    category: 'ai',
    tone: 'primary',
    icon: FlashOutline,
    hint: '加载平台技能内容作为系统指令，调用大模型完成专项任务。',
    creatable: true,
    hasTarget: true,
    hasSource: true
  },
  USER_INPUT: {
    type: 'USER_INPUT',
    label: '用户输入',
    shortLabel: '输入',
    category: 'interaction',
    tone: 'info',
    icon: HandLeftOutline,
    hint: '收集本次输入参数或按字段默认值补全变量，供后续节点引用。',
    creatable: true,
    hasTarget: true,
    hasSource: true
  },
  INTERACTION: {
    type: 'INTERACTION',
    label: '交互节点',
    shortLabel: '交互',
    category: 'interaction',
    tone: 'info',
    icon: HeadsetOutline,
    hint: '呈现提示、收集信息、确认或单选，输出结构化交互结果。',
    creatable: true,
    hasTarget: true,
    hasSource: true
  },
  PAGE_ACTION: {
    type: 'PAGE_ACTION',
    label: '页面动作',
    shortLabel: '页面',
    category: 'integration',
    tone: 'info',
    icon: LinkOutline,
    hint: '输出页面动作指令与载荷，供宿主页面或调用方执行。',
    creatable: true,
    hasTarget: true,
    hasSource: true
  },
  SUB_WORKFLOW: {
    type: 'SUB_WORKFLOW',
    label: '子流程',
    shortLabel: '子流程',
    category: 'integration',
    tone: 'info',
    icon: GitNetworkOutline,
    hint: '调用另一个工作流作为子流程，并接收其最终输出。',
    creatable: true,
    hasTarget: true,
    hasSource: true
  },
  HTTP_REQUEST: {
    type: 'HTTP_REQUEST',
    label: '接口请求',
    shortLabel: 'HTTP',
    category: 'integration',
    tone: 'info',
    icon: LinkOutline,
    hint: '发送公网 HTTP/HTTPS 请求并解析返回结果（拒绝内网地址）。',
    creatable: true,
    hasTarget: true,
    hasSource: true
  },
  MCP_CALL: {
    type: 'MCP_CALL',
    label: 'MCP 调用',
    shortLabel: 'MCP',
    category: 'integration',
    tone: 'info',
    icon: CloudUploadOutline,
    hint: '通过 JSON-RPC 调用远程 MCP 服务的工具并读取文本结果。',
    creatable: true,
    hasTarget: true,
    hasSource: true
  },
  KNOWLEDGE_WRITE: {
    type: 'KNOWLEDGE_WRITE',
    label: '知识写入',
    shortLabel: '写入',
    category: 'knowledge',
    tone: 'success',
    icon: DocumentOutline,
    hint: '把节点内容分块写入指定知识库并生成可检索文档。',
    creatable: true,
    hasTarget: true,
    hasSource: true
  },
  INTENT: {
    type: 'INTENT',
    label: '意图分类',
    shortLabel: '意图',
    category: 'control',
    tone: 'warning',
    icon: RibbonOutline,
    hint: '用模型或关键词识别意图，路由到对应标签分支或默认分支。',
    creatable: true,
    hasTarget: true,
    hasSource: true
  },
  LOOP: {
    type: 'LOOP',
    label: '循环控制',
    shortLabel: '循环',
    category: 'control',
    tone: 'warning',
    icon: RepeatOutline,
    hint: '按列表逐项迭代执行子流程，或直接输出归一化后的列表。',
    creatable: true,
    hasTarget: true,
    hasSource: true
  },
  PARALLEL: {
    type: 'PARALLEL',
    label: '并行分支',
    shortLabel: '并行',
    category: 'control',
    tone: 'warning',
    icon: ShuffleOutline,
    hint: '同时执行多条出边分支，并在下游公共汇合点合并结果与变量。',
    creatable: true,
    hasTarget: true,
    hasSource: true
  },
  VARIABLE_AGGREGATE: {
    type: 'VARIABLE_AGGREGATE',
    label: '变量聚合',
    shortLabel: '聚合',
    category: 'data',
    tone: 'info',
    icon: LayersOutline,
    hint: '把多个变量按列表、拼接、求和、首值或末值聚合为一个变量。',
    creatable: true,
    hasTarget: true,
    hasSource: true
  },
  LIST_PROCESS: {
    type: 'LIST_PROCESS',
    label: '列表处理',
    shortLabel: '列表',
    category: 'data',
    tone: 'info',
    icon: ListOutline,
    hint: '对列表执行过滤、排序、截断与字段选取。',
    creatable: true,
    hasTarget: true,
    hasSource: true
  },
  CODE: {
    type: 'CODE',
    label: '代码',
    shortLabel: '代码',
    category: 'data',
    tone: 'primary',
    icon: CodeSlashOutline,
    hint: '在受控表达式环境处理数据，支持变量、模板、字符串拼接与四则运算。',
    creatable: true,
    hasTarget: true,
    hasSource: true
  },
  FILE_INPUT: {
    type: 'FILE_INPUT',
    label: '文件输入',
    shortLabel: '文件入',
    category: 'data',
    tone: 'info',
    icon: CloudUploadOutline,
    hint: '读取输入中的文本或 Data URL 文件内容，输出文本供后续节点使用。',
    creatable: true,
    hasTarget: true,
    hasSource: true
  },
  FILE_OUTPUT: {
    type: 'FILE_OUTPUT',
    label: '文件输出',
    shortLabel: '文件出',
    category: 'data',
    tone: 'info',
    icon: DocumentTextOutline,
    hint: '把内容转换成 txt/json/csv/md 文件对象（含 Data URL）输出。',
    creatable: true,
    hasTarget: true,
    hasSource: true
  },
  DOCUMENT_EXTRACT: {
    type: 'DOCUMENT_EXTRACT',
    label: '文档抽取',
    shortLabel: '抽取',
    category: 'data',
    tone: 'info',
    icon: DocumentTextOutline,
    hint: '从文档文本中按 JSON、键值或正则抽取结构化字段。',
    creatable: true,
    hasTarget: true,
    hasSource: true
  },
  PARAM_EXTRACT: {
    type: 'PARAM_EXTRACT',
    label: '参数提取',
    shortLabel: '参数',
    category: 'data',
    tone: 'info',
    icon: TerminalOutline,
    hint: '从自然语言文本中抽取参数键值并输出 JSON。',
    creatable: true,
    hasTarget: true,
    hasSource: true
  },
  TEMPLATE_TRANSFORM: {
    type: 'TEMPLATE_TRANSFORM',
    label: '模板转换',
    shortLabel: '模板',
    category: 'data',
    tone: 'info',
    icon: ArrowUndoOutline,
    hint: '使用 {{变量}} 模板把上游数据格式化为目标文本。',
    creatable: true,
    hasTarget: true,
    hasSource: true
  }
};

const FALLBACK_META: NodeTypeMeta = {
  type: 'UNKNOWN',
  label: '节点',
  shortLabel: '节点',
  category: 'data',
  tone: 'neutral',
  icon: CreateOutline,
  hint: '自定义节点',
  creatable: false,
  hasTarget: true,
  hasSource: true
};

export function nodeMeta(type?: string | null): NodeTypeMeta {
  return NODE_TYPE_META[String(type || '').toUpperCase()] || FALLBACK_META;
}

export function creatableNodeTypes(): NodeTypeMeta[] {
  return Object.values(NODE_TYPE_META).filter(item => item.creatable);
}

export interface WorkflowTemplateMeta {
  key: 'blank' | 'kb' | 'branch' | 'approval';
  title: string;
  description: string;
  tags: string[];
  tone: NodeTone;
}

export const WORKFLOW_TEMPLATES: WorkflowTemplateMeta[] = [
  {
    key: 'blank',
    title: '空白画布',
    description: '从开始和回复两个基础节点起步，自由拖拽搭建。',
    tags: ['基础'],
    tone: 'primary'
  },
  {
    key: 'kb',
    title: '知识库问答',
    description: '先检索知识库，再由大模型依据资料回答并附来源。',
    tags: ['知识库', '检索'],
    tone: 'success'
  },
  {
    key: 'branch',
    title: '条件分流',
    description: '按关键词判断走加急处理或常规回复两条分支。',
    tags: ['条件分支', '路由'],
    tone: 'warning'
  },
  {
    key: 'approval',
    title: '人工确认',
    description: '生成方案后暂停等待人工确认，再输出最终回复。',
    tags: ['写操作', '人工确认'],
    tone: 'info'
  }
];

export function buildWorkflowByTemplate(key: WorkflowTemplateMeta['key']): {
  name: string;
  description: string;
  graph: AiWorkflowGraph;
} {
  if (key === 'blank') {
    return {
      name: '未命名工作流',
      description: '',
      graph: blankWorkflowGraph()
    };
  }
  const tpl = workflowTemplate(key);
  return { name: tpl.name, description: tpl.description, graph: tpl.graph };
}
