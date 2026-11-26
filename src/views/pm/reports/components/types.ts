/**
 * 报表中心本地 DTO（20261127-chenweihua）
 * pmReportApi 契约返回 Q（Record<string, unknown>），这里按后端
 * PmReportApplicationService 实际组装的字段收窄成结构化类型，供页面消费。
 */
import type { PmHealthDetail, PmMilestone, PmProject } from '@/types/api/pm';

export interface DashboardKpi {
  progress?: number;
  taskTotal?: number;
  categoryCounts?: Record<string, number>;
  overdueTasks?: number;
  openRisks?: number;
  weekHours?: number;
}

export interface TrendRow {
  date: string;
  remainingHours?: number | null;
  totalHours?: number | null;
  remainingPoints?: number | null;
  totalPoints?: number | null;
  progress?: number | null;
  health?: string;
}

export interface MemberLoadRow {
  userId: string;
  userName?: string;
  utilization?: number | null;
  redDays?: number;
}

export type DashboardHealth = PmHealthDetail & {
  healthManual?: string;
  healthReason?: string;
  computedHealth?: string;
};

export interface ProjectDashboardData {
  project?: PmProject;
  kpi?: DashboardKpi;
  health?: DashboardHealth;
  milestones?: PmMilestone[];
  trend?: TrendRow[];
  memberLoadTop?: MemberLoadRow[];
}

export interface PortfolioProjectRow {
  id: string;
  name: string;
  status?: string;
  health?: string;
  progress?: number;
  managerName?: string;
  plannedEnd?: string | null;
  bac?: number | null;
  ac?: number | null;
}

export interface PortfolioMilestoneRow {
  id: string;
  projectId: string;
  projectName?: string;
  name: string;
  plannedDate?: string | null;
  ownerName?: string;
  acceptanceStatus?: string;
}

export interface ResourceHeatRow {
  userId: string;
  userName?: string;
  redDays: number;
}

export interface PortfolioData {
  projectCount?: number;
  ragDistribution?: Record<string, number>;
  weightedProgress?: number;
  totalBac?: number;
  totalAc?: number;
  budgetExecutionRate?: number | null;
  projects?: PortfolioProjectRow[];
  milestones?: PortfolioMilestoneRow[];
  resourceHeat?: { redUsers?: number; heat?: ResourceHeatRow[] };
}

export interface CfdRow {
  date: string;
  todo?: number;
  doing?: number;
  done?: number;
  closed?: number;
}

export interface CycleBucket {
  range: string;
  count: number;
}

export interface CycleRow {
  category: string;
  samples: number;
  avgDays: number;
  minDays: number;
  maxDays: number;
  distribution?: CycleBucket[];
}

export interface VelocityItem {
  iterationId: string;
  name: string;
  completedPoints: number;
}

export interface VelocityData {
  items?: VelocityItem[];
  average?: number;
}

export interface WeeklyStats {
  weekStart?: string;
  weekEnd?: string;
  completed?: number;
  inProgress?: number;
  newRisks?: number;
  newIssues?: number;
  totalHours?: number;
  nextWeekDue?: number;
}

export interface WeeklyData {
  markdown?: string;
  stats?: WeeklyStats;
}

/** 任务状态类别 → 中文（界面禁裸枚举） */
export const CATEGORY_LABEL: Record<string, string> = {
  todo: '未开始',
  doing: '进行中',
  done: '已完成',
  closed: '已关闭'
};

/** 健康度维度 → 中文 */
export const DIM_LABEL: Record<string, string> = {
  schedule: '进度',
  cost: '成本',
  risk: '风险',
  issue: '问题'
};

/** 里程碑验收状态 → 中文 */
export const ACCEPTANCE_LABEL: Record<string, string> = {
  pending: '待验收',
  accepted: '已验收',
  rejected: '已驳回'
};
