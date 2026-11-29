/**
 * IM 实时状态 / 设备 API
 */
import { request } from '@/service/request';

/** 更新本人在线状态：online | busy | away | offline */
export function updateImStatus(status: string) {
  return request<any>({
    url: '/fe/im/status/update',
    method: 'post',
    params: { status }
  });
}

/** 查询用户在线状态 */
export function getImUserStatus(userId: string) {
  return request<any>({
    url: `/fe/im/status/user/${encodeURIComponent(userId)}`,
    method: 'get'
  });
}

/** 查询本人在线设备列表 */
export function listImDevices() {
  return request<any>({
    url: '/fe/im/devices/list',
    method: 'get'
  });
}

/** 踢出指定设备 */
export function kickImDevice(deviceId: string, currentDeviceId?: string) {
  return request<any>({
    url: '/fe/im/devices/kick',
    method: 'post',
    params: {
      deviceId,
      ...(currentDeviceId ? { currentDeviceId } : {})
    }
  });
}

/** 登记本端设备（任意传输通道建连后调用） */
export function registerImDevice(params: { deviceId: string; deviceType?: string; deviceName?: string }) {
  return request<any>({
    url: '/fe/im/devices/register',
    method: 'post',
    // 20261128-chenweihua：IM 建连/心跳属于高频探活哨兵，后端不可用窗口内
    // 它们会跟着连接风暴一起超时（sys_slow_log 里 register/heartbeat 单接口
    // 累计上千条 CLIENT_TIMEOUT）。失败由调用方 registerCurrentDevice catch
    // 记日志即可，不该走全局「10s 未返回」红 toast，也不该上报放大噪音，
    // 下一次重连/下一次心跳自愈。短超时 5s 快速失败，不占满全局 10s。
    timeout: 5000,
    skipGlobalError: true,
    params: {
      deviceId: params.deviceId,
      deviceType: params.deviceType || detectImDeviceType(),
      ...(params.deviceName ? { deviceName: params.deviceName } : {})
    }
  });
}

/** 设备心跳续期 */
export function heartbeatImDevice(deviceId: string) {
  return request<any>({
    url: '/fe/im/devices/heartbeat',
    method: 'post',
    // 20261128-chenweihua：同上，心跳是后台静默任务，调用方 heartbeatCurrentDevice
    // 已 catch 忽略；失败静默 + 5s 快速失败，避免后端抖动时心跳请求在日志和
    // sys_slow_log 里反复刷「10s 超时」。
    timeout: 5000,
    skipGlobalError: true,
    params: { deviceId }
  });
}

/** 探测本端设备类型 */
export function detectImDeviceType(): 'WEB' | 'PC' | 'MOBILE' | 'TABLET' {
  const ua = navigator.userAgent || '';
  if (/iPad|Tablet|PlayBook/i.test(ua) || (navigator.maxTouchPoints > 1 && /Macintosh/i.test(ua))) {
    return 'TABLET';
  }
  if (/Mobile|Android|iPhone|iPod|webOS|BlackBerry|IEMobile/i.test(ua)) {
    return 'MOBILE';
  }
  if (/Electron/i.test(ua)) return 'PC';
  return 'WEB';
}
