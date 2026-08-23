/**
 * 流程打印 API
 * 用于审批表单打印功能
 */
import { request } from '@/service/request';
import type {
  FlowProfile,
  FlowOpinion,
  FlowAttachment,
  FlowStep,
  HeadField,
} from './types';

/**
 * 打印选项配置
 */
export interface PrintOptions {
  /** 是否打印标题 */
  showTitle?: boolean;
  /** 是否打印表单 */
  showForm?: boolean;
  /** 是否打印附件 */
  showAttachment?: boolean;
  /** 是否打印相关数据 */
  showRelatedData?: boolean;
  /** 是否打印意见反馈 */
  showFeedback?: boolean;
  /** 是否打印头部字段 */
  showHeadField?: boolean;
  /** 打印字体大小 */
  fontSize?: '12px' | '14px' | '16px' | '18px' | '20px' | '22px';
}

/**
 * 打印数据响应
 */
export interface PrintDataResponse {
  /** 流程状况 */
  profile: FlowProfile;
  /** 表单配置 */
  formConfig?: Record<string, unknown>;
  /** 表单数据 */
  formData?: Record<string, unknown>;
  /** 审批意见列表 */
  opinions: FlowOpinion[];
  /** 附件列表 */
  attachments: FlowAttachment[];
  /** 流程步骤列表 */
  steps: FlowStep[];
  /** 头部字段列表 */
  headFieldList: HeadField[];
  /** 流程变量 */
  variables?: Record<string, unknown>;
}

/**
 * 获取打印数据
 * @description 获取用于打印的完整数据，包含表单信息、审批意见等
 */
export function fetchPrintData(params: {
  instanceId: string;
  stepId?: string;
  taskId?: string;
}) {
  return request<PrintDataResponse>({
    url: '/workflow/print/data',
    method: 'get',
    params,
  });
}

/**
 * 获取流程状况（用于打印）
 * @description 获取流程实例的完整信息，包含发起人、步骤、审批等
 */
export function fetchPrintProfile(instanceId: string, stepId?: string, taskId?: string) {
  return request<FlowProfile>({
    url: '/workflow/instance/' + instanceId + '/profile',
    method: 'get',
    params: { stepId, taskId },
  });
}

/**
 * 获取打印表单数据
 * @description 获取流程实例的表单数据和配置
 */
export function fetchPrintFormData(params: {
  instanceId: string;
  stepId?: string;
  taskId?: string;
  formId?: string;
  formVersion?: string;
}) {
  return request<{
    formConfig: Record<string, unknown>;
    formData: Record<string, unknown>;
    variables: Record<string, unknown>;
  }>({
    url: '/workflow/print/form-data',
    method: 'get',
    params,
  });
}

/**
 * 获取打印意见列表
 * @description 获取流程的审批意见列表
 */
export function fetchPrintOpinions(params: {
  instanceId: string;
  stepId?: string;
}) {
  return request<FlowOpinion[]>({
    url: '/workflow/print/opinions',
    method: 'get',
    params,
  });
}

/**
 * 获取打印附件列表
 * @description 获取流程的附件列表
 */
export function fetchPrintAttachments(params: {
  instanceId: string;
  stepId?: string;
}) {
  return request<FlowAttachment[]>({
    url: '/workflow/print/attachments',
    method: 'get',
    params,
  });
}

/**
 * 导出打印数据为PDF
 * @description 将流程表单数据导出为PDF文件
 */
export function exportPrintPdf(params: {
  instanceId: string;
  stepId?: string;
  taskId?: string;
  options?: PrintOptions;
}) {
  return request<Blob>({
    url: '/workflow/print/export-pdf',
    method: 'post',
    data: params,
    responseType: 'blob',
  });
}

/**
 * 字体大小选项
 */
export const FONT_SIZE_OPTIONS = [
  { label: '12px', value: '12px' },
  { label: '14px', value: '14px' },
  { label: '16px', value: '16px' },
  { label: '18px', value: '18px' },
  { label: '20px', value: '20px' },
  { label: '22px', value: '22px' },
] as const;

/**
 * 打印内容选项
 */
export const PRINT_CONTENT_OPTIONS = [
  { label: '标题', value: 'title', defaultChecked: true },
  { label: '表单', value: 'form', defaultChecked: true },
  { label: '公共附件', value: 'attachment', defaultChecked: true },
  { label: '相关数据', value: 'relatedData', defaultChecked: true },
  { label: '意见反馈', value: 'feedback', defaultChecked: true },
  { label: '头部字段', value: 'headField', defaultChecked: true },
] as const;
