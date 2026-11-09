/**
 * 应用管理（/app-admin）独立应用分类 API。
 * 数据落在 sys_app_admin_classify，端点 /sys/appAdminClassify/*，
 * 与 /app-classify 使用的 /sys/appClassify/*（sys_app_classify）完全隔离。
 * 无返回体的接口泛型统一用 null，不用 void（void 作类型实参会被 ESLint 判为非法）。
 */
import { request } from '@/service/request';

/** 应用分类：字段与「新建应用分类」弹窗一一对应，另保留树展示用的兼容别名 */
export interface AppClassify {
  id?: string | number;
  parentId?: string | number;
  parentIds?: string;
  groupName?: string;
  /** 后端按 groupName 同值输出，树展示与 /wecom/apps-standalone 仍在用 */
  classifyName?: string;
  name?: string;
  title?: string;
  classifyCode?: string;
  code?: string;
  sort?: number;
  isShow?: string;
  showFlag?: number;
  showInApps?: string;
  pcShow?: string;
  appShow?: string;
  topping?: string;
  listStyle?: string;
  range?: string;
  briefIntroduction?: string;
  titleColour?: string;
  briefIntroductionColour?: string;
  agencyWork?: string;
  workDone?: string;
  reserveOne?: string;
  reserveTwo?: string;
  reserveTre?: string;
  icon?: string;
  webIcon?: string;
  backgroundImage?: string;
  backgroundColor?: string;
  showImg?: string;
  menuCss?: string;
  navigationCss?: string;
  groupParameter?: string;
  type?: string;
  businessType?: string;
  status?: number;
  remark?: string;
  children?: AppClassify[];
  createTime?: string;
  updateTime?: string;
}

export interface AppClassifySearchParams {
  groupName?: string;
  classifyName?: string;
  parentId?: string | number;
  typeStatus?: string;
}

/** 保存入参：表单全量字段，不做白名单裁剪 */
export interface AppClassifySaveParams extends AppClassify {
  id?: string | number;
}

/** 分类树（后端已按 parentId 组装好 children） */
export function fetchGetAppClassifyTree(params?: AppClassifySearchParams) {
  return request<AppClassify[]>({
    url: '/sys/appAdminClassify/getTree',
    method: 'post',
    data: params ?? {}
  });
}

/** 分类平铺列表 */
export function fetchGetAppClassifyList(params?: AppClassifySearchParams) {
  return request<AppClassify[]>({
    url: '/sys/appAdminClassify/list',
    method: 'get',
    params: params ?? {}
  });
}

/** 分类详情（编辑回显） */
export function fetchGetAppClassifyDetail(id: string | number) {
  return request<AppClassify>({
    url: '/sys/appAdminClassify/get',
    method: 'get',
    params: { id }
  });
}

/**
 * 新增/编辑分类：直接透传表单全量字段。
 * 独立表已覆盖弹窗里的每一个可填项，不再像旧 /sys/appClassify/save 那样只提交 13 个字段。
 */
export function fetchSaveAppClassify(data: AppClassifySaveParams) {
  return request<null>({
    url: '/sys/appAdminClassify/save',
    method: 'post',
    data
  });
}

/** 删除分类（存在子分类时后端会拒绝） */
export function fetchDeleteAppClassify(id: string | number) {
  return request<null>({
    url: '/sys/appAdminClassify/del',
    method: 'post',
    params: { id }
  });
}

/** 批量删除分类 */
export function fetchBatchDeleteAppClassify(ids: Array<string | number>) {
  return request<null>({
    url: '/sys/appAdminClassify/delBatch',
    method: 'post',
    data: ids
  });
}

/** 按 ID 列表查询分类 */
export function fetchGetAppClassifyByIds(ids: Array<string | number>) {
  return request<AppClassify[]>({
    url: '/sys/appAdminClassify/getListByIds',
    method: 'get',
    params: { ids: ids.join(',') }
  });
}
