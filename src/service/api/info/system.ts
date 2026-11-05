/**
 * 信息系统配置 API
 * 对应后端 InfoSystemConfigController（/fe/info-c/system/*）
 */
import { request } from '@/service/request';

/** 读取所有配置 */
export function fetchInfoSystemConfig() {
  return request<Record<string, string>>({
    url: '/fe/info-c/system/config',
    method: 'get'
  });
}

/** 保存配置 */
export function saveInfoSystemConfig(configKey: string, configValue: string, remark?: string) {
  return request<void>({
    url: '/fe/info-c/system/config',
    method: 'post',
    params: { configKey, configValue, remark }
  });
}
