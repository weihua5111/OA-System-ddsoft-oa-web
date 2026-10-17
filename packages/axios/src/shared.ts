import type { AxiosHeaderValue, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import type { ResponseType } from './type';

export function getContentType(config: InternalAxiosRequestConfig) {
  const contentType: AxiosHeaderValue = config.headers?.['Content-Type'] || 'application/json';

  return contentType;
}

/**
 * check if http status is success
 *
 * @param status
 */
export function isHttpSuccess(status: number) {
  const isSuccessCode = status >= 200 && status < 300;
  return isSuccessCode || status === 304;
}

/**
 * is response json
 *
 * @param response axios response
 */
export function isResponseJson(response: AxiosResponse) {
  const { responseType } = response.config;

  return responseType === 'json' || responseType === undefined;
}

export async function transformResponse(response: AxiosResponse) {
  const responseType: ResponseType = (response.config?.responseType as ResponseType) || 'json';
  if (responseType === 'json') return;

  // 20261017：axios 1.20.0 起 AxiosHeaders 的索引类型收窄为
  // `string | number | boolean | string[] | AxiosHeaders`，直接用会报 TS2339（无 .includes）。
  // 这里显式转字符串，语义不变（原本也只可能是字符串或 undefined）。
  const contentType = String(response.headers['content-type'] || '');
  const isJson = contentType.includes('application/json');
  // 【诊断日志】打印关键字段，定位 blob 变 R 对象的环节
  console.log(
    `[transformResponse] responseType=${responseType}, contentType=${contentType}, isJson=${isJson}, data.constructor=${
      response.data?.constructor?.name
    }, data instanceof Blob=${response.data instanceof Blob}, data.size=${response.data?.size}, data.type=${
      response.data?.type
    }`
  );
  if (!isJson) return;

  // 【硬保险】如果 responseType 是 blob 但 data 已经是普通对象了（说明被其他地方转成了 JSON），
  // 说明后端返回的不是真正的图片二进制，而是 JSON 错误响应，不要再做 blob→json 转换
  if (responseType === 'blob' && !(response.data instanceof Blob) && typeof response.data === 'object') {
    console.log('[transformResponse] 检测到 blob 响应但 data 已是普通对象，跳过 blob→json 转换');
    return;
  }

  if (responseType === 'blob') {
    await transformBlobToJson(response);
  }

  if (responseType === 'arrayBuffer') {
    await transformArrayBufferToJson(response);
  }
}

export async function transformBlobToJson(response: AxiosResponse) {
  try {
    let data = response.data;
    // 【硬保险】如果 data 不是 Blob 实例（已经被 axios transformResponse 透传了 Blob，或者后端真的返回了 JSON），
    // 不要做任何转换，让图片正常显示
    if (!(data instanceof Blob)) {
      console.log(
        `[transformBlobToJson] data is not Blob (type=${typeof data}, constructor=${
          data?.constructor?.name
        }), skip conversion`
      );
      return;
    }
    console.log(`[transformBlobToJson] data IS Blob, size=${data.size}, type=${data.type}`);

    const blobTag = Object.prototype.toString.call(data);
    if (blobTag === '[object Blob]') {
      console.log(`[transformBlobToJson] data is Blob, size=${data.size}, type=${data.type}`);
      const json = await data.text();
      console.log(`[transformBlobToJson] Blob.text() length=${json.length}, first100=${json.slice(0, 100)}`);
      data = JSON.parse(json);
    } else {
      console.log(
        `[transformBlobToJson] data is NOT Blob, tag=${blobTag}, keys=${
          typeof data === 'object' && data ? Object.keys(data) : null
        }`
      );
    }

    response.data = data;
    console.log(
      `[transformBlobToJson] final: data.constructor=${data?.constructor?.name}, keys=${
        typeof data === 'object' && data ? Object.keys(data) : null
      }`
    );
  } catch (e) {
    console.error(`[transformBlobToJson] EXCEPTION: ${(e as Error).message}, stack=${(e as Error).stack}`);
  }
}

export async function transformArrayBufferToJson(response: AxiosResponse) {
  try {
    let data = response.data;

    if (typeof data === 'string') {
      data = JSON.parse(data);
    }

    if (Object.prototype.toString.call(data) === '[object ArrayBuffer]') {
      const json = new TextDecoder().decode(data);
      data = JSON.parse(json);
    }

    response.data = data;
  } catch {}
}
