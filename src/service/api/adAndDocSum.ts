/**
 * 工作实绩 API
 * 对接前端后端 D:\20250122\oa\flowengine-reborn\RuoYi-Vue-Plus-5.X
 * 功能：日/周/月/季度工作实绩管理
 */
import { request } from '../request';

export interface DocSumQuery {
  userName?: string;
  dept?: string;
  company?: string;
  startDate?: string;
  endDate?: string;
  type?: string;
  year?: string;
  moth?: string;
  zhou?: string;
  quarter?: string;
  clockDate?: string;
  pageNo?: number;
  pageSize?: number;
}

export interface DocSumItem {
  id: string;
  companyName: string;
  detName: string;
  userName: string;
  clockInDate?: string;
  typeName?: string;
  content?: string;
  year?: string;
  moth?: string;
  zhou?: string;
  quarter?: string;
}

export interface DocSumResponse {
  code: number;
  msg: string;
  data: DocSumItem[];
  totalCount?: number;
}

/**
 * 获取日工作实绩列表 *
 * 前端后端 /oa/doc-sum/day/list
 */
export function getDayAdAndDocSumList(params: DocSumQuery): Promise<DocSumResponse> {
  return request.post('/oa/doc-sum/day/list', params);
}

/**
 * 更新日工作实绩 *
 * 前端后端 /oa/doc-sum/day
 */
export function updateDayDocSum(data: { id: string; content: string }): Promise<any> {
  return request.post('/oa/doc-sum/day', data);
}

/**
 * 获取周工作实绩列表 *
 * 前端后端 /oa/doc-sum/week/list
 */
export function getWeekAdAndDocSumList(params: DocSumQuery): Promise<DocSumResponse> {
  return request.post('/oa/doc-sum/week/list', params);
}

/**
 * 更新周工作实绩 *
 * 前端后端 /oa/doc-sum/week
 */
export function updateWeekDocSum(data: { id: string; content: string }): Promise<any> {
  return request.post('/oa/doc-sum/week', data);
}

/**
 * 获取月工作实绩列表 *
 * 前端后端 /oa/doc-sum/month/list
 */
export function getMonthAdAndDocSumList(params: DocSumQuery): Promise<DocSumResponse> {
  return request.post('/oa/doc-sum/month/list', params);
}

/**
 * 更新月工作实绩（复用周实绩接口）
 * 前端后端 /oa/doc-sum/week
 */
export function updateMonthDocSum(data: { id: string; content: string }): Promise<any> {
  return request.post('/oa/doc-sum/week', data);
}

/**
 * 获取季度工作实绩列表
 * 前端后端 /oa/doc-sum/quarter/list
 */
export function getQuarterAdAndDocSumList(params: DocSumQuery): Promise<DocSumResponse> {
  return request.post('/oa/doc-sum/quarter/list', params);
}

/**
 * 更新季度工作实绩
 * 前端后端 /oa/doc-sum/quarter
 */
export function updateQuarterDocSum(data: { id: string; content: string }): Promise<any> {
  return request.post('/oa/doc-sum/quarter', data);
}
