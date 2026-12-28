/**
 * 20261225-chenweihua：W11 配置中心 · 流程 / 表单 / 文书模板 / 编码规则与字典演示内存库。
 * 演示态启停、回调测试、字段编排、模板发布、规则与字典项增删改实时改写本内存库，resetCfgDesignDemo() 复位。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type { PageData } from '../../types';

// ---------------- 类型定义 ----------------

export type FlowDomain = 'RISK' | 'CONTROL' | 'PROJECT' | 'REPORT' | 'COMPLIANCE' | 'SYSTEM';

export interface FlowBinding {
  id: string;
  name: string;
  workflowKey: string;
  bizObject: string;
  domain: FlowDomain;
  callbackStatus: 'SUCCESS' | 'FAILED' | 'PENDING';
  enabled: boolean;
  lastCallbackAt: string;
  ownerName: string;
}

export type FieldType = 'TEXT' | 'NUMBER' | 'DATE' | 'SELECT' | 'TEXTAREA' | 'ATTACH' | 'USER';

export interface DesignerField {
  id: string;
  type: FieldType;
  label: string;
  required: boolean;
  width: number;
  options: string[];
  placeholder: string;
}

export interface FormDesign {
  id: string;
  name: string;
  bizObject: string;
  fields: DesignerField[];
  updatedAt: string;
}

export type TemplateType = 'REPORT' | 'OPINION' | 'NOTICE' | 'LETTER' | 'CHECKLIST';

export interface DocTemplate {
  id: string;
  code: string;
  name: string;
  type: TemplateType;
  version: string;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  body: string;
  variables: string[];
  updatedAt: string;
  ownerName: string;
}

export interface CodeRule {
  id: string;
  code: string;
  name: string;
  prefix: string;
  datePattern: 'YYYY' | 'YYYYMM' | 'YYYYMMDD' | 'NONE';
  seqLength: number;
  separator: string;
  enabled: boolean;
  sample: string;
}

export interface DictItem {
  id: string;
  label: string;
  value: string;
  sort: number;
  status: 'ENABLE' | 'DISABLE';
}

export interface DictType {
  id: string;
  code: string;
  name: string;
  remark: string;
  items: DictItem[];
}

// ---------------- 内存状态 ----------------

export const cfgDesignState = reactive({
  flows: [] as FlowBinding[],
  forms: [] as FormDesign[],
  templates: [] as DocTemplate[],
  rules: [] as CodeRule[],
  dictTypes: [] as DictType[]
});

let seq = 5000;
function nextId(prefix: string): string {
  seq += 1;
  return `${prefix}-d${seq}`;
}

// ---------------- 播种 / 复位 ----------------

export function resetCfgDesignDemo(): void {
  cfgDesignState.flows = [
    {
      id: 'FLOW-001',
      name: '审计项目立项审批流',
      workflowKey: 'AUDIT_PROJECT_START',
      bizObject: '审计项目',
      domain: 'PROJECT',
      callbackStatus: 'SUCCESS',
      enabled: true,
      lastCallbackAt: '2026-12-24 16:40',
      ownerName: '张伟'
    },
    {
      id: 'FLOW-002',
      name: '审计方案复核审批流',
      workflowKey: 'AUDIT_PLAN_REVIEW',
      bizObject: '审计方案',
      domain: 'PROJECT',
      callbackStatus: 'SUCCESS',
      enabled: true,
      lastCallbackAt: '2026-12-24 15:12',
      ownerName: '陈静'
    },
    {
      id: 'FLOW-003',
      name: '现场底稿复核审批流',
      workflowKey: 'WP_REVIEW',
      bizObject: '审计底稿',
      domain: 'PROJECT',
      callbackStatus: 'PENDING',
      enabled: true,
      lastCallbackAt: '2026-12-25 09:05',
      ownerName: '刘志强'
    },
    {
      id: 'FLOW-004',
      name: '审计报告三级复核流',
      workflowKey: 'REPORT_TRIPLE_CHECK',
      bizObject: '审计报告',
      domain: 'REPORT',
      callbackStatus: 'SUCCESS',
      enabled: true,
      lastCallbackAt: '2026-12-23 18:22',
      ownerName: '赵雪梅'
    },
    {
      id: 'FLOW-005',
      name: '报告发布审批流',
      workflowKey: 'REPORT_PUBLISH',
      bizObject: '审计报告',
      domain: 'REPORT',
      callbackStatus: 'SUCCESS',
      enabled: true,
      lastCallbackAt: '2026-12-22 11:36',
      ownerName: '王建国'
    },
    {
      id: 'FLOW-006',
      name: '风险评估审批流',
      workflowKey: 'RISK_ASSESS',
      bizObject: '风险登记',
      domain: 'RISK',
      callbackStatus: 'SUCCESS',
      enabled: true,
      lastCallbackAt: '2026-12-21 14:50',
      ownerName: '郑晓峰'
    },
    {
      id: 'FLOW-007',
      name: '风险整改跟踪审批流',
      workflowKey: 'RISK_REMEDIATION',
      bizObject: '整改措施',
      domain: 'RISK',
      callbackStatus: 'FAILED',
      enabled: true,
      lastCallbackAt: '2026-12-20 10:18',
      ownerName: '马丽'
    },
    {
      id: 'FLOW-008',
      name: '控制设计评审流',
      workflowKey: 'CONTROL_DESIGN',
      bizObject: '内部控制',
      domain: 'CONTROL',
      callbackStatus: 'SUCCESS',
      enabled: true,
      lastCallbackAt: '2026-12-19 17:44',
      ownerName: '林芳'
    },
    {
      id: 'FLOW-009',
      name: '控制测试确认流',
      workflowKey: 'CONTROL_TEST',
      bizObject: '控制测试',
      domain: 'CONTROL',
      callbackStatus: 'PENDING',
      enabled: false,
      lastCallbackAt: '2026-12-15 09:30',
      ownerName: '孙浩然'
    },
    {
      id: 'FLOW-010',
      name: '合规义务确认流',
      workflowKey: 'COMPLIANCE_CONFIRM',
      bizObject: '合规义务',
      domain: 'COMPLIANCE',
      callbackStatus: 'SUCCESS',
      enabled: true,
      lastCallbackAt: '2026-12-18 13:27',
      ownerName: '林芳'
    },
    {
      id: 'FLOW-011',
      name: '法规变更评估流',
      workflowKey: 'LAW_CHANGE_REVIEW',
      bizObject: '法规变更',
      domain: 'COMPLIANCE',
      callbackStatus: 'SUCCESS',
      enabled: true,
      lastCallbackAt: '2026-12-17 16:02',
      ownerName: '郑晓峰'
    },
    {
      id: 'FLOW-012',
      name: 'OA 审批结果回调流',
      workflowKey: 'OA_CALLBACK_SYNC',
      bizObject: 'OA 审批回调',
      domain: 'SYSTEM',
      callbackStatus: 'FAILED',
      enabled: true,
      lastCallbackAt: '2026-12-25 08:55',
      ownerName: '何静'
    },
    {
      id: 'FLOW-013',
      name: '缺陷分级审批流',
      workflowKey: 'ISSUE_GRADING',
      bizObject: '审计缺陷',
      domain: 'REPORT',
      callbackStatus: 'SUCCESS',
      enabled: true,
      lastCallbackAt: '2026-12-16 15:48',
      ownerName: '陈静'
    },
    {
      id: 'FLOW-014',
      name: '外部数据接入审批流',
      workflowKey: 'EXTERNAL_DATA_APPLY',
      bizObject: '外部账号',
      domain: 'SYSTEM',
      callbackStatus: 'PENDING',
      enabled: false,
      lastCallbackAt: '2026-12-10 10:11',
      ownerName: '李慧敏'
    }
  ];

  cfgDesignState.forms = [
    {
      id: 'FORM-001',
      name: '审计项目立项登记表',
      bizObject: '审计项目',
      updatedAt: '2026-12-20 11:24',
      fields: [
        {
          id: 'FLD-1',
          type: 'TEXT',
          label: '项目名称',
          required: true,
          width: 100,
          options: [],
          placeholder: '如：2026 年度财务收支审计'
        },
        {
          id: 'FLD-2',
          type: 'SELECT',
          label: '审计类型',
          required: true,
          width: 50,
          options: ['财务收支审计', '专项审计', '内控评价', '离任审计'],
          placeholder: '请选择'
        },
        {
          id: 'FLD-3',
          type: 'USER',
          label: '项目负责人',
          required: true,
          width: 50,
          options: [],
          placeholder: '选择内部人员'
        },
        {
          id: 'FLD-4',
          type: 'DATE',
          label: '计划开始日期',
          required: true,
          width: 50,
          options: [],
          placeholder: '选择日期'
        },
        {
          id: 'FLD-5',
          type: 'DATE',
          label: '计划完成日期',
          required: false,
          width: 50,
          options: [],
          placeholder: '选择日期'
        },
        {
          id: 'FLD-6',
          type: 'NUMBER',
          label: '预计人天',
          required: false,
          width: 50,
          options: [],
          placeholder: '输入人天'
        },
        {
          id: 'FLD-7',
          type: 'TEXTAREA',
          label: '立项背景与范围',
          required: true,
          width: 100,
          options: [],
          placeholder: '简述审计背景、范围与重点事项'
        },
        {
          id: 'FLD-8',
          type: 'ATTACH',
          label: '立项支撑材料',
          required: false,
          width: 100,
          options: [],
          placeholder: '上传附件（PDF / 图片）'
        }
      ]
    },
    {
      id: 'FORM-002',
      name: '审计问题整改跟踪表',
      bizObject: '整改措施',
      updatedAt: '2026-12-18 16:40',
      fields: [
        {
          id: 'FLD-9',
          type: 'TEXT',
          label: '问题描述',
          required: true,
          width: 100,
          options: [],
          placeholder: '填写缺陷描述'
        },
        {
          id: 'FLD-10',
          type: 'SELECT',
          label: '整改优先级',
          required: true,
          width: 50,
          options: ['高', '中', '低'],
          placeholder: '请选择'
        },
        {
          id: 'FLD-11',
          type: 'TEXT',
          label: '责任部门',
          required: true,
          width: 50,
          options: [],
          placeholder: '部门名称'
        },
        {
          id: 'FLD-12',
          type: 'DATE',
          label: '整改截止日期',
          required: true,
          width: 50,
          options: [],
          placeholder: '选择日期'
        }
      ]
    }
  ];

  cfgDesignState.templates = [
    {
      id: 'TPL-001',
      code: 'TPL-REPORT-01',
      name: '年度审计报告正文模板',
      type: 'REPORT',
      version: 'V3.2',
      status: 'PUBLISHED',
      body: '{{项目名称}}（{{审计年度}}）审计报告\n\n一、审计概况：受{{委托部门}}委托，审计组于{{进场日期}}至{{离场日期}}对{{被审计单位}}进行了审计。\n\n二、审计依据：{{依据制度清单}}。\n\n三、主要发现：{{主要审计发现}}。\n\n四、审计意见：{{审计结论意见}}。\n\n审计组负责人：{{项目负责人}}　　出具日期：{{报告日期}}',
      variables: [
        '项目名称',
        '审计年度',
        '委托部门',
        '进场日期',
        '离场日期',
        '被审计单位',
        '依据制度清单',
        '主要审计发现',
        '审计结论意见',
        '项目负责人',
        '报告日期'
      ],
      updatedAt: '2026-12-10 09:30',
      ownerName: '王建国'
    },
    {
      id: 'TPL-002',
      code: 'TPL-OPINION-01',
      name: '内控缺陷整改意见书模板',
      type: 'OPINION',
      version: 'V1.8',
      status: 'PUBLISHED',
      body: '致：{{责任部门}}\n\n就{{缺陷编号}}所述问题，经审计组复核，提出如下整改意见：{{整改要求}}。\n\n请于{{整改截止日期}}前将整改证据反馈至审计部。\n\n签发人：{{签发人}}　　{{签发日期}}',
      variables: ['责任部门', '缺陷编号', '整改要求', '整改截止日期', '签发人', '签发日期'],
      updatedAt: '2026-11-28 14:12',
      ownerName: '陈静'
    },
    {
      id: 'TPL-003',
      code: 'TPL-NOTICE-01',
      name: '审计进场通知模板',
      type: 'NOTICE',
      version: 'V2.0',
      status: 'PUBLISHED',
      body: '{{被审计单位}}：\n\n根据年度审计计划，审计组定于{{进场日期}}进驻贵单位开展{{审计类型}}，请配合提供{{所需资料清单}}。\n\n联系人：{{项目负责人}}　　联系电话：{{联系电话}}。',
      variables: ['被审计单位', '进场日期', '审计类型', '所需资料清单', '项目负责人', '联系电话'],
      updatedAt: '2026-10-15 10:05',
      ownerName: '张伟'
    },
    {
      id: 'TPL-004',
      code: 'TPL-LETTER-01',
      name: '外部函证正文模板',
      type: 'LETTER',
      version: 'V1.2',
      status: 'DRAFT',
      body: '{{函证对象}}：\n\n为核实{{对账事项}}，请贵单位核对以下事项并于{{回函截止日期}}前回函至审计部。\n\n联系人：{{经办人}}。',
      variables: ['函证对象', '对账事项', '回函截止日期', '经办人'],
      updatedAt: '2026-12-22 17:30',
      ownerName: '赵雪梅'
    },
    {
      id: 'TPL-005',
      code: 'TPL-CHECK-01',
      name: '现场检查表清单模板',
      type: 'CHECKLIST',
      version: 'V1.0',
      status: 'ARCHIVED',
      body: '{{检查场景}}检查清单\n1. 制度依据是否完备：{{制度依据}}\n2. 执行记录是否完整：{{执行记录}}\n3. 异常事项是否跟进：{{异常跟进}}',
      variables: ['检查场景', '制度依据', '执行记录', '异常跟进'],
      updatedAt: '2026-09-30 11:20',
      ownerName: '刘志强'
    },
    {
      id: 'TPL-006',
      code: 'TPL-REPORT-02',
      name: '专项审计报告模板',
      type: 'REPORT',
      version: 'V1.5',
      status: 'DRAFT',
      body: '{{专项名称}}专项审计报告\n\n一、专项背景：{{专项背景}}\n二、核查范围：{{核查范围}}\n三、核查结果：{{核查结果}}\n四、结论建议：{{结论建议}}',
      variables: ['专项名称', '专项背景', '核查范围', '核查结果', '结论建议'],
      updatedAt: '2026-12-24 09:48',
      ownerName: '李慧敏'
    }
  ];

  cfgDesignState.rules = [
    {
      id: 'RULE-001',
      code: 'CODE-PRJ',
      name: '审计项目编号规则',
      prefix: 'PRJ',
      datePattern: 'YYYY',
      seqLength: 4,
      separator: '-',
      enabled: true,
      sample: 'PRJ-2026-0001'
    },
    {
      id: 'RULE-002',
      code: 'CODE-RSK',
      name: '风险编号规则',
      prefix: 'RSK',
      datePattern: 'YYYY',
      seqLength: 4,
      separator: '-',
      enabled: true,
      sample: 'RSK-2026-0001'
    },
    {
      id: 'RULE-003',
      code: 'CODE-CTL',
      name: '控制编号规则',
      prefix: 'CTL',
      datePattern: 'YYYYMM',
      seqLength: 3,
      separator: '-',
      enabled: true,
      sample: 'CTL-202612-001'
    },
    {
      id: 'RULE-004',
      code: 'CODE-WP',
      name: '底稿编号规则',
      prefix: 'WP',
      datePattern: 'YYYYMMDD',
      seqLength: 3,
      separator: '-',
      enabled: true,
      sample: 'WP-20261225-001'
    },
    {
      id: 'RULE-005',
      code: 'CODE-EVD',
      name: '证据编号规则',
      prefix: 'EVD',
      datePattern: 'YYYYMMDD',
      seqLength: 3,
      separator: '-',
      enabled: true,
      sample: 'EVD-20261225-001'
    },
    {
      id: 'RULE-006',
      code: 'CODE-ISS',
      name: '缺陷编号规则',
      prefix: 'ISS',
      datePattern: 'YYYY',
      seqLength: 4,
      separator: '-',
      enabled: true,
      sample: 'ISS-2026-0001'
    },
    {
      id: 'RULE-007',
      code: 'CODE-RPT',
      name: '报告编号规则',
      prefix: 'RPT',
      datePattern: 'YYYY',
      seqLength: 3,
      separator: '-',
      enabled: false,
      sample: 'RPT-2026-001'
    },
    {
      id: 'RULE-008',
      code: 'CODE-CMP',
      name: '合规义务编号规则',
      prefix: 'CMP',
      datePattern: 'NONE',
      seqLength: 4,
      separator: '-',
      enabled: true,
      sample: 'CMP-0001'
    }
  ];

  cfgDesignState.dictTypes = [
    {
      id: 'DICT-001',
      code: 'AUDIT_TYPE',
      name: '审计类型',
      remark: '立项与项目台账选用的审计业务分类',
      items: [
        { id: 'DI-001', label: '财务收支审计', value: 'FINANCE', sort: 1, status: 'ENABLE' },
        { id: 'DI-002', label: '专项审计', value: 'SPECIAL', sort: 2, status: 'ENABLE' },
        { id: 'DI-003', label: '内控评价', value: 'IC_EVAL', sort: 3, status: 'ENABLE' },
        { id: 'DI-004', label: '离任审计', value: 'DEPARTURE', sort: 4, status: 'ENABLE' },
        { id: 'DI-005', label: '合规审计', value: 'COMPLIANCE', sort: 5, status: 'DISABLE' }
      ]
    },
    {
      id: 'DICT-002',
      code: 'RISK_LEVEL',
      name: '风险等级',
      remark: '风险评估与缺陷分级共用等级口径',
      items: [
        { id: 'DI-006', label: '重大', value: 'CRITICAL', sort: 1, status: 'ENABLE' },
        { id: 'DI-007', label: '较高', value: 'HIGH', sort: 2, status: 'ENABLE' },
        { id: 'DI-008', label: '中等', value: 'MEDIUM', sort: 3, status: 'ENABLE' },
        { id: 'DI-009', label: '较低', value: 'LOW', sort: 4, status: 'ENABLE' }
      ]
    },
    {
      id: 'DICT-003',
      code: 'CONTROL_TYPE',
      name: '控制方式',
      remark: '内控控制措施的类型划分',
      items: [
        { id: 'DI-010', label: '预防性控制', value: 'PREVENT', sort: 1, status: 'ENABLE' },
        { id: 'DI-011', label: '检查性控制', value: 'DETECT', sort: 2, status: 'ENABLE' },
        { id: 'DI-012', label: '纠正性控制', value: 'CORRECT', sort: 3, status: 'ENABLE' }
      ]
    },
    {
      id: 'DICT-004',
      code: 'NOTIFY_CHANNEL',
      name: '消息渠道',
      remark: '消息模板与订阅可投递的渠道',
      items: [
        { id: 'DI-013', label: '站内信', value: 'INNER', sort: 1, status: 'ENABLE' },
        { id: 'DI-014', label: '邮件', value: 'EMAIL', sort: 2, status: 'ENABLE' },
        { id: 'DI-015', label: '短信', value: 'SMS', sort: 3, status: 'ENABLE' }
      ]
    }
  ];
}

resetCfgDesignDemo();

// ---------------- 工具 ----------------

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

function paginate<T>(list: T[], pageNum = 1, pageSize = 10): PageData<T> {
  const p = Math.max(1, Number(pageNum) || 1);
  const s = Math.max(1, Number(pageSize) || 10);
  const start = (p - 1) * s;
  return { rows: list.slice(start, start + s), total: list.length, pageNum: p, pageSize: s };
}

// ---------------- 流程绑定 ----------------

export function flowPage(params: {
  domain?: string;
  status?: string;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<FlowBinding> {
  const text = kw(params.keyword);
  const list = cfgDesignState.flows.filter(f => {
    if (params.domain && f.domain !== params.domain) return false;
    if (params.status && String(f.enabled) !== params.status) return false;
    if (
      text &&
      !f.name.toLowerCase().includes(text) &&
      !f.workflowKey.toLowerCase().includes(text) &&
      !f.bizObject.toLowerCase().includes(text)
    )
      return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function flowDetail(id: string): FlowBinding {
  const f = cfgDesignState.flows.find(x => x.id === id);
  if (!f) throw new Error('AUD-CFG-404 流程绑定不存在');
  return JSON.parse(JSON.stringify(f)) as FlowBinding;
}

export function flowToggle(id: string): void {
  const f = cfgDesignState.flows.find(x => x.id === id);
  if (!f) throw new Error('AUD-CFG-404 流程绑定不存在');
  f.enabled = !f.enabled;
}

export function flowTestCallback(id: string): { success: boolean; message: string } {
  const f = cfgDesignState.flows.find(x => x.id === id);
  if (!f) throw new Error('AUD-CFG-404 流程绑定不存在');
  if (!f.enabled) throw new Error('AUD-CFG-409 流程未启用，无法测试回调');
  const ok = f.callbackStatus !== 'FAILED';
  f.lastCallbackAt = dayjs().format('YYYY-MM-DD HH:mm');
  f.callbackStatus = ok ? 'SUCCESS' : 'FAILED';
  return { success: ok, message: ok ? '回调连通正常，业务对象已回写' : '回调返回业务失败，请检查流程节点配置' };
}

export interface FlowSaveCmd {
  name: string;
  workflowKey: string;
  bizObject: string;
  domain: FlowDomain;
  ownerName: string;
}

export function flowCreate(cmd: FlowSaveCmd): string {
  const name = cmd.name.trim();
  const key = cmd.workflowKey.trim();
  if (!name) throw new Error('AUD-CFG-400 流程名称不能为空');
  if (!/^[A-Z][A-Z0-9_]{2,63}$/.test(key))
    throw new Error('AUD-CFG-400 Workflow Key 需为大写字母/数字/下划线，3-64 位且字母开头');
  if (!cmd.bizObject.trim()) throw new Error('AUD-CFG-400 业务对象不能为空');
  if (cfgDesignState.flows.some(f => f.workflowKey === key)) throw new Error('AUD-CFG-409 Workflow Key 已存在');
  const id = `FLOW-${Date.now().toString(36).toUpperCase()}`;
  cfgDesignState.flows.unshift({
    id,
    name,
    workflowKey: key,
    bizObject: cmd.bizObject.trim(),
    domain: cmd.domain,
    callbackStatus: 'PENDING',
    enabled: true,
    lastCallbackAt: '—',
    ownerName: cmd.ownerName.trim() || '内控管理员'
  });
  return id;
}

export function flowUpdate(id: string, cmd: FlowSaveCmd): void {
  const f = cfgDesignState.flows.find(x => x.id === id);
  if (!f) throw new Error('AUD-CFG-404 流程绑定不存在');
  const name = cmd.name.trim();
  const key = cmd.workflowKey.trim();
  if (!name) throw new Error('AUD-CFG-400 流程名称不能为空');
  if (!/^[A-Z][A-Z0-9_]{2,63}$/.test(key)) throw new Error('AUD-CFG-400 Workflow Key 格式不合法');
  if (!cmd.bizObject.trim()) throw new Error('AUD-CFG-400 业务对象不能为空');
  if (cfgDesignState.flows.some(x => x.workflowKey === key && x.id !== id)) {
    throw new Error('AUD-CFG-409 Workflow Key 已被其他流程占用');
  }
  f.name = name;
  f.workflowKey = key;
  f.bizObject = cmd.bizObject.trim();
  f.domain = cmd.domain;
  f.ownerName = cmd.ownerName.trim() || f.ownerName;
}

export function flowRemove(id: string): void {
  const idx = cfgDesignState.flows.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-CFG-404 流程绑定不存在');
  cfgDesignState.flows.splice(idx, 1);
}

// ---------------- 表单设计器 ----------------

export function formList(): FormDesign[] {
  return JSON.parse(JSON.stringify(cfgDesignState.forms)) as FormDesign[];
}

export function formDetail(id: string): FormDesign {
  const f = cfgDesignState.forms.find(x => x.id === id);
  if (!f) throw new Error('AUD-CFG-404 表单不存在');
  return JSON.parse(JSON.stringify(f)) as FormDesign;
}

export function formSave(cmd: { id?: string; name: string; bizObject: string; fields: DesignerField[] }): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-CFG-400 表单名称不能为空');
  if (!cmd.fields.length) throw new Error('AUD-CFG-400 表单至少保留一个字段');
  if (cmd.id) {
    const f = cfgDesignState.forms.find(x => x.id === cmd.id);
    if (!f) throw new Error('AUD-CFG-404 表单不存在');
    f.name = name;
    f.bizObject = cmd.bizObject || f.bizObject;
    f.fields = JSON.parse(JSON.stringify(cmd.fields)) as DesignerField[];
    f.updatedAt = dayjs().format('YYYY-MM-DD HH:mm');
    return f.id;
  }
  const id = nextId('FORM');
  cfgDesignState.forms.push({
    id,
    name,
    bizObject: cmd.bizObject || '通用业务对象',
    fields: JSON.parse(JSON.stringify(cmd.fields)) as DesignerField[],
    updatedAt: dayjs().format('YYYY-MM-DD HH:mm')
  });
  return id;
}

export function formRemove(id: string): void {
  const idx = cfgDesignState.forms.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-CFG-404 表单不存在');
  cfgDesignState.forms.splice(idx, 1);
}

export function formFieldMove(formId: string, fieldId: string, direction: 'UP' | 'DOWN'): void {
  const f = cfgDesignState.forms.find(x => x.id === formId);
  if (!f) throw new Error('AUD-CFG-404 表单不存在');
  const idx = f.fields.findIndex(x => x.id === fieldId);
  if (idx < 0) throw new Error('AUD-CFG-404 字段不存在');
  const target = direction === 'UP' ? idx - 1 : idx + 1;
  if (target < 0 || target >= f.fields.length) return;
  const [item] = f.fields.splice(idx, 1);
  f.fields.splice(target, 0, item);
}

export function formFieldRemove(formId: string, fieldId: string): void {
  const f = cfgDesignState.forms.find(x => x.id === formId);
  if (!f) throw new Error('AUD-CFG-404 表单不存在');
  f.fields = f.fields.filter(x => x.id !== fieldId);
}

// ---------------- 文书模板 ----------------

export function templatePage(params: {
  type?: string;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<DocTemplate> {
  const text = kw(params.keyword);
  const list = cfgDesignState.templates.filter(t => {
    if (params.type && t.type !== params.type) return false;
    if (text && !t.name.toLowerCase().includes(text) && !t.code.toLowerCase().includes(text)) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function templateDetail(id: string): DocTemplate {
  const t = cfgDesignState.templates.find(x => x.id === id);
  if (!t) throw new Error('AUD-CFG-404 文书模板不存在');
  return JSON.parse(JSON.stringify(t)) as DocTemplate;
}

export function templateSave(cmd: {
  id?: string;
  name: string;
  type: TemplateType;
  body: string;
  variables: string[];
}): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-CFG-400 模板名称不能为空');
  if (!kw(cmd.body)) throw new Error('AUD-CFG-400 正文内容不能为空');
  const vars = [...new Set(cmd.variables || [])];
  if (cmd.id) {
    const t = cfgDesignState.templates.find(x => x.id === cmd.id);
    if (!t) throw new Error('AUD-CFG-404 文书模板不存在');
    if (t.status === 'ARCHIVED') throw new Error('AUD-CFG-409 已归档模板不可编辑');
    t.name = name;
    t.type = cmd.type;
    t.body = cmd.body;
    t.variables = vars;
    t.updatedAt = dayjs().format('YYYY-MM-DD HH:mm');
    return t.id;
  }
  const id = nextId('TPL');
  cfgDesignState.templates.push({
    id,
    code: `TPL-${cmd.type}-${String(cfgDesignState.templates.length + 1).padStart(2, '0')}`,
    name,
    type: cmd.type,
    version: 'V1.0',
    status: 'DRAFT',
    body: cmd.body,
    variables: vars,
    updatedAt: dayjs().format('YYYY-MM-DD HH:mm'),
    ownerName: '当前用户'
  });
  return id;
}

export function templatePublish(id: string): void {
  const t = cfgDesignState.templates.find(x => x.id === id);
  if (!t) throw new Error('AUD-CFG-404 文书模板不存在');
  if (t.status === 'ARCHIVED') throw new Error('AUD-CFG-409 已归档模板不可发布');
  const ver = Number((t.version.match(/V(\d+)/) || [0, 1])[1]) + 1;
  t.version = `V${ver}.0`;
  t.status = 'PUBLISHED';
  t.updatedAt = dayjs().format('YYYY-MM-DD HH:mm');
}

export function templateRemove(id: string): void {
  const idx = cfgDesignState.templates.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-CFG-404 文书模板不存在');
  cfgDesignState.templates.splice(idx, 1);
}

// ---------------- 编码规则 ----------------

export function ruleList(): CodeRule[] {
  return [...cfgDesignState.rules];
}

export function ruleUpdate(
  id: string,
  cmd: { name: string; prefix: string; datePattern: CodeRule['datePattern']; seqLength: number; separator: string }
): void {
  const r = cfgDesignState.rules.find(x => x.id === id);
  if (!r) throw new Error('AUD-CFG-404 编码规则不存在');
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-CFG-400 规则名称不能为空');
  r.name = name;
  r.prefix = (cmd.prefix || '').trim();
  r.datePattern = cmd.datePattern;
  r.seqLength = Math.min(6, Math.max(2, Number(cmd.seqLength) || 4));
  r.separator = cmd.separator;
  r.sample = buildSample(r);
}

export function ruleToggle(id: string): void {
  const r = cfgDesignState.rules.find(x => x.id === id);
  if (!r) throw new Error('AUD-CFG-404 编码规则不存在');
  r.enabled = !r.enabled;
}

function buildSample(r: CodeRule): string {
  const now = new Date();
  const y = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const datePartMap: Record<string, string> = { YYYY: String(y), YYYYMM: `${y}${mm}`, YYYYMMDD: `${y}${mm}${dd}` };
  const datePart = datePartMap[r.datePattern] || '';
  const seqText = String(1).padStart(r.seqLength, '0');
  const parts = [r.prefix, datePart, seqText].filter(Boolean);
  return parts.join(r.separator);
}

// ---------------- 字典 ----------------

export function dictTypeList(): DictType[] {
  return JSON.parse(JSON.stringify(cfgDesignState.dictTypes)) as DictType[];
}

export function dictItemSave(typeId: string, cmd: { id?: string; label: string; value: string; sort: number }): void {
  const t = cfgDesignState.dictTypes.find(x => x.id === typeId);
  if (!t) throw new Error('AUD-CFG-404 字典类型不存在');
  const label = (cmd.label || '').trim();
  if (!label) throw new Error('AUD-CFG-400 字典项标签不能为空');
  const value = (cmd.value || '').trim().toUpperCase();
  if (!value) throw new Error('AUD-CFG-400 字典项值不能为空');
  if (cmd.id) {
    const item = t.items.find(x => x.id === cmd.id);
    if (!item) throw new Error('AUD-CFG-404 字典项不存在');
    item.label = label;
    item.value = value;
    item.sort = Number(cmd.sort) || item.sort;
    return;
  }
  if (t.items.some(x => x.value === value)) throw new Error('AUD-CFG-409 字典项值已存在');
  t.items.push({ id: nextId('DI'), label, value, sort: Number(cmd.sort) || t.items.length + 1, status: 'ENABLE' });
}

export function dictItemToggle(typeId: string, itemId: string): void {
  const t = cfgDesignState.dictTypes.find(x => x.id === typeId);
  if (!t) throw new Error('AUD-CFG-404 字典类型不存在');
  const item = t.items.find(x => x.id === itemId);
  if (!item) throw new Error('AUD-CFG-404 字典项不存在');
  item.status = item.status === 'ENABLE' ? 'DISABLE' : 'ENABLE';
}

export function dictItemRemove(typeId: string, itemId: string): void {
  const t = cfgDesignState.dictTypes.find(x => x.id === typeId);
  if (!t) throw new Error('AUD-CFG-404 字典类型不存在');
  t.items = t.items.filter(x => x.id !== itemId);
}

export function ruleCreate(cmd: {
  name: string;
  prefix: string;
  datePattern: CodeRule['datePattern'];
  seqLength: number;
  separator: string;
}): string {
  const name = cmd.name.trim();
  if (!name) throw new Error('AUD-CFG-400 规则名称不能为空');
  const id = nextId('RULE');
  const rule: CodeRule = {
    id,
    code: `RULE-${String(cfgDesignState.rules.length + 1).padStart(2, '0')}`,
    name,
    prefix: cmd.prefix.trim(),
    datePattern: cmd.datePattern,
    seqLength: Math.min(6, Math.max(2, Number(cmd.seqLength) || 4)),
    separator: cmd.separator,
    enabled: true,
    sample: ''
  };
  rule.sample = buildSample(rule);
  cfgDesignState.rules.push(rule);
  return id;
}

export function ruleRemove(id: string): void {
  const idx = cfgDesignState.rules.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-CFG-404 编码规则不存在');
  cfgDesignState.rules.splice(idx, 1);
}

export function dictTypeCreate(cmd: { code: string; name: string; remark: string }): string {
  const code = cmd.code.trim().toUpperCase();
  const name = cmd.name.trim();
  if (!name) throw new Error('AUD-CFG-400 字典类型名称不能为空');
  if (!/^[A-Z][A-Z0-9_]{1,31}$/.test(code))
    throw new Error('AUD-CFG-400 字典编码需为大写字母开头，2-32 位大写字母/数字/下划线');
  if (cfgDesignState.dictTypes.some(t => t.code === code)) throw new Error('AUD-CFG-409 字典编码已存在');
  const id = nextId('DICT');
  cfgDesignState.dictTypes.push({ id, code, name, remark: cmd.remark.trim(), items: [] });
  return id;
}

export function dictTypeRemove(id: string): void {
  const idx = cfgDesignState.dictTypes.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-CFG-404 字典类型不存在');
  cfgDesignState.dictTypes.splice(idx, 1);
}
