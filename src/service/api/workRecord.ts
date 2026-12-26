/**
 * 工作记录 API
 * 对接后端 D:\20250122\oa\flowengine-reborn\RuoYi-Vue-Plus-5.X
 */
import type { FlatResponseData } from '@sa/axios';
import type {
  CheckinTypeOption,
  DayRecordSearchParams,
  DayWorkRecord,
  MonthRecordSearchParams,
  MonthWorkRecord,
  QuarterRecordSearchParams,
  QuarterWorkRecord,
  UpdateRecordContentParams,
  WeekRecordSearchParams,
  WeekWorkRecord,
  WorkRecordListResponse
} from '@/types/api/workRecord';
import { request } from '../request';

/**
 * 获取考勤类型列表
 * 后端 /system/dict/data/type/{dictType}
 */
export function fetchCheckinType(): Promise<FlatResponseData<unknown, CheckinTypeOption[]>> {
  return request<CheckinTypeOption[]>({
    url: '/system/dict/data/type/clockInType',
    method: 'get'
  });
}

/**
 * 获取日工作总结记录列表
 * 后端 /oa/doc-sum/day/list
 */
export function fetchDayWorkRecordList(
  data: DayRecordSearchParams
): Promise<FlatResponseData<unknown, WorkRecordListResponse<DayWorkRecord>>> {
  return request<WorkRecordListResponse<DayWorkRecord>>({
    url: '/oa/doc-sum/day/list',
    method: 'post',
    data
  });
}

/**
 * 更新日工作总结
 * 后端 /oa/doc-sum/day
 */
export function updateDayWorkRecord(
  data: UpdateRecordContentParams
): Promise<FlatResponseData<unknown, unknown>> {
  return request({
    url: '/oa/doc-sum/day',
    method: 'post',
    data
  });
}

/**
 * 获取周工作总结记录列表
 * 后端 /oa/doc-sum/week/list
 */
export function fetchWeekWorkRecordList(
  data: WeekRecordSearchParams
): Promise<FlatResponseData<unknown, WorkRecordListResponse<WeekWorkRecord>>> {
  return request<WorkRecordListResponse<WeekWorkRecord>>({
    url: '/oa/doc-sum/week/list',
    method: 'post',
    data
  });
}

/**
 * 更新周工作总结
 * 后端 /oa/doc-sum/week
 */
export function updateWeekWorkRecord(
  data: UpdateRecordContentParams
): Promise<FlatResponseData<unknown, unknown>> {
  return request({
    url: '/oa/doc-sum/week',
    method: 'post',
    data
  });
}

/**
 * 获取月工作总结记录列表
 * 后端 /oa/doc-sum/month/list
 */
export function fetchMonthWorkRecordList(
  data: MonthRecordSearchParams
): Promise<FlatResponseData<unknown, WorkRecordListResponse<MonthWorkRecord>>> {
  return request<WorkRecordListResponse<MonthWorkRecord>>({
    url: '/oa/doc-sum/month/list',
    method: 'post',
    data
  });
}

/**
 * 更新月工作总结
 * 后端 /oa/doc-sum/week
 */
export function updateMonthWorkRecord(
  data: UpdateRecordContentParams
): Promise<FlatResponseData<unknown, unknown>> {
  return request({
    url: '/oa/doc-sum/week',
    method: 'post',
    data
  });
}

/**
 * 获取季度工作实绩列表
 * 后端 /oa/doc-sum/quarter/list
 */
export function fetchQuarterWorkRecordList(
  data: QuarterRecordSearchParams
): Promise<FlatResponseData<unknown, WorkRecordListResponse<QuarterWorkRecord>>> {
  return request<WorkRecordListResponse<QuarterWorkRecord>>({
    url: '/oa/doc-sum/quarter/list',
    method: 'post',
    data
  });
}

/**
 * 更新季度工作实绩
 * 后端 /oa/doc-sum/quarter
 */
export function updateQuarterWorkRecord(
  data: UpdateRecordContentParams
): Promise<FlatResponseData<unknown, unknown>> {
  return request({
    url: '/oa/doc-sum/quarter',
    method: 'post',
    data
  });
}
