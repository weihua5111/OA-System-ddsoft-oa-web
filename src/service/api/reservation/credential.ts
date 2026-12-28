/**
 * 20261007-chenweihua
 * 凭证接口：动态二维码 / 内联静态票 / 门禁。
 *
 * 20261228-chenweihua：接入演示数据层（凭证与二维码刷新走内存库）。
 */
import { request } from '@/service/request';
import { isReservationDemo } from './demo/mode';
import { reservationDemoApi as demoApi } from './demo';

/** 查询订单凭证 */
export function fetchCredential(orderId: string) {
  if (isReservationDemo()) return demoApi.fetchCredential(orderId);
  return request<Api.Reservation.Credential>({
    url: `/reservation/credential/${orderId}`,
    method: 'get'
  });
}

/** 刷新动态二维码，返回新 token 与有效期 */
export function refreshQr(orderId: string) {
  if (isReservationDemo()) return demoApi.refreshQr(orderId);
  return request<{ dynamicToken: string; qrUrl: string; qrExpireAt: string }>({
    url: `/reservation/qr/refresh/${orderId}`,
    method: 'post'
  });
}
