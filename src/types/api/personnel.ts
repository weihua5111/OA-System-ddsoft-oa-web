/**
 * 人员管理类型定义
 * FlowEngine - 员工档案 / 薪资管理 / 合同管理
 * @author chenweihua
 */

/** 员工档案 */
export interface EmployeePO {
  id?: string;
  userId?: number;
  personnelName?: string;
  loginName?: string;
  phone?: string;
  email?: string;
  gender?: '0' | '1' | '2';
  nation?: string;
  birthday?: string;
  idCard?: string;
  nativePlace?: string;
  maritalStatus?: '0' | '1' | '2' | '3';
  politicalStatus?: string;
  education?: string;
  graduateSchool?: string;
  major?: string;
  no?: string;
  departmentId?: number;
  departmentName?: string;
  postName?: string;
  postLevel?: string;
  entryDate?: string;
  onJobStatus?: '0' | '1' | '2' | '3' | '4';
  userType?: '1' | '2' | '3' | '4';
  userRole?: string;
  contractType?: string;
  contractStart?: string;
  contractEnd?: string;
  salary?: number;
  avatarUrl?: string;
  sortOrder?: number;
  allowLogin?: '0' | '1';
  status?: '0' | '1';
  createBy?: string;
  createTime?: string;
  updateBy?: string;
  updateTime?: string;
  delFlag?: string;
  tenantCode?: string;
}

/** 员工工作经历 */
export interface EmployeeWorkPO {
  id?: string;
  employeeId?: string;
  companyName?: string;
  postName?: string;
  startDate?: string;
  endDate?: string;
  description?: string;
  sortOrder?: number;
  createBy?: string;
  createTime?: string;
  updateBy?: string;
  updateTime?: string;
  delFlag?: string;
  tenantCode?: string;
}

/** 员工家庭成员 */
export interface EmployeeFamilyPO {
  id?: string;
  employeeId?: string;
  name?: string;
  relation?: string;
  phone?: string;
  birthday?: string;
  workUnit?: string;
  sortOrder?: number;
  createBy?: string;
  createTime?: string;
  updateBy?: string;
  updateTime?: string;
  delFlag?: string;
  tenantCode?: string;
}

/** 薪资账单机主 */
export interface WagePO {
  id?: string;
  wageNo?: string;
  title?: string;
  wageMonth?: string;
  totalCount?: number;
  totalAmount?: number;
  status?: '0' | '1';
  publishTime?: string;
  publishBy?: string;
  publishByName?: string;
  description?: string;
  attachments?: string;
  createBy?: string;
  createTime?: string;
  updateBy?: string;
  updateTime?: string;
  delFlag?: string;
  tenantCode?: string;
}

/** 薪资明细 */
export interface WageItemPO {
  id?: string;
  wageId?: string;
  employeeId?: string;
  personnelName?: string;
  phone?: string;
  departmentId?: number;
  departmentName?: string;
  year?: number;
  month?: number;
  /** 出勤天数 */
  attendanceDays?: number;
  // ===== 收入项 =====
  /** 基本薪资 */
  basePay?: number;
  /** 绩效薪资 */
  meritPay?: number;
  /** 奖金 */
  bonus?: number;
  /** 加班费 */
  overtimePay?: number;
  /** 餐费补贴 */
  mealAllowance?: number;
  /** 交通补贴 */
  trafficAllowance?: number;
  /** 通讯补贴 */
  communicationAllowance?: number;
  /** 岗位补贴 */
  positionAllowance?: number;
  /** 全勤奖 */
  fullAttendanceAllowance?: number;
  /** 其他补贴 */
  otherAllowance?: number;
  /** 应发工资（自动计算） */
  netPay?: number;
  // ===== 扣除项 =====
  /** 社保扣款 */
  socialSecurity?: number;
  /** 公积金 */
  providentFund?: number;
  /** 个税 */
  individualTax?: number;
  /** 迟到扣款 */
  lateDeduction?: number;
  /** 旷工扣款 */
  absenceDeduction?: number;
  /** 罚款 */
  punishment?: number;
  /** 其他扣款 */
  otherDeduction?: number;
  /** 实发工资（自动计算） */
  realPay?: number;
  status?: '0' | '1';
  createBy?: string;
  createTime?: string;
  updateBy?: string;
  updateTime?: string;
  delFlag?: string;
  tenantCode?: string;
}

/** 薪资记录（用于单人薪资录入） */
export interface SalaryRecordPO {
  id?: string;
  employeeId?: string;
  employeeName?: string;
  salaryMonth?: string;
  /** 基本薪资 */
  baseSalary?: number;
  /** 岗位薪资 */
  positionSalary?: number;
  /** 绩效薪资 */
  performanceSalary?: number;
  /** 补贴薪资 */
  allowance?: number;
  /** 加班费 */
  overtimePay?: number;
  /** 其他扣款 */
  deduction?: number;
  /** 社保 */
  socialSecurity?: number;
  /** 公积金 */
  housingFund?: number;
  /** 个税 */
  personalIncomeTax?: number;
  /** 实发薪资 */
  actualSalary?: number;
  /** 备注 */
  remark?: string;
  createBy?: string;
  createTime?: string;
  updateBy?: string;
  updateTime?: string;
}

/** 员工查询参数 */
export interface EmployeeQuery {
  keyword?: string;
  departmentId?: number;
  onJobStatus?: string;
  contractType?: string;
  pageNum?: number;
  pageSize?: number;
}

/** 薪资查询参数 */
export interface WageQuery {
  status?: '0' | '1';
  startMonth?: string;
  endMonth?: string;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

/** 薪资账本统计 */
export interface WageStatsVO {
  totalCount?: number;
  publishedCount?: number;
  draftCount?: number;
  totalAmount?: number;
  totalEmployeeCount?: number;
}

/** 员工统计 */
export interface EmployeeStatsVO {
  total?: number;
  onJob?: number;
  leave?: number;
  intern?: number;
  probation?: number;
}

/** 人事统计（从 trunk 迁移首页仪表盘） */
export interface PersonnelStatsVO {
  trialCount?: number;
  totalCount?: number;
  newHireCount?: number;
  leaveCount?: number;
  hrCostMonth?: number;
  hrCostTotal?: number;
  onJobCount?: number;
  recruitingCount?: number;
}

/** 薪资导入模板 */
export interface WageImportTemplate {
  personnelName?: string;
  departmentName?: string;
  attendanceDays?: number;
  basePay?: number;
  meritPay?: number;
  bonus?: number;
  overtimePay?: number;
  mealAllowance?: number;
  trafficAllowance?: number;
  communicationAllowance?: number;
  positionAllowance?: number;
  fullAttendanceAllowance?: number;
  otherAllowance?: number;
  socialSecurity?: number;
  providentFund?: number;
  individualTax?: number;
  lateDeduction?: number;
  absenceDeduction?: number;
  punishment?: number;
  otherDeduction?: number;
}

/** 性别选项 */
export const GENDER_OPTIONS = [
  { label: '未知', value: '0' },
  { label: '男', value: '1' },
  { label: '女', value: '2' }
];

/** 婚姻状态选项 */
export const MARITAL_OPTIONS = [
  { label: '未婚', value: '0' },
  { label: '已婚', value: '1' },
  { label: '离异', value: '2' },
  { label: '丧偶', value: '3' }
];

/** 在职状态选项 */
export const JOB_STATUS_OPTIONS = [
  { label: '在职', value: '1' },
  { label: '离职', value: '0' },
  { label: '停职', value: '2' },
  { label: '退休', value: '3' },
  { label: '试用', value: '4' }
];

/** 用户类型选项 */
export const USER_TYPE_OPTIONS = [
  { label: '正式', value: '1' },
  { label: '临时', value: '2' },
  { label: '外聘', value: '3' },
  { label: '外包', value: '4' }
];

/** 合同类型选项 */
export const CONTRACT_TYPE_OPTIONS = [
  { label: '正式合同', value: 'formal' },
  { label: '临时合同', value: 'temp' },
  { label: '实习协议', value: 'intern' },
  { label: '劳务合同', value: 'labor' }
];

/** 员工进出相关类型 */

/** 员工导入模板 */
export interface EmployeeImportTemplate {
  personnelName?: string;
  loginName?: string;
  no?: string;
  gender?: string;
  phone?: string;
  email?: string;
  idCard?: string;
  birthday?: string;
  nation?: string;
  nativePlace?: string;
  maritalStatus?: string;
  departmentName?: string;
  postName?: string;
  entryDate?: string;
  onJobStatus?: string;
  contractType?: string;
  contractStart?: string;
  contractEnd?: string;
  salary?: number;
  education?: string;
  graduateSchool?: string;
  major?: string;
}

/** 导入结果 */
export interface ImportResult {
  successCount?: number;
  failCount?: number;
  totalCount?: number;
  failList?: Array<{ row: number; reason: string }>;
}

/** 导出参数 */
export interface ExportParams {
  keyword?: string;
  departmentId?: number;
  onJobStatus?: string;
  contractType?: string;
  startDate?: string;
  endDate?: string;
  exportFields?: string[];
}

/** 开放编辑配置 */
export interface OpenEditConfig {
  id?: number;
  userId?: number;
  employeeId?: string;
  openUpTime?: number;
  expireTime?: number;
  history?: '0' | '1';
  insertData?: '0' | '1';
  createBy?: string;
  createTime?: string;
}

/** 部门树节点 */
export interface DeptTreeNode {
  id: number;
  parentId: number;
  name: string;
  children?: DeptTreeNode[];
  [key: string]: any;
}

/** 档案查询参数（增删改） */
export interface ArchivesQuery {
  keyword?: string;
  departmentId?: number;
  departmentName?: string;
  post?: string;
  onJobStatus?: string;
  contractType?: string;
  startDate?: string;
  endDate?: string;
  companyId?: number;
  pageNum?: number;
  pageSize?: number;
}

/** 档案编辑表单 */
export interface ArchivesForm {
  id?: string;
  userId?: number;
  no?: string;
  personnelName?: string;
  loginName?: string;
  loginPassword?: string;
  gender?: string;
  phone?: string;
  email?: string;
  idCard?: string;
  birthday?: string;
  nation?: string;
  nativePlace?: string;
  maritalStatus?: string;
  politicalStatus?: string;
  education?: string;
  graduateSchool?: string;
  major?: string;
  departmentId?: number;
  departmentName?: string;
  postName?: string;
  postLevel?: string;
  entryDate?: string;
  entryYear?: number;
  onJobStatus?: string;
  userType?: string;
  userRole?: string;
  contractType?: string;
  contractStart?: string;
  contractEnd?: string;
  salary?: number;
  avatarUrl?: string;
  currentAddress?: string;
  homeAddress?: string;
  sortOrder?: number;
  allowLogin?: string;
  commonLanguage?: string;
}

/** 薪资状态选项 */
export const WAGE_STATUS_OPTIONS = [
  { label: '全部', value: null },
  { label: '草稿', value: '0' },
  { label: '已发布', value: '1' }
];

/** 合同状态选项 */
export const CONTRACT_STATUS_OPTIONS = [
  { label: '已过期', value: '0' },
  { label: '正常', value: '1' },
  { label: '即将过期', value: '2' }
];

/** 提醒频率选项 */
export const REMIND_FREQUENCY_OPTIONS = [
  { label: '每天一次', value: '1' },
  { label: '每周一次', value: '2' },
  { label: '每月一次', value: '3' },
  { label: '每月两次', value: '4' }
];

/** 合同 PO */
export interface ContractPO {
  id?: string;
  title?: string;
  name?: string;
  employeeId?: string;
  departmentId?: number;
  departmentName?: string;
  entryTime?: string;
  startTime?: string;
  endTime?: string;
  type?: string;
  status?: '0' | '1' | '2';
  numberOfYears?: number;
  probationTime?: number;
  content?: string;
  remarks?: string;
  partyA?: string;
  expireDay?: number;
  expireNumber?: string;
  expireContractMember?: ContractMemberPO[];
  overdue?: '0' | '1';
  overdueNumber?: string;
  overdueContractMember?: ContractMemberPO[];
  dataFileList?: ContractFilePO[];
  createBy?: string;
  createTime?: string;
  updateBy?: string;
  updateTime?: string;
  delFlag?: string;
  tenantCode?: string;
}

/** 合同提醒人员 */
export interface ContractMemberPO {
  id?: string;
  memberId?: string;
  memberName?: string;
  memberPhone?: string;
}

/** 合同附件 */
export interface ContractFilePO {
  id?: string;
  fileId?: string;
  fileName?: string;
  filePath?: string;
  fileSize?: number;
  fileType?: string;
}

/** 合同查询参数 */
export interface ContractQuery {
  id?: string;
  keyword?: string;
  name?: string;
  departmentId?: number;
  post?: string;
  type?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
  YM?: string;
  pageNum?: number;
  pageSize?: number;
}

/** 合同列表响应 */
export interface ContractListVO {
  contractList?: ContractPO[];
  totalCount?: number;
}

/** 合同统计 */
export interface ContractStatsVO {
  formalCount?: number;
  tempCount?: number;
  internCount?: number;
  laborCount?: number;
  expiringCount?: number;
  expiredCount?: number;
}

/** 合同创建/更新参数 */
export interface ContractFormData {
  id?: string;
  title?: string;
  employeeId?: string;
  name?: string;
  departmentId?: number;
  department?: string;
  entryTime?: string;
  startTime?: string;
  endTime?: string;
  type?: string;
  numberOfYears?: number;
  probationTime?: number;
  content?: string;
  remarks?: string;
  expireDay?: number;
  expireNumber?: string;
  expireContractMember?: ContractMemberPO[];
  overdue?: '0' | '1';
  overdueNumber?: string;
  overdueContractMember?: ContractMemberPO[];
  dataFileList?: ContractFilePO[];
}

/** 导入Excel响应 */
export interface WageExcelParseResult {
  headers: string[];
  rows: Record<string, any>[];
  totalCount: number;
  errorCount?: number;
  errors?: Array<{
    row: number;
    field: string;
    message: string;
  }>;
}

/** 导入结果 */
export interface WageImportResult {
  successCount: number;
  failCount: number;
  totalCount: number;
  errors?: Array<{
    row: number;
    field: string;
    message: string;
  }>;
}

/** 导出参数 */
export interface WageExportParams {
  fields?: string[];
  ids?: string[];
  filters?: {
    status?: string | null;
    keyword?: string;
    month?: string;
    departmentId?: number;
  };
}

/** 上传文件响应 */
export interface UploadFileResponse {
  url: string;
  relativeUrl: string;
  name: string;
  size?: number;
  type?: string;
}

/** 薪资项编辑状态 */
export interface WageItemEditState {
  id: string;
  editable: boolean;
  original: Partial<WageItemPO>;
}

/** 导入向导步骤 */
export interface ImportWizardStep {
  key: string;
  title: string;
  description: string;
}

/** 字段映射配置 */
export interface FieldMappingConfig {
  key: string;
  label: string;
  required: boolean;
  type: 'string' | 'number' | 'date';
  options?: Array<{ label: string; value: any }>;
}

// ==================== 个人档案相关类型 ====================

/** 用户档案 VO */
export interface UserArchiveVO {
  userId?: string | number;
  id?: string | number;
  name?: string;
  loginName?: string;
  no?: string;
  avatar?: string;
  phone?: string;
  mobile?: string;
  email?: string;
  gender?: string;
  sex?: string;
  birthday?: string;
  idCard?: string;
  cardId?: string;
  nativePlace?: string;
  nation?: string;
  maritalStatus?: string;
  politicalStatus?: string;
  education?: string;
  degree?: string;
  profession?: string;
  graduateSchool?: string;
  entryDate?: string;
  entryYear?: string;
  post?: string;
  postName?: string;
  postLevel?: string;
  deptId?: number;
  departmentId?: number;
  departmentName?: string;
  company?: { name?: string };
  currentAddress?: string;
  homeAddress?: string;
  wechatId?: string;
  verified?: boolean;
  userDegreeList?: UserDegree[];
  userJobInfoList?: UserJobInfo[];
  userContactPersonList?: UserContactPerson[];
  userOtherInfoList?: UserOtherInfo[];
  createTime?: string;
  updateTime?: string;
}

/** 学历信息 */
export interface UserDegree {
  id?: string | number;
  userId?: string | number;
  stratDate?: string;
  endDate?: string;
  school?: string;
  profession?: string;
  educationalLevel?: string;
  certificat?: string;
  remarks?: string;
  dataFileList?: FileInfo[];
}

/** 工作经历 */
export interface UserJobInfo {
  id?: string | number;
  userId?: string | number;
  stratDate?: string;
  endDate?: string;
  unitName?: string;
  companyName?: string;
  post?: string;
  postName?: string;
  certificate?: string;
  remarks?: string;
  dataFileList?: FileInfo[];
}

/** 家庭联系人 */
export interface UserContactPerson {
  id?: string | number;
  userId?: string | number;
  name?: string;
  sex?: string;
  age?: string | number;
  relation?: string;
  phone?: string;
  address?: string;
}

/** 其他信息 */
export interface UserOtherInfo {
  id?: string | number;
  userId?: string | number;
  address?: string;
  certificat?: string;
  otherCertificates?: string;
  bankCard?: string;
  socialCard?: string;
  other?: string;
}

/** 文件信息 */
export interface FileInfo {
  id?: string | number;
  fileName?: string;
  filePath?: string;
  fileUrl?: string;
  fileSize?: number;
  fileType?: string;
}

/** 用户基本信息表单 */
export interface UserInfoForm {
  name?: string;
  no?: string;
  mobile?: string;
  cardId?: string;
  nativePlace?: string;
  email?: string;
  currentAddress?: string;
  homeAddress?: string;
  maritalStatus?: string;
  profession?: string;
  sex?: string;
  wechatId?: string;
  entryDate?: string;
  entryYear?: string;
  birthday?: string;
  degree?: string;
  post?: string;
  postLevel?: string;
}

/** 选择项选项 */
export interface SelectOption {
  key?: string;
  value?: string;
  label?: string;
  disabled?: boolean;
}

/** 合同文件预览参数 */
export interface ContractFilePreviewParams {
  filePath: string;
  fileName?: string;
  fileType?: string;
}

/** 合同倒计时信息 */
export interface ContractCountdownVO {
  daysRemaining: number;
  hoursRemaining: number;
  isExpired: boolean;
  isWarning: boolean;
  warningDays: number;
}

/** 合同签订请求 */
export interface ContractSignRequest {
  contractId: string;
  signature?: string;
  signTime?: string;
  signLocation?: string;
}

/** 合同签订结果 */
export interface ContractSignResult {
  success: boolean;
  signNo?: string;
  signTime?: string;
  message?: string;
}
