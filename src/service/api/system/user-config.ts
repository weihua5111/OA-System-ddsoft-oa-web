/**
 * 用户配置 API（/svc/basic 设置页：基础/通知/IM/悬浮/右键菜单/工作台设置）
 *
 * 所有配置存于后端 system_user_config 表，按 config_type 区分。
 * 前端不再使用 localStorage 存取配置，统一通过本模块调用后端 API。
 */
import { request } from '@/service/request';

/** 配置类型枚举 */
export const ConfigType = {
  /** 基础设置（系统标题/加载文字/Logo） */
  SITE: 'site',
  /** 通知设置（IM通知/短信通知/内部消息） */
  NOTIFICATION: 'notification',
  /** IM 设置（通知/聊天/隐私/同步） */
  IM: 'im',
  /** 工作台设置（卡片显示/布局） */
  WORKBENCH: 'workbench',
  /** 悬浮配置列表 */
  FLOAT: 'float',
  /** 右键菜单配置列表 */
  CONTEXTMENU: 'contextmenu',
  /** 账号与安全（账号保护开关） */
  ACCOUNT: 'account'
} as const;

/** 配置类型 */
export type ConfigTypeValue = (typeof ConfigType)[keyof typeof ConfigType];

/** 用户配置 VO */
export interface UserConfigVo {
  /** 主键 */
  id?: number;
  /** 用户ID */
  userId?: number;
  /** 配置类型 */
  configType?: string;
  /** 配置内容 JSON */
  configContent?: string;
  /** 创建时间 */
  createTime?: string;
  /** 更新时间 */
  updateTime?: string;
}

/**
 * 获取当前用户指定类型的配置
 *
 * 注意：createFlatRequest 返回 { data, error, response } 结构，需要解构 data 获取实际数据。
 *
 * @param configType 配置类型
 * @returns 配置内容 JSON 字符串，不存在时返回空字符串
 */
export async function fetchUserConfig(configType: ConfigTypeValue): Promise<string> {
  try {
    const result = await request<UserConfigVo>({
      url: `/system/user-config/${configType}`,
      method: 'get'
    });
    const { data } = result;
    return data?.configContent || '';
  } catch {
    return '';
  }
}

/**
 * 保存当前用户指定类型的配置
 *
 * 注意：createFlatRequest 返回 { data, error, response } 结构，
 * 即使 HTTP 请求失败也会包装为 resolved 的 Promise（不抛异常），
 * 需要显式检查 error 字段确认是否成功。
 *
 * @param configType 配置类型
 * @param configContent 配置内容 JSON 字符串
 */
export async function saveUserConfig(configType: ConfigTypeValue, configContent: string): Promise<void> {
  const result = await request({
    url: `/system/user-config/${configType}`,
    method: 'put',
    data: { configContent }
  });
  if (result.error) {
    throw result.error;
  }
}
