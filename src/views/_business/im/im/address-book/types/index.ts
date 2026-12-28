/**
 * FlowEngine 通讯录模块类型定义
 * 企业级通讯录/人员管理模块类型
 * @author chenweihua
 * @version 1.0.0
 */

/** 用户相关类型 */

/** 用户基础信息 */
export interface UserInfo {
  /** 用户ID */
  id: string;
  /** 用户名/姓名 */
  name: string;
  /** 登录账号 */
  loginName?: string;
  /** 头像路径 */
  photo?: string;
  /** 手机号 */
  mobile?: string;
  /** 电话 */
  phone?: string;
  /** 邮箱 */
  email?: string;
  /** 微信ID */
  wechatId?: string;
  /** 身份证号 */
  cardId?: string;
  /** 工号 */
  no?: string;
  /** 性别 */
  sex?: number;
  /** 出生日期 */
  birthday?: string;
  /** 籍贯 */
  nativePlace?: string;
  /** 民族 */
  nation?: string;
  /** 政治面貌 */
  political?: string;
  /** 婚姻状态 0-未婚 1-已婚 2-离异 3-丧偶 */
  maritalStatus?: string;
  /** 学历 0-初中 1-中专 2-高中 3-大专 4-本科 5-硕士 6-博士 */
  degree?: string;
  /** 专业 */
  profession?: string;
  /** 当前地址 */
  currentAddress?: string;
  /** 家庭地址 */
  homeAddress?: string;
  /** 入职日期 */
  entryDate?: string;
  /** 转正日期 */
  workerDate?: string;
  /** 工作年限 */
  entryYear?: number;
  /** 排序号 */
  sortNum?: number;
  /** 是否允许登录 0-否 1-是 */
  loginFlag?: string;
  /** 在职状态 0-离职 1-在职 2-停职 */
  onTheJob?: string;
  /** 用户类型 */
  userType?: string;
  /** 用户角色 */
  userRole?: string;
  /** 角色名称 */
  roleName?: string;
  /** 角色ID列表 */
  roleIdList?: string[];
  /** 用户等级 1-一级 2-二级 3-三级 4-四级 */
  grade?: number;
  /** 是否党员 0-否 1-是 */
  isUserPartyMember?: string;
  /** 入党时间 */
  joinDate?: string;
  /** 入党地点 */
  joinAddress?: string;
  /** 入党类型 */
  joinType?: string;
  /** 转正情况 */
  workerInfo?: string;
  /** 电子照片 */
  electronicPhoto?: string;
  /** 身份证正面 */
  frontcardImage?: string;
  /** 身份证反面 */
  backcardImage?: string;
  /** 签名照片 */
  autographPhoto?: string;
  /** 副部门ID */
  viceOffice?: string;
  /** 副部门名称 */
  viceOfficeName?: string;
  /** 常用语 */
  commonLanguage?: string;
  /** 变动记录 */
  updateLog?: string;
  /** 公司ID */
  companyId?: string;
  /** 公司名称 */
  companyName?: string;
  /** 部门ID */
  officeId?: string;
  /** 部门名称 */
  officeName?: string;
  /** 岗位信息 */
  position?: Position;
  /** 岗位名称 */
  positionName?: string;
  /** 岗位摘要（部分列表接口以 { id, name } 下发，视图兼容读取） */
  post?: { id?: string; name?: string };
  /** 联系地址（视图抽屉使用，后端用户详情可能回传）；当前地址字段见上方 currentAddress */
  address?: string;
  /** 岗位级别 */
  postLevel?: string;
  /** 所有角色Map */
  allRoleMap?: Record<string, string>;
}

/** 岗位信息 */
export interface Position {
  /** 岗位ID */
  id: string;
  /** 岗位值 */
  value: string;
  /** 岗位名称 */
  name: string;
}

/** 岗位级别 */
export interface PositionLevel {
  /** 级别ID */
  id: string;
  /** 级别值 */
  value: string;
  /** 级别名称 */
  name: string;
}

/** 用户查询参数 */
export interface UserQueryParams {
  /** 用户名/姓名 */
  name?: string;
  /** 登录账号 */
  loginName?: string;
  /** 部门ID */
  officeId?: string;
  /** 岗位 */
  post?: string;
  /** 手机号 */
  mobile?: string;
  /** 在职状态 */
  onTheJob?: string;
  /** 页码 */
  pageNo?: number;
  /** 每页数量 */
  pageSize?: number;
}

/** 用户编辑表单 */
export interface UserEditForm {
  /** 用户ID（编辑时必填） */
  id?: string;
  /** 用户名/姓名 */
  name?: string;
  /** 登录账号（新增时必填） */
  loginName?: string;
  /** 密码 */
  newPassword?: string;
  /** 头像 */
  photo?: string;
  /** 签名照片 */
  autographPhoto?: string;
  /** 手机号 */
  mobile?: string;
  /** 电话 */
  phone?: string;
  /** 邮箱 */
  email?: string;
  /** 微信ID */
  wechatId?: string;
  /** 身份证号 */
  cardId?: string;
  /** 工号 */
  no?: string;
  /** 性别 */
  sex?: number;
  /** 籍贯 */
  nativePlace?: string;
  /** 民族 */
  nation?: string;
  /** 政治面貌 */
  political?: string;
  /** 婚姻状态 */
  maritalStatus?: string;
  /** 学历 */
  degree?: string;
  /** 专业 */
  profession?: string;
  /** 当前地址 */
  currentAddress?: string;
  /** 家庭地址 */
  homeAddress?: string;
  /** 联系地址（编辑弹窗 address 字段，与详情接口回传的 address 对齐） */
  address?: string;
  /** 入职日期 */
  entryDate?: string;
  /** 转正日期 */
  workerDate?: string;
  /** 工作年限 */
  entryYear?: number;
  /** 排序号 */
  sortNum?: number;
  /** 是否允许登录 */
  loginFlag?: string;
  /** 在职状态 */
  onTheJob?: string;
  /** 用户类型 */
  userType?: string;
  /** 角色列表 */
  roleList?: { id: string }[];
  /** 用户等级 */
  grade?: number;
  /** 公司 */
  company?: { id: string };
  /** 部门 */
  office?: { id: string };
  /** 副部门 */
  viceOffice?: string;
  /** 岗位 */
  post?: string;
  /** 岗位级别 */
  postLevel?: string;
  /** 是否党员 */
  isUserPartyMember?: string;
  /** 入党时间 */
  joinDate?: string;
  /** 入党地点 */
  joinAddress?: string;
  /** 入党类型 */
  joinType?: string;
  /** 转正情况 */
  workerInfo?: string;
  /** 电子照片 */
  electronicPhoto?: string;
  /** 身份证正面 */
  frontcardImage?: string;
  /** 身份证反面 */
  backcardImage?: string;
  /** 更新类型 */
  updateType?: string;
}

/** 用户导出参数 */
export interface UserExportParams {
  /** 用户名 */
  name?: string;
  /** 部门ID */
  officeId?: string;
  /** 在职状态 */
  onTheJob?: string;
}

/** 部门相关类型 */

/** 部门树节点 */
export interface DeptTreeNode {
  /** 部门ID */
  id: string;
  /** 部门名称 */
  name: string;
  /** 父部门ID */
  pid?: string;
  /** 部门类型 1-公司 2-部门 */
  type?: number;
  /** 排序号 */
  sortNum?: number;
  /** 用户数量 */
  userCount?: number;
  /** 是否有子部门 */
  hasChildren?: boolean;
  /** 子部门列表 */
  children?: DeptTreeNode[];
  /** 扩展字段-用于树组件 */
  key?: string;
  value?: string;
  title?: string;
  isLeaf?: boolean;
}

/** 分组相关类型 */

/** 用户分组 */
export interface UserGroup {
  /** 分组ID */
  id: string;
  /** 分组名称 */
  title: string;
  /** 父分组ID */
  pid?: string;
  /** 排序号 */
  ordnum?: number;
  /** 用户列表 */
  userList?: UserInfo[];
}

/** 通讯录相关类型 */

/** 通讯录配置 */
export interface AddressBookSetting {
  /** 默认权限级别 */
  defaultLevel: number;
  /** 指定人员列表 */
  peopleList: string[];
}

/** 通讯录权限级别 */
export enum AddressLevel {
  /** 全部可见 */
  ALL = 1,
  /** 同部门可见 */
  SAME_DEPT = 2,
  /** 指定人员可见 */
  SPECIFIC = 3
}

/** 组件 Props 类型 */

/** 通讯录主组件 Props */
export interface AddressBookProps {
  /** 是否全屏模式 */
  fullscreen?: boolean;
}

/** 用户表格行数据 */
export interface UserTableRow extends UserInfo {
  /** 表格行唯一标识 */
  key?: string;
}

/** 用户详情抽屉Props */
export interface UserDetailDrawerProps {
  /** 是否显示 */
  visible: boolean;
  /** 用户信息 */
  userInfo: UserInfo | null;
}

/** 用户编辑弹窗Props */
export interface UserEditModalProps {
  /** 是否显示 */
  visible: boolean;
  /** 编辑模式 add-新增 edit-编辑 */
  mode: 'add' | 'edit';
  /** 用户信息（编辑时传入） */
  userInfo?: UserInfo | null;
}

/** 部门树组件Props */
export interface DeptTreeProps {
  /** 树数据 */
  data: DeptTreeNode[];
  /** 是否懒加载 */
  lazyLoad?: boolean;
  /** 加载回调 */
  onLoadData?: (node: DeptTreeNode) => Promise<DeptTreeNode[]>;
  /** 选中回调 */
  onSelect?: (node: DeptTreeNode | null) => void;
  /** 选中节点Key */
  selectedKeys?: string[];
}
