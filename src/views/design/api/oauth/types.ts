export interface YFTUser {
  id: number;
  uuid: string;
  username: string;
  nickname: string;
  phone?: string;
  avatar?: string;
  dept_id?: number;
  email: string;
  is_multi_login: boolean;
  is_staff: boolean;
  is_superuser: boolean;
  join_time: string;
  last_login_time: string;
}

export interface CaptchaResult {
  image: string;
  image_type: string;
}

export interface ImageCaptchaResult {
  code: number;
  data: CaptchaResult;
  msg: string;
}

export interface EmailResult {
  msg: string;
}

export interface EmailCaptchaResult {
  code: number;
  data: EmailResult;
  msg: string;
}

export interface OauthVerifyData {
  username: string; // 20260310-陈伟华-修改为与trunk项目一致的参数名
  password: string;
}

export interface OauthCheckData {
  email: string;
  password: string;
}

export interface RegisterResult {
  code: string;
}

export interface OauthRegisterResult {
  code: number;
  data: RegisterResult;
  msg: string;
}

export interface OauthWechatData {
  img: string;
}

export interface OauthWechatResult {
  code: number;
  data: OauthWechatData;
  msg: string;
}

export interface OauthGithubResult {
  code: number;
  data: string;
  msg: string;
}

export interface EmailData {
  email: string;
}

export interface CodeParams {
  code: string;
}

export interface UserResult {
  tokenKey?: string;
  tokenValue?: string; // 20260310-陈伟华-添加与trunk项目一致的token字段
  access_token?: string;
  access_token_expire_time?: string;
  access_token_type?: string;
  refresh_token?: string;
  refresh_token_expire_time?: string;
  refresh_token_type?: string;
  loginName?: string; // 20260310-陈伟华-添加登录名
  name?: string; // 20260310-陈伟华-添加显示名称
  user?: YFTUser;
}

export interface OauthUserResult {
  code: string | number; // 20260310-陈伟华-修复：后端返回的code可能是字符串"0"或数字
  data: UserResult;
  msg: string;
}
