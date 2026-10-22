/**
 * 专题系统 API
 * @author chenweihua
 * @description 与后端 RuoYi-Vue-Plus-5.X SpecialController 接口对齐
 * @description 后端路径: /business/special/*
 */
import { request } from '@/service/request';
import { useAuthStore } from '@/store/modules/auth';

// ============================================================
// 类型定义
// ============================================================

export interface Special {
  id: string;
  name: string;
  cover?: string;
  coverImage?: string;
  url?: string;
  type?: string;
  title?: string;
  subTitle?: string;
  synopsis?: string;
  content?: string;
  studyCount?: number;
  viewCount?: number;
  likeCount?: number;
  labelOne?: string;
  labelTwo?: string;
  labelTree?: string;
  author?: string;
  authorAvatar?: string;
  authorSignature?: string;
  followerCount?: number;
  followingCount?: number;
  classifyCode?: string;
  enableAuth?: string;
  authDeptIds?: string;
  authUserIds?: string;
  auditStatus?: string;
  auditRemark?: string;
  specialUserList?: SpecialUser[];
  specialOfficeList?: SpecialOffice[];
  specialRoleList?: SpecialRole[];
  dataFileList?: DataFile[];
  isCollected?: boolean;
  status?: string;
  sortOrder?: number;
}

export interface SpecialUser {
  id?: string;
  userId: string | number;
}

export interface SpecialOffice {
  id?: string;
  officeId: string | number;
}

export interface SpecialRole {
  id?: string;
  roleId: string | number;
}

export interface DataFile {
  id?: string;
  fileName: string;
  filePath: string;
  fileSize?: string | number;
  fileType?: string;
  sortOrder?: number;
}

export interface SpecialClassify {
  id: string;
  name: string;
  code: string;
  icon?: string;
  description?: string;
  sortOrder?: number;
  status?: string;
  specialType?: string;
}

export interface SpecialBanner {
  id: string;
  title: string;
  imageUrl: string;
  linkUrl?: string;
  specialId?: string;
  specialType?: string;
  sortOrder?: number;
  position?: string;
  status?: string;
  linkType?: string;
  target?: string;
  startTime?: string;
  endTime?: string;
  remark?: string;
}

export interface SpecialQuery {
  type?: string;
  specialType?: string;
  classifyCode?: string;
  name?: string;
  status?: string;
  auditStatus?: string;
  pageNo?: number;
  pageSize?: number;
}

export interface PageResult<T> {
  records: T[];
  total: number;
  size: number;
  current: number;
}

export interface SpecialResponse {
  code: number;
  msg: string;
  data: Special[];
  totalCount?: number;
}

/**
 * 专题类型枚举
 */
export type SpecialType = 'service' | 'work' | 'app';

/**
 * 专题分类编码枚举
 */
export type ClassifyCode = 'recommend' | 'latest' | 'hot';

// ============================================================
// 统一专题 API
// ============================================================

/**
 * 分页查询专题
 * @see Backend: GET /business/special/page
 */
export function pageSpecial(params: SpecialQuery) {
  return request<PageResult<Special>>({
    url: '/business/special/page',
    method: 'get',
    params
  });
}

/**
 * 获取专题详情（包括关联数据）
 * @see Backend: GET /business/special/detail
 */
export function getSpecialDetail(id: string, specialType: string) {
  return request<Special>({
    url: '/business/special/detail',
    method: 'get',
    params: { id, specialType }
  });
}

/**
 * 保存专题（统一接口）
 * @see Backend: POST /business/special
 */
export function saveSpecial(data: Partial<Special> & { specialType: string }) {
  return request<void>({
    url: '/business/special',
    method: 'post',
    data
  });
}

/**
 * 删除专题（统一接口）
 * @see Backend: DELETE /business/special
 */
export function deleteSpecial(id: string, specialType: string) {
  return request<void>({
    url: '/business/special',
    method: 'delete',
    params: { id, specialType }
  });
}

/**
 * 审核专题
 * @see Backend: POST /business/special/audit
 */
export function auditSpecial(data: { id: string; specialType: string; auditStatus: string; auditRemark?: string }) {
  return request<void>({
    url: '/business/special/audit',
    method: 'post',
    data
  });
}

/**
 * 增加浏览次数
 * @see Backend: POST /business/special/view/{id}
 */
export function incrementViewCount(id: string, specialType: string) {
  return request<void>({
    url: `/business/special/view/${id}`,
    method: 'post',
    params: { specialType }
  });
}

/**
 * 增加点赞次数
 * @see Backend: POST /business/special/like/{id}
 */
export function incrementLikeCount(id: string, specialType: string) {
  return request<void>({
    url: `/business/special/like/${id}`,
    method: 'post',
    params: { specialType }
  });
}

// ============================================================
// 专题分类 API
// ============================================================

/**
 * 获取所有启用的专题分类
 * @see Backend: GET /business/special/classify/enabled
 */
export function getEnabledClassifyList() {
  return request<SpecialClassify[]>({
    url: '/business/special/classify/enabled',
    method: 'get'
  });
}

/**
 * 获取专题分类列表
 * @see Backend: GET /business/special/classify/list
 */
export function getClassifyList() {
  return request<SpecialClassify[]>({
    url: '/business/special/classify/list',
    method: 'get'
  });
}

/**
 * 根据专题类型获取分类
 * @see Backend: GET /business/special/classify/list/{specialType}
 */
export function getClassifyListByType(specialType: string) {
  return request<SpecialClassify[]>({
    url: `/business/special/classify/list/${specialType}`,
    method: 'get'
  });
}

/**
 * 获取专题分类详情
 * @see Backend: GET /business/special/classify/{id}
 */
export function getClassifyById(id: string) {
  return request<SpecialClassify>({
    url: `/business/special/classify/${id}`,
    method: 'get'
  });
}

/**
 * 保存专题分类
 * @see Backend: POST /business/special/classify
 */
export function saveClassify(data: Partial<SpecialClassify>) {
  return request<void>({
    url: '/business/special/classify',
    method: 'post',
    data
  });
}

/**
 * 删除专题分类
 * @see Backend: DELETE /business/special/classify/{id}
 */
export function deleteClassify(id: string) {
  return request<void>({
    url: `/business/special/classify/${id}`,
    method: 'delete'
  });
}

// ============================================================
// 专题轮播图 API
// ============================================================

/**
 * 获取首页轮播图
 * @see Backend: GET /business/special/banner/index
 */
export function getIndexBanners() {
  return request<SpecialBanner[]>({
    url: '/business/special/banner/index',
    method: 'get'
  });
}

/**
 * 获取指定位置轮播图
 * @see Backend: GET /business/special/banner/position/{position}
 */
export function getBannersByPosition(position: string) {
  return request<SpecialBanner[]>({
    url: `/business/special/banner/position/${position}`,
    method: 'get'
  });
}

/**
 * 获取所有轮播图（管理端）
 * @see Backend: GET /business/special/banner/list
 */
export function getBannerList(position?: string) {
  return request<SpecialBanner[]>({
    url: '/business/special/banner/list',
    method: 'get',
    params: { position }
  });
}

/**
 * 获取轮播图详情
 * @see Backend: GET /business/special/banner/{id}
 */
export function getBannerById(id: string) {
  return request<SpecialBanner>({
    url: `/business/special/banner/${id}`,
    method: 'get'
  });
}

/**
 * 保存轮播图
 * @see Backend: POST /business/special/banner
 */
export function saveBanner(data: Partial<SpecialBanner>) {
  return request<void>({
    url: '/business/special/banner',
    method: 'post',
    data
  });
}

/**
 * 删除轮播图
 * @see Backend: DELETE /business/special/banner/{id}
 */
export function deleteBanner(id: string) {
  return request<void>({
    url: `/business/special/banner/${id}`,
    method: 'delete'
  });
}

// ============================================================
// 专题管理 API（按类型）
// ============================================================

/**
 * 获取服务专题列表
 * @see Backend: GET /business/special/service/list
 */
export function getServiceSpecialList() {
  return request<Special[]>({
    url: '/business/special/service/list',
    method: 'get'
  });
}

/**
 * 获取服务专题详情
 * @see Backend: GET /business/special/service/{id}
 */
export function getServiceSpecialById(id: string) {
  return request<Special>({
    url: `/business/special/service/${id}`,
    method: 'get'
  });
}

/**
 * 保存服务专题
 * @see Backend: POST /business/special/service
 */
export function saveServiceSpecial(data: Partial<Special>) {
  return request<void>({
    url: '/business/special/service',
    method: 'post',
    data
  });
}

/**
 * 删除服务专题
 * @see Backend: DELETE /business/special/service/{id}
 */
export function deleteServiceSpecial(id: string) {
  return request<void>({
    url: `/business/special/service/${id}`,
    method: 'delete'
  });
}

/**
 * 获取办事专题列表
 * @see Backend: GET /business/special/work/list
 */
export function getWorkSpecialList() {
  return request<Special[]>({
    url: '/business/special/work/list',
    method: 'get'
  });
}

/**
 * 获取办事专题详情
 * @see Backend: GET /business/special/work/{id}
 */
export function getWorkSpecialById(id: string) {
  return request<Special>({
    url: `/business/special/work/${id}`,
    method: 'get'
  });
}

/**
 * 保存办事专题
 * @see Backend: POST /business/special/work
 */
export function saveWorkSpecial(data: Partial<Special>) {
  return request<void>({
    url: '/business/special/work',
    method: 'post',
    data
  });
}

/**
 * 删除办事专题
 * @see Backend: DELETE /business/special/work/{id}
 */
export function deleteWorkSpecial(id: string) {
  return request<void>({
    url: `/business/special/work/${id}`,
    method: 'delete'
  });
}

/**
 * 获取系统专题列表
 * @see Backend: GET /business/special/app/list
 */
export function getAppSpecialList() {
  return request<Special[]>({
    url: '/business/special/app/list',
    method: 'get'
  });
}

/**
 * 获取系统专题详情
 * @see Backend: GET /business/special/app/{id}
 */
export function getAppSpecialById(id: string) {
  return request<Special>({
    url: `/business/special/app/${id}`,
    method: 'get'
  });
}

/**
 * 保存系统专题
 * @see Backend: POST /business/special/app
 */
export function saveAppSpecial(data: Partial<Special>) {
  return request<void>({
    url: '/business/special/app',
    method: 'post',
    data
  });
}

/**
 * 删除系统专题
 * @see Backend: DELETE /business/special/app/{id}
 */
export function deleteAppSpecial(id: string) {
  return request<void>({
    url: `/business/special/app/${id}`,
    method: 'delete'
  });
}

// ============================================================
// 兼容旧API（尽量不要前端调用）
// ============================================================

/**
 * 获取专题列表
 * @deprecated 使用 getServiceSpecialList/getWorkSpecialList/getAppSpecialList 替代
 */
export function getSpecialList(params?: SpecialQuery): Promise<any> {
  const type = params?.type || params?.specialType || 'service';
  return request.get(`/business/special/${type}/list`, { params }) as any;
}

/**
 * 获取专题详情
 * @deprecated 使用 getServiceSpecialById/getWorkSpecialById/getAppSpecialById 替代
 */
export function getSpecialDetailById(id: string): Promise<any> {
  if (id.startsWith('service_')) {
    return getServiceSpecialById(id);
  } else if (id.startsWith('work_')) {
    return getWorkSpecialById(id);
  } else if (id.startsWith('app_')) {
    return getAppSpecialById(id);
  }
  return getServiceSpecialById(id);
}

/**
 * 创建专题
 * @deprecated 使用 saveServiceSpecial/saveWorkSpecial/saveAppSpecial 替代
 */
export function createSpecial(data: Partial<Special>): Promise<any> {
  const type = data.type || 'service';
  return request.post(`/business/special/${type}`, data);
}

/**
 * 更新专题
 * @deprecated 使用 saveServiceSpecial/saveWorkSpecial/saveAppSpecial 替代
 */
export function updateSpecial(id: string, data: Partial<Special>): Promise<any> {
  const type = data.type || 'service';
  return request.put(`/business/special/${type}/${id}`, data);
}

/**
 * 删除专题
 * @deprecated 使用 deleteServiceSpecial/deleteWorkSpecial/deleteAppSpecial 替代
 */
export function deleteSpecialById(id: string): Promise<any> {
  if (id.startsWith('service_')) {
    return deleteServiceSpecial(id);
  } else if (id.startsWith('work_')) {
    return deleteWorkSpecial(id);
  } else if (id.startsWith('app_')) {
    return deleteAppSpecial(id);
  }
  return deleteServiceSpecial(id);
}

/**
 * 获取专题分类
 * @deprecated 使用 getEnabledClassifyList/getClassifyList 替代
 */
export function getSpecialClass(): Promise<any> {
  return getEnabledClassifyList() as any;
}

/**
 * 收藏/取消收藏专题
 */
export function collectOrCancel(id: string, action: 'collect' | 'cancel'): Promise<any> {
  console.warn('收藏功能需要后端支持');
  return Promise.resolve({ code: 0, msg: '收藏功能待开发' });
}

/**
 * 分享专题
 */
export function shareSpecial(id: string, shareType: string): Promise<any> {
  console.warn('分享功能需要后端支持');
  return Promise.resolve({ code: 0, msg: '分享功能待开发' });
}

/**
 * 生成分享图片
 */
export function generateShareImage(id: string): Promise<any> {
  console.warn('生成分享图片功能需要后端支持');
  return Promise.resolve({ code: 0, msg: '生成分享图片功能待开发' });
}

/**
 * 下载附件
 */
export function downloadFile(fileName: string, filePath: string): Promise<any> {
  return request.get('/common/download', {
    params: { fileName, filePath },
    responseType: 'blob'
  });
}

// ============================================================
// 权限过滤功能
// ============================================================

/**
 * 权限过滤 - 检查用户是否有权限访问专题
 * @param special 专题对象
 * @returns 是否有权限
 */
export function checkSpecialPermission(special: Special): boolean {
  try {
    // 身份只从 store 取：原先的 localStorage.getItem('pinia') 是死兜底 ——
    // 主应用并未启用 pinia 持久化插件，该键恒为 null，回退 {} 后 auth 为 undefined，
    // 于是这个「权限过滤」在所有情况下都直接 return true，等于没有过滤。
    const authStore = useAuthStore();

    const currentUserId = authStore?.userInfo?.user?.userId;
    const currentDeptId = authStore?.userInfo?.user?.deptId;
    const currentRoles = authStore?.userInfo?.roles || [];

    // 未登录时无法判定归属：放行而不是把用户全部挡在门外。
    // 这与原逻辑的 return true 行为一致，区别在于现在登录用户会真正走到下面的比对。
    if (!currentUserId && !currentDeptId) {
      return true;
    }

    if (
      (!special.specialUserList || special.specialUserList.length === 0) &&
      (!special.specialOfficeList || special.specialOfficeList.length === 0) &&
      (!special.specialRoleList || special.specialRoleList.length === 0)
    ) {
      return true;
    }

    if (special.specialUserList && special.specialUserList.length > 0) {
      const hasUserPermission = special.specialUserList.some(user => String(user.userId) === String(currentUserId));
      if (hasUserPermission) return true;
    }

    if (special.specialOfficeList && special.specialOfficeList.length > 0) {
      const hasDeptPermission = special.specialOfficeList.some(
        office => String(office.officeId) === String(currentDeptId)
      );
      if (hasDeptPermission) return true;
    }

    if (special.specialRoleList && special.specialRoleList.length > 0) {
      const hasRolePermission = special.specialRoleList.some(role =>
        currentRoles.some((r: any) => String(r.roleId || r) === String(role.roleId))
      );
      if (hasRolePermission) return true;
    }

    return false;
  } catch (error) {
    console.error('权限检查失败', error);
    return true;
  }
}

/**
 * 权限过滤 - 对专题列表进行过滤
 * @param specials 专题列表
 * @returns 过滤后的专题列表
 */
export function filterSpecialsByPermission(specials: Special[]): Special[] {
  if (!specials || specials.length === 0) return [];
  return specials.filter(special => checkSpecialPermission(special));
}

/**
 * 获取字典子项列表
 * @deprecated 使用 system/dict/data/type 接口
 */
export function getSubclassListValue(dictType: string): Promise<any> {
  return request.get(`/system/dict/data/type/${dictType}`);
}
