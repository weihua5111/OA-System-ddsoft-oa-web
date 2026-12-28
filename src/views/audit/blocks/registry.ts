/**
 * 20261227-chenweihua：W4 Blocks 静态注册表（元数据 / 测试 / 文档用途）。
 *
 * 注意：AuditBlockRenderer.vue 为满足安全红线（禁止 <component :is> 动态组件），
 * 不通过本表渲染，而是在模板中显式 v-if / v-else-if 分发到各 renderer；
 * 本表仅提供 type → 组件对象的静态映射与块元数据，供契约测试、覆盖矩阵与 W5 元信息查询使用。
 * 全部为静态 import，不存在动态 import / defineAsyncComponent。
 */
import type { Component } from 'vue';
import type { AuditBlockType } from './types';
import KpiGridBlock from './renderers/KpiGridBlock.vue';
import DataTableBlock from './renderers/DataTableBlock.vue';
import ChartBlock from './renderers/ChartBlock.vue';
import ObjectCardsBlock from './renderers/ObjectCardsBlock.vue';
import RiskListBlock from './renderers/RiskListBlock.vue';
import EvidenceChecklistBlock from './renderers/EvidenceChecklistBlock.vue';
import DraftDocumentBlock from './renderers/DraftDocumentBlock.vue';
import ApprovalCardBlock from './renderers/ApprovalCardBlock.vue';
import TimelineBlock from './renderers/TimelineBlock.vue';
import NoticeBlock from './renderers/NoticeBlock.vue';
import NextActionsBlock from './renderers/NextActionsBlock.vue';

export interface BlockMeta {
  type: AuditBlockType;
  /** 中文块名（chrome 兜底标题） */
  title: string;
  /** English block name */
  titleEn: string;
  /** 渲染是否要求 dataReady=true（false 时仍渲染空态/notice，不崩溃） */
  dataReadyRequired: boolean;
}

export const BLOCK_RENDERERS: Record<AuditBlockType, Component> = {
  kpiGrid: KpiGridBlock,
  dataTable: DataTableBlock,
  chart: ChartBlock,
  objectCards: ObjectCardsBlock,
  riskList: RiskListBlock,
  evidenceChecklist: EvidenceChecklistBlock,
  draftDocument: DraftDocumentBlock,
  approvalCard: ApprovalCardBlock,
  timeline: TimelineBlock,
  notice: NoticeBlock,
  nextActions: NextActionsBlock
};

export const BLOCK_META: Record<AuditBlockType, BlockMeta> = {
  kpiGrid: { type: 'kpiGrid', title: '核心指标', titleEn: 'Key Metrics', dataReadyRequired: true },
  dataTable: { type: 'dataTable', title: '数据表格', titleEn: 'Data Table', dataReadyRequired: true },
  chart: { type: 'chart', title: '图表分析', titleEn: 'Chart', dataReadyRequired: true },
  objectCards: { type: 'objectCards', title: '对象卡片', titleEn: 'Object Cards', dataReadyRequired: true },
  riskList: { type: 'riskList', title: '风险清单', titleEn: 'Risk List', dataReadyRequired: true },
  evidenceChecklist: {
    type: 'evidenceChecklist',
    title: '证据核验清单',
    titleEn: 'Evidence Checklist',
    dataReadyRequired: true
  },
  draftDocument: { type: 'draftDocument', title: '草稿文档', titleEn: 'Draft Document', dataReadyRequired: true },
  approvalCard: { type: 'approvalCard', title: '审批确认', titleEn: 'Approval Card', dataReadyRequired: true },
  timeline: { type: 'timeline', title: '处理轨迹', titleEn: 'Timeline', dataReadyRequired: false },
  notice: { type: 'notice', title: '提示通知', titleEn: 'Notice', dataReadyRequired: false },
  nextActions: { type: 'nextActions', title: '下一步建议', titleEn: 'Next Actions', dataReadyRequired: false }
};

export function getBlockMeta(type: string): BlockMeta | undefined {
  return Object.hasOwn(BLOCK_META, type)
    ? BLOCK_META[type as AuditBlockType]
    : undefined;
}

export function isKnownBlockType(type: string): type is AuditBlockType {
  return Object.hasOwn(BLOCK_RENDERERS, type);
}
