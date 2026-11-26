/**
 * 20261127-chenweihua：组合状态口径与 overview 返回形状。
 * overview 真源：后端 PmProgramApplicationService.overview（progress/budgetTotal/projectCount/ragDistribution/projects）。
 */
import type { PmTagType } from '../../projects/components/project-meta';

export const PROGRAM_STATUS_META: Record<string, { label: string; type: PmTagType }> = {
  planning: { label: '规划', type: 'default' },
  active: { label: '进行', type: 'success' },
  closing: { label: '收尾', type: 'warning' },
  closed: { label: '关闭', type: 'default' }
};

export const PROGRAM_STATUS_OPTIONS = Object.entries(PROGRAM_STATUS_META).map(([value, m]) => ({
  label: m.label,
  value
}));

export function programStatusMeta(status?: string): { label: string; type: PmTagType } {
  return PROGRAM_STATUS_META[status || ''] || { label: status || '未知', type: 'default' };
}

export interface ProgramProjectItem {
  id: string;
  name: string;
  status?: string;
  progress?: number;
  health?: string;
  managerName?: string;
  plannedEnd?: string;
}

export interface ProgramOverview {
  progress?: number;
  budgetTotal?: number;
  projectCount?: number;
  ragDistribution?: Record<string, number>;
  projects?: ProgramProjectItem[];
}
