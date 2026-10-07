/**
 * 20261007-chenweihua
 * 凭证接口：动态二维码 / 内联静态票 / 门禁。
 */
import { request } from '@/service/request';

/** 查询订单凭证 */
export function fetchCredential(orderId: string) {
  return request<Api.Reservation.Credential>({
    url: `/reservation/credential/${orderId}`,
    method: 'get'
  });
}

/** 刷新动态二维码，返回新 token 与有效期 */
export function refreshQr(orderId: string) {
  return request<{ dynamicToken: string; qrUrl: string; qrExpireAt: string }>({
    url: `/reservation/qr/refresh/${orderId}`,
    method: 'post'
  });
}
