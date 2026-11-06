/**
 * @file @sa/axios FlatRequestInstance shortcut 类型补充
 * @description 20261001-chenweihua:
 *   @sa/axios@2.0.2 的 createFlatRequest 运行时通过 `(flatRequest as any).get/post/put/delete/patch/head/options`
 *   挂载了 HTTP 快捷方法（见 node_modules/@sa/axios/src/index.ts createFlatRequest 尾部），
 *   但 FlatRequestInstance 类型接口未声明这些方法，导致全项目 `request.get/post(...)` 调用出现
 *   "Property 'get' does not exist" 类型报错（oa-web 交接清单 P5）。
 *   此处声明与运行时实现保持一致的签名，仅补类型、不改运行时行为。
 */
import type {
  CustomAxiosRequestConfig,
  FlatResponseData,
  MappedType,
  RequestInstanceCommon,
  ResponseType
} from '@sa/axios';

declare module '@sa/axios' {
  // 类型参数名与继承子句都必须与 packages/axios/src/type.ts 的原声明逐字一致（含 State）：
  // 这里原先写成 _State，TS2428「All declarations must have identical type parameters」
  // 在 skipLibCheck 下被静默吞掉，代价是整个 FlatRequestInstance 退化成 any ——
  // 全项目 request<T>() 的 data 由此失去类型，平铺取值的字段名写错也不会报错。
  interface FlatRequestInstance<
    ResponseData,
    ApiData,
    State extends Record<string, unknown>
  > extends RequestInstanceCommon<State> {
    /** HTTP GET 快捷方法 */
    get: <T extends ApiData = ApiData, R extends ResponseType = 'json'>(
      url: string,
      config?: Omit<CustomAxiosRequestConfig<R>, 'url' | 'method'>
    ) => Promise<FlatResponseData<ResponseData, MappedType<R, T>>>;
    /** HTTP POST 快捷方法 */
    post: <T extends ApiData = ApiData, R extends ResponseType = 'json'>(
      url: string,
      data?: unknown,
      config?: Omit<CustomAxiosRequestConfig<R>, 'url' | 'method' | 'data'>
    ) => Promise<FlatResponseData<ResponseData, MappedType<R, T>>>;
    /** HTTP PUT 快捷方法 */
    put: <T extends ApiData = ApiData, R extends ResponseType = 'json'>(
      url: string,
      data?: unknown,
      config?: Omit<CustomAxiosRequestConfig<R>, 'url' | 'method' | 'data'>
    ) => Promise<FlatResponseData<ResponseData, MappedType<R, T>>>;
    /** HTTP DELETE 快捷方法 */
    delete: <T extends ApiData = ApiData, R extends ResponseType = 'json'>(
      url: string,
      config?: Omit<CustomAxiosRequestConfig<R>, 'url' | 'method'>
    ) => Promise<FlatResponseData<ResponseData, MappedType<R, T>>>;
    /** HTTP PATCH 快捷方法 */
    patch: <T extends ApiData = ApiData, R extends ResponseType = 'json'>(
      url: string,
      data?: unknown,
      config?: Omit<CustomAxiosRequestConfig<R>, 'url' | 'method' | 'data'>
    ) => Promise<FlatResponseData<ResponseData, MappedType<R, T>>>;
    /** HTTP HEAD 快捷方法 */
    head: <T extends ApiData = ApiData, R extends ResponseType = 'json'>(
      url: string,
      config?: Omit<CustomAxiosRequestConfig<R>, 'url' | 'method'>
    ) => Promise<FlatResponseData<ResponseData, MappedType<R, T>>>;
    /** HTTP OPTIONS 快捷方法 */
    options: <T extends ApiData = ApiData, R extends ResponseType = 'json'>(
      url: string,
      config?: Omit<CustomAxiosRequestConfig<R>, 'url' | 'method'>
    ) => Promise<FlatResponseData<ResponseData, MappedType<R, T>>>;
  }
}
