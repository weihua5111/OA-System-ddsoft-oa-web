import { request } from '@/service/request';

/** 获取系统设置数据 */
export function fetchGetSystemConfig() {
  return request<defs.flowengine.SystemConfig>({
    url: '/system/config/getSystemConfig',
    method: 'get'
  });
}

/** 保存系统基础设置（首页Logo/水印/系统配置等） */
export function fetchSaveBasicsConfig(data: Record<string, unknown>) {
  return request<boolean>({
    url: '/system/config/saveBasicsConfig',
    method: 'post',
    data
  });
}

/** 更新系统设置 */
export function fetchUpdateSystemConfig(data: Record<string, unknown>) {
  return request<boolean>({
    url: '/system/config/updateSystemConfig',
    method: 'put',
    data
  });
}

/** 获取首页导航配置 */
export function fetchGetHomePageConfig() {
  return request<Record<string, unknown>>({
    url: '/system/homePage/get',
    method: 'get'
  });
}

/** 保存首页导航配置 */
export function fetchSaveHomePageConfig(data: Record<string, unknown>) {
  return request<boolean>({
    url: '/system/homePage/save',
    method: 'post',
    data
  });
}

/** 获取流程计划列表 - 【对齐trunk application.js: /admin/oa/planning/getAllOaPlanning】 */
export function fetchGetOaPlanning() {
  return request<defs.flowengine.OaPlanning[]>({
    url: '/admin/oa/planning/getAllOaPlanning',
    method: 'get'
  });
}

/** 保存流程计划 - 【对齐trunk application.js: /admin/oa/planning/saveTimePlanning】 */
export function fetchSaveTimePlanning(data: Record<string, unknown>) {
  return request<boolean>({
    url: '/admin/oa/planning/saveTimePlanning',
    method: 'post',
    data
  });
}

/** 保存文件计划 - 【对齐trunk application.js: /admin/oa/planning/saveFilePlanning】 */
export function fetchSaveFilePlanning(data: Record<string, unknown>) {
  return request<boolean>({
    url: '/admin/oa/planning/saveFilePlanning',
    method: 'post',
    data
  });
}

/** 保存用户计划 - 【对齐trunk application.js: /admin/oa/planning/saveUserPlanning】 */
export function fetchSaveUserPlanning(data: Record<string, unknown>) {
  return request<boolean>({
    url: '/admin/oa/planning/saveUserPlanning',
    method: 'post',
    data
  });
}

/** 删除流程计划 - 【对齐trunk application.js: /admin/oa/planning/delPlanning】 */
export function fetchDeletePlanning(id: string | number) {
  return request<boolean>({
    url: '/admin/oa/planning/delPlanning',
    method: 'get',
    params: { id }
  });
}

/** 获取任务提醒配置 - 对齐j前端 /admin/oatask/getTaskNoticeOption */
export function fetchGetTaskNoticeOption() {
  return request<defs.flowengine.TaskNoticeItem[]>({
    url: '/admin/oatask/getTaskNoticeOption',
    method: 'get'
  });
}

/** 保存任务提醒配置 - 对齐j前端 /admin/oatask/saveTaskNoticeOption */
export function fetchSaveTaskNoticeOption(data: defs.flowengine.TaskNoticeItem[]) {
  return request<boolean>({
    url: '/admin/oatask/saveTaskNoticeOption',
    method: 'post',
    data
  });
}

/** 获取任务权限配置 - 对齐j前端 /admin/oatask/getTaskAuth */
export function fetchGetTaskAuth() {
  return request<defs.flowengine.TaskAuth>({
    url: '/admin/oatask/getTaskAuth',
    method: 'get'
  });
}

/** 保存任务权限配置 - 对齐j前端 /admin/oatask/saveTaskAuth */
export function fetchSaveTaskAuth(data: defs.flowengine.TaskAuth) {
  return request<boolean>({
    url: '/admin/oatask/saveTaskAuth',
    method: 'post',
    data
  });
}

/** 获取项目列表（任务设置用）- 对齐j前端 /admin/oaproject/findOaProjectList */
export function fetchGetOaprojectForm() {
  return request<{ id: string | number; name: string }[]>({
    url: '/admin/oaproject/findOaProjectList',
    method: 'get'
  });
}

/** 获取节点列表（任务设置用）- 对齐j前端 /admin/workList/findNodeVoListByUserAccess */
export function fetchFindNodeVoListByUserAccess() {
  return request<{ nodeList: { id: string | number; name: string }[] }[]>({
    url: '/admin/workList/findNodeVoListByUserAccess',
    method: 'get'
  });
}

/** 获取考勤配置 - 对齐j前端使用 /admin/checkin/getCheckInOption */
export function fetchGetCheckInOption() {
  return request<defs.flowengine.CheckInOption>({
    url: '/admin/checkin/getCheckInOption',
    method: 'get'
  });
}

/** 保存考勤配置 - 对齐j前端使用 /admin/checkin/saveCheckInOption */
export function fetchSaveCheckInOption(data: defs.flowengine.CheckInOption) {
  return request<boolean>({
    url: '/admin/checkin/saveCheckInOption',
    method: 'post',
    data
  });
}

/** 获取应用Logo */
export function fetchGetAppLogo() {
  return request<string>({
    url: '/system/config/getAppLogo',
    method: 'get'
  });
}

/** 保存应用Logo */
export function fetchSaveAppLogo(data: { loginIcon: string }) {
  return request<boolean>({
    url: '/system/config/saveAppLogo',
    method: 'post',
    data
  });
}

// 设置默认菜单
export function fetchSetDefaultMenu(menuId: string | number) {
  return request<boolean>({
    url: '/system/menu/setDefaultMenu',
    method: 'post',
    params: { menuId }
  });
}

/** 获取登录注册配置 */
export function fetchGetRegisterSettings() {
  return request<defs.flowengine.RegisterSettings>({
    url: '/system/config/getRegisterSettings',
    method: 'get'
  });
}

/** 保存登录注册配置 */
export function fetchSaveRegisterSettings(data: defs.flowengine.RegisterSettings) {
  return request<boolean>({
    url: '/system/config/saveRegisterSettings',
    method: 'post',
    data
  });
}

/** 获取APP版本配置 */
export function fetchGetAppVersion() {
  return request<defs.flowengine.AppVersion>({
    url: '/system/appVersion/getAllVersion',
    method: 'get'
  });
}

/** 保存APP版本配置 */
export function fetchSaveAppVersion(data: defs.flowengine.AppVersion) {
  return request<boolean>({
    url: '/system/appVersion/addVersion',
    method: 'post',
    data
  });
}

/** 获取演示模式配置 */
export function fetchGetDemoModeConfig() {
  return request<defs.flowengine.DemoModeConfig>({
    url: '/system/demo/getDemoModeConfig',
    method: 'get'
  });
}

/** 保存演示模式配置 */
export function fetchSaveDemoModeConfig(data: {
  enabled?: boolean;
  autoLogin?: boolean;
  defaultAccount?: string;
  defaultPassword?: string;
  showHint?: boolean;
  hintText?: string;
}) {
  return request<void>({
    url: '/system/demo/saveDemoModeConfig',
    method: 'post',
    data
  });
}

/** 查询演示模式是否启用 */
export function fetchIsDemoModeEnabled() {
  return request<boolean>({
    url: '/system/demo/isEnabled',
    method: 'get'
  });
}

/** 启用演示模式 */
export function fetchEnableDemoMode() {
  return request<boolean>({
    url: '/system/demo/enableDemoMode',
    method: 'post'
  });
}

/** 禁用演示模式 */
export function fetchDisableDemoMode() {
  return request<boolean>({
    url: '/system/demo/disableDemoMode',
    method: 'post'
  });
}

/** 获取演示用户列表 */
export function fetchGetDemoUsers() {
  return request<defs.flowengine.DemoUser[]>({
    url: '/system/demo/getAllDemonstrationUser',
    method: 'get'
  });
}

/** 添加演示用户 */
export function fetchAddDemoUser(data: defs.flowengine.DemoUser) {
  return request<boolean>({
    url: '/system/demo/addDemonstrationUser',
    method: 'post',
    data
  });
}

/** 删除演示用户 */
export function fetchDeleteDemoUser(id: string | number) {
  return request<boolean>({
    url: '/system/demo/deleteDemonstrationUser',
    method: 'delete',
    params: { id }
  });
}

/** 获取支付配置 */
export function fetchGetPaymentConfig() {
  return request<defs.flowengine.PaymentConfig>({
    url: '/system/config/getPaymentConfig',
    method: 'get'
  });
}

/** 保存支付配置 */
export function fetchSavePaymentConfig(data: defs.flowengine.PaymentConfig) {
  return request<boolean>({
    url: '/system/config/savePaymentConfig',
    method: 'post',
    data
  });
}

/** 获取公司配置列表 */
export function fetchGetCompanyConfig() {
  return request<defs.flowengine.CompanyConfig[]>({
    url: '/system/config/getCompanyConfig',
    method: 'get'
  });
}

/** 保存公司配置 */
export function fetchSaveCompanyConfig(data: defs.flowengine.CompanyConfig) {
  return request<boolean>({
    url: '/system/config/saveCompanyConfig',
    method: 'post',
    data
  });
}

/** 删除公司配置 */
export function fetchDeleteCompanyConfig(id: string | number) {
  return request<boolean>({
    url: '/system/config/deleteCompanyConfig',
    method: 'delete',
    params: { id }
  });
}

/** 获取订单设置 */
export function fetchGetOrderSetting() {
  return request<defs.flowengine.OrderSetting>({
    url: '/system/config/getOrderSetting',
    method: 'get'
  });
}

/** 保存订单设置 */
export function fetchSaveOrderSetting(data: defs.flowengine.OrderSetting) {
  return request<boolean>({
    url: '/system/config/saveOrderSetting',
    method: 'post',
    data
  });
}

/** 获取微博默认关注配置 */
export function fetchGetWeiboConfig() {
  return request<defs.flowengine.WeiboConfig[]>({
    url: '/system/config/getWeiboConfig',
    method: 'get'
  });
}

/** 保存微博默认关注配置 */
export function fetchSaveWeiboConfig(data: defs.flowengine.WeiboConfig) {
  return request<boolean>({
    url: '/system/config/saveWeiboConfig',
    method: 'post',
    data
  });
}

/** 获取轮播图列表*/
export function fetchGetCarouselList(params: { pageNo: number; pageSize: number }) {
  return request<defs.flowengine.Carousel[]>({
    url: '/system/carousel/list',
    method: 'get',
    params
  });
}

/** 获取应用列表 */
export function fetchGetApplicationList() {
  return request<defs.flowengine.Application[]>({
    url: '/system/application/list',
    method: 'get'
  });
}

/** 获取流程详情页面配置 */
export function fetchGetProcessConfig() {
  return request<defs.flowengine.ProcessConfig>({
    url: '/system/process/getConfig',
    method: 'get'
  });
}

/** 保存流程详情页面配置 */
export function fetchSaveProcessConfig(data: defs.flowengine.ProcessConfig) {
  return request<boolean>({
    url: '/system/process/saveConfig',
    method: 'post',
    data
  });
}

/** 获取样式配置 */
export function fetchGetStyleConfig() {
  return request<defs.flowengine.StyleConfig>({
    url: '/system/style/getConfig',
    method: 'get'
  });
}

/** 保存样式配置 */
export function fetchSaveStyleConfig(data: defs.flowengine.StyleConfig) {
  return request<boolean>({
    url: '/system/style/saveConfig',
    method: 'post',
    data
  });
}

/** 保存的主题配置（用户统一的主题）*/
export function fetchSaveSkinConfig(data: {
  id?: string | number;
  name: string;
  useMemberList: { userId: number; userName: string }[];
  departmentList: { departmentId: number }[];
}) {
  return request<boolean>({
    url: '/system/style/saveSkin',
    method: 'post',
    data
  });
}

/** 删除的主题配置 */
export function fetchDeleteSkinConfig(id: string | number) {
  return request<boolean>({
    url: '/system/style/deleteSkin',
    method: 'delete',
    params: { id }
  });
}

/** 保存客服经理名片 */
export function fetchSaveBusinessCard(card: string) {
  return request<boolean>({
    url: '/system/config/saveBusinessCard',
    method: 'post',
    data: { card }
  });
}

/** 保存浏览器标题栏icon */
export function fetchSaveBrowserTitle(data: { systemTitle: string; systemTitleIcon: string }) {
  return request<boolean>({
    url: '/system/config/saveBrowserTitle',
    method: 'post',
    data
  });
}

/** 保存引导页配置*/
export function fetchSaveBootPageSwitch(data: defs.flowengine.BootPageSwitch) {
  return request<boolean>({
    url: '/system/config/saveBootPageSwitch',
    method: 'post',
    data
  });
}

/** 删除引导页配置*/
export function fetchDeleteBootPageSwitch(id: string | number) {
  return request<boolean>({
    url: '/system/config/deleteBootPageSwitch',
    method: 'delete',
    params: { id }
  });
}

/** 获取短信通知用户 */
export function fetchGetSmsMemberList() {
  return request<defs.flowengine.SmsMember[]>({
    url: '/system/config/getSmsMemberList',
    method: 'get'
  });
}

/** 获取短信通知配置 */
export function fetchGetSmsConfig() {
  return request<defs.flowengine.SmsConfig>({
    url: '/system/config/getSmsConfig',
    method: 'get'
  });
}

/** 保存短信通知配置 */
export function fetchSaveSmsConfig(data: defs.flowengine.SmsConfig) {
  return request<boolean>({
    url: '/system/config/saveSmsConfig',
    method: 'post',
    data
  });
}

/** 获取轮播图详情*/
export function fetchGetCarouselDetail(id: string | number) {
  return request<defs.flowengine.Carousel>({
    url: '/system/carousel/detail',
    method: 'get',
    params: { id }
  });
}

/** 新增轮播图*/
export function fetchAddCarousel(data: defs.flowengine.Carousel) {
  return request<boolean>({
    url: '/system/carousel/add',
    method: 'post',
    data
  });
}

/** 更新轮播图*/
export function fetchUpdateCarousel(data: defs.flowengine.Carousel) {
  return request<boolean>({
    url: '/system/carousel/update',
    method: 'post',
    data
  });
}

/** 删除轮播图*/
export function fetchDeleteCarousel(id: string | number) {
  return request<boolean>({
    url: '/system/carousel/delete',
    method: 'delete',
    params: { id }
  });
}

/** 添加轮播图片 */
export function fetchAddCarouselImage(data: {
  carouselId: string | number;
  name: string;
  imgUrl: string;
  title?: string;
  titleFontSize?: number;
  titleColor?: string;
  titlePosition?: string;
  subtitle?: string;
  sortOrder?: number;
}) {
  return request<boolean>({
    url: '/system/carousel/image/add',
    method: 'post',
    data
  });
}

/** 更新轮播图片 */
export function fetchUpdateCarouselImage(data: {
  id: string | number;
  carouselId: string | number;
  name: string;
  imgUrl: string;
  title?: string;
  titleFontSize?: number;
  titleColor?: string;
  titlePosition?: string;
  subtitle?: string;
  sortOrder?: number;
}) {
  return request<boolean>({
    url: '/system/carousel/image/update',
    method: 'post',
    data
  });
}

/** 删除轮播图片 */
export function fetchDeleteCarouselImage(id: string | number) {
  return request<boolean>({
    url: '/system/carousel/image/delete',
    method: 'delete',
    params: { id }
  });
}

/** 上传轮播图片 */
export function fetchUploadCarouselImage(carouselId: string | number, file: File) {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('carouselId', String(carouselId));
  return request<string>({
    url: '/system/carousel/image/upload',
    method: 'post',
    data: formData,
    headers: { 'Content-Type': 'multipart/form-data' }
  });
}

// ========== 市场管理配置 API ==========

/** 获取市场配置列表 */
export function fetchGetMarketConfigList(params: { pageNo: number; pageSize: number }) {
  return request<{ records: MarketConfig[]; total: number }>({
    url: '/system/marketConfig/list',
    method: 'get',
    params
  });
}

/** 获取市场配置详情 */
export function fetchGetMarketConfig(id: string | number) {
  return request<MarketConfig>({
    url: '/system/marketConfig/detail',
    method: 'get',
    params: { id }
  });
}

/** 保存市场配置 */
export function fetchSaveMarketConfig(data: MarketConfig) {
  return request<boolean>({
    url: '/system/marketConfig/save',
    method: 'post',
    data
  });
}

/** 删除市场配置 */
export function fetchDeleteMarketConfig(id: string | number) {
  return request<boolean>({
    url: '/system/marketConfig/delete',
    method: 'delete',
    params: { id }
  });
}

/** 市场配置类型定义 */
export interface MarketConfig {
  id?: string | number;
  name?: string;
  logo?: string;
  noLogin?: boolean;
  systemColumns?: string;
  marketMenu?: string;
  marketCarousel1?: string;
  marketCarousel2?: string;
  rightCustomList?: RightCustomItem[];
  appConfigType?: 'all' | 'category' | 'app';
  appCategoryId?: string | number;
  appIds?: string;
  appCarousel1?: string;
  appCarousel2?: string;
  formConfigType?: 'all' | 'category' | 'form';
  formCategoryId?: string | number;
  formIds?: string;
  formCarousel?: string;
  flowConfigType?: 'all' | 'category' | 'flow';
  flowCategoryId?: string | number;
  flowIds?: string;
  flowCarousel?: string;
  createTime?: string;
  updateTime?: string;
}

/** 右侧自定义项类型 */
export interface RightCustomItem {
  id?: string | number;
  icon?: string;
  name?: string;
  url?: string;
}

// ========== 应用分类设置 API ==========

/** 获取应用分类列表 */
export function fetchGetAppClassifyList(params?: { pageNo?: number; pageSize?: number }) {
  return request<Record<string, unknown>>({
    url: '/sys/appClassify/list',
    method: 'post',
    data: params || {}
  });
}

/** 获取应用分类树*/
export function fetchGetAppClassifyTree() {
  return request<Record<string, unknown>[]>({
    url: '/sys/appClassify/getTree',
    method: 'post'
  });
}

/** 获取应用分类详情 */
export function fetchGetAppClassifyDetail(params: { type?: string }) {
  return request<Record<string, unknown>>({
    url: '/sys/appClassify/get',
    method: 'get',
    params
  });
}

/** 保存应用分类 */
export function fetchSaveAppClassify(data: Record<string, unknown>) {
  return request<boolean>({
    url: '/sys/appClassify/save',
    method: 'post',
    data
  });
}

/** 删除应用分类 */
export function fetchDeleteAppClassify(id: string | number) {
  return request<boolean>({
    url: '/sys/appClassify/del',
    method: 'post',
    data: { id }
  });
}

/** 批量删除应用分类 */
export function fetchBatchDeleteAppClassify(ids: (string | number)[]) {
  return request<boolean>({
    url: '/sys/appClassify/delBatch',
    method: 'post',
    data: { ids }
  });
}

/** 根据ID列表获取应用分类 */
export function fetchGetAppClassifyByIds(groupIds: string) {
  return request<Record<string, unknown>[]>({
    url: '/sys/appClassify/getListByIds',
    method: 'get',
    params: { ids: groupIds }
  });
}

/** 获取目录树*/
export function fetchGetCategoryTree() {
  return request<Record<string, unknown>[]>({
    url: '/system/category/tree',
    method: 'get'
  });
}

// ========== 专业应用设置 API ==========

/** 获取专业应用列表 */
export function fetchGetMajorAppList() {
  return request<MajorApp[]>({
    url: '/system/majorApp/list',
    method: 'get'
  });
}

/** 获取专业应用详情 */
export function fetchGetMajorApp(id: string | number) {
  return request<MajorApp>({
    url: '/system/majorApp/detail',
    method: 'get',
    params: { id }
  });
}

/** 保存专业应用 */
export function fetchSaveMajorApp(data: MajorApp) {
  return request<boolean>({
    url: '/system/majorApp/save',
    method: 'post',
    data
  });
}

/** 删除专业应用 */
export function fetchDeleteMajorApp(id: string | number) {
  return request<boolean>({
    url: '/system/majorApp/delete',
    method: 'delete',
    params: { id }
  });
}

/** 专业应用类型 */
export interface MajorApp {
  id?: string | number;
  title?: string;
  color?: string;
  fontSize?: string;
  blurb?: string;
  blurbColor?: string;
  appGroup?: string;
  appList?: string;
  style?: string;
  imgList?: string;
}

// ========== 快捷应用设置 API ==========

/** 获取快捷应用列表 */
export function fetchGetQuicklyAppList() {
  return request<QuicklyApp[]>({
    url: '/system/quicklyApp/list',
    method: 'get'
  });
}

/** 获取快捷应用详情 */
export function fetchGetQuicklyApp(id: string | number) {
  return request<QuicklyApp>({
    url: '/system/quicklyApp/detail',
    method: 'get',
    params: { id }
  });
}

/** 保存快捷应用 */
export function fetchSaveQuicklyApp(data: QuicklyApp) {
  return request<boolean>({
    url: '/system/quicklyApp/save',
    method: 'post',
    data
  });
}

/** 删除快捷应用 */
export function fetchDeleteQuicklyApp(id: string | number) {
  return request<boolean>({
    url: '/system/quicklyApp/delete',
    method: 'delete',
    params: { id }
  });
}

/** 快捷应用类型 */
export interface QuicklyApp {
  id?: string | number;
  name?: string;
  appList?: string;
  type?: string;
  searchFor?: string;
  img?: string;
}

// ========== 菜单选项卡设置 API ==========

/** 获取菜单选项卡列表*/
export function fetchGetMenuTabList() {
  return request<MenuTab[]>({
    url: '/system/menuTab/list',
    method: 'get'
  });
}

/** 获取菜单选项卡详情*/
export function fetchGetMenuTab(id: string | number) {
  return request<MenuTab>({
    url: '/system/menuTab/detail',
    method: 'get',
    params: { id }
  });
}

/** 保存菜单选项卡*/
export function fetchSaveMenuTab(data: MenuTab) {
  return request<boolean>({
    url: '/system/menuTab/save',
    method: 'post',
    data
  });
}

/** 删除菜单选项卡*/
export function fetchDeleteMenuTab(id: string | number) {
  return request<boolean>({
    url: '/system/menuTab/delete',
    method: 'delete',
    params: { id }
  });
}

/** 菜单选项卡类型*/
export interface MenuTab {
  id?: string | number;
  name?: string;
  title?: string;
  color?: string;
  fontSize?: string;
  blurb?: string;
  blurbColor?: string;
  layout?: string;
  style?: string;
  appList?: string;
  logo?: string;
  imgList?: string;
}

// ========== 业务新建入口设置 API ==========

/** 业务入口类型 */
export interface BusinessEntrance {
  id?: string | number;
  title?: string;
  color?: string;
  fontSize?: string;
  blurb?: string;
  blurbColor?: string;
  flowList?: string;
  flowName?: string;
  style?: string;
  imgList?: string;
  columnList?: string;
  rotationProgram?: string;
  informationColumn?: string;
  applicationClassification?: string;
  sort?: number;
  status?: string;
}

/** 获取业务入口列表 */
export function fetchGetBusinessEntranceList() {
  return request<BusinessEntrance[]>({
    url: '/system/business/entranceList',
    method: 'get'
  });
}

/** 保存业务入口 */
export function fetchSaveBusinessEntrance(data: BusinessEntrance) {
  const isUpdate = !!data.id;
  return request<{ code: number }>({
    url: '/system/business/entrance',
    method: isUpdate ? 'put' : 'post',
    data
  });
}

/** 删除业务入口 */
export function fetchDeleteBusinessEntrance(id: string | number) {
  return request<{ code: number }>({
    url: `/system/business/entrance/${id}`,
    method: 'delete'
  });
}

/** 获取业务新建入口列表（旧接口） */
export function fetchGetBusinessEntryList() {
  return request<BusinessEntry[]>({
    url: '/system/businessEntry/list',
    method: 'get'
  });
}

/** 获取业务新建入口详情 */
export function fetchGetBusinessEntry(id: string | number) {
  return request<BusinessEntry>({
    url: '/system/businessEntry/detail',
    method: 'get',
    params: { id }
  });
}

/** 保存业务新建入口 */
export function fetchSaveBusinessEntry(data: BusinessEntry) {
  return request<boolean>({
    url: '/system/businessEntry/save',
    method: 'post',
    data
  });
}

/** 删除业务新建入口 */
export function fetchDeleteBusinessEntry(id: string | number) {
  return request<boolean>({
    url: '/system/businessEntry/delete',
    method: 'delete',
    params: { id }
  });
}

/** 业务新建入口类型 */
export interface BusinessEntry {
  id?: string | number;
  title?: string;
  color?: string;
  fontSize?: string;
  blurb?: string;
  blurbColor?: string;
  flowList?: string;
  flowName?: string;
  style?: string;
  imgList?: string;
  columnList?: string;
  rotationProgram?: string;
  informationColumn?: string;
  applicationClassification?: string;
}

// ========== 系统后台设置 API ==========

/** 获取系统后台配置 */
export function fetchGetSystemBackendConfig() {
  return request<SystemBackendConfig[]>({
    url: '/system/systemBackend/list',
    method: 'get'
  });
}

/** 保存系统后台配置 */
export function fetchSaveSystemBackendConfig(data: SystemBackendConfig) {
  return request<boolean>({
    url: '/system/systemBackend/save',
    method: 'post',
    data
  });
}

/** 系统后台配置类型 */
export interface SystemBackendConfig {
  id?: string | number;
  name?: string;
  num?: number;
  isShow?: string;
  head?: string;
  select?: string;
}

// ========== 项目任务设置 API ==========

/** 获取项目任务设置 */
export function fetchGetProjectTaskConfig() {
  return request<ProjectTaskConfig>({
    url: '/system/projectTask/getConfig',
    method: 'get'
  });
}

/** 保存任务表单设置 */
export function fetchSaveTaskFormConfig(data: TaskFormConfig) {
  return request<boolean>({
    url: '/system/projectTask/saveTaskForm',
    method: 'post',
    data
  });
}

/** 保存项目表单设置 */
export function fetchSaveProjectFormConfig(data: ProjectFormConfig) {
  return request<boolean>({
    url: '/system/projectTask/saveProjectForm',
    method: 'post',
    data
  });
}

/** 项目任务设置类型 */
export interface ProjectTaskConfig {
  taskForm?: TaskFormConfig;
  projectForm?: ProjectFormConfig;
}

export interface TaskFormConfig {
  priority?: string;
  relatedProjects?: string;
  target?: string;
  stage?: string;
  subtask?: string;
  parentTask?: string;
  comment?: string;
  data?: string;
  taskType?: string;
  degree?: string;
  openTarget?: string;
  operator?: string;
  manHour?: string;
  orktarget?: string;
  handwrite?: string;
  remarks?: string;
  inventory?: string;
  termTask?: string;
  tag?: string;
  cc?: string;
}

export interface ProjectFormConfig {
  priority?: string;
  relatedProjects?: string;
  target?: string;
  stage?: string;
  subProject?: string;
  parentProject?: string;
  comment?: string;
  data?: string;
  projectType?: string;
  degree?: string;
  openTarget?: string;
  supervisor?: string;
  manHour?: string;
  client?: string;
  clientType?: string;
  label?: string;
  orktarget?: string;
}

// ========== 目录 API ==========

/** 获取目录列表 */
export function fetchGetColumnList(params?: { pageNo?: number; pageSize?: number }) {
  return request<Record<string, unknown>[]>({
    url: '/system/column/list',
    method: 'get',
    params: params || {}
  });
}

/** 获取目录树*/
export function fetchGetColumnTree() {
  return request<Record<string, unknown>[]>({
    url: '/system/column/tree',
    method: 'get'
  });
}

/** 获取菜单类型列表 */
export function fetchGetMenuTypeList() {
  return request<Record<string, unknown>[]>({
    url: '/system/menuType/list',
    method: 'get'
  });
}

/** 根据菜单类型获取菜单树*/
export function fetchGetMenuTreeByType(type: string) {
  return request<Record<string, unknown>[]>({
    url: '/system/menu/treeByType',
    method: 'get',
    params: { type }
  });
}

// ========== 个人流程设置 API ==========

/** 获取个人流程设置 */
export function fetchGetPersonalFlowConfig() {
  return request<PersonalFlowConfig>({
    url: '/system/personal/flow/getConfig',
    method: 'get'
  });
}

/** 保存个人流程设置 */
export function fetchSavePersonalFlowConfig(data: PersonalFlowConfig) {
  return request<boolean>({
    url: '/system/personal/flow/saveConfig',
    method: 'post',
    data
  });
}

/** 获取快捷意见列表 */
export function fetchGetQuickComments() {
  return request<QuickComment[]>({
    url: '/system/personal/flow/quickComments',
    method: 'get'
  });
}

/** 保存快捷意见 */
export function fetchSaveQuickComments(data: QuickComment[]) {
  return request<boolean>({
    url: '/system/personal/flow/saveQuickComments',
    method: 'post',
    data
  });
}

/** 获取流程通知设置 */
export function fetchGetFlowNotifyConfig() {
  return request<FlowNotifyConfig>({
    url: '/system/personal/flow/notifyConfig',
    method: 'get'
  });
}

/** 保存流程通知设置 */
export function fetchSaveFlowNotifyConfig(data: FlowNotifyConfig) {
  return request<boolean>({
    url: '/system/personal/flow/saveNotifyConfig',
    method: 'post',
    data
  });
}

/** 获取加签/减签偏好 */
export function fetchGetSignPreference() {
  return request<SignPreference>({
    url: '/system/personal/flow/signPreference',
    method: 'get'
  });
}

/** 保存加签/减签偏好 */
export function fetchSaveSignPreference(data: SignPreference) {
  return request<boolean>({
    url: '/system/personal/flow/saveSignPreference',
    method: 'post',
    data
  });
}

/** 个人流程设置类型 */
export interface PersonalFlowConfig {
  defaultStartFlow?: string;
  defaultStartFlowName?: string;
  autoSaveInterval?: number;
  showProcessDiagram?: boolean;
  confirmBeforeSubmit?: boolean;
  enableDraftSave?: boolean;
  defaultViewMode?: number;
  processSortField?: string;
  processSortOrder?: string;
  quickComments?: string;
  enableLetter?: boolean;
  enableEmail?: boolean;
  enableSms?: boolean;
  enableAppPush?: boolean;
  enableWxWork?: boolean;
  enableDingtalk?: boolean;
  notifyOnStart?: boolean;
  notifyOnApproval?: boolean;
  notifyOnComplete?: boolean;
  notifyOnReject?: boolean;
  notifyOnCancel?: boolean;
  notifyOnCC?: boolean;
  emailNotifyAddress?: string;
  smsNotifyPhones?: string;
  notifyFilterKeywords?: string;
  enableDndMode?: boolean;
  dndStartTime?: string;
  dndEndTime?: string;
  allowAddSign?: boolean;
  allowRemoveSign?: boolean;
  signNotifyType?: number;
  signRequireReason?: boolean;
  maxAddSignCount?: number;
  autoCompleteAfterSign?: boolean;
  keepOriginalApprovers?: boolean;
}

/** 快捷意见类型 */
export interface QuickComment {
  id?: string | number | null;
  content: string;
  type?: number;
  sortOrder?: number;
}

/** 流程通知设置类型 */
export interface FlowNotifyConfig {
  enableLetter?: boolean;
  enableEmail?: boolean;
  enableSms?: boolean;
  enableAppPush?: boolean;
  enableWxWork?: boolean;
  enableDingtalk?: boolean;
  notifyOnStart?: boolean;
  notifyOnApproval?: boolean;
  notifyOnComplete?: boolean;
  notifyOnReject?: boolean;
  notifyOnCancel?: boolean;
  notifyOnCC?: boolean;
  emailNotifyAddress?: string;
  smsNotifyPhones?: string;
  notifyFilterKeywords?: string;
  enableDndMode?: boolean;
  dndStartTime?: string;
  dndEndTime?: string;
}

/** 加签/减签偏好类型 */
export interface SignPreference {
  allowAddSign?: boolean;
  allowRemoveSign?: boolean;
  signNotifyType?: number;
  signRequireReason?: boolean;
  maxAddSignCount?: number;
  autoCompleteAfterSign?: boolean;
  keepOriginalApprovers?: boolean;
}

// ========== IM设置 API（对齐j前端trunk路径）==========

/** 获取全部IM配置 - 对齐j前端 /admin/imMsgSaveSetting/getImMsgSettingAll */
export function fetchGetImMsgSettingAll() {
  return request<{
    imMsgSetting?: Record<string, unknown>[];
    imMsgSaveSettings?: Record<string, unknown>[];
    imMsgRecallSettings?: Record<string, unknown>[];
    imMsgMonitoringSettings?: Record<string, unknown>[];
    imMsgJinyanSettings?: Record<string, unknown>[];
    imMsgForbiddeSettings?: Record<string, unknown>[];
    imCustomLists?: Record<string, unknown>[];
    imTopLeftCornerCustoms?: Record<string, unknown>[];
    imSize?: string;
  }>({
    url: '/admin/imMsgSaveSetting/getImMsgSettingAll',
    method: 'get'
  });
}

/** 保存IM消息设置（窗体右边显示）- 对齐j前端 /admin/imMsgSetting/saveImMsgSetting */
export function fetchSaveImMsgSetting(data: Record<string, unknown>) {
  return request<{ code?: number; message?: string }>({
    url: '/admin/imMsgSetting/saveImMsgSetting',
    method: 'post',
    data
  });
}

/** 删除IM消息设置 - 对齐j前端 /admin/imMsgSetting/deleteById */
export function fetchDeleteImMsgSetting(id: string | number) {
  return request<{ code?: number }>({
    url: '/admin/imMsgSetting/deleteById',
    method: 'get',
    params: { id }
  });
}

/** 保存消息存储时长 - 对齐j前端 /admin/imMsgSaveSetting/saveImMsgSaveSetting */
export function fetchSaveMsgSaveTime(data: Record<string, unknown>) {
  return request<{ code?: number; message?: string }>({
    url: '/admin/imMsgSaveSetting/saveImMsgSaveSetting',
    method: 'post',
    data
  });
}

/** 删除消息存储时长 - 对齐j前端 /admin/imMsgSaveSetting/deleteImMsgSaveSettingById */
export function fetchDeleteMsgSaveTime(msgSaveId: string | number) {
  return request<{ code?: number }>({
    url: '/admin/imMsgSaveSetting/deleteImMsgSaveSettingById',
    method: 'get',
    params: { msgSaveId }
  });
}

/** 保存可撤回设置 - 对齐j前端 /admin/imMsgRecallSetting/saveImMsgRecallSetting */
export function fetchSaveRecallSet(data: Record<string, unknown>) {
  return request<{ code?: number; message?: string }>({
    url: '/admin/imMsgRecallSetting/saveImMsgRecallSetting',
    method: 'post',
    data
  });
}

/** 删除可撤回设置 - 对齐j前端 /admin/imMsgRecallSetting/daleteImMsgRecallSetting */
export function fetchDeleteRecallSet(msgRecallId: string | number) {
  return request<{ code?: number }>({
    url: '/admin/imMsgRecallSetting/daleteImMsgRecallSetting',
    method: 'get',
    params: { msgRecallId }
  });
}

/** 保存聊天监控设置 - 对齐j前端 /admin/imMsgMonitoringSetting/saveImMsgMonitoringSetting */
export function fetchSaveMonitoringSet(data: Record<string, unknown>) {
  return request<{ code?: number; message?: string }>({
    url: '/admin/imMsgMonitoringSetting/saveImMsgMonitoringSetting',
    method: 'post',
    data
  });
}

/** 删除聊天监控设置 - 对齐j前端 /admin/imMsgMonitoringSetting/deleteImMsgMonitoringSettingById */
export function fetchDeleteMonitoringSet(msgMonitoringId: string | number) {
  return request<{ code?: number }>({
    url: '/admin/imMsgMonitoringSetting/deleteImMsgMonitoringSettingById',
    method: 'get',
    params: { msgMonitoringId }
  });
}

/** 保存禁言设置 - 对齐j前端 /admin/imMsgJinyanSetting/saveImMsgJinyanSetting */
export function fetchSaveJinyanSet(data: Record<string, unknown>) {
  return request<{ code?: number; message?: string }>({
    url: '/admin/imMsgJinyanSetting/saveImMsgJinyanSetting',
    method: 'post',
    data
  });
}

/** 删除禁言设置 - 对齐j前端 /admin/imMsgJinyanSetting/deleteImMsgJinyanSettingAllById */
export function fetchDeleteJinyanSet(msgJinyanId: string | number) {
  return request<{ code?: number }>({
    url: '/admin/imMsgJinyanSetting/deleteImMsgJinyanSettingAllById',
    method: 'get',
    params: { msgJinyanId }
  });
}

/** 保存禁用IM设置 - 对齐j前端 /admin/imMsgForbiddeSetting/saveImMsgForbiddeSetting */
export function fetchSaveForbiddenSet(data: Record<string, unknown>) {
  return request<{ code?: number; message?: string }>({
    url: '/admin/imMsgForbiddeSetting/saveImMsgForbiddeSetting',
    method: 'post',
    data
  });
}

/** 删除禁用IM设置 - 对齐j前端 /admin/imMsgForbiddeSetting/deleteImMsgForbiddeSettingAllById */
export function fetchDeleteForbiddenSet(msgForbiddenId: string | number) {
  return request<{ code?: number }>({
    url: '/admin/imMsgForbiddeSetting/deleteImMsgForbiddeSettingAllById',
    method: 'get',
    params: { msgForbiddenId }
  });
}

/** 保存自定义列表 - 对齐j前端 /admin/imCustomList/add */
export function fetchSaveCustomList(data: Record<string, unknown>) {
  return request<{ code?: number; message?: string }>({
    url: '/admin/imCustomList/add',
    method: 'post',
    data
  });
}

/** 删除自定义列表 - 对齐j前端 /admin/imCustomList/deleteById */
export function fetchDeleteCustomList(id: string | number) {
  return request<{ code?: number }>({
    url: '/admin/imCustomList/deleteById',
    method: 'get',
    params: { id }
  });
}

/** 保存左上角自定义 - 对齐j前端 /admin/imTopLeftCornerCustom/add */
export function fetchSaveLeftCorner(data: Record<string, unknown>) {
  return request<{ code?: number; message?: string }>({
    url: '/admin/imTopLeftCornerCustom/add',
    method: 'post',
    data
  });
}

/** 删除左上角自定义 - 对齐j前端 /admin/imTopLeftCornerCustom/deleteById */
export function fetchDeleteLeftCorner(id: string | number) {
  return request<{ code?: number }>({
    url: '/admin/imTopLeftCornerCustom/deleteById',
    method: 'get',
    params: { id }
  });
}

/** 获取首页设置 - 对齐j前端 /admin/application/getFindIndexSetting */
export function getFindIndexSetting(params?: { origin?: string }) {
  return request<{ data?: Array<{ id?: string | number; imSize?: string }> }>({
    url: '/admin/application/getFindIndexSetting',
    method: 'get',
    params
  });
}

/** 保存首页设置 - 对齐j前端 /admin/application/saveIndexSetting */
export function saveIndexSetting(data: Record<string, unknown>) {
  return request<{ code?: number; message?: string }>({
    url: '/admin/application/saveIndexSetting',
    method: 'post',
    data
  });
}

/** 获取徽标接口列表 - 对齐j前端 /admin/businessConfig/simple */
export function fetchGetSimple() {
  return request<{ id: string | number; name: string }[]>({
    url: '/admin/businessConfig/simple',
    method: 'get'
  });
}

/** 获取助手列表 */
export function fetchGetHelperList() {
  return request<any[]>({
    url: '/system/im/assistant/list',
    method: 'get'
  });
}

/** 保存助手（对齐后端 ImAssistantController：POST /system/im/assistant，无 /save 子路径） */
export function fetchSaveHelper(data: Record<string, unknown>) {
  return request<boolean>({
    url: '/system/im/assistant',
    method: 'post',
    data
  });
}

/** 删除助手（对齐后端 ImAssistantController：DELETE /system/im/assistant/{id}，无 /delete 前缀） */
export function fetchDeleteHelper(id: string | number) {
  return request<boolean>({
    url: `/system/im/assistant/${id}`,
    method: 'delete'
  });
}

/** 获取开场白列表 */
export function fetchGetPrologueList() {
  return request<any[]>({
    url: '/system/im/prologue/list',
    method: 'get'
  });
}

/** 保存开场白 */
export function fetchSavePrologue(data: Record<string, unknown>) {
  return request<boolean>({
    url: '/system/im/prologue/save',
    method: 'post',
    data
  });
}

/** 删除开场白 */
export function fetchDeletePrologue(id: string | number) {
  return request<boolean>({
    url: `/system/im/prologue/delete/${id}`,
    method: 'delete'
  });
}

/** 获取回复列表 - 对齐trunk使用 /admin/im/helper/v2/reply */
export function fetchGetReplyList() {
  return request<any[]>({
    url: '/admin/im/helper/v2/reply/list',
    method: 'get'
  });
}

/** 保存回复 - 对齐trunk使用 /admin/im/helper/v2/reply */
// 【对齐trunk setting.js】

/** 获取提示词列表 */
export function fetchGetPromptList() {
  return request<any[]>({
    url: '/system/im/prompt/list',
    method: 'get'
  });
}

/** 保存提示词 */
export function fetchSavePrompt(data: Record<string, unknown>) {
  return request<boolean>({
    url: '/system/im/prompt/save',
    method: 'post',
    data
  });
}

/** 删除提示词 */
export function fetchDeletePrompt(id: string | number) {
  return request<boolean>({
    url: `/system/im/prompt/delete/${id}`,
    method: 'delete'
  });
}

// ========== 提示词分页相关 API (prompt-setting.vue) ==========

/** 提示词列表项类型 - 对齐j前端 prompt.vue */
export interface TipItem {
  id?: string | number | null;
  pattern?: number;
  patternType?: string;
  priorityLevel?: string; // 【对齐j前端】优先级可以是空字符串
  selectedId?: string | string[]; // 【对齐j前端】selectedId可以是JSON字符串如'["1","2"]'，也可以是新增时的空数组[]
  selectedName?: string;
  imAssistantSettingId?: string | number;
  editable?: boolean;
}

/** 提示词分页响应 */
export interface TipPageResponse {
  list: TipItem[];
  count: number;
  pageNo: number;
  pageSize: number;
}

/** 获取提示词分页列表 - 对齐j前端setting.js的getTipPage接口 */
export function fetchGetTipPage(params: { pageNo: number; pageSize: number }) {
  return request<TipPageResponse>({
    url: '/admin/im/helper/v2/tip/page',
    method: 'get',
    params
  });
}

/** 添加/保存提示词 - 对齐j前端setting.js的addTip接口 */
export function fetchAddTip(data: {
  id?: string | number | null;
  pattern?: number;
  patternType?: string;
  priorityLevel?: number;
  selectedId?: string;
  selectedName?: string;
}) {
  return request<{ code: number; message?: string }>({
    url: '/admin/im/helper/v2/tip',
    method: 'post',
    data
  });
}

/** 删除提示词 - 对齐j前端setting.js的deleteReply接口 */
export function fetchDeleteTip(id: string | number) {
  return request<{ code: number; message?: string }>({
    url: `/admin/im/helper/v2/reply/${id}`,
    method: 'delete'
  });
}

/** 获取助手列表（prompt-setting.vue 用） */
export function fetchGetImAssistantAll() {
  return request<{ imAssistantSettingId?: string | number; name?: string }[]>({
    url: '/imAssistantSetting/getSettingAll',
    method: 'get'
  });
}

/** 获取提示词日志列表（prompt-setting.vue 日志弹窗用）
 * 对齐j前端 chatLog.vue 的 getReplylog 接口
 * 参数: imAutoReplyExpandSettingId - 提示词ID
 * 返回: 姓名、时间、输入内容、响应内容、选择内容
 */
export function fetchGetReplylog(params: {
  pageNo: number;
  pageSize: number;
  imAutoReplyExpandSettingId?: number | null;
}) {
  return request<{
    list: Array<{
      userName: string;
      createDate: string;
      inputContent: string;
      content: string;
      selectedUrl: string;
    }>;
    pageNo: number;
    pageSize: number;
    count: number;
  }>({
    url: '/admin/im/helper/v2/reply/log/page',
    method: 'get',
    params
  });
}

// ========== FaApp设置 API ==========

/** 获取FaApp配置 */
export function getFaAppSetting() {
  // 【对齐trunk configuration.js:8-14 - /admin/config/getFaAppSetting, method: post】
  return request<{
    carouselList?: any[];
    notificationList?: any[];
    informationList?: any[];
    appCategoryList?: any[];
    folderList?: any[];
    contextMenuList?: any[];
  }>({
    url: '/admin/config/getFaAppSetting',
    method: 'post',
    data: {}
  });
}

/** 保存FaApp配置 */
export function saveFaAppSetting(data: {
  carouselList?: any[];
  notificationList?: any[];
  informationList?: any[];
  appCategoryList?: any[];
  folderList?: any[];
  contextMenuList?: any[];
}) {
  // 【对齐trunk configuration.js:21-27 - /admin/config/saveFaAppSetting, method: post】
  return request<boolean>({
    url: '/admin/config/saveFaAppSetting',
    method: 'post',
    data
  });
}

/** 获取轮播图列表（FaApp用） */
export function fetchGetFaAppCarouselList(params?: { status?: number }) {
  // 【对齐trunk carousel.js:34 - /admin/carousel/list】
  return request<any>({
    url: '/admin/carousel/list',
    method: 'get',
    params: params || { status: 1 }
  });
}

/** 获取栏目列表（FaApp用） */
export function fetchGetFaAppColumnList() {
  // 【对齐trunk questions.js:25 - /admin/knowledge/listColumn, method: post】
  return request<Array<{ id: string | number; name: string }>>({
    url: '/admin/knowledge/listColumn',
    method: 'post',
    data: {}
  });
}

/** 获取应用分类树（FaApp用） */
export function fetchGetFaAppGroupTreeData(params?: { typeStatus?: number }) {
  // 【对齐trunk application.js:245 - /admin/bus/application/group/treeData】
  return request<Array<{ id: string | number; name: string; children?: any[] }>>({
    url: '/admin/bus/application/group/treeData',
    method: 'get',
    params: params || { typeStatus: 1 }
  });
}

/** 获取文件夹树（FaApp用） */
export function fetchGetFaAppFolderTree() {
  // 【对齐trunk fileManager.js:11 - /admin/file_manager/getFolderTree】
  return request<Array<{ id: string | number; name: string; children?: any[] }>>({
    url: '/admin/file_manager/getFolderTree',
    method: 'get',
    params: {}
  });
}

/** 获取菜单列表（FaApp用） */
export function fetchGetFaAppMenuTypeList() {
  // 【对齐trunk menuAdminApi.js:51 - /sys/menu/getMenuType, method: post】
  return request<Array<{ id: string | number; name: string }>>({
    url: '/sys/menu/getMenuType',
    method: 'post',
    data: {}
  });
}

// ========== 考勤月报设置 API ==========

/** 获取考勤月报配置 */
export function fetchGetMonthCheckInOption() {
  return request<any>({
    url: '/system/checkIn/getMonthCheckInOption',
    method: 'get'
  });
}

/** 保存考勤月报配置 */
export function fetchSaveMonthCheckInOption(data: any) {
  return request<boolean>({
    url: '/system/checkIn/saveMonthCheckInOption',
    method: 'post',
    data
  });
}

// ========== 个人设置 API (system-setting.vue) ==========

/** 获取系统设置数据 */
export function fetchGetSystemSetting() {
  return request<any>({
    url: '/admin/setSystem/findData',
    method: 'get'
  });
}

/** 保存系统宽度设置 */
export function fetchSaveSystemWidth(data: {
  systemWidth?: string;
  systemWidthValue?: number;
  id?: string | number;
}) {
  return request<boolean>({
    url: '/admin/setSystem/updateInfo',
    method: 'post',
    data
  });
}

/** 保存系统样式设置 */
export function fetchSaveSystemStyle(data: {
  isBold?: string;
  labelMode?: string;
  id?: string | number;
}) {
  return request<boolean>({
    url: '/admin/setSystem/updateInfo',
    method: 'post',
    data
  });
}

/** 保存消息推送设置 */
export function fetchSaveMessagePush(data: {
  messagPushType?: string;
  messagPushKey?: string;
  messagPushSecret?: string;
  id?: string | number;
}) {
  return request<boolean>({
    url: '/admin/setSystem/updateInfo',
    method: 'post',
    data
  });
}

/** 保存IM WebSocket设置 */
export function fetchSaveIMWebSocket(enabled: boolean) {
  return request<boolean>({
    url: '/admin/setSystem/updateInfo',
    method: 'post',
    data: { imWebsocketEnabled: enabled ? '1' : '0' }
  });
}

/** 保存在线预览设置 */
export function fetchSaveOnlinePreview(data: {
  previewIp?: string;
  previewPost?: string;
  previewSource?: string;
  id?: string | number;
}) {
  return request<boolean>({
    url: '/admin/setSystem/updateInfo',
    method: 'post',
    data
  });
}

/** 保存Websocket地址设置 */
export function fetchSaveWebsocketUrl(data: {
  websocketUrl?: string;
  autoSave?: number;
  id?: string | number;
}) {
  return request<boolean>({
    url: '/admin/setSystem/updateInfo',
    method: 'post',
    data
  });
}

/** 保存短信设置 */
export function fetchSaveSms(data: {
  smsSwitch?: string;
  smsAccount?: string;
  smsPassword?: string;
  smsSignature?: string;
  smsPlatform?: string;
  useSmsMemberList?: Array<{ userId: number }>;
  id?: string | number;
}) {
  return request<boolean>({
    url: '/admin/setSystem/updateInfo',
    method: 'post',
    data
  });
}

/** 保存引导页设置 */
export function fetchSaveGuide(data: {
  bootSwitch?: string;
  useTerminal?: string;
  strategy?: string;
  skip?: string;
  configId?: string;
  useMemberList?: Array<{ userId: number }>;
}) {
  return request<boolean>({
    url: '/admin/setSystem/saveBootPageSwitch',
    method: 'post',
    data
  });
}

/** 保存内容区背景设置 */
export function fetchSaveContentBackground(data: {
  contentWithBackground?: string;
  contentWithBackgroundValue?: string;
  id?: string | number;
}) {
  return request<boolean>({
    url: '/admin/setSystem/updateInfo',
    method: 'post',
    data
  });
}

// ========== 移动端配置 API (mobile-app-setting.vue) ==========
// 注：fetchGetMobileAppConfig / fetchSaveMobileAppConfig 已在文件下方
//     "移动端整体配置（单例）" 段落（约 2630 行）重新定义。
//     旧的 boolean 类型版本已废弃，与 mobile-app-setting.vue 的
//     '1'/'0' 字符串格式不兼容，删除以避免编译错误。

/** 获取TabBar配置 */
export function fetchGetUniappTabBar() {
  return request<any>({
    url: '/admin/uniapp/getTabBar',
    method: 'get'
  });
}

/** 保存TabBar配置 */
export function fetchSaveUniappTabBar(data: any[]) {
  return request<boolean>({
    url: '/admin/uniapp/saveTabBar',
    method: 'post',
    data
  });
}

/** 删除TabBar项 */
export function fetchDelUniappTabBar(params: { id: string | number }) {
  return request<boolean>({
    url: '/admin/uniapp/delTabBar',
    method: 'post',
    params
  });
}

// ========== 应用分类设置 API (app-classify-setting.vue) ==========

/** 获取应用列表 */
export function getAppList() {
  return request<any[]>({
    url: '/admin/application/getSubclassListValue',
    method: 'get',
    params: { value: '' }
  });
}

/** 获取栏目列表 */
export function getColumnList(params?: { pageNo?: number; pageSize?: number }) {
  return request<any[]>({
    url: '/admin/questions/getListColumn',
    method: 'get',
    params: params || { pageNo: 1, pageSize: 100 }
  });
}

/** 获取分类列表 */
export function getCategoryList(params: { columnId: number }) {
  return request<any[]>({
    url: '/admin/questions/getListClass',
    method: 'get',
    params
  });
}

/** 获取应用分类配置 */
export function getAppClassify() {
  return request<any>({
    url: '/admin/application/getFindIndexSetting',
    method: 'get',
    params: { origin: window.location.origin }
  });
}

/** 保存应用分类配置 */
export function saveAppClassify(data: any) {
  return request<boolean>({
    url: '/admin/application/saveIndexSetting',
    method: 'post',
    data
  });
}

/** 获取个人信息 */
export function getPersion() {
  return request<any>({
    url: '/admin/application/getPersion',
    method: 'get'
  });
}

/** 保存个人信息 */
export function savePersion(data: {
  topApp?: string;
  belowApp?: string;
  id?: string | number;
}) {
  return request<boolean>({
    url: '/admin/application/savePersion',
    method: 'post',
    data
  });
}

/** 删除应用URL设置 */
export function delAppUrlSettin(params: { id: string | number }) {
  return request<boolean>({
    url: '/admin/setSystem/dleAppUrlSettin',
    method: 'post',
    params
  });
}

/**
 * 上传文件。
 *
 * 兼容说明：
 * 1. 后端历史上有的接口收 `upfile`，有的接口收 `file`；这里同时提交两个字段，
 *    以便在后端升级或路由复用时尽量减少前端改动。
 * 2. 不手动设置 `Content-Type`，让浏览器自动补齐 `boundary`，兼容性更好。
 */
export async function uploadFile(file: File, module: string = LOGIN_SETTINGS_UPLOAD_MODULE) {
  const formData = new FormData();
  formData.append('upfile', file);
  formData.append('file', file);
  formData.append('module', module);

  try {
    const response = await request<UploadFileResponse>({
      url: '/admin/file_upload/direct',
      method: 'post',
      data: formData
    });
    return normalizeUploadFileInfo(response as unknown as UploadFileResponse) || response;
  } catch (error) {
    console.error('=== 上传失败 ===', error);
    throw error;
  }
}

/** 获取APP首页选项卡配置 */
export function fetchGetAppIndexConfig() {
  return request<any[]>({
    url: '/system/appIndex/getAppIndexConfig',
    method: 'get'
  });
}

/** 保存APP首页选项卡配置 */
export function fetchSaveAppIndexConfig(data: any[]) {
  return request<boolean>({
    url: '/system/appIndex/saveAppIndexConfig',
    method: 'post',
    data
  });
}

/** 获取PC登录URL配置 */
export function fetchGetLoginUrlConfig() {
  return request<any[]>({
    url: '/system/loginUrl/getLoginUrlConfig',
    method: 'get'
  });
}

/** 保存PC登录URL配置 */
export function fetchSaveLoginUrlConfig(data: any[]) {
  return request<boolean>({
    url: '/system/loginUrl/saveLoginUrlConfig',
    method: 'post',
    data
  });
}

/** 获取APP登录URL配置 */
export function fetchGetAppLoginUrlConfig() {
  return request<any[]>({
    url: '/system/appLoginUrl/getAppLoginUrlConfig',
    method: 'get'
  });
}

/** 保存APP登录URL配置 */
export function fetchSaveAppLoginUrlConfig(data: any[]) {
  return request<boolean>({
    url: '/system/appLoginUrl/saveAppLoginUrlConfig',
    method: 'post',
    data
  });
}

/** 获取登录页面配置 */
export function fetchGetLoginPageConfig() {
  return request<{
    registrationAndMobileLogin: number;
    isLoginPageShowRegister: number;
    defaultRegistrationMethod: string[];
    url: string;
    wxAppId: string;
    wxAppSecret: string;
    wxCallBack: string;
    displayBoundPhone: number;
    displayUnbindPhone: number;
  }>({
    url: '/system/loginPage/getConfig',
    method: 'get'
  });
}

/** 保存登录页面配置 */
export function fetchSaveLoginPageConfig(data: {
  registrationAndMobileLogin?: number;
  isLoginPageShowRegister?: number;
  defaultRegistrationMethod?: string[];
  url?: string;
  wxAppId?: string;
  wxAppSecret?: string;
  wxCallBack?: string;
  displayBoundPhone?: number;
  displayUnbindPhone?: number;
}) {
  return request<boolean>({
    url: '/system/loginPage/saveConfig',
    method: 'post',
    data
  });
}

/** 保存市场服务器配置 */
export function fetchSaveMarketServer(data: { marketServer: string }) {
  return request<boolean>({
    url: '/system/marketServer/save',
    method: 'post',
    data
  });
}

/** 获取聊天回复日志列表 */
  export function fetchGetReplyLog(params: {
    pageNo: number;
    pageSize: number;
    imAutoReplyExpandSettingId?: number | null;
  }) {
    return request<{
      list: Array<{
        userName: string;
        createTime: string;
        inputContent: string;
        content: string;
        selectedUrl: string;
      }>;
      total: number;
      pageNum: number;
      pageSize: number;
    }>({
      url: '/system/im/helper/reply/log/page',
      method: 'get',
      // 后端按 reply/log/page 接收 pageNo/pageSize/settingId，将旧的 imAutoReplyExpandSettingId 映射为 settingId
      params: {
        pageNo: params.pageNo,
        pageSize: params.pageSize,
        settingId: params.imAutoReplyExpandSettingId
      }
    });
  }

/** 获取聊天回复列表 */
export function fetchGetChatReplyList(params?: { pageNo?: number; pageSize?: number }) {
  return request<{
    list: Array<Record<string, unknown>>;
    pageNo: number;
    pageSize: number;
    count: number;
  }>({
    url: '/system/chatReply/list',
    method: 'get',
    params
  });
}

/** 保存聊天回复配置 */
export function fetchSaveChatReply(data: Record<string, unknown>) {
  return request<boolean>({
    url: '/system/chatReply/save',
    method: 'post',
    data
  });
}

/** 删除聊天回复配置 */
export function fetchDeleteChatReply(id: number) {
  return request<boolean>({
    url: `/system/chatReply/delete/${id}`,
    method: 'delete'
  });
}

/** 获取聊天回复详情 */
export function fetchGetChatReplyDetail(id: number) {
  return request<Record<string, unknown>>({
    url: `/system/chatReply/detail/${id}`,
    method: 'get'
  });
}

/** 获取不匹配回复配置 */
export function fetchGetUnmatchedReply() {
  return request<Record<string, unknown>>({
    url: '/system/chatReply/getUnmatched',
    method: 'get'
  });
}

/** 保存不匹配回复配置 */
export function fetchSaveUnmatchedReply(data: Record<string, unknown>) {
  return request<boolean>({
    url: '/system/chatReply/saveUnmatched',
    method: 'post',
    data
  });
}

/** 获取小助手列表 */
export function fetchGetImAssistantList() {
  return request<Array<{ imAssistantSettingId: number; name: string }>>({
    url: '/system/imAssistant/list',
    method: 'get'
  });
}

/** 获取文章列表 */
export function fetchGetArticleList(params?: { pageNo?: number; pageSize?: number }) {
  return request<{
    list: Array<{ id: number; title: string }>;
    pageNo: number;
    pageSize: number;
    count: number;
  }>({
    url: '/system/article/list',
    method: 'get',
    params
  });
}

/** 获取动态数据列表 */
export function fetchGetDynamicDataList() {
  return request<Array<{ id: number; name: string; type: string }>>({
    url: '/system/dynamicData/list',
    method: 'get'
  });
}

// ========== 开场白设置 API（对齐j前端 setting.js）==========
// 以下API完全对齐j前端 /admin/im/helper/v2/welcome/* 接口

/**
 * 获取开场白列表
 * 对齐j前端 setting.js 的 getWelcomeList 函数
 * 接口: GET /admin/im/helper/v2/welcome/list
 */
export function getWelcomeList(params?: Record<string, unknown>) {
  return request<{
    code: number;
    msg?: string;
    data: Array<{
      id?: string | number;
      sendMax: string; // 响应次数
      conditionType: string | number; // 条件类型[0:新建账号不超过n天 1:第n次对话 2:每次]
      conditionDayMax: string; // 条件时间阈值
      conditionTalkMax: string; // 条件谈话阈值
      judgeType: string | number; // 判断类型[0:所有人 1:用户角色部门 2:职位]
      userPositions: string | number; // 职位
      roleList: string; // 角色
      deptList: string; // 部门
      userList: string; // 用户
      wordContent: string; // 富文本
      menus: string; // 菜单
      datas: string; // 相关数据
      applactions: string; // 应用
      flows: string; // 流程
      articles: string; // 文章
      files: string; // 文件
      meeting: string; // 会议
      functions: string; // 函数
      selectedId: string; // 小助手ID列表(JSON字符串)
      selectedName: string; // 小助手名称
    }>;
  }>({
    url: '/system/im/helper/welcome/list',
      method: 'get',
      params
    });
  }

/**
 * 配置开场白
 * 对齐j前端 setting.js 的 setWelcome 函数
 * 接口: POST /admin/im/helper/v2/welcome
 */
export function setWelcome(data: {
  id?: string | number;
  sendMax: string | number; // 响应次数
  conditionType: string | number; // 条件类型
  conditionDayMax: string | number; // 条件时间阈值
  conditionTalkMax: string | number; // 条件谈话阈值
  judgeType: string | number; // 判断类型
  userPositions: string | number; // 职位
  roleList: string; // 角色
  deptList: string; // 部门
  userList: string; // 用户
  wordContent: string; // 富文本
  menus: string; // 菜单
  datas: string; // 相关数据
  applactions: string; // 应用
  flows: string; // 流程
  articles: string; // 文章
  files: string; // 文件
  meeting: string; // 会议
  functions: string; // 函数
  selectedId: string; // 小助手ID列表
  selectedName?: string; // 小助手名称
}) {
  return request<{
    code: number;
    msg?: string;
  }>({
    url: '/system/im/helper/welcome',
      method: 'post',
      data
    });
  }

/**
 * 删除开场白
 * 对齐j前端 setting.js 的 delWelcome 函数
 * 接口: DELETE /admin/im/helper/v2/welcome/{params}
 */
export function delWelcome(params: string | number) {
  return request<{
    code: number;
    msg?: string;
    message?: string;
  }>({
    url: '/system/im/helper/welcome/' + params,
      method: 'delete'
    });
  }

/**
 * 开场白检查接口（供外部调用）
 * 对齐j前端 setting.js 的 checkwelcomeMsg 函数
 * 接口: GET /admin/im/helper/v2/welcome/msg
 */
export function checkwelcomeMsg(params?: Record<string, unknown>) {
  return request<{
    code: number;
    msg?: string;
    data?: unknown;
  }>({
    url: '/admin/im/helper/v2/welcome/msg',
    method: 'get',
    params
  });
}

/**
 * 小助手开场白/免登录检查（供外部调用）
 * 对齐j前端 setting.js 的 checkwelcomeMsgs 函数
 * 接口: GET /im/helper/v2/welcome/msg
 */
export function checkwelcomeMsgs(params?: Record<string, unknown>) {
  return request<{
    code: number;
    msg?: string;
    data?: unknown;
  }>({
    url: '/im/helper/v2/welcome/msg',
    method: 'get',
    params
  });
}

// ========== 聊天回复设置 API (chat-reply-setting.vue) ==========
// 以下API完全对齐j前端 /admin/im/helper/v2/reply/* 接口

/**
 * 获取聊天回复分页列表
 * 对齐j前端 setting.js 的 getReplyPage 函数
 * 接口: GET /admin/im/helper/v2/reply/page
 */
export function fetchGetReplyPage(params: { pageNo: number; pageSize: number }) {
  return request<{
    code: number;
    msg?: string;
    data: {
      list: Array<{
        id: number;
        selectedName: string;
        pattern: number;
        patternType: string;
        clickCount: number;
        statCount: number;
        againstCount: number;
        priorityLevel: string;
        statisticsSwitch: string;
        wordContent: string;
        selectedId: string;
        menus: string;
        datas: string;
        applactions: string;
        flows: string;
        articles: string;
        files: string;
      }>;
      pageNo: number;
      pageSize: number;
      count: number;
    };
  }>({
    url: '/system/im/helper/reply/page',
      method: 'get',
      params
  });
}

/**
 * 获取不匹配回复配置
 * 对齐j前端 setting.js 的 getDefaultReply 函数
 * 接口: GET /admin/im/helper/v2/reply/default
 */
export function fetchGetDefaultReply(params?: Record<string, unknown>) {
  return request<{
    code: number;
    msg?: string;
    data: {
      id: number;
      selectedName: string;
      pattern: number;
      patternType: string;
      clickCount: number;
      statCount: number;
      againstCount: number;
      priorityLevel: string;
      statisticsSwitch: string;
      wordContent: string;
      selectedId: string;
      menus: string;
      datas: string;
      applactions: string;
      flows: string;
      articles: string;
      files: string;
    };
  }>({
    url: '/system/im/helper/reply/default',
      method: 'get',
      params
    });
  }

/**
 * 保存聊天回复配置
 * 对齐j前端 setting.js 的 addReply 函数
 * 接口: POST /admin/im/helper/v2/reply
 */
export function fetchSaveReply(data: {
  id?: number;
  pattern: number;
  selectedId: string;
  selectedName: string;
  patternType: string;
  priorityLevel: string;
  statisticsSwitch: string | number;
  wordContent: string;
  menus: string;
  datas: string;
  applactions: string;
  flows: string;
  articles: string;
  files: string;
}) {
  return request<{
    code: number;
    msg?: string;
  }>({
    url: '/system/im/helper/reply',
      method: 'post',
      data
    });
  }

/**
 * 保存不匹配回复配置
 * 对齐j前端 setting.js 的 addDefaultReply 函数
 * 接口: POST /admin/im/helper/v2/reply/default
 */
export function fetchSaveDefaultReply(data: {
  id?: number;
  pattern: number;
  selectedId: string;
  selectedName: string;
  patternType: string;
  priorityLevel: string;
  statisticsSwitch: string | number;
  wordContent: string;
  menus: string;
  datas: string;
  applactions: string;
  flows: string;
  articles: string;
  files: string;
}) {
  return request<{
    code: number;
    msg?: string;
  }>({
    url: '/system/im/helper/reply/default',
      method: 'post',
      data
    });
  }

/**
 * 删除聊天回复配置
 * 对齐j前端 setting.js 的 deleteReply 函数
 * 接口: DELETE /admin/im/helper/v2/reply/{id}
 */
export function fetchDeleteReply(id: string | number) {
  return request<{
    code: number;
    msg?: string;
  }>({
    url: '/system/im/helper/reply/' + id,
      method: 'delete'
    });
  }

// ============================================================
// 补齐：通讯录 / 部门/角色/用户/菜单 范围 / 移动端 / IM 助手 / IM helper / 文章 / 文件 URL
// ============================================================

/** 通讯录整体配置项 */
export interface AddressSettingItem {
  id?: string | number;
  configKey: 'dataLevel' | 'deptUser' | 'companyUser' | 'organizationUser';
  dataLevel?: number;
  userIds?: string;
  userNames?: string;
}

/** 获取通讯录全部 4 个 key 配置 */
export function fetchGetAddressSetting() {
  return request<AddressSettingItem[]>({
    url: '/system/addressSetting/list',
    method: 'get'
  });
}

/** 全量保存通讯录 4 个 key 配置（事务） */
export function fetchSaveAddressSetting(data: AddressSettingItem[]) {
  return request<{ code: number; message?: string }>({
    url: '/system/addressSetting/saveAll',
    method: 'post',
    data
  });
}

// ---------- 部门 / 角色 / 用户 / 菜单 范围配置 ----------
export interface DeptScopeSettingItem {
  id?: string | number;
  scopeType?: 'default' | 'permission';
  deptId?: string | number;
  deptName?: string;
  permissionLevel?: '1' | '2' | '3';
  isDefault?: string;
  isEnabled?: string;
  sort?: number;
}
export interface RoleScopeSettingItem {
  id?: string | number;
  scopeType?: 'default' | 'permission';
  roleId?: string | number;
  roleName?: string;
  permissionLevel?: 'all' | 'dept' | 'custom';
  scopeDeptIds?: string;
  scopeUserIds?: string;
  isEnabled?: string;
  sort?: number;
}
export interface UserScopeSettingItem {
  id?: string | number;
  scopeType?: 'default' | 'permission';
  userId?: string | number;
  userName?: string;
  deptId?: string | number;
  roleId?: string | number;
  isEnabled?: string;
  sort?: number;
}
export interface MenuScopeSettingItem {
  id?: string | number;
  scopeType?: 'default' | 'permission';
  menuId?: string | number;
  menuName?: string;
  isDefault?: string;
  isEnabled?: string;
  sort?: number;
}

function buildScopeApi<T>(base: string) {
  return {
    list: (scopeType: 'default' | 'permission' = 'default') =>
      request<T[]>({ url: `${base}/list`, method: 'get', params: { scopeType } }),
    get: (id: string | number) =>
      request<T>({ url: `${base}/${id}`, method: 'get' }),
    save: (data: T) =>
      request<{ code: number }>({ url: base, method: 'post', data }),
    delete: (id: string | number) =>
      request<{ code: number }>({ url: `${base}/${id}`, method: 'delete' })
  };
}

export const deptScopeSettingApi = buildScopeApi<DeptScopeSettingItem>('/system/deptScopeSetting');
export const roleScopeSettingApi = buildScopeApi<RoleScopeSettingItem>('/system/roleScopeSetting');
export const userScopeSettingApi = buildScopeApi<UserScopeSettingItem>('/system/userScopeSetting');
export const menuScopeSettingApi = buildScopeApi<MenuScopeSettingItem>('/system/menuScopeSetting');

// ---------- 移动端整体配置 ----------
export interface MobileAppConfig {
  id?: string | number;
  enablePush?: string;
  enableLocation?: string;
  enableCamera?: string;
  enableMicrophone?: string;
  autoDownload?: string;
  wifiOnlyDownload?: string;
  cacheSize?: number;
}

/** 获取移动端整体配置（单例） */
export function fetchGetMobileAppConfig() {
  return request<MobileAppConfig>({
    url: '/system/mobileAppConfig',
    method: 'get'
  });
}

/** 保存移动端整体配置 */
export function fetchSaveMobileAppConfig(data: MobileAppConfig) {
  return request<{ code: number }>({
    url: '/system/mobileAppConfig',
    method: 'post',
    data
  });
}

// ---------- IM 小助手 ----------
export interface ImAssistantItem {
  id?: string | number;
  name?: string;
  description?: string;
  avatar?: string;
  imSize?: 'small' | 'medium' | 'large';
  enabled?: string;
  sort?: number;
}

export function fetchListImAssistant() {
  return request<ImAssistantItem[]>({
    url: '/system/im/assistant/list',
    method: 'get'
  });
}

export function fetchGetImAssistant(id: string | number) {
  return request<ImAssistantItem>({
    url: `/system/im/assistant/${id}`,
    method: 'get'
  });
}

export function fetchSaveImAssistant(data: ImAssistantItem) {
  return request<{ code: number }>({
    url: '/system/im/assistant',
    method: 'post',
    data
  });
}

export function fetchDeleteImAssistant(id: string | number) {
  return request<{ code: number }>({
    url: `/system/im/assistant/${id}`,
    method: 'delete'
  });
}

// ---------- IM helper: welcome / reply / tip / log ----------
export interface ImHelperWelcomeItem {
  id?: string | number;
  sendMax?: number;
  conditionType?: number;
  conditionDayMax?: number;
  conditionTalkMax?: number;
  judgeType?: number;
  userPositions?: string;
  roleList?: string;
  deptList?: string;
  userList?: string;
  wordContent?: string;
  menus?: string;
  datas?: string;
  applactions?: string;
  flows?: string;
  articles?: string;
  files?: string;
  meeting?: string;
  functions?: string;
  selectedId?: string;
  selectedName?: string;
}

export function fetchListImHelperWelcome() {
  return request<ImHelperWelcomeItem[]>({
    url: '/system/im/helper/welcome/list',
    method: 'get'
  });
}
export function fetchGetImHelperWelcome(id: string | number) {
  return request<ImHelperWelcomeItem>({
    url: `/system/im/helper/welcome/${id}`,
    method: 'get'
  });
}
export function fetchSaveImHelperWelcome(data: ImHelperWelcomeItem) {
  return request<{ code: number }>({
    url: '/system/im/helper/welcome',
    method: 'post',
    data
  });
}
export function fetchDeleteImHelperWelcome(id: string | number) {
  return request<{ code: number }>({
    url: `/system/im/helper/welcome/${id}`,
    method: 'delete'
  });
}

export interface ImHelperReplyItem {
  id?: string | number;
  pattern?: number;
  patternType?: string;
  selectedId?: string;
  selectedName?: string;
  priorityLevel?: string;
  statisticsSwitch?: string;
  wordContent?: string;
  menus?: string;
  datas?: string;
  applactions?: string;
  flows?: string;
  articles?: string;
  files?: string;
  isDefault?: '0' | '1';
}

export interface PageResp<T> {
  list: T[];
  total: number;
  pageNo: number;
  pageSize: number;
}

export function fetchPageImHelperReply(params: { pageNo: number; pageSize: number }) {
  return request<PageResp<ImHelperReplyItem>>({
    url: '/system/im/helper/reply/page',
    method: 'get',
    params
  });
}
export function fetchGetDefaultImHelperReply() {
  return request<ImHelperReplyItem>({
    url: '/system/im/helper/reply/default',
    method: 'get'
  });
}
export function fetchSaveImHelperReply(data: ImHelperReplyItem) {
  return request<{ code: number }>({
    url: '/system/im/helper/reply',
    method: 'post',
    data
  });
}
export function fetchSaveDefaultImHelperReply(data: ImHelperReplyItem) {
  return request<{ code: number }>({
    url: '/system/im/helper/reply/default',
    method: 'post',
    data
  });
}
export function fetchDeleteImHelperReply(id: string | number) {
  return request<{ code: number }>({
    url: `/system/im/helper/reply/${id}`,
    method: 'delete'
  });
}

export interface ImHelperTipItem {
  id?: string | number;
  pattern?: number;
  patternType?: string;
  priorityLevel?: string;
  selectedId?: string;
  selectedName?: string;
  imAssistantSettingId?: string | number;
}

export function fetchPageImHelperTip(params: { pageNo: number; pageSize: number }) {
  return request<PageResp<ImHelperTipItem>>({
    url: '/system/im/helper/tip/page',
    method: 'get',
    params
  });
}
export function fetchSaveImHelperTip(data: ImHelperTipItem) {
  return request<{ code: number }>({
    url: '/system/im/helper/tip',
    method: 'post',
    data
  });
}
export function fetchDeleteImHelperTip(id: string | number) {
  return request<{ code: number }>({
    url: `/system/im/helper/tip/${id}`,
    method: 'delete'
  });
}
export function fetchImAssistantOptions() {
  return request<Array<{ imAssistantSettingId: number; name: string }>>({
    url: '/system/im/helper/tip/assistantOptions',
    method: 'get'
  });
}

export interface ImHelperReplyLogItem {
  id?: string | number;
  imAutoReplyExpandSettingId?: number;
  userId?: number;
  userName?: string;
  inputContent?: string;
  content?: string;
  selectedUrl?: string;
  createTime?: string;
}

export function fetchPageImHelperReplyLog(params: {
  pageNo: number;
  pageSize: number;
  settingId?: number;
}) {
  return request<PageResp<ImHelperReplyLogItem>>({
    url: '/system/im/helper/reply/log/page',
    method: 'get',
    params
  });
}

// ---------- CMS 文章 ----------
export interface CmsArticleItem {
  id?: number;
  columnId?: number;
  title?: string;
  summary?: string;
  cover?: string;
  author?: string;
  publishDate?: string;
  viewCount?: number;
  status?: string;
}

export function fetchListCmsArticle(params?: {
  pageNo?: number;
  pageSize?: number;
  keyword?: string;
  columnId?: number;
}) {
  return request<PageResp<CmsArticleItem>>({
    url: '/system/cms/article/list',
    method: 'get',
    params
  });
}

export function fetchGetCmsArticle(id: number) {
  return request<CmsArticleItem>({
    url: `/system/cms/article/${id}`,
    method: 'get'
  });
}

// ---------- 文件访问 URL ----------
export interface OssAccessUrlVO {
  url: string;
  expiredTime?: string;
  accessType: 'permanent' | 'temporary';
}

/** 根据 fileId 获取永久 / 临时访问 URL */
export function fetchGetOssAccessUrl(params: {
  fileId: number;
  accessType?: 'permanent' | 'temporary';
  ttlSeconds?: number;
}) {
  return request<OssAccessUrlVO>({
    url: `/system/oss/accessUrl/${params.fileId}`,
    method: 'get',
    params: {
      accessType: params.accessType || 'permanent',
      ttlSeconds: params.ttlSeconds
    }
  });
}

// ---------- 统一附件上传 ----------
export const LOGIN_SETTINGS_UPLOAD_MODULE = 'login-settings';

export interface FileInfo {
  id?: number;
  fileName?: string;
  fileSize?: number;
  fileType?: string;
  fileHref: string;
}

/**
 * 兼容不同后端实现的上传返回值。
 * 有的接口直接返回文件对象，有的会包一层 data，少数老接口会返回数组。
 */
export type UploadFileResponse = FileInfo | FileInfo[] | { data?: FileInfo | FileInfo[] };

function isFileInfo(value: unknown): value is FileInfo {
  return !!value && typeof value === 'object' && 'fileHref' in value && typeof (value as FileInfo).fileHref === 'string';
}

function normalizeUploadFileInfo(response: UploadFileResponse | null | undefined): FileInfo | null {
  if (!response) {
    return null;
  }

  const payload = Array.isArray(response)
    ? response[0]
    : 'data' in response && response.data
      ? (Array.isArray(response.data) ? response.data[0] : response.data)
      : response;

  return isFileInfo(payload) ? payload : null;
}

/**
 * 默认导出：合并全部命名导出，方便 `await import('@/service/api/system/personal-setting').then(m => m.default)`
 * 这种动态导入形式可以拿到一个对象（兼容旧调用方）。
 */
export default {
  fetchGetAddressSetting,
  fetchSaveAddressSetting,
  deptScopeSettingApi,
  roleScopeSettingApi,
  userScopeSettingApi,
  menuScopeSettingApi,
  fetchGetMobileAppConfig,
  fetchSaveMobileAppConfig,
  fetchListImAssistant,
  fetchGetImAssistant,
  fetchSaveImAssistant,
  fetchDeleteImAssistant,
  fetchListImHelperWelcome,
  fetchGetImHelperWelcome,
  fetchSaveImHelperWelcome,
  fetchDeleteImHelperWelcome,
  fetchPageImHelperReply,
  fetchGetDefaultImHelperReply,
  fetchSaveImHelperReply,
  fetchSaveDefaultImHelperReply,
  fetchDeleteImHelperReply,
  fetchPageImHelperTip,
  fetchSaveImHelperTip,
  fetchDeleteImHelperTip,
  fetchImAssistantOptions,
  fetchPageImHelperReplyLog,
  fetchListCmsArticle,
  fetchGetCmsArticle,
  fetchGetOssAccessUrl
};
