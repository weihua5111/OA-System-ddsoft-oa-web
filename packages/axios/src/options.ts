import type { CreateAxiosDefaults } from 'axios';
import type { IAxiosRetryConfig } from 'axios-retry';
import { stringify } from 'qs';
import { isHttpSuccess } from './shared';
import type { RequestOption } from './type';

export function createDefaultOptions<
  ResponseData,
  ApiData = ResponseData,
  State extends Record<string, unknown> = Record<string, unknown>
>(options?: Partial<RequestOption<ResponseData, ApiData, State>>) {
  const opts: RequestOption<ResponseData, ApiData, State> = {
    defaultState: {} as State,
    transform: async response => response.data as unknown as ApiData,
    transformBackendResponse: async response => response.data as unknown as ApiData,
    onRequest: async config => config,
    isBackendSuccess: _response => true,
    onBackendFail: async () => {},
    onError: async () => undefined
  };

  if (options?.transform) {
    opts.transform = options.transform;
  } else {
    opts.transform = options?.transformBackendResponse || opts.transform;
  }

  Object.assign(opts, options);

  return opts;
}

/**
 * 20261114（审计 M7）：原实现把**整个 axios 配置** assign 进重试配置，
 * 结果 `retries` 永远是默认值 0，调用方写在 `config['axios-retry']` 里的
 * retries / retryCondition / retryDelay 全都没生效（死代码）。
 * 现在只取 `axios-retry` 子对象；未配置时仍保持 0 次重试的保守默认。
 */
export function createRetryOptions(config?: Partial<CreateAxiosDefaults> & { 'axios-retry'?: IAxiosRetryConfig }) {
  const retryConfig: IAxiosRetryConfig = {
    retries: 0
  };

  Object.assign(retryConfig, config?.['axios-retry']);

  return retryConfig;
}

function safeJsonParse(text: string) {
  const masked = text.replace(/"(\d{16,})"/g, '"__BIGINT_$1__"');
  return JSON.parse(masked, (_key, value) => {
    if (typeof value === 'string' && value.startsWith('__BIGINT_') && value.endsWith('__')) {
      return value.slice(9, -2);
    }
    return value;
  });
}

function fixBigIntInObject(obj: unknown): unknown {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(item => fixBigIntInObject(item));
  const result: Record<string, unknown> = {};
  for (const key of Object.keys(obj as object)) {
    const value = (obj as Record<string, unknown>)[key];
    if (typeof value === 'number' && Number.isFinite(value) && !Number.isSafeInteger(value)) {
      result[key] = String(value);
    } else {
      result[key] = fixBigIntInObject(value);
    }
  }
  return result;
}

export function createAxiosConfig(config?: Partial<CreateAxiosDefaults>) {
  const TEN_SECONDS = 10 * 1000;

  const axiosConfig: CreateAxiosDefaults = {
    timeout: TEN_SECONDS,
    headers: {
      'Content-Type': 'application/json'
    },
    validateStatus: isHttpSuccess,
    paramsSerializer: params => {
      // 【2026-08-09 修复】qs 默认（indices 未传）会把数组格式化为 userIds[0]=1&userIds[1]=2，
      //   Spring @RequestParam List<Long> userIds 不识别方括号参数名 → 报"Required request parameter 'userIds' is not present"。
      //   indices=false 让 qs 输出 userIds=1&userIds=2 重复参数格式，Spring 能正确解析。
      //   20261116：原写法 indices=null 与 false 运行时等价（qs 对 falsy 一律不带下标），
      //   但 StringifyOptions.indices 类型是 boolean|undefined，null 触发 TS2322，改为 false。
      return stringify(params, { indices: false }) as string;
    },
    transformResponse: [
      (data: unknown) => {
        // 【硬保险】如果是 Blob，直接透传，不做任何 JSON 解析尝试
        if (data instanceof Blob) {
          console.log(
            `[axios transformResponse] data is Blob, size=${data.size}, type=${data.type}, bypass all transforms`
          );
          return data;
        }
        if (typeof data === 'object' && data !== null) {
          return fixBigIntInObject(data);
        }
        if (typeof data === 'string') {
          try {
            return safeJsonParse(data);
          } catch (e) {
            return data;
          }
        }
        return data;
      }
    ]
  };

  Object.assign(axiosConfig, config);

  return axiosConfig;
}
