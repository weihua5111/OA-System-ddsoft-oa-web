/**
 * 20261220-chenweihua：资产详情页公共映射 / 格式化 / 卡片加载（只走真实接口，不读演示种子）。
 * 依赖：@/service/api/asset-detail、@/types/api/asset-detail。
 * 约束：未知枚举原样透传；金额 null/缺失显示「—」；不把演示开关 showValue 当权限。
 */
import { type Ref, ref, watch } from 'vue';
import { getAssetDetailCard } from '@/service/api/asset-detail';
import type { AssetCardVO } from '@/types/api/asset-detail';
import { demoCard } from '../demo/detail';
import { isBackendMode } from '../demo/source';

export type DetailTone = 'default' | 'info' | 'success' | 'warning' | 'error';

export const assetStatusLabel: Record<string, string> = {
  IDLE: '闲置',
  INUSE: '在用',
  BORROWED: '借出',
  MAINT: '维修中',
  REPAIR: '维修中',
  SUSPEND: '停用',
  SCRAPPED: '已报废',
  DISPOSED: '已处置',
  LOST: '盘亏'
};

export const assetStatusTone: Record<string, DetailTone> = {
  IDLE: 'info',
  INUSE: 'success',
  BORROWED: 'warning',
  MAINT: 'error',
  REPAIR: 'error',
  SUSPEND: 'default',
  SCRAPPED: 'default',
  DISPOSED: 'default',
  LOST: 'error'
};

export const useStatusLabel: Record<string, string> = {
  INUSE: '在用',
  IDLE: '闲置',
  STOP: '停用',
  SEALED: '封存'
};

export const criticalityLabel: Record<string, string> = {
  A: 'A 关键',
  B: 'B 重要',
  C: 'C 一般'
};

export const criticalityTone: Record<string, DetailTone> = {
  A: 'error',
  B: 'warning',
  C: 'default'
};

export const billTypeLabel: Record<string, string> = {
  IN: '入库建卡',
  RECV: '领用/分配',
  RET: '退库',
  BORROW: '借用',
  RETURN: '归还',
  TRANSFER: '调拨',
  CHANGE: '信息变更',
  SCRAP: '报废',
  DISPOSE: '处置',
  SURPLUS: '盘盈补录',
  LOSS: '盘亏认定',
  REVERSE: '冲销'
};

export const approveLabel: Record<string, string> = {
  DRAFT: '草稿',
  APPROVING: '审批中',
  APPROVED: '已通过',
  REJECTED: '已驳回',
  CANCELLED: '已撤回'
};

export const approveTone: Record<string, DetailTone> = {
  DRAFT: 'default',
  APPROVING: 'info',
  APPROVED: 'success',
  REJECTED: 'error',
  CANCELLED: 'warning',
  草稿: 'default',
  审批中: 'info',
  已通过: 'success',
  已驳回: 'error',
  已撤回: 'warning'
};

export const effectLabel: Record<string, string> = {
  NONE: '未生效',
  EFFECTIVE: '已生效',
  PARTIAL: '部分生效',
  REVERSED: '已作废'
};

export const effectTone: Record<string, DetailTone> = {
  NONE: 'warning',
  EFFECTIVE: 'success',
  PARTIAL: 'info',
  REVERSED: 'default',
  未生效: 'warning',
  已生效: 'success',
  部分生效: 'info',
  已作废: 'default'
};

export const depMethodLabel: Record<string, string> = {
  STRAIGHT: '平均年限法',
  STRAIGHT_LINE: '平均年限法',
  DOUBLE_DECLINING: '双倍余额递减法',
  SUM_OF_YEARS: '年数总和法',
  UNITS: '工作量法',
  WORKLOAD: '工作量法',
  UNITS_OF_PRODUCTION: '工作量法'
};

export const depStatusLabel: Record<string, string> = {
  normal: '正常',
  adjusted: '尾差调整',
  reversed: '已冲回'
};

/** 后端 fe_asset_depreciation.post_status 取值（F0Policies：PREVIEW / POSTED）；REVERSED 为演示层「已冲回」映射 */
export const depPostStatusLabel: Record<string, string> = {
  POSTED: '已过账',
  PREVIEW: '预览',
  REVERSED: '已冲回'
};

export const depPostStatusTone: Record<string, DetailTone> = {
  POSTED: 'success',
  PREVIEW: 'info',
  REVERSED: 'warning'
};

export const depStatusTone: Record<string, DetailTone> = {
  normal: 'success',
  adjusted: 'warning',
  reversed: 'default'
};

export const labelReasonLabel: Record<string, string> = {
  FIRST_PRINT: '首次打印',
  INFO_CHANGED: '信息变更重打',
  DAMAGE: '标签损坏',
  LOST: '标签丢失'
};

export const labelTypeLabel: Record<string, string> = {
  QRCODE: '二维码',
  BARCODE: '条形码',
  RFID: 'RFID'
};

export const labelStatusLabel: Record<string, string> = {
  ACTIVE: '有效',
  INVALID: '已作废'
};

/** 事件类型枚举按 02 册 §2.6.2 原文，不自行增删类型码 */
export const EVENT_TYPE_OPTIONS: { label: string; value: string }[] = [
  { label: '入库建卡', value: 'ASSET_CREATED' },
  { label: '状态变更', value: 'STATUS_CHANGED' },
  { label: '领用', value: 'ASSIGNED' },
  { label: '退库', value: 'RETURNED' },
  { label: '借用', value: 'BORROWED' },
  { label: '归还', value: 'RETURNED_BORROW' },
  { label: '调拨', value: 'TRANSFERRED' },
  { label: '关键字段变更', value: 'FIELD_CHANGED' },
  { label: '报废', value: 'SCRAPPED' },
  { label: '处置', value: 'DISPOSED' },
  { label: '盘盈', value: 'SURPLUS' },
  { label: '盘亏', value: 'LOST' },
  { label: '冲销', value: 'REVERSED' },
  { label: '维修开始', value: 'MAINT_STARTED' },
  { label: '维修完工', value: 'MAINT_FINISHED' },
  { label: '巡检完成', value: 'INSPECTED' },
  { label: '盘点核对', value: 'INVENTORY_CHECKED' },
  { label: '折旧计提', value: 'DEPRECIATION_POSTED' },
  { label: '价值变动', value: 'VALUE_CHANGED' },
  { label: '质保预警', value: 'WARRANTY_ALERT' },
  { label: '维保预警', value: 'MAINT_ALERT' }
];

const EVENT_TYPE_LABEL: Record<string, string> = Object.fromEntries(
  EVENT_TYPE_OPTIONS.map(item => [item.value, item.label])
);

export function lookupLabel(map: Record<string, string>, value?: string | null): string {
  if (value === null || value === undefined || String(value).trim() === '') return '—';
  const key = String(value);
  return map[key] ?? key;
}

export function eventTypeLabel(value?: string | null): string {
  return lookupLabel(EVENT_TYPE_LABEL, value);
}

export function textOrDash(value: unknown): string {
  if (value === null || value === undefined) return '—';
  const text = String(value).trim();
  return text === '' ? '—' : text;
}

/** 金额统一千分位两位；null/缺失显示「—」，非数字字符串原样展示 */
export function fmtMoneyValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  if (!Number.isFinite(num)) return String(value);
  return num.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function fmtNumberValue(value: unknown, suffix = ''): string {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  if (!Number.isFinite(num)) return `${String(value)}${suffix}`;
  return `${num.toLocaleString('zh-CN', { maximumFractionDigits: 4 })}${suffix}`;
}

/** 残值率多为 0.0300 这类小数，也兼容后端直接返回百分数 */
export function fmtRate(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  if (!Number.isFinite(num)) return String(value);
  if (num > 0 && num <= 1) {
    return `${(num * 100).toFixed(2).replace(/\.?0+$/, '')}%`;
  }
  return `${num}%`;
}

export function fmtFileSize(value: unknown): string {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return '—';
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / 1024 / 1024).toFixed(1)} MB`;
}

export function boolText(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (value === true || value === '1' || value === 'true') return '是';
  if (value === false || value === '0' || value === 'false') return '否';
  return String(value);
}

export function formatExtValue(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'boolean') return value ? '是' : '否';
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  const text = String(value);
  return text === '' ? '—' : text;
}

export interface ExtJsonParseResult {
  data: Record<string, unknown> | null;
  error: string;
  empty: boolean;
}

export function parseExtJson(raw?: string | null): ExtJsonParseResult {
  if (raw === null || raw === undefined || String(raw).trim() === '') {
    return { data: null, error: '', empty: true };
  }
  try {
    const parsed: unknown = JSON.parse(String(raw));
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return { data: parsed as Record<string, unknown>, error: '', empty: false };
    }
    return { data: null, error: '扩展属性不是 JSON 对象', empty: false };
  } catch (e) {
    return { data: null, error: e instanceof Error ? e.message : 'JSON 解析失败', empty: false };
  }
}

/** 在权限字段名有别名时按序取第一个非空值（折旧 VO 字段名尚未完全冻结） */
export function pickField(row: Record<string, unknown> | null | undefined, keys: string[]): unknown {
  if (!row) return undefined;
  const hit = keys.find(key => row[key] !== null && row[key] !== undefined && row[key] !== '');
  return hit === undefined ? undefined : row[hit];
}

export function formatChanges(changes: unknown): string {
  if (changes === null || changes === undefined || changes === '') return '—';
  if (typeof changes === 'string') {
    try {
      return JSON.stringify(JSON.parse(changes), null, 2);
    } catch {
      return changes;
    }
  }
  try {
    return JSON.stringify(changes, null, 2);
  } catch {
    return String(changes);
  }
}

export type WarrantyState = 'yes' | 'no' | 'unknown';

/** 按 warrantyEnd 判定是否在保；缺失或无法解析返回 unknown（界面显示「—」） */
export function warrantyState(warrantyEnd?: string | null): WarrantyState {
  if (!warrantyEnd) return 'unknown';
  const parsed = new Date(`${String(warrantyEnd).slice(0, 10)}T23:59:59`);
  if (Number.isNaN(parsed.getTime())) return 'unknown';
  return parsed.getTime() >= Date.now() ? 'yes' : 'no';
}

interface ErrorLike {
  message?: unknown;
  msg?: unknown;
  response?: { data?: { msg?: unknown; message?: unknown } };
  data?: { msg?: unknown; message?: unknown };
}

/** 后端业务失败时 error.message 固定是英文占位，真正的中文原因在 response.data.msg */
function readableHttpMessage(value: unknown): string {
  if (typeof value !== 'string') return '';
  const text = value.trim();
  if (!text || /^the backend request error\.?$/i.test(text)) return '';
  return text;
}

function hasChinese(text: string): boolean {
  return /[\u4E00-\u9FA5]/.test(text);
}

/** 主文案只返回中文可读错误；英文原始 message 不进主文案 */
export function errorText(e: unknown, fallback = '请求失败，请稍后重试'): string {
  if (!e) return fallback;
  if (typeof e === 'string') {
    const text = readableHttpMessage(e);
    return hasChinese(text) ? text : fallback;
  }
  if (typeof e === 'object') {
    const err = e as ErrorLike;
    const candidates = [
      err.response?.data?.msg,
      err.response?.data?.message,
      err.data?.msg,
      err.data?.message,
      err.msg,
      e instanceof Error ? e.message : err.message
    ];
    const hit = candidates.map(item => readableHttpMessage(item)).find(text => text !== '' && hasChinese(text));
    if (hit) return hit;
  }
  return fallback;
}

export function useAssetCard(assetId: Ref<string>) {
  const card = ref<AssetCardVO | null>(null);
  const loading = ref(false);
  const error = ref('');
  let seq = 0;

  async function load(): Promise<void> {
    const id = assetId.value;
    if (!isBackendMode()) {
      // 演示态读演示种子，不发任何后端请求；种子没有这张资产才给空态
      seq += 1;
      card.value = demoCard(id);
      loading.value = false;
      error.value = card.value ? '' : '演示数据里没有这张资产';
      return;
    }
    if (!id) {
      card.value = null;
      loading.value = false;
      error.value = '缺少资产 ID';
      return;
    }
    seq += 1;
    const current = seq;
    loading.value = true;
    error.value = '';
    try {
      const data = await getAssetDetailCard(id);
      if (current !== seq) return;
      if (!data || !data.id) {
        card.value = null;
        error.value = '未返回资产数据（可能资产不存在）';
        return;
      }
      card.value = data;
    } catch (e) {
      if (current !== seq) return;
      card.value = null;
      error.value = errorText(e);
    } finally {
      if (current === seq) loading.value = false;
    }
  }

  watch(assetId, load, { immediate: true });
  return { card, loading, error, load };
}
