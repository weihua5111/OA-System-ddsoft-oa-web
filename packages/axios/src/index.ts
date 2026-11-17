import axios, { AxiosError } from 'axios';
import type { AxiosResponse, CreateAxiosDefaults, InternalAxiosRequestConfig } from 'axios';
import axiosRetry from 'axios-retry';
import { nanoid } from '@sa/utils';
import { getPendingRequestCount, markPendingRequestEnd, markPendingRequestStart } from './request-liveness';
import { createAxiosConfig, createDefaultOptions, createRetryOptions } from './options';
import { transformResponse } from './shared';
import { BACKEND_ERROR_CODE, REQUEST_ID_KEY } from './constant';
import type {
  CustomAxiosRequestConfig,
  FlatRequestInstance,
  MappedType,
  RequestInstance,
  RequestOption,
  ResponseType
} from './type';

function createCommonRequest<
  ResponseData,
  ApiData = ResponseData,
  State extends Record<string, unknown> = Record<string, unknown>
>(axiosConfig?: CreateAxiosDefaults, options?: Partial<RequestOption<ResponseData, ApiData, State>>) {
  const opts = createDefaultOptions<ResponseData, ApiData, State>(options);

  const axiosConf = createAxiosConfig(axiosConfig);
  const instance = axios.create(axiosConf);

  const abortControllerMap = new Map<string, AbortController>();

  // config axios retry
  const retryOptions = createRetryOptions(axiosConf);
  axiosRetry(instance, retryOptions);

  instance.interceptors.request.use(conf => {
    markPendingRequestStart();
    const config: InternalAxiosRequestConfig = { ...conf };

    // set request id
    const requestId = nanoid();
    config.headers.set(REQUEST_ID_KEY, requestId);

    // config abort controller
    if (!config.signal) {
      const abortController = new AbortController();
      config.signal = abortController.signal;
      abortControllerMap.set(requestId, abortController);
    }

    // handle config by hook
    const handledConfig = opts.onRequest?.(config) || config;

    return handledConfig;
  });

  instance.interceptors.response.use(
    async response => {
      markPendingRequestEnd();
      const responseType: ResponseType = (response.config?.responseType as ResponseType) || 'json';

      await transformResponse(response);

      if (responseType !== 'json' || opts.isBackendSuccess(response)) {
        return Promise.resolve(response);
      }

      const fail = await opts.onBackendFail(response, instance);
      if (fail) {
        return fail;
      }

      const backendError = new AxiosError<ResponseData>(
        'the backend request error',
        BACKEND_ERROR_CODE,
        response.config,
        response.request,
        response
      );

      // 20261009-chenweihua：补传 instance —— onError 现在可能返回「续期后重发的响应」，
      // 需要它来instance.request 原配置。
      const recoveredFromBackend = await opts.onError(backendError, instance);
      if (recoveredFromBackend) {
        return recoveredFromBackend;
      }

      return Promise.reject(backendError);
    },
    async (error: AxiosError<ResponseData>) => {
      markPendingRequestEnd();
      // 20261009-chenweihua：onError 现在可能返回一个「已恢复」的响应（令牌过期时
      // 静默续期并重发，见 onError 的类型声明）。返回它即视为本次请求成功，
      // 否则这个值会被丢弃、请求仍然 reject，续期重试就等于没做。
      const recovered = await opts.onError(error, instance);

      if (recovered) {
        return recovered;
      }

      return Promise.reject(error);
    }
  );

  function cancelAllRequest() {
    abortControllerMap.forEach(abortController => {
      abortController.abort();
    });
    abortControllerMap.clear();
  }

  return {
    instance,
    opts,
    cancelAllRequest
  };
}

/**
 * create a request instance
 *
 * @param axiosConfig axios config
 * @param options request options
 */
export function createRequest<ResponseData, ApiData, State extends Record<string, unknown>>(
  axiosConfig?: CreateAxiosDefaults,
  options?: Partial<RequestOption<ResponseData, ApiData, State>>
) {
  const { instance, opts, cancelAllRequest } = createCommonRequest<ResponseData, ApiData, State>(axiosConfig, options);

  const request: RequestInstance<ApiData, State> = async function request<
    T extends ApiData = ApiData,
    R extends ResponseType = 'json'
  >(config: CustomAxiosRequestConfig) {
    const response: AxiosResponse<ResponseData> = await instance(config);

    const responseType = response.config?.responseType || 'json';

    if (responseType === 'json') {
      return opts.transform(response);
    }

    return response.data as MappedType<R, T>;
  } as RequestInstance<ApiData, State>;

  request.cancelAllRequest = cancelAllRequest;
  request.state = {} as State;

  // Shortcut methods: request.get(...) instead of request({ url, method: 'get' })
  (request as any).get = (url: string, config?: Omit<CustomAxiosRequestConfig, 'url' | 'method'>) =>
    request({ url, method: 'get', ...config });
  (request as any).post = (
    url: string,
    data?: unknown,
    config?: Omit<CustomAxiosRequestConfig, 'url' | 'method' | 'data'>
  ) => request({ url, method: 'post', data, ...config });
  (request as any).put = (
    url: string,
    data?: unknown,
    config?: Omit<CustomAxiosRequestConfig, 'url' | 'method' | 'data'>
  ) => request({ url, method: 'put', data, ...config });
  (request as any).delete = (url: string, config?: Omit<CustomAxiosRequestConfig, 'url' | 'method'>) =>
    request({ url, method: 'delete', ...config });
  (request as any).patch = (
    url: string,
    data?: unknown,
    config?: Omit<CustomAxiosRequestConfig, 'url' | 'method' | 'data'>
  ) => request({ url, method: 'patch', data, ...config });
  (request as any).head = (url: string, config?: Omit<CustomAxiosRequestConfig, 'url' | 'method'>) =>
    request({ url, method: 'head', ...config });
  (request as any).options = (url: string, config?: Omit<CustomAxiosRequestConfig, 'url' | 'method'>) =>
    request({ url, method: 'options', ...config });

  return request;
}

/**
 * create a flat request instance
 *
 * The response data is a flat object: { data: any, error: AxiosError }
 *
 * @param axiosConfig axios config
 * @param options request options
 */
export function createFlatRequest<ResponseData, ApiData, State extends Record<string, unknown>>(
  axiosConfig?: CreateAxiosDefaults,
  options?: Partial<RequestOption<ResponseData, ApiData, State>>
) {
  const { instance, opts, cancelAllRequest } = createCommonRequest<ResponseData, ApiData, State>(axiosConfig, options);

  const flatRequest: FlatRequestInstance<ResponseData, ApiData, State> = async function flatRequest<
    T extends ApiData = ApiData,
    R extends ResponseType = 'json'
  >(config: CustomAxiosRequestConfig) {
    try {
      const response: AxiosResponse<ResponseData> = await instance(config);

      const responseType = response.config?.responseType || 'json';

      if (responseType === 'json') {
        const data = await opts.transform(response);

        return { data, error: null, response };
      }

      return { data: response.data as MappedType<R, T>, error: null, response };
    } catch (error) {
      // 【20260729 修复】createFlatRequest 的 catch 把 axios reject 包装成了 resolved {data:null, error}，
      // 导致调用方 await 时不会触发 .catch()，业务错误被静默忽略（如"部署失败"却弹出"部署成功"）。
      // 这里把所有 backend error（code 非 0/200）re-throw，确保调用方 .catch 能正确捕获。
      if (error && typeof error === 'object' && 'code' in error && (error as any).code === BACKEND_ERROR_CODE) {
        throw error;
      }
      return { data: null, error, response: (error as AxiosError<ResponseData>).response };
    }
  } as FlatRequestInstance<ResponseData, ApiData, State>;

  flatRequest.cancelAllRequest = cancelAllRequest;
  flatRequest.state = {
    ...opts.defaultState
  } as State;

  // Shortcut methods: request.get(...) instead of request({ url, method: 'get' })
  (flatRequest as any).get = (url: string, config?: Omit<CustomAxiosRequestConfig, 'url' | 'method'>) =>
    flatRequest({ url, method: 'get', ...config });
  (flatRequest as any).post = (
    url: string,
    data?: unknown,
    config?: Omit<CustomAxiosRequestConfig, 'url' | 'method' | 'data'>
  ) => flatRequest({ url, method: 'post', data, ...config });
  (flatRequest as any).put = (
    url: string,
    data?: unknown,
    config?: Omit<CustomAxiosRequestConfig, 'url' | 'method' | 'data'>
  ) => flatRequest({ url, method: 'put', data, ...config });
  (flatRequest as any).delete = (url: string, config?: Omit<CustomAxiosRequestConfig, 'url' | 'method'>) =>
    flatRequest({ url, method: 'delete', ...config });
  (flatRequest as any).patch = (
    url: string,
    data?: unknown,
    config?: Omit<CustomAxiosRequestConfig, 'url' | 'method' | 'data'>
  ) => flatRequest({ url, method: 'patch', data, ...config });
  (flatRequest as any).head = (url: string, config?: Omit<CustomAxiosRequestConfig, 'url' | 'method'>) =>
    flatRequest({ url, method: 'head', ...config });
  (flatRequest as any).options = (url: string, config?: Omit<CustomAxiosRequestConfig, 'url' | 'method'>) =>
    flatRequest({ url, method: 'options', ...config });

  return flatRequest;
}

export { BACKEND_ERROR_CODE, REQUEST_ID_KEY, createAxiosConfig, getPendingRequestCount };
export type * from './type';
export type { CreateAxiosDefaults, AxiosError };
