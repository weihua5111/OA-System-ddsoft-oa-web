/**
 * 审批表单打印组件类型定义
 */
import type { FlowProfile, FlowOpinion, FlowAttachment, HeadField } from '@/service/api/workflow/types';

/** 打印组件Props */
export interface PrintProps {
  /** 流程实例ID */
  instanceId?: string;
  /** 步骤ID */
  stepId?: string;
  /** 任务ID */
  taskId?: string;
  /** 是否只读模式 */
  readonly?: boolean;
}

/** 打印选项 */
export interface PrintSettings {
  /** 是否打印标题 */
  showTitle: boolean;
  /** 是否打印表单 */
  showForm: boolean;
  /** 是否打印附件 */
  showAttachment: boolean;
  /** 是否打印相关数据 */
  showRelatedData: boolean;
  /** 是否打印意见反馈 */
  showFeedback: boolean;
  /** 是否打印头部字段 */
  showHeadField: boolean;
  /** 打印字体大小 */
  fontSize: '12px' | '14px' | '16px' | '18px' | '20px' | '22px';
}

/** 打印内容选项 */
export interface PrintContentOption {
  /** 选项标签 */
  label: string;
  /** 选项值 */
  value: string;
  /** 是否默认选中 */
  defaultChecked?: boolean;
}

/** 表单配置项 */
export interface FormConfigItem {
  type?: string;
  label?: string;
  field?: string;
  value?: unknown;
  required?: boolean;
  options?: Array<{ label: string; value: string }>;
  placeholder?: string;
  maxLength?: number;
  min?: number;
  max?: number;
  step?: number;
  rows?: number;
  cols?: number;
  multiple?: boolean;
  disabled?: boolean;
  readonly?: boolean;
  rules?: Array<{ required?: boolean; message?: string; pattern?: RegExp }>;
  children?: FormConfigItem[];
  [key: string]: unknown;
}

/** 表单配置 */
export interface FormConfig {
  fields?: FormConfigItem[];
  layout?: string;
  [key: string]: unknown;
}

/** 打印数据状态 */
export interface PrintDataState {
  /** 加载状态 */
  loading: boolean;
  /** 流程概况 */
  profile: FlowProfile | null;
  /** 表单配置 */
  formConfig: FormConfig | null;
  /** 表单数据 */
  formData: Record<string, unknown>;
  /** 审批意见列表 */
  opinions: FlowOpinion[];
  /** 附件列表 */
  attachments: FlowAttachment[];
  /** 头部字段列表 */
  headFieldList: HeadField[];
}

/** 意见反馈类型 */
export type OpinionResultType = 'success' | 'error' | 'default' | 'warning' | 'info';

/** 紧急程度类型 */
export type UrgencyLevel = 'general' | 'urgent' | 'very_urgent';

/** 紧急程度配置 */
export interface UrgencyConfig {
  type: 'default' | 'warning' | 'error' | 'success';
  label: string;
}

/** 打印内容项 */
export interface PrintSection {
  /** 区域ID */
  id: string;
  /** 区域名称 */
  name: string;
  /** 是否显示 */
  visible: boolean;
  /** 显示顺序 */
  order: number;
}

/** 打印页面设置 */
export interface PrintPageSettings {
  /** 纸张大小 */
  paperSize: 'A4' | 'A3' | 'Letter';
  /** 纸张方向 */
  orientation: 'portrait' | 'landscape';
  /** 上边距 */
  marginTop: string;
  /** 下边距 */
  marginBottom: string;
  /** 左边距 */
  marginLeft: string;
  /** 右边距 */
  marginRight: string;
  /** 是否打印背景图形 */
  printBackground: boolean;
  /** 是否打印页眉 */
  printHeader: boolean;
  /** 是否打印页脚 */
  printFooter: boolean;
}

/** 打印预览参数 */
export interface PrintPreviewParams {
  /** 流程实例ID */
  instanceId: string;
  /** 步骤ID */
  stepId?: string;
  /** 任务ID */
  taskId?: string;
  /** 打印设置 */
  settings?: Partial<PrintSettings>;
}

/** 导出PDF参数 */
export interface ExportPdfParams extends PrintPreviewParams {
  /** PDF文件名称 */
  fileName?: string;
  /** PDF质量 */
  quality?: 'low' | 'medium' | 'high';
}
