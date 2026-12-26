/**
 * 伙伴域 L5 能力目录与写入分级（v5 §2.7 / §4.1 能力唯一入口、权限与确认）。
 * 依赖：./types、./contract（PARTNER_PROJECTION_ACTION）。被依赖：./gateway.ts、__tests__/v5-contract.spec.ts。
 * 约束：目录只声明「前端可执行边界」与 v5 写入分级元数据，不替代后端 Policy Kernel、不做权限判定；
 *       L0 查询/导航是纯前端唯一可执行档位，L1–L4 写入一律由经典页走后端 Action Mesh → Domain Service → Repository，
 *       避免前端隐藏按钮冒充权限控制，也避免 AI 自发执行高风险写入。
 */
import { PARTNER_PROJECTION_ACTION } from './contract';
import type { ActionCatalogEntry, ActionKind, RiskLevel } from './types';

/**
 * 伙伴域能力目录。写动作名是分级元数据声明，不进入前端渲染 Schema 的 action 绑定，
 * 也不作为前端是否展示按钮的依据；真正的授权、幂等、审计与 Outbox 由后端 Policy Kernel 决策。
 */
export const PARTNER_ACTION_CATALOG: readonly ActionCatalogEntry[] = [
  {
    action: PARTNER_PROJECTION_ACTION,
    kind: 'QUERY',
    riskLevel: 0,
    permission: 'partner:workspace:query',
    label: '语义查询与同源导航',
    frontendExecutable: true
  },
  {
    action: 'partner.admission.draft',
    kind: 'DRAFT',
    riskLevel: 1,
    permission: 'partner:admission:add',
    label: '拟制准入申请草稿',
    frontendExecutable: false
  },
  {
    action: 'partner.admission.submit',
    kind: 'COMMAND',
    riskLevel: 2,
    permission: 'partner:admission:submit',
    label: '提交准入审核',
    frontendExecutable: false
  },
  {
    action: 'partner.admission.decision',
    kind: 'COMMAND',
    riskLevel: 3,
    permission: 'partner:admission:approve',
    label: '准入审批结论',
    frontendExecutable: false
  },
  {
    action: 'partner.blacklist.add',
    kind: 'COMMAND',
    riskLevel: 4,
    permission: 'partner:blacklist:add',
    label: '加入风险黑名单',
    frontendExecutable: false
  },
  {
    action: 'partner.contract.sign',
    kind: 'COMMAND',
    riskLevel: 3,
    permission: 'partner:contract:sign',
    label: '签署伙伴合同',
    frontendExecutable: false
  },
  {
    action: 'partner.tier.change',
    kind: 'COMMAND',
    riskLevel: 3,
    permission: 'partner:tier:edit',
    label: '调整伙伴分层',
    frontendExecutable: false
  },
  {
    action: 'partner.quota.update',
    kind: 'COMMAND',
    riskLevel: 2,
    permission: 'partner:quota:edit',
    label: '调整提货配额',
    frontendExecutable: false
  },
  {
    action: 'partner.exit.execute',
    kind: 'COMMAND',
    riskLevel: 4,
    permission: 'partner:exit:execute',
    label: '执行伙伴退出承接',
    frontendExecutable: false
  }
];

const CATALOG_BY_ACTION = new Map(PARTNER_ACTION_CATALOG.map(entry => [entry.action, entry]));

/** 按动作名读取目录条目；未登记返回 null。 */
export function getCatalogEntry(action: string): ActionCatalogEntry | null {
  return CATALOG_BY_ACTION.get(action) ?? null;
}

/** 按 v5 §2.7 查询动作的写入分级；未登记返回 null，视作不可执行。 */
export function riskLevelOf(action: string): RiskLevel | null {
  return CATALOG_BY_ACTION.get(action)?.riskLevel ?? null;
}

/** 能力类型（QUERY / DRAFT / COMMAND）；未登记返回 null。 */
export function actionKindOf(action: string): ActionKind | null {
  return CATALOG_BY_ACTION.get(action)?.kind ?? null;
}

/** 前端可执行边界：仅 L0 已登记查询动作返回 true，其余一律为 false，交后端与经典页。 */
export function isFrontendExecutable(action: string): boolean {
  const entry = CATALOG_BY_ACTION.get(action);
  return Boolean(entry && entry.frontendExecutable && entry.riskLevel === 0);
}

/** 分级标签，供界面呈现口径（不参与授权决策）。 */
export function riskLabelOf(level: RiskLevel): string {
  return ['L0 查询', 'L1 低风险写', 'L2 普通写', 'L3 重要写', 'L4 高风险'][level];
}
