/** 个人设置模块类型定义 */

/** 系统设置 */
interface SystemConfig {
  id?: string | number;
  systemWidth?: string;
  systemWidthValue?: number;
  indexBackground?: string;
  indexBackgroundValue?: string;
  contentWith?: number;
  contentWithBackground?: string;
  contentWithBackgroundValue?: string;
  isBold?: string;
  labelMode?: string;
  messagPushType?: string;
  messagPushKey?: string;
  messagPushSecret?: string;
  imWebsocketEnabled?: string;
  smsSwitch?: string;
  smsAccount?: string;
  smsPassword?: string;
  smsSignature?: string;
  smsPlatform?: string;
  card?: string;
  systemTitle?: string;
  systemTitleIcon?: string;
  previewIp?: string;
  previewPost?: string;
  previewSource?: string;
  websocketUrl?: string;
  autoSave?: number;
  bootPageSwitchList?: BootPageSwitch[];
  useSmsMemberList?: SmsMember[];
  /** 流程详情页面设置 */
  indexWith?: number;
  headWith?: number;
  flowWith?: number;
  formWith?: number;
  publicFileWith?: number;
  relatedDataWith?: number;
  opinionWith?: number;
  plugInWith?: number;
  plugInWithUrl?: string;
  plugInWithPost?: string;
  plugInWithFileUrl?: string;
  perview?: number;
  perviewUrl?: string;
  perviewPost?: string;
  perviewFileUrl?: string;
  /** WPS协同配置 */
  appid?: string;
  appkey?: string;
  downloadHost?: string;
  domain?: string;
  modifier?: string;
  /** 文件服务器 */
  fileServerFlag?: boolean;
  fileServerIp?: string;
  fileServerPort?: string;
  fileServerRouteOne?: string;
  fileServerRouteTwo?: string;
  fileServerRouteThree?: string;
}

/** 引导页开关 */
interface BootPageSwitch {
  id?: string | number;
  bootSwitch?: boolean;
  useTerminal?: string;
  strategy?: string;
  skip?: string;
  configId?: string;
  useMemberList?: SmsMember[];
}

/** 短信用户成员 */
interface SmsMember {
  userId?: string | number;
  userName?: string;
  name?: string;
  photo?: string;
}

/** 首页导航配置 - 包含基础设置完整字段 */
interface HomePageConfig {
  id?: string | number;
  /** 首页Logo列表 */
  homeLogoList?: Array<{
    id?: string | number;
    filePath?: string;
    mobileFilepath?: string;
    userList?: Array<{ id?: string | number; name?: string; photo?: string }>;
    deptList?: Array<{ id?: string | number; name?: string }>;
    roleList?: Array<{ id?: string | number; name?: string }>;
  }>;
  /** 导航配置项列表 */
  navigationItemList?: Array<{
    id?: string | number;
    itemName?: string;
    itemLink?: string;
    itemFlag?: string | boolean;
    sortOrder?: number;
  }>;
  navigationFlag?: string;
  /** 服务配置 */
  serviceFlag?: string;
  serviceName?: string;
  serviceLink?: string;
  /** 帮助配置 */
  helpFlag?: string;
  helpName?: string;
  helpLink?: string;
  /** 收藏配置 */
  favoriteFlag?: string;
  favoriteName?: string;
  favoriteLink?: string;
  /** 足迹配置 */
  footprintFlag?: string;
  footprintName?: string;
  footprintLink?: string;
  /** 水印设置 */
  isEnableWatermark?: string;
  watermarkType?: string;
  invisibleWatermarkMode?: number;
  watermarkTransparent?: string;
  watermarkShowContent?: string | string[];
  /** 系统设置 */
  maxConcurrentLogins?: number;
  defaultHomeLayout?: string;
  loginRedirectRoute?: string;
  /** 默认密码设置 */
  isDefault?: string;
  defaultPassword?: string;
  forceModifyFlag?: string;
}

/** 首页Logo（兼容旧版字符串格式） */
interface HomeLogo {
  id?: string | number;
  filePath?: string;
  mobileFilepath?: string;
  userList?: Array<{ id?: string | number; name?: string; photo?: string }>;
  deptList?: Array<{ id?: string | number; name?: string }>;
  roleList?: Array<{ id?: string | number; name?: string }>;
  homeLoading?: boolean;
  appLoading?: boolean;
}

/** 导航配置项 */
interface NavigationItem {
  id?: string | number;
  itemName?: string;
  itemLink?: string;
  itemFlag?: boolean;
  sortOrder?: number;
}

/** 微博默认关注项（前端使用） */
interface WeiboFollowItem {
  id?: string | number;
  followList?: Array<{ id?: string | number; name?: string; photo?: string }>;
  beingFollowedList?: Array<{ id?: string | number; name?: string; photo?: string }>;
}

/** 流程计划 */
interface OaPlanning {
  oaplanning?: TimePlanning[];
  fileplanning?: FilePlanning[];
  userplanning?: UserPlanning[];
}

/** 时间计划 */
interface TimePlanning {
  id?: string | number;
  dateType?: number;
  week?: number;
  date?: number;
  time?: string;
  planningType?: number;
  planningValue?: PlanningValue;
}

/** 文件计划 */
interface FilePlanning {
  id?: string | number;
  fileTime?: number;
  intervalTime?: number;
  srcFile?: string;
  compareType?: number;
  compareValueType?: number;
  compareValue?: string;
  compareValue2?: string;
  fileId?: string;
  fileSheet?: string;
  cell?: string;
  fileIds?: string;
  fileSheets?: string;
  cells?: string;
  planningType?: number;
  planningValue?: PlanningValue;
}

/** 用户计划 */
interface UserPlanning {
  id?: string | number;
  zdList?: ZdItem[];
  fileId?: string;
  startRow?: number;
}

/** 字段映射项 */
interface ZdItem {
  zd?: string;
  col?: string;
  name?: string;
}

/** 计划执行内容 */
interface PlanningValue {
  startFlowId?: string;
  sponsor?: { id?: string | number; name?: string };
  participantList?: Array<{ id?: string | number; name?: string }>;
  participantName?: string;
  sponsorName?: string;
  processName?: string;
  userids?: Array<{ id?: string | number; name?: string }>;
  userIdName?: string;
  content?: string;
  memberName?: string;
  member?: Array<{ id?: string | number; name?: string }>;
  sendToName?: string;
  sendTo?: Array<{ id?: string | number; name?: string }>;
  executorName?: string;
  executor?: { id?: string | number; name?: string };
  criteria1?: string;
  criteria2?: string;
  addMode?: string;
  title?: string;
  comment?: string;
}

/** 任务提醒选项 */
interface TaskNoticeOption {
  id?: string | number;
  type?: number;
  memberType?: string;
  noticeType?: string;
  minutes?: string | number;
}

/** 任务权限 */
interface TaskAuth {
  ckList?: TaskAuthItem[];
  jkList?: TaskAuthItem[];
}

/** 任务权限项 */
interface TaskAuthItem {
  id?: string | number;
  userType?: string;
  userId?: string;
  dataType?: string;
  dataId?: string;
  userName?: string;
  dataName?: string;
  user?: { id?: string | number; name?: string };
}

/** 考勤配置 */
interface CheckInOption {
  locList?: LocationCheckIn[];
  pcUserList?: CheckInUser[];
  freeUserList?: CheckInUser[];
  checkInGroupOption?: CheckInGroupOption;
  setList?: CheckInGroup[];
  checkInRemind?: CheckInRemind;
  checkInMatch?: CheckInMatch;
  addrList?: CheckInStorage[];
}

/** 位置考勤 */
interface LocationCheckIn {
  id?: string | number;
  position?: {
    formattedAddress?: string;
    longitude?: string;
    latitude?: string;
  };
  locAddress?: string;
  locLng?: string;
  locLat?: string;
  scope?: number;
  userName?: string;
  outsideFlag?: boolean;
  checkInUserList?: CheckInUser[];
}

/** 考勤用户 */
interface CheckInUser {
  user?: { id?: string | number; name?: string };
}

/** 考勤组选项 */
interface CheckInGroupOption {
  flag?: boolean;
}

/** 考勤组 */
interface CheckInGroup {
  timeList?: TimeSlot[];
  userList?: CheckInUser[];
  userName?: string;
}

/** 时段 */
interface TimeSlot {
  startDate?: string;
  endDate?: string;
}

/** 考勤提醒 */
interface CheckInRemind {
  beforeMinutes?: number;
  beforeText?: string;
  afterMinutes?: number;
  afterText?: string;
}

/** 考勤匹配配置 */
interface CheckInMatch {
  type?: string;
  folderId?: string;
  sheetName?: string;
  checkInStatusIndex?: string;
  checkInClassesIndex?: string;
  checkInLateTimeIndex?: string;
  checkOutStatusIndex?: string;
  checkOutClassesIndex?: string;
  checkOutLateTimeIndex?: string;
}

/** 考勤存储 */
interface CheckInStorage {
  month?: string | number;
  type?: string;
  folderId?: string;
  sheetName?: string;
  startCol?: string;
}

/** 菜单类型 */
interface MenuType {
  id?: string | number;
  name?: string;
  choose?: string;
}

/** 注册设置 */
interface RegisterSettings {
  id?: string | number;
  registrationAndMobileLogin?: boolean;
  isLoginPageShowRegister?: boolean;
  displayBoundPhone?: boolean;
  displayUnbindPhone?: boolean;
  defaultRegistrationMethod?: string;
  defaultSelectedRole?: string | number;
  defaultSelectedDepartment?: string;
  url?: string;
  wxAppId?: string;
  wxAppSecret?: string;
  wxCallBack?: string;
}

/** APP版本配置 */
interface AppVersion {
  id?: string | number;
  appVersion?: number;
  appUpdateContent?: string;
  appFileAddress?: string;
  appFileName?: string;
  pcVersion?: number;
  pcUpdateContent?: string;
  pcFileAddress?: string;
  pcFileName?: string;
}

/** 演示模式配置 */
interface DemoModeConfig {
  enabled?: boolean;
  enable?: boolean;
  autoLogin?: boolean;
  defaultAccount?: string;
  defaultPassword?: string;
  showHint?: boolean;
  hintText?: string;
}

/** 演示用户 */
interface DemoUser {
  id?: string | number;
  userName?: string;
  password?: string;
  name?: string;
}

/** 支付配置 */
interface PaymentConfig {
  id?: string | number;
  zfbPayType?: number;
  zfbAppId?: string;
  zfbPrivateKey?: string;
  zfbGateWay?: string;
  zfbReturnUrl?: string;
  zfbPublicKey?: string;
  wxMerchanId?: string;
  wxSecretKey?: string;
  wxPrivateKeyString?: string;
  wxMerchantSerialNumber?: string;
  wxApiv3Key?: string;
  wxGateWay?: string;
  bank?: string;
  accountName?: string;
  accountNumber?: string;
  mailbox?: string;
}

/** 公司配置 */
interface CompanyConfig {
  id?: string | number;
  companyName?: string;
  generateId?: string;
  generateKey?: string;
  organizationStructureSwitch?: string;
  userSwitch?: string;
  roleSwitch?: string;
  messageSwitch?: string;
  loginSwitch?: string;
}

/** 订单设置 */
interface OrderSetting {
  id?: string | number;
  carouselUpper?: string;
  carouselBelow?: string;
  applicationList?: string;
  applicationName?: string;
  dynamicData?: string;
}

/** 微博配置 */
interface WeiboConfig {
  id?: string | number;
  userList?: string;
  deptList?: string;
  roleList?: string;
  beingFollowedUserList?: string;
  beingFollowedDeptList?: string;
  beingFollowedRoleList?: string;
}

/** 轮播图 */
interface Carousel {
  id?: string | number;
  imgUrl?: string;
}

/** 应用 */
interface Application {
  id?: string | number;
  appName?: string;
}

/** 引导页开关 */
interface BootPageSwitch {
  id?: string | number;
  bootSwitch?: boolean;
  useTerminal?: string;
  strategy?: string;
  skip?: string;
  configId?: string;
  useMemberList?: SmsMember[];
}

/** 短信配置 */
interface SmsConfig {
  id?: string | number;
  smsSwitch?: string;
  smsAccount?: string;
  smsPassword?: string;
  smsSignature?: string;
  smsPlatform?: string;
  useSmsMemberList?: SmsMember[];
}
