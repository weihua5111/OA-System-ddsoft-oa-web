import { request } from '@/service/request';
import type { WecomServicesConfig, WecomServicesConfigPayload } from '@/types/api/wecom-services-config';

const BASE_URL = '/system/wecomServicesConfig';

/** 读取整份配置；后端无记录时返回全空值，展示端据此渲染「暂未配置」 */
export function fetchWecomServicesConfig() {
  return request<WecomServicesConfig>({
    url: `${BASE_URL}/get`,
    method: 'get'
  });
}

/** 整体保存，保存即生效 */
export function saveWecomServicesConfig(data: WecomServicesConfigPayload) {
  return request({
    url: `${BASE_URL}/save`,
    method: 'post',
    data
  });
}
