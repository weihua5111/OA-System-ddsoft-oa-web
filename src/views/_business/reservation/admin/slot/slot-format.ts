/**
 * 20261228-chenweihua
 * 时段与排班页的选项/文案辅助：周模板与例外日的下拉项、中文摘要。
 * 从 index.vue 拆出（页面需保持 ≤500 行），口径与后端 FeRsvSlotRule / FeRsvSlotException 一致。
 */
export type SlotRow = Api.Reservation.ConfigRow & Record<string, unknown>;
export interface SlotService {
  id: string;
  name: string;
}

export const WEEK_OPTIONS = [
  { label: '周一', value: '1' },
  { label: '周二', value: '2' },
  { label: '周三', value: '3' },
  { label: '周四', value: '4' },
  { label: '周五', value: '5' },
  { label: '周六', value: '6' },
  { label: '周日', value: '0' }
];
export const WEEK_LABEL: Record<string, string> = Object.fromEntries(WEEK_OPTIONS.map(o => [o.value, o.label]));
export const EXC_TYPE_OPTIONS = [
  { label: '整日关闭', value: 'close' },
  { label: '部分时段关闭', value: 'partial' },
  { label: '调整名额', value: 'capacity' }
];
export const EXC_TYPE_LABEL: Record<string, string> = Object.fromEntries(EXC_TYPE_OPTIONS.map(o => [o.value, o.label]));

/** 20261228-chenweihua：周模板启停状态（0 启用 / 1 停用，与后端状态约定一致） */
export const RULE_STATUS_OPTIONS = [
  { label: '启用', value: '0' },
  { label: '停用', value: '1' }
];
export const RULE_STATUS_LABEL: Record<string, string> = Object.fromEntries(
  RULE_STATUS_OPTIONS.map(o => [o.value, o.label])
);

export function slotStatusLabel(v: unknown): string {
  const key = String(v ?? '0');
  return RULE_STATUS_LABEL[key] ?? key;
}

export function serviceName(services: SlotService[], id: unknown): string {
  const hit = services.find(s => s.id === String(id ?? ''));
  return hit?.name ?? (id ? String(id) : '未绑定服务');
}

export function weekText(v: unknown): string {
  const arr = String(v ?? '')
    .split(',')
    .map(x => x.trim())
    .filter(Boolean);
  if (!arr.length) return '每天';
  return arr.map(x => WEEK_LABEL[x] ?? x).join('、');
}

export function ruleText(r: SlotRow, services: SlotService[]): string {
  return `${serviceName(services, r.serviceId)} · ${weekText(r.weekdays)} · ${r.timeFrom ?? '--'}–${
    r.timeTo ?? '--'
  } · 每档 ${r.slotMinutes ?? 30} 分钟 · 名额 ${r.capacity ?? 1}`;
}

export function excText(e: SlotRow, services: SlotService[]): string {
  const type = EXC_TYPE_LABEL[String(e.exceptionType ?? '')] ?? String(e.exceptionType ?? '');
  let extra = '';
  if (e.exceptionType === 'partial') extra = ` ${e.timeFrom ?? ''}–${e.timeTo ?? ''}`;
  if (e.exceptionType === 'capacity') extra = ` 名额 ${e.capacity ?? ''}`;
  const reason = e.reason ? ` · ${e.reason}` : '';
  return `${serviceName(services, e.serviceId)} · ${type}${extra}${reason}`;
}
