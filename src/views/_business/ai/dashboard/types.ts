/** AI 工作台首页类型。20261228-chenweihua */
export type KpiTone = 'primary' | 'success' | 'info' | 'warning' | 'danger';

export interface KpiItem {
  label: string;
  value: string;
  unit: string;
  sub: string;
  icon: 'agent' | 'run' | 'token' | 'approval' | 'chat';
  tone: KpiTone;
  to?: string;
}

export interface QuickLink {
  label: string;
  to?: string;
  action?: 'start-chat';
}
