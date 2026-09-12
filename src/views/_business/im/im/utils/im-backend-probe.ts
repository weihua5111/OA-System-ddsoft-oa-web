/**
 * 后端可用性探测（带 Authorization，避免裸 fetch 401 误判）
 */
import { request } from '@/service/request';
import { getToken } from '@/store/modules/auth/shared';

/**
 * - 无 token：false（不触发全局 401 清会话）
 * - HTTP 拿到响应：true（含业务码失败）
 * - 401：true（后端活着，鉴权失败交上层）
 * - 网络/超时/5xx：false
 */
export async function probeImBackendAvailable(): Promise<boolean> {
  if (!getToken()) return false;
  try {
    const res: unknown = await request({
      url: '/fe/im/session/list',
      method: 'get',
      skipGlobalError: true
    } as any);
    return res !== undefined && res !== null;
  } catch (err: any) {
    if (err?.response?.status === 401) return true;
    return false;
  }
}
