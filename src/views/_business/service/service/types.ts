/**
 * 服务管理模块 - 类型定义
 * @author chenweihua
 */

/** 服务专题实体 */
export interface ServiceSpecialDTO {
  id?: string;
  comprehensiveName?: string;
  comprehensiveColumnId?: string;
  comprehensiveColumnName?: string;
  comprehensiveType?: string;
  comprehensiveTypeName?: string;
  comprehensiveImage?: string;
  showRight?: '0' | '1';
  headTitle?: string;
  headColor?: string;
  headWidth?: string;
  headHeight?: string;
  headImage?: string;
  headContent?: string;
  headType?: string;
  headBackgroundType?: '0' | '1';
  headGradient?: string;
  tabType?: string;
  rightType?: string;
  backgroundType?: '0' | '1';
  gradient?: string;
  userList?: string;
  deptList?: string;
  roleList?: string;
  router?: string;
  createName?: string;
  createBy?: string;
  createTime?: string;
  updateBy?: string;
  updateTime?: string;
}

/** 办事专题实体 */
export interface WorkSpecialDTO {
  id?: string;
  name?: string;
  columnId?: string;
  columnName?: string;
  type?: string;
  typeName?: string;
  image?: string;
  logo?: string;
  backgroundType?: '0' | '1';
  gradient?: string;
  showRight?: '0' | '1';
  applicationId?: string;
  classification?: string;
  defaultApp?: string;
  menuId?: string;
  style?: string;
  roleButton?: string;
  userList?: string;
  deptList?: string;
  roleList?: string;
  router?: string;
  createName?: string;
  createBy?: string;
  createTime?: string;
  updateBy?: string;
  updateTime?: string;
}

/** 栏目实体 */
export interface ColumnDTO {
  id?: string;
  name?: string;
  moduleId?: string;
}

/** 分类实体 */
export interface ClassifyDTO {
  id?: string;
  name?: string;
  columnId?: string;
}

/** 头部设置项 */
export interface HeadSettingItem {
  id?: string;
  type: '1' | '2';
  title?: string;
  name?: string;
  icon?: string;
  webIcon?: string;
  fileList?: UploadFile[];
  btnType?: string;
  btnColor?: string;
  color?: string;
  appName?: string;
  appId?: string;
  position?: string;
  showDetail?: boolean;
  num?: number;
}

/** Tab设置项 */
export interface TabSettingItem {
  tabName: string;
  tabList: TabContentItem[];
}

/** Tab内容项 */
export interface TabContentItem {
  title: string;
  fontSize?: string;
  backgroundColor?: string;
  titleColor?: string;
  content?: string;
  fileList?: UploadFile[];
  appList: AppListItem[];
}

/** 应用列表项 */
export interface AppListItem {
  type: '1' | '2' | '3';
  name?: string;
  appName?: string;
  btnType?: string;
  btnColor?: string;
  color?: string;
  icon?: string;
  fileList?: UploadFile[];
  appId?: string;
  id?: string;
  columnId?: string;
  num?: number;
}

/** 右区设置项 */
export interface RightSettingItem {
  title?: string;
  fontSize?: string;
  fontColor?: string;
  tabName?: string;
  content?: string;
  btnList: AppListItem[];
}

/** 平台应用项 */
export interface PlatformAppItem {
  type: '1' | '2' | '3' | '4';
  name?: string;
  color?: string;
  icon?: string;
  appName?: string;
  appId?: string;
  webIcon?: string;
  fileList?: UploadFile[];
  position?: string;
  columnId?: string;
  classId?: string;
  classifyList?: ClassifyDTO[];
  rollType?: 'vertical' | 'horizontal';
  size?: number;
  menuId?: string;
  articleList?: ArticleDTO[];
}

/** 文章实体 */
export interface ArticleDTO {
  infoId?: string;
  articleTitle?: string;
}

/** 上传文件 */
export interface UploadFile {
  uid: number;
  name?: string;
  url: string;
  status: 'done' | 'uploading' | 'error';
}

/** 渐变色配置 */
export interface GradientConfig {
  type: 'linear';
  degree: number;
  points: GradientPoint[];
  style?: string;
}

/** 渐变色节点 */
export interface GradientPoint {
  left: number;
  red: number;
  green: number;
  blue: number;
  alpha: number;
}

/** 位置选项 */
export interface PositionOption {
  key: string;
  value: string;
  label: string;
}

/** 默认应用配置 */
export interface DefaultAppConfig {
  type: '0' | '1';
  appName?: string;
  idList?: string | string[];
  roleButton: number[];
  rows?: string;
}

/** 菜单类型项 */
export interface MenuTypeItem {
  id: string;
  name: string;
}

/** 应用分组项 */
export interface GroupSelectItem {
  key?: string;
  value: string;
  title: string;
}

/** 服务列表查询参数 */
export interface ServiceListParams {
  pageNo?: number;
  pageSize?: number;
  keyword?: string;
  comprehensiveColumnId?: string;
  comprehensiveType?: string;
}

/** 办事专题列表查询参数 */
export interface WorkSpecialListParams {
  pageNo?: number;
  pageSize?: number;
  keyword?: string;
  columnId?: string;
  type?: string;
}

/** 服务专题保存参数 */
export interface ServiceSpecialSaveParams {
  id?: string;
  comprehensiveName: string;
  comprehensiveColumnId?: string;
  comprehensiveColumnName?: string;
  comprehensiveType?: string;
  comprehensiveTypeName?: string;
  comprehensiveImage?: string;
  showRight?: '0' | '1';
  headTitle?: string;
  headColor?: string;
  headWidth?: string;
  headHeight?: string;
  headContent?: string;
  headImage?: string;
  backgroundType?: '0' | '1';
  gradient?: string;
  headBackgroundType?: '0' | '1';
  headGradient?: string;
  headType: string;
  tabType: string;
  rightType: string;
  userList?: string;
  deptList?: string;
  roleList?: string;
}

/** 办事专题保存参数 */
export interface WorkSpecialSaveParams {
  id?: string;
  name: string;
  columnId?: string;
  columnName?: string;
  type?: string;
  typeName?: string;
  classification: string;
  defaultApp: string;
  applicationId: string;
  image?: string;
  backgroundType?: '0' | '1';
  gradient?: string;
  showRight?: '0' | '1';
  logo?: string;
  menuId?: string;
  style?: string;
  roleButton?: string;
  userList?: string;
  deptList?: string;
  roleList?: string;
}

// ==================== 服务详情相关类型 ====================

/** 服务详情页Tab类型 */
export type ServiceDetailTabType = 'intro' | 'reviews' | 'workorders' | 'consult';

/** 服务基本信息 */
export interface ServiceBaseInfo {
  id?: string | number;
  name?: string;
  categoryId?: string;
  categoryName?: string;
  description?: string;
  price?: number;
  priceUnit?: string;
  coverImage?: string;
  images?: string[];
  tags?: string[];
  serviceHours?: string;
  contactPhone?: string;
  contactPerson?: string;
  provider?: string;
  status?: number;
  viewCount?: number;
  favoriteCount?: number;
  rating?: number;
  reviewCount?: number;
}

/** 服务评价实体 */
export interface ServiceReviewDTO {
  id?: string | number;
  serviceId?: string | number;
  userId?: string | number;
  userName?: string;
  userAvatar?: string;
  rating?: number;
  content?: string;
  images?: string[];
  reply?: string;
  replyTime?: string;
  createTime?: string;
  status?: number;
}

/** 服务工单实体 */
export interface ServiceWorkOrderDTO {
  id?: string | number;
  serviceId?: string | number;
  serviceName?: string;
  orderNo?: string;
  title?: string;
  description?: string;
  status?: number;
  statusName?: string;
  priority?: number;
  priorityName?: string;
  assigneeName?: string;
  createUserName?: string;
  createTime?: string;
  updateTime?: string;
  finishTime?: string;
}

/** 服务咨询实体 */
export interface ServiceConsultDTO {
  id?: string | number;
  serviceId?: string | number;
  userId?: string | number;
  userName?: string;
  userAvatar?: string;
  question?: string;
  answer?: string;
  answerTime?: string;
  createTime?: string;
  status?: number;
}

/** 评价查询参数 */
export interface ReviewListParams {
  serviceId?: string | number;
  pageNo?: number;
  pageSize?: number;
  rating?: number;
}

/** 工单查询参数 */
export interface WorkOrderListParams {
  serviceId?: string | number;
  pageNo?: number;
  pageSize?: number;
  status?: number;
}

/** 咨询查询参数 */
export interface ConsultListParams {
  serviceId?: string | number;
  pageNo?: number;
  pageSize?: number;
}

/** 收藏参数 */
export interface FavoriteParams {
  serviceId: string | number;
  type?: 'add' | 'remove';
}

/** 申请服务参数 */
export interface ApplyServiceParams {
  serviceId: string | number;
  name?: string;
  phone?: string;
  description?: string;
  expectDate?: string;
}
