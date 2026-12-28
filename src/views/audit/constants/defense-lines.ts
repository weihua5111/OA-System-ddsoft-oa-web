/**
 * 三道防线口径字典。
 * 四套口径属于不同责任主体与不同判定对象，不能共用一套状态枚举或通用色标：
 * 内控缺陷分级来自缺陷锚点认定，合规义务判断是对单条义务的二元符合性结论，
 * 风险偏好容忍区间描述剩余风险与容忍边界的关系，内审独立确认是第三道防线的测试与复核意见。
 * 把它们混用会让「重大缺陷」被误读为「超容忍」，或让业务自评状态被误读为内审独立确认；
 * 风险等级（重大/较大/一般/低）是分值分档口径，与上述四套均不等价，因此单独保留。
 * 色标只引用 --pv-* 语义变量，不写死色值；具体视觉结构由 DefenseLineTag.vue 区分。
 */

export type DefenseLineKind =
  | 'IC_DEFECT'
  | 'COMPLIANCE_JUDGEMENT'
  | 'RISK_APPETITE'
  | 'IA_ASSURANCE';

export interface DefenseLineEntry {
  label: string;
  cssClass: string;
  colorVar: string;
}

export interface DefenseLineDefinition {
  kindLabel: string;
  explanation: string;
  entries: Record<string, DefenseLineEntry>;
}

/** 第二道防线·内控缺陷分级：按锚点定级，不从风险分值换算 */
export const IC_DEFECT: DefenseLineDefinition = {
  kindLabel: '内控缺陷分级',
  explanation: '第二道防线·内控缺陷分级：依据缺陷锚点认定重大/重要/一般，不是风险等级，也不能由剩余分值直接换算。',
  entries: {
    MAJOR: { label: '重大', cssClass: 'dl-ic-major', colorVar: 'var(--pv-error)' },
    IMPORTANT: { label: '重要', cssClass: 'dl-ic-important', colorVar: 'var(--pv-warning)' },
    GENERAL: { label: '一般', cssClass: 'dl-ic-general', colorVar: 'var(--pv-primary)' }
  }
};

/** 合规义务二元判断：只回答单条义务是否符合或适用 */
export const COMPLIANCE_JUDGEMENT: DefenseLineDefinition = {
  kindLabel: '合规义务判断',
  explanation: '合规义务二元判断：针对单条义务给出符合/不符合/不适用结论，不与缺陷分级或风险偏好共用色标。',
  entries: {
    COMPLIANT: { label: '符合', cssClass: 'dl-cj-compliant', colorVar: 'var(--pv-success)' },
    NON_COMPLIANT: { label: '不符合', cssClass: 'dl-cj-noncompliant', colorVar: 'var(--pv-error)' },
    NOT_APPLICABLE: { label: '不适用', cssClass: 'dl-cj-na', colorVar: 'var(--pv-muted)' }
  }
};

/** 第一/二道防线·风险偏好容忍区间：表达与容忍边界的关系，不是整改状态 */
export const RISK_APPETITE: DefenseLineDefinition = {
  kindLabel: '风险偏好判定',
  explanation: '风险偏好容忍区间：表达剩余风险与容忍区间的关系（在偏好内/接近容忍/超容忍），不是整改状态。',
  entries: {
    WITHIN: { label: '在偏好内', cssClass: 'dl-ra-within', colorVar: 'var(--pv-success)' },
    NEAR: { label: '接近容忍', cssClass: 'dl-ra-near', colorVar: 'var(--pv-warning)' },
    BREACH: { label: '超容忍', cssClass: 'dl-ra-breach', colorVar: 'var(--pv-error)' }
  }
};

/** 第三道防线·内审独立确认：测试结论与复核意见，不由业务自评直接等价 */
export const IA_ASSURANCE: DefenseLineDefinition = {
  kindLabel: '内审独立确认',
  explanation: '第三道防线·内审独立确认：测试结论与复核意见（有效/部分有效/无效/待复核），不得由业务自评状态直接等价。',
  entries: {
    EFFECTIVE: { label: '有效', cssClass: 'dl-ia-effective', colorVar: 'var(--pv-success)' },
    PARTIAL: { label: '部分有效', cssClass: 'dl-ia-partial', colorVar: 'var(--pv-warning)' },
    INEFFECTIVE: { label: '无效', cssClass: 'dl-ia-ineffective', colorVar: 'var(--pv-error)' },
    PENDING: { label: '待复核', cssClass: 'dl-ia-pending', colorVar: 'var(--pv-info)' }
  }
};

export const DEFENSE_LINE_DEFINITIONS: Record<DefenseLineKind, DefenseLineDefinition> = {
  IC_DEFECT,
  COMPLIANCE_JUDGEMENT,
  RISK_APPETITE,
  IA_ASSURANCE
};

export function defenseLineKindLabel(kind: DefenseLineKind): string {
  return DEFENSE_LINE_DEFINITIONS[kind].kindLabel;
}

export function defenseLineExplanation(kind: DefenseLineKind): string {
  return DEFENSE_LINE_DEFINITIONS[kind].explanation;
}

export function defenseLineLabel(kind: DefenseLineKind, code: string): string {
  return DEFENSE_LINE_DEFINITIONS[kind].entries[code]?.label ?? code;
}

export function defenseLineClass(kind: DefenseLineKind, code: string): string {
  return DEFENSE_LINE_DEFINITIONS[kind].entries[code]?.cssClass ?? 'dl-unknown';
}
