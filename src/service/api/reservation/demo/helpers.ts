/**
 * 20261228-chenweihua
 * 演示接口响应体助手：与 /audit、/asset 的演示层同口径，把数据包装成扁平请求的成功形状。
 *
 * 依赖：@sa/axios（仅类型）
 * 被依赖：service/api/reservation/demo/index.ts
 * 约束：失败统一走 demoFail（Error），调用方按 res.error 判断，不抛异常。
 */
import type { FlatResponseData } from '@sa/axios';

export function demoOk<T>(data: T): Promise<FlatResponseData<unknown, T>> {
  return Promise.resolve({
    data,
    error: null,
    response: undefined
  } as unknown as FlatResponseData<unknown, T>);
}

export function demoFail<T = never>(message: string): Promise<FlatResponseData<unknown, T>> {
  const error = new Error(message);
  return Promise.resolve({
    data: null,
    error,
    response: undefined
  } as unknown as FlatResponseData<unknown, T>);
}
