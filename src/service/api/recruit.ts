/**
 * 招聘管理 API 接口封装
 * 对应后端 /oa/recruit 模块
 * @author chenweihua
 */
import { request } from '@/service/request';

// API基础路径
const BASE_URL = '/oa/recruit';

/** 招聘信息 */
export interface RecruitPost {
  id: number | string;
  /** 岗位名称 */
  postName: string;
  /** 岗位编码 */
  postCode?: string;
  /** 招聘人数 */
  recruitNum?: number;
  /** 已投递人数 */
  applyNum?: number;
  /** 薪资范围-最小 */
  salaryMin?: number;
  /** 薪资范围-最大 */
  salaryMax?: number;
  /** 薪资单位（月薪或年薪） */
  salaryUnit?: string;
  /** 工作地点 */
  workAddress?: string;
  /** 岗位类型（全职/兼职/实习） */
  postType?: string;
  /** 学历要求 */
  education?: string;
  /** 工作经验 */
  workExperience?: string;
  /** 年龄要求 */
  ageRequirement?: string;
  /** 岗位描述 */
  postDescription?: string;
  /** 任职要求 */
  requirements?: string;
  /** 福利待遇 */
  benefits?: string;
  /** 联系方式 */
  contact?: string;
  /** 联系邮箱 */
  contactEmail?: string;
  /** 联系电话 */
  contactPhone?: string;
  /** 招聘状态（0-下架 1-招聘中 2-已招满） */
  status?: number | string;
  /** 置顶状态 */
  isTop?: number;
  /** 浏览次数 */
  viewCount?: number;
  /** 发布时间 */
  publishStartTime?: string;
  /** 发布结束时间 */
  publishEndTime?: string;
  /** 创建时间 */
  createTime?: string;
  /** 更新时间 */
  updateTime?: string;
  /** 备注 */
  remark?: string;
  [key: string]: unknown;
}

/** 简历信息 */
export interface Resume {
  id: number | string;
  /** 求职者姓名 */
  name: string;
  /** 性别 */
  sex?: string;
  /** 年龄 */
  age?: number;
  /** 联系电话 */
  phone: string;
  /** 邮箱 */
  email?: string;
  /** 最高学历 */
  education?: string;
  /** 毕业院校 */
  school?: string;
  /** 所学专业 */
  major?: string;
  /** 工作年限 */
  workYears?: number;
  /** 当前公司 */
  currentCompany?: string;
  /** 当前岗位 */
  currentPosition?: string;
  /** 期望薪资-最小 */
  expectedSalaryMin?: number;
  /** 期望薪资-最大 */
  expectedSalaryMax?: number;
  /** 期望岗位 */
  expectedPosition?: string;
  /** 期望工作地点 */
  expectedLocation?: string;
  /** 简历文件路径 */
  resumeFile?: string;
  /** 简历文件名 */
  resumeFileName?: string;
  /** 应聘岗位 */
  targetPostId?: number | string;
  /** 应聘岗位名称 */
  targetPostName?: string;
  /** 个人优势 */
  selfEvaluation?: string;
  /** 工作经历 */
  workExperience?: string;
  /** 项目经历 */
  projectExperience?: string;
  /** 审核状态（0-待审核 1-通过 2-未通过） */
  auditStatus?: number | string;
  /** 审核意见 */
  auditOpinion?: string;
  /** 投递时间 */
  applyTime?: string;
  /** 笔试时间 */
  interviewTime?: string;
  /** 创建时间 */
  createTime?: string;
  /** 更新时间 */
  updateTime?: string;
  /** 备注 */
  remark?: string;
  [key: string]: unknown;
}

/** 招聘信息查询参数 */
export interface RecruitQuery {
  pageNum?: number;
  pageSize?: number;
  name?: string;
  postName?: string;
  postType?: string;
  workAddress?: string;
  salaryMin?: number;
  salaryMax?: number;
  status?: number | string;
  keyword?: string;
}

/** 简历查询参数 */
export interface ResumeQuery {
  pageNum?: number;
  pageSize?: number;
  name?: string;
  phone?: string;
  targetPostId?: number | string;
  auditStatus?: number | string;
  applyTimeStart?: string;
  applyTimeEnd?: string;
  keyword?: string;
}

/** 招聘信息列表响应 */
export interface RecruitListResponse {
  code: number;
  msg?: string;
  data?: {
    list?: RecruitPost[];
    rows?: RecruitPost[];
    total?: number;
    totalCount?: number;
    pageNum?: number;
    pageSize?: number;
  };
}

/** 招聘信息详情响应 */
export interface RecruitDetailResponse {
  code: number;
  msg?: string;
  data?: RecruitPost;
}

/** 简历列表响应 */
export interface ResumeListResponse {
  code: number;
  msg?: string;
  data?: {
    list?: Resume[];
    rows?: Resume[];
    total?: number;
    totalCount?: number;
    pageNum?: number;
    pageSize?: number;
  };
}

/** 简历详情响应 */
export interface ResumeDetailResponse {
  code: number;
  msg?: string;
  data?: Resume;
}

// ============================================================
// 招聘信息 API
// ============================================================

/** 获取招聘信息列表 */
export function fetchRecruitList(params?: RecruitQuery) {
  return request<RecruitListResponse>({
    url: `${BASE_URL}/post/list`,
    method: 'get',
    params
  });
}

/** 获取招聘信息详情 */
export function fetchRecruitDetail(id: number | string) {
  return request<RecruitDetailResponse>({
    url: `${BASE_URL}/post/${id}`,
    method: 'get'
  });
}

/** 新增招聘信息 */
export function fetchCreateRecruit(data: Partial<RecruitPost>) {
  return request<{ code: number; msg?: string }>({
    url: `${BASE_URL}/post`,
    method: 'post',
    data
  });
}

/** 更新招聘信息 */
export function fetchUpdateRecruit(data: Partial<RecruitPost>) {
  return request<{ code: number; msg?: string }>({
    url: `${BASE_URL}/post`,
    method: 'put',
    data
  });
}

/** 删除招聘信息 */
export function fetchDeleteRecruit(id: number | string) {
  return request<{ code: number; msg?: string }>({
    url: `${BASE_URL}/post/${id}`,
    method: 'delete'
  });
}

/** 更新招聘信息状态 */
export function fetchUpdateRecruitStatus(id: number | string, status: number | string) {
  return request<{ code: number; msg?: string }>({
    url: `${BASE_URL}/post/${id}/status`,
    method: 'put',
    params: { status }
  });
}

/** 获取公开招聘信息列表（无需登录） */
export function fetchPublicRecruitList(params?: RecruitQuery) {
  return request<RecruitListResponse>({
    url: `${BASE_URL}/post/public/list`,
    method: 'get',
    params
  });
}

/** 获取公开招聘信息详情（无需登录） */
export function fetchPublicRecruitDetail(id: number | string) {
  return request<RecruitDetailResponse>({
    url: `${BASE_URL}/post/public/${id}`,
    method: 'get'
  });
}

/** 获取热门岗位 */
export function fetchHotRecruitList(params?: { limit?: number }) {
  return request<RecruitListResponse>({
    url: `${BASE_URL}/post/hot`,
    method: 'get',
    params
  });
}

// ============================================================
// 简历管理 API
// ============================================================

/** 获取简历列表 */
export function fetchResumeList(params?: ResumeQuery) {
  return request<ResumeListResponse>({
    url: `${BASE_URL}/resume/list`,
    method: 'get',
    params
  });
}

/** 获取简历详情 */
export function fetchResumeDetail(id: number | string) {
  return request<ResumeDetailResponse>({
    url: `${BASE_URL}/resume/${id}`,
    method: 'get'
  });
}

/** 提交简历 */
export function fetchSubmitResume(data: Partial<Resume>) {
  return request<{ code: number; msg?: string }>({
    url: `${BASE_URL}/resume`,
    method: 'post',
    data
  });
}

/** 更新简历 */
export function fetchUpdateResume(data: Partial<Resume>) {
  return request<{ code: number; msg?: string }>({
    url: `${BASE_URL}/resume`,
    method: 'put',
    data
  });
}

/** 删除简历 */
export function fetchDeleteResume(id: number | string) {
  return request<{ code: number; msg?: string }>({
    url: `${BASE_URL}/resume/${id}`,
    method: 'delete'
  });
}

/** 审核简历 */
export function fetchAuditResume(id: number | string, auditStatus: number | string, auditOpinion?: string) {
  return request<{ code: number; msg?: string }>({
    url: `${BASE_URL}/resume/${id}/audit`,
    method: 'put',
    data: { auditStatus, auditOpinion }
  });
}

/** 获取我的投递记录 */
export function fetchMyResumeList(params?: ResumeQuery) {
  return request<ResumeListResponse>({
    url: `${BASE_URL}/resume/my`,
    method: 'get',
    params
  });
}

/** 取消投递 */
export function fetchCancelApply(id: number | string) {
  return request<{ code: number; msg?: string }>({
    url: `${BASE_URL}/resume/${id}/cancel`,
    method: 'put'
  });
}

/** 获取简历统计 */
export function fetchResumeStatistics() {
  return request<{
    code: number;
    data?: {
      total: number;
      pending: number;
      passed: number;
      rejected: number;
      todayApply: number;
    };
  }>({
    url: `${BASE_URL}/resume/statistics`,
    method: 'get'
  });
}

// ============================================================
// 公共字典 API
// ============================================================

/** 获取岗位类型列表 */
export function fetchPostTypeList() {
  return request<{ code: number; data?: Array<{ value: string; label: string }> }>({
    url: '/system/dict/data/type/recruit_post_type',
    method: 'get'
  });
}

/** 获取学历要求列表 */
export function fetchEducationList() {
  return request<{ code: number; data?: Array<{ value: string; label: string }> }>({
    url: '/system/dict/data/type/sys_education',
    method: 'get'
  });
}

/** 获取工作年限列表 */
export function fetchWorkYearsList() {
  return request<{ code: number; data?: Array<{ value: string; label: string }> }>({
    url: '/system/dict/data/type/work_years',
    method: 'get'
  });
}

/** 获取薪资单位列表 */
export function fetchSalaryUnitList() {
  return request<{ code: number; data?: Array<{ value: string; label: string }> }>({
    url: '/system/dict/data/type/salary_unit',
    method: 'get'
  });
}
