/**
 * 20261225-chenweihua：内控审计子系统统一 HTTP 出口（由 api.ts 抽出，供各域 api-*.ts 模块复用）。
 * - 演示态走各域 demo 内存模块（同步、无网络）；后台态走 /audit/v1/** 接口（request 为 createFlatRequest 扁平对象）。
 * - 所有后台响应统一在这里解包（res.error 有值则 throw，否则返回 res.data）并做 JSON 数值归一化。
 */
import { request } from '@/service/request';
import { demoMode } from './demo/mode';
import { recordAuditBackendData } from './ai/page-data';

export const AUDIT_BASE = '/audit/v1';

/**
 * 20261225 后台接口数值归一化：后端全局 Jackson 把 Integer/Long 序列化成字符串（如 "isKey":"0"、"inherentScore":"25"），
 * 前端若直接拿来用，「"0" 为真」会把非关键风险/非关键控制误标为关键、求和会变字符串拼接。
 * 这里只对已知数值字段做字符串→数字转换，其余字段原样保留（id/code 等标识仍保持字符串）。
 * 各域 api 模块可在模块顶层调用 registerNumericKeys([...]) 补充自己域的数值字段。
 */
const NUMERIC_KEYS = new Set<string>([
  // 通用
  'value',
  'total',
  'pageNum',
  'pageSize',
  // 分类 / 风险 / 评估
  'level',
  'sort',
  'riskCount',
  'isKey',
  'inherentLikelihood',
  'inherentImpact',
  'inherentScore',
  'residualLikelihood',
  'residualImpact',
  'residualScore',
  'likelihood',
  'impact',
  // 控制 / 矩阵
  'keyControl',
  'walkthroughRequired',
  'rcmYear',
  'versionNo',
  'itemCount',
  'totalRisks',
  'coveredRisks',
  'keyRisks',
  'keyCovered',
  'coverageRate',
  'keyCoverageRate',
  'duplicatedRisks',
  // 驾驶舱 / 热力图
  'cnt',
  'riskTotal',
  'keyRiskTotal',
  'criticalRiskCount',
  'highRiskCount',
  'activeRiskCount',
  'draftRiskCount',
  'assessCount',
  'controlTotal',
  'keyControlTotal',
  'controlTested',
  'controlEffective',
  'controlTestRate',
  'controlEffectiveRate',
  'rcmTotal',
  'publishedRcmCount',
  'latestRcmVersion',
  'latestRcmYear'
]);

export function registerNumericKeys(keys: string[]): void {
  for (const k of keys) NUMERIC_KEYS.add(k);
}

function normalizeValue(input: any): any {
  if (Array.isArray(input)) return input.map(normalizeValue);
  if (input && typeof input === 'object') {
    const out: Record<string, any> = {};
    for (const k of Object.keys(input)) {
      const v = input[k];
      if (typeof v === 'string' && NUMERIC_KEYS.has(k) && v.trim() !== '' && !Number.isNaN(Number(v))) {
        out[k] = Number(v);
      } else {
        out[k] = normalizeValue(v);
      }
    }
    return out;
  }
  return input;
}

/** 后台态统一解包：createFlatRequest → { data, error, response }；并做数值归一化 */
export async function http<T>(config: Record<string, any>): Promise<T> {
  const res = (await request<T>(config)) as unknown as { data: T; error?: any };
  if (res && res.error) {
    const e = res.error;
    throw new Error(typeof e?.message === 'string' && e.message ? e.message : '请求失败');
  }
  const data = normalizeValue(res?.data) as T;
  // 20261226-chenweihua：后台态成功响应登记为当前页面数据快照，供「AI 解读」调用模型时携带实际数据
  if (typeof config?.url === 'string' && config.url.includes(`${AUDIT_BASE}/`)) {
    recordAuditBackendData(config.url, data);
  }
  return data;
}

/** 演示态给一个极短延迟，保留"发生了一次请求"的观感，同时不拖慢交互 */
export function local<T>(fn: () => T): Promise<T> {
  // 20261225-chenweihua：演示内存库的同步 throw（404/409/422 等）必须在 Promise 内转为 reject，
  // 否则会逃出调用方 await 的 try/catch 变成未捕获 pageerror（缺陷详情无效 id 实测暴露）。
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      try {
        resolve(fn());
      } catch (e) {
        reject(e);
      }
    }, 60);
  });
}

export function via<T>(demoFn: () => T, httpFn: () => Promise<T>): Promise<T> {
  if (demoMode.value) return local(demoFn);
  return httpFn();
}
