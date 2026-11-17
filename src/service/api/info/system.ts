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

/**
 * 读取信息系统配置（home_config / publish_config / procurement_home_config）。
 *
 * request 层已把后端 R 信封解包成业务数据，这里再兜一层：万一拿到的是未解包的信封
 * （含 data 字段），就取它的 data。页面侧统一走这个函数，别再直接读 res.data ——
 * 那会让配置静默读不到（表现为「配置页保存后没反应」「首页栏目区一片空白」）。
 */
export function readInfoConfigMap(res: unknown): Record<string, string> {
  const obj = (res ?? {}) as Record<string, unknown>;
  if (
    typeof obj.home_config === 'string' ||
    typeof obj.publish_config === 'string' ||
    typeof obj.procurement_home_config === 'string'
  ) {
    return obj as Record<string, string>;
  }
  const inner = obj.data;
  return inner && typeof inner === 'object' ? (inner as Record<string, string>) : {};
}
