/**
 * 个人档案类型定义
 * @author chenweihua
 */

/** 用户档案信息（综合） */
export interface UserArchiveVO {
  id?: string;
  userId?: string;
  name?: string;
  loginName?: string;
  no?: string;
  mobile?: string;
  email?: string;
  wechatId?: string;
  avatar?: string;
  signature?: string;
  sex?: string;
  birthday?: string;
  nation?: string;
  nativePlace?: string;
  idCard?: string;
  currentAddress?: string;
  homeAddress?: string;
  profession?: string;
  degree?: string;
  maritalStatus?: string;
  entryDate?: string;
  entryYear?: string;
  post?: string;
  postLevel?: string;
  company?: {
    id?: string;
    name?: string;
  };
  office?: {
    id?: string;
    name?: string;
  };
  userType?: string;
  userContactPersonList?: UserContactPerson[];
  userDegreeList?: UserDegree[];
  userJobInfoList?: UserJobInfo[];
  userOtherInfoList?: UserOtherInfo[];
  status?: string;
  verified?: boolean;
}

/** 学历信息 */
export interface UserDegree {
  id?: string;
  userId?: string;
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
  id?: string;
  userId?: string;
  stratDate?: string;
  endDate?: string;
  unitName?: string;
  post?: string;
  certificate?: string;
  remarks?: string;
}

/** 家庭联系人 */
export interface UserContactPerson {
  id?: string;
  userId?: string;
  name?: string;
  sex?: string;
  age?: string;
  relation?: string;
  phone?: string;
  address?: string;
}

/** 其他信息 */
export interface UserOtherInfo {
  id?: string;
  userId?: string;
  address?: string;
  certificat?: string;
  otherCertificates?: string;
  bankCard?: string;
  socialCard?: string;
  other?: string;
}

/** 文件信息 */
export interface FileInfo {
  fileName?: string;
  filePath?: string;
  fileUrl?: string;
}

/** 基本信息表单 */
export interface UserInfoForm {
  id?: string;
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

/** 学历信息保存参数 */
export interface UserDegreeSaveParams {
  userDegreeList: UserDegree[];
}

/** 工作经历保存参数 */
export interface UserJobInfoSaveParams {
  userJobInfoList: UserJobInfo[];
}

/** 家庭联系人保存参数 */
export interface UserContactPersonSaveParams {
  userContactPersonList: UserContactPerson[];
}

/** 其他信息保存参数 */
export interface UserOtherInfoSaveParams {
  userOtherInfoList: UserOtherInfo[];
}

/** 选项数据 */
export interface SelectOption {
  key: string;
  label: string;
}

/** 选择数据集合 */
export interface SelectData {
  sexOptions: SelectOption[];
  marrOptions: SelectOption[];
  eduOptions: SelectOption[];
  degreeOptions: SelectOption[];
}

/** 词典项 */
export interface DictItem {
  value: string | number;
  name: string;
  label?: string;
}
