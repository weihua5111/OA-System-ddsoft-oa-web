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
