/** 个人设置模块 - TypeScript 类型定义 */

export interface HomeLogoItem {
  id?: string | number;
  filePath?: string;
  mobileFilepath?: string;
  userList: string;
  deptList: string;
  roleList: string;
}

export interface NavigationItem {
  id?: string | number;
  itemName: string;
  itemLink: string;
  itemFlag: boolean;
  sortOrder: number;
}

export interface SystemConfig {
  id?: string | number;
  serviceFlag?: string;
  serviceName?: string;
  serviceLink?: string;
  helpFlag?: string;
  helpName?: string;
  helpLink?: string;
  favoriteFlag?: string;
  favoriteName?: string;
  favoriteLink?: string;
  footprintFlag?: string;
  footprintName?: string;
  footprintLink?: string;
  navigationFlag?: string;
  navigationName?: string;
  navigationLink?: string;
  homeLogoList?: HomeLogoItem[];
  navigationItemList?: NavigationItem[];
  isDefault?: string;
  defaultPassword?: string;
  forceModifyFlag?: string;
  isEnableWatermark?: string;
  watermarkType?: string;
  watermarkTransparent?: string;
  watermarkShowContent?: string;
  invisibleWatermarkMode?: number;
  maxConcurrentLogins?: number;
  defaultHomeLayout?: string;
  loginRedirectRoute?: string;
}

export interface MenuType {
  id: string | number;
  name: string;
  choose?: string;
}

export interface RegisterSettings {
  id?: string | number;
  isLoginPageShowRegister?: boolean | number;
  registrationAndMobileLogin?: boolean | number;
  displayBoundPhone?: boolean | number;
  displayUnbindPhone?: boolean | number;
  defaultRegistrationMethod?: string;
  defaultSelectedRole?: string | number;
  defaultSelectedDepartment?: string;
  url?: string;
  wxAppId?: string;
  wxAppSecret?: string;
  wxCallBack?: string;
}

export interface AppVersion {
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

export interface PaymentConfig {
  id?: string | number;
  zfbPayType?: number;
  zfbAppId?: string;
  zfbPrivateKey?: string;
  zfbGateWay?: string;
  zfbSecretKey?: string;
  zfbPublicKey?: string;
  zfbReturnUrl?: string;
  wxMerchanId?: string;
  wxPrivateKeyString?: string;
  wxMerchantSerialNumber?: string;
  wxApiv3Key?: string;
  wxGateWay?: string;
  bank?: string;
  accountName?: string;
  accountNumber?: string;
  mailbox?: string;
}

export interface CompanyConfig {
  id?: string | number;
  companyName?: string;
  organizationStructureSwitch?: string;
  userSwitch?: string;
  roleSwitch?: string;
  messageSwitch?: string;
  loginSwitch?: string;
  generateId?: string;
  generateKey?: string;
}

export interface OrderSetting {
  id?: string | number;
  carouselUpper?: string;
  carouselBelow?: string;
  applicationList?: string;
  applicationName?: string;
  dynamicData?: string;
}

export interface WeiboConfig {
  id?: string | number;
  userIds?: string;
  beingFollowedUserIds?: string;
}

export interface ProcessConfig {
  id?: string | number;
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
  appid?: string;
  appkey?: string;
  downloadHost?: string;
  domain?: string;
  modifier?: string;
  fileServerFlag?: boolean;
  fileServerIp?: string;
  fileServerPort?: string;
  fileServerRouteOne?: string;
  fileServerRouteTwo?: string;
  fileServerRouteThree?: string;
}

export interface TaskNoticeItem {
  type: number;
  memberType: string;
  noticeType: string;
  minutes: string | number;
}

export interface TaskUserRule {
  userType: string;
  userId: string;
  dataType: string;
  dataId: string;
  userName?: string;
  dataName?: string;
}

export interface TaskAuth {
  ckList?: TaskUserRule[];
  jkList?: TaskUserRule[];
}

export interface CheckInLocationItem {
  id?: string | number;
  locInfos?: string;
  position?: { formattedAddress?: string; longitude?: string; latitude?: string };
  locAddress?: string;
  locLng?: string;
  locLat?: string;
  scope?: string;
  userName?: string;
  /** outsideFlag: j前端使用 1/0，与 boolean 双向转换 */
  outsideFlag?: boolean | number | null;
  /** checkInUserList: j前端结构 { user: { id } }[] */
  checkInUserList?: { user: { id: number | string; name?: string } }[];
}

export interface CheckInTimeGroup {
  /** startDate: j前端使用 HH:mm 格式字符串或 moment 对象 */
  startDate?: string | number | null;
  /** endDate: j前端使用 HH:mm 格式字符串或 moment 对象 */
  endDate?: string | number | null;
}

export interface CheckInUserItem {
  /** timeList: 打卡时间组列表 - 对齐j前端 timeList */
  timeList?: CheckInTimeGroup[];
  /** userList: 打卡人员列表 - 对齐j前端 userList */
  userList?: { user: { id: number | string; name?: string } }[];
  /** userName: 人员显示名称 - 对齐j前端 userName */
  userName?: string;
}

export interface CheckInRemind {
  /** beforeMinutes: 开始时间后提醒分钟数 - 对齐j前端 */
  beforeMinutes?: number | string | null;
  /** beforeText: 开始时间后提醒内容 - 对齐j前端 */
  beforeText?: string;
  /** afterMinutes: 距结束时间提醒分钟数 - 对齐j前端 */
  afterMinutes?: number | string | null;
  /** afterText: 距结束时间提醒内容 - 对齐j前端 */
  afterText?: string;
}

export interface CheckInMatch {
  /** type: 数据类型 - 对齐j前端 type */
  type?: string;
  /** folderId: Excel文件ID - 对齐j前端 folderId */
  folderId?: string;
  /** folderIdName: Excel文件显示名称 - 对齐j前端 folderIdName */
  folderIdName?: string;
  /** sheetName: Sheet表名 - 对齐j前端 sheetName */
  sheetName?: string;
  /** checkInStatusIndex: 上班状态列索引 - 对齐j前端 */
  checkInStatusIndex?: string;
  /** checkInClassesIndex: 上班班次列索引 - 对齐j前端 */
  checkInClassesIndex?: string;
  /** checkInLateTimeIndex: 迟到时长列索引 - 对齐j前端 */
  checkInLateTimeIndex?: string;
  /** checkOutStatusIndex: 下班状态列索引 - 对齐j前端 */
  checkOutStatusIndex?: string;
  /** checkOutClassesIndex: 下班班次列索引 - 对齐j前端 */
  checkOutClassesIndex?: string;
  /** checkOutLateTimeIndex: 早退时长列索引 - 对齐j前端 */
  checkOutLateTimeIndex?: string;
}

export interface CheckInAddrItem {
  /** month: 月份 - 对齐j前端 month */
  month?: string | number | null;
  /** type: 数据类型 - 对齐j前端 type */
  type?: string;
  /** folderId: 目标文件ID - 对齐j前端 folderId */
  folderId?: string;
  /** folderIdName: 目标文件显示名称 - 对齐j前端 folderIdName */
  folderIdName?: string;
  /** sheetName: Sheet表名 - 对齐j前端 sheetName */
  sheetName?: string;
  /** startCol: 开始列 - 对齐j前端 startCol */
  startCol?: string;
}

export interface CheckInOption {
  /** locList: 位置考勤人列表 - 对齐j前端 locList */
  locList?: CheckInLocationItem[];
  /** pcUserList: PC考勤人员列表 - 对齐j前端 pcUserList */
  pcUserList?: { user: { id: number | string; name?: string } }[];
  /** checkInGroupOption: 考勤按钮开关 - 对齐j前端 checkInGroupOption */
  checkInGroupOption?: { flag?: boolean | number | null };
  /** setList: 打卡按钮设置列表 - 对齐j前端 setList */
  setList?: CheckInUserItem[];
  /** freeUserList: 自由打卡人员列表 - 对齐j前端 freeUserList */
  freeUserList?: { user: { id: number | string; name?: string } }[];
  /** checkInRemind: 打卡提醒 - 对齐j前端 checkInRemind */
  checkInRemind?: CheckInRemind;
  /** checkInMatch: 考勤状态数据获取配置 - 对齐j前端 checkInMatch */
  checkInMatch?: CheckInMatch;
  /** addrList: 考勤数据存储列表 - 对齐j前端 addrList */
  addrList?: CheckInAddrItem[];
}

/** 演示模式配置 */
export interface DemoModeConfig {
  id?: string | number;
  remindTime?: string | number;
  tableId?: string;
  tableName?: string;
  loginType?: string | number;
  loginTime?: string | number;
  loginNum?: string | number;
  remindMsg?: string;
  userIds?: (string | number | { id: string | number; name?: string })[];
  enable?: boolean;
  autoLogin?: boolean;
  defaultAccount?: string;
  defaultPassword?: string;
  showHint?: boolean;
  hintText?: string;
}

export interface CssSettingItem {
  id?: string | number;
  name?: string;
  useMemberList?: { name?: string; id?: string | number; userId?: string | number; photo?: string }[];
  departmentList?: { title?: string; key?: string | number }[];
}

export interface StyleConfig {
  id?: string | number;
  flowCss?: string | number;
  workCss?: string | number;
  menuCss?: string | number;
  menuWidth?: number;
  collapseIcon?: string;
  menuAddress?: string | number;
  menuAddressMargin?: string | number;
  menuAddressValue?: number;
  menuAddressSuffix?: string | number;
  cssSettinList?: CssSettingItem[];
  /** 主题方案: light-浅色, dark-深色, auto-跟随系统 */
  themeScheme?: string;
  /** 主题颜色 */
  themeColor?: string;
  /** 主题圆角 */
  themeRadius?: number;
  /** 布局模式: vertical-左侧菜单, horizontal-顶部菜单, vertical-mix-混合菜单, horizontal-mix-顶部混合菜单 */
  layoutMode?: string;
  /** 灰度模式 */
  isGrayscale?: boolean;
  /** 色弱模式 */
  isColourWeakness?: boolean;
  /** 侧边栏深色反转 */
  siderInverted?: boolean;
  /** 页面切换动画 */
  pageAnimate?: boolean;
  /** 页面动画模式 */
  pageAnimateMode?: string;
}

export interface Application {
  id?: string | number;
  appName?: string;
  webIcon?: string;
  appNoun?: string;
  num?: string;
}

export interface Carousel {
  id?: string | number;
  imgUrl?: string;
}

// ========== 个人设置模块 - 新增类型定义 ==========

/** 考勤配置 */
export interface ClockConfig {
  id?: string | number;
  enable?: boolean;
  morningStart?: string;
  morningEnd?: string;
  afternoonStart?: string;
  afternoonEnd?: string;
  lateThreshold?: number;
  earlyThreshold?: number;
  missingClockRemind?: boolean;
  offDayClock?: boolean;
}

/** 任务设置 */
export interface TaskSettingConfig {
  id?: string | number;
  autoClose?: boolean;
  autoCloseTime?: number;
  notifyAssignee?: boolean;
  notifyCc?: boolean;
  deadlineWarning?: boolean;
  deadlineWarningTime?: number;
}

/** 系统设置 */
export interface SystemSettingConfig {
  id?: string | number;
  systemWidth?: string;
  systemWidthValue?: number;
  contentWith?: number;
  contentWithBackground?: string;
  isBold?: string;
  labelMode?: string;
  messagPushType?: string;
  messagPushKey?: string;
  messagPushSecret?: string;
  imWebsocketEnabled?: boolean;
  smsSwitch?: boolean;
  smsPlatform?: string;
  smsAccount?: string;
  smsPassword?: string;
  smsSignature?: string;
  previewIp?: string;
  previewPost?: string;
  previewSource?: string;
  websocketUrl?: string;
  autoSave?: number;
  card?: string;
  systemTitle?: string;
  systemTitleIcon?: string;
}

/** URL配置 */
export interface UrlConfig {
  id?: string | number;
  channel?: string;
  useUserList?: Array<{ name: string; id: string }>;
  useDepartmentList?: Array<{ title: string; key: string }>;
}

/** PC登录URL */
export interface LoginUrlConfig {
  id?: string | number;
  name?: string;
  url?: string;
  openType?: string;
  address?: string;
  color?: string;
}

/** APP登录URL */
export interface AppUrlConfig {
  id?: string | number;
  name?: string;
  url?: string;
  address?: string;
  color?: string;
}

/** 工资配置 */
export interface WageConfig {
  id?: string | number;
  wageMaintainList?: Array<{ name: string; id: string }>;
  wageMonitorList?: Array<{ name: string; id: string }>;
}

/** 合同配置 */
export interface ContractConfig {
  id?: string | number;
  maintainList?: Array<{ name: string; id: string }>;
  monitorList?: Array<{ name: string; id: string }>;
}

/** 人事档案配置 */
export interface RecordConfig {
  id?: string | number;
  maintainList?: Array<{ name: string; id: string }>;
  monitorList?: Array<{ name: string; id: string }>;
}

/** PC桌面配置 */
export interface PcDesktopConfig {
  id?: string | number;
  theme?: string;
  wallpaper?: string;
  iconSize?: string;
  showDesktop?: boolean;
  autoStart?: boolean;
  minimizeToTray?: boolean;
  checkUpdate?: boolean;
}

/** 移动端配置 */
export interface MobileAppConfig {
  id?: string | number;
  enablePush?: boolean;
  enableLocation?: boolean;
  enableCamera?: boolean;
  enableMicrophone?: boolean;
  autoDownload?: boolean;
  wifiOnlyDownload?: boolean;
  cacheSize?: number;
  clearCache?: boolean;
}

/** 设备许可配置 */
export interface DeviceLicenseConfig {
  id?: string | number;
  enable?: boolean;
  maxDevices?: number;
  allowCrossSite?: boolean;
  deviceList?: Array<{ deviceId: string; deviceName: string; lastLogin: string }>;
}

/** 短信通知配置 */
export interface SmsConfig {
  id?: string | number;
  smsSwitch?: boolean;
  smsPlatform?: string;
  smsAccount?: string;
  smsPassword?: string;
  smsSignature?: string;
  smsUserList?: Array<{ name: string; id: string; photo: string }>;
}

/** 登录页面配置 */
export interface LoginPageConfig {
  id?: string | number;
  registrationAndMobileLogin?: number;
  isLoginPageShowRegister?: number;
  defaultRegistrationMethod?: string[];
  url?: string;
  wxAppId?: string;
  wxAppSecret?: string;
  wxCallBack?: string;
  displayBoundPhone?: number;
  displayUnbindPhone?: number;
}

/** 接口/SQL配置 */
export interface InterfaceConfig {
  id?: string | number;
  type?: string;
  content?: string;
  name?: string;
  result?: string;
}

/** 通讯录权限配置 */
export interface AddressPermissionConfig {
  id?: string | number;
  range?: string;
  memberList?: Array<{ name: string; id: string; photo: string }>;
}

/** IM消息设置 */
export interface ImMsgSetting {
  xianshi?: string;
  authorityManagement?: {
    userList?: Array<{ name: string; id: string }>;
    deptList?: Array<{ name: string; id: string }>;
    roleList?: Array<{ name: string; id: string }>;
  };
}

/** IM尺寸配置 */
export interface ImSizeConfig {
  width?: string;
  height?: string;
}

/** 消息存储时长配置 */
export interface MsgSaveTimeConfig {
  id?: string | number;
  msgSaveType?: number;
  msgSaveLongTime?: string;
  msgSaveUnit?: number;
  msgSaveTypeName?: string;
  msgSaveTypeId?: string;
}

/** 可撤回设置 */
export interface RecallSetConfig {
  id?: string | number;
  msgRecallType?: number;
  msgRecallTypeName?: string;
  msgRecallTypeId?: string;
  msgRecallLongTime?: number;
  msgRecallIfTrace?: string;
}

/** IM配置 */
export interface ImConfig {
  id?: string | number;
  imMsgSetting?: ImMsgSetting[];
  imSize?: ImSizeConfig;
  msgSaveTime?: MsgSaveTimeConfig[];
  recallSet?: RecallSetConfig[];
}

/** 主要应用配置 */
export interface MajorAppConfig {
  id?: string | number;
  name?: string;
  icon?: string;
}

/** 快捷应用配置 */
export interface QuicklyAppConfig {
  id?: string | number;
  name?: string;
  icon?: string;
}
