/**
 * 20261228-AUDIT-FALLBACK：/audit/traditional/** 显式传统视图（兜底）路由。
 *
 * 由盘点脚本依据 src/router/routes/index.ts 的 335 条 audit component 字面路由、
 * src/store/modules/route/extended-views.ts 注册关系与旧页面文件存在性核对生成（共 333 条旧页）。
 * - 仅在 src/router/routes/index.ts 的 /audit children 中以 ...AUDIT_TRADITIONAL_ROUTES 展开，
 *   且位于 audit_not_found catch-all 之前；不改动原有 335 条 AI 原生字面路由（parseAuditRoutes 基线不变）。
 * - 19 条旧地址重定向、audit_approval、audit_workspace、audit_not_found 无独立传统旧页，
 *   访问 /audit/traditional/<对应路径> 由本文件末尾 audit_traditional_missing catch-all 承接并渲染目录缺页说明。
 * - 动态路由参数（如 finding/detail/:id、project/:id/home、rcm/:id）原样保留，旧页 useRoute().params 可正常读取。
 * - 本文件为显式字面路由数组，请勿在 index.ts 内抄写这 333 个对象。
 */

/** 传统兜底路由 meta（恒定隐藏菜单，不进入主导航） */
import type { RouteMeta } from 'vue-router';

export interface AuditTraditionalRouteMeta extends RouteMeta {
  title: string;
  constant: true;
  hideInMenu: true;
}

/** 传统兜底路由记录（结构与 src/router/routes/index.ts 的 ManualRoute 兼容） */
export interface AuditTraditionalRoute {
  name: string;
  path: string;
  component: string;
  meta: AuditTraditionalRouteMeta;
}

/** 目录页使用的精简页面信息 */
export interface TraditionalPageInfo {
  name: string;
  path: string;
  fullPath: string;
  title: string;
}

/** 显式传统旧页数量（不含目录路由与 catch-all），供目录页与验收/E2E 引用 */
export const TRADITIONAL_PAGE_COUNT = 333;

const TRADITIONAL_TITLE_SUFFIX = ' · 传统视图（兜底）';

/**
 * 传统视图（兜底）路由表：目录页 + 333 条旧页 + 末尾 catch-all。
 * catch-all 必须保持在数组最后，且在 /audit 的 audit_not_found 之前展开。
 */
export const AUDIT_TRADITIONAL_ROUTES: AuditTraditionalRoute[] = [
  {
    name: 'audit_traditional_index',
    path: 'traditional',
    component: 'view.audit-traditional-index',
    meta: { title: '传统视图（兜底）', constant: true, hideInMenu: true }
  },
  {
    name: 'audit_traditional_dashboard',
    path: 'traditional/dashboard',
    component: 'view.audit-dashboard',
    meta: {
      title: '内控工作台 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_report_center',
    path: 'traditional/report-center',
    component: 'view.audit-report-center',
    meta: {
      title: '报告中心 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_risk_category',
    path: 'traditional/risk-category',
    component: 'view.audit-risk-category',
    meta: {
      title: '风险分类框架 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_risk_list',
    path: 'traditional/risk/list',
    component: 'view.audit-risk-list',
    meta: {
      title: '风险库与评估 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_risk_heatmap',
    path: 'traditional/risk/heatmap',
    component: 'view.audit-risk-heatmap',
    meta: {
      title: '风险热力图 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_control_list',
    path: 'traditional/control/list',
    component: 'view.audit-control-list',
    meta: {
      title: '控制库 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_rcm_list',
    path: 'traditional/rcm/list',
    component: 'view.audit-rcm-list',
    meta: {
      title: 'RCM 控制矩阵 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_rcm_detail',
    path: 'traditional/rcm/:id',
    component: 'view.audit-rcm-detail',
    meta: {
      title: 'RCM 矩阵详情 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_logs',
    path: 'traditional/logs',
    component: 'view.audit-logs',
    meta: {
      title: '操作留痕 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_grc_cockpit',
    path: 'traditional/grc',
    component: 'view.audit-grc-cockpit',
    meta: {
      title: 'GRC 一体化驾驶舱 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_linkage_indicator',
    path: 'traditional/linkage/indicator',
    component: 'view.audit-indicator-linkage',
    meta: {
      title: '指标×风险联动 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_supervision_penetration',
    path: 'traditional/supervision/penetration',
    component: 'view.audit-penetration',
    meta: {
      title: '穿透式监管 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_profile_enterprise',
    path: 'traditional/profile/enterprise',
    component: 'view.audit-profile-enterprise',
    meta: {
      title: '企业全景画像 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_profile_intel',
    path: 'traditional/profile/intel',
    component: 'view.audit-profile-intel',
    meta: {
      title: '健康度阈值与外部情报 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_quant_debt',
    path: 'traditional/quant/debt',
    component: 'view.audit-debt-penetration',
    meta: {
      title: '债务全景与穿透 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_docai_center',
    path: 'traditional/docai/center',
    component: 'view.audit-docai-center',
    meta: {
      title: '文档智能中心 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_partner_credit',
    path: 'traditional/partner/credit',
    component: 'view.audit-partner-credit',
    meta: {
      title: '合作伙伴信用 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_quant_inventory',
    path: 'traditional/quant/inventory',
    component: 'view.audit-inventory-quant',
    meta: {
      title: '库存风险量化 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_strategy_eva',
    path: 'traditional/strategy/eva',
    component: 'view.audit-strategy-eva',
    meta: {
      title: '战略—预算—投资 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_platform_center',
    path: 'traditional/platform/center',
    component: 'view.audit-platform-center',
    meta: {
      title: '平台运营中心 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_erm_response',
    path: 'traditional/erm/response',
    component: 'view.audit-erm-response',
    meta: {
      title: 'ERM 风险应对方案 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_quant_contract',
    path: 'traditional/quant/contract',
    component: 'view.audit-quant-contract',
    meta: {
      title: '合同风险感知 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_profile2_watch',
    path: 'traditional/profile2/watch',
    component: 'view.audit-profile2-watch',
    meta: {
      title: '风险瞭望台 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_partner2_profile',
    path: 'traditional/partner2/profile',
    component: 'view.audit-partner2-profile',
    meta: {
      title: '供应商十问画像 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_strategy_map',
    path: 'traditional/strategy/map',
    component: 'view.audit-strategy-map',
    meta: {
      title: '战略联动地图 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_strategy_forecast',
    path: 'traditional/strategy/forecast',
    component: 'view.audit-strategy-forecast',
    meta: {
      title: '滚动预测引擎 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_platform_mining_ext',
    path: 'traditional/platform/mining-ext',
    component: 'view.audit-platform-mining-ext',
    meta: {
      title: '流程挖掘增强 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_mobile_preview',
    path: 'traditional/mobile-preview',
    component: 'view.audit-mobile-preview',
    meta: {
      title: '移动端 6 屏预览 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_std_biz_domain',
    path: 'traditional/std/biz-domain',
    component: 'view.audit-std-biz-domain',
    meta: {
      title: '业务领域树 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_std_handbook',
    path: 'traditional/std/handbook',
    component: 'view.audit-std-handbook',
    meta: {
      title: '内控手册条目库 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_std_risk_map',
    path: 'traditional/std/risk-map',
    component: 'view.audit-std-risk-map',
    meta: {
      title: '四级风险地图 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_control_dashboard',
    path: 'traditional/control/dashboard',
    component: 'view.audit-control-dashboard',
    meta: {
      title: '内控看板 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_control_process',
    path: 'traditional/control/process',
    component: 'view.audit-control-process',
    meta: {
      title: '流程库 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_control_policy',
    path: 'traditional/control/policy',
    component: 'view.audit-control-policy',
    meta: {
      title: '制度库 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_sod_rule',
    path: 'traditional/sod/rule',
    component: 'view.audit-sod-rule',
    meta: {
      title: 'SoD 规则库 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_sod_conflict',
    path: 'traditional/sod/conflict',
    component: 'view.audit-sod-conflict',
    meta: {
      title: 'SoD 冲突清单 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_sod_authority',
    path: 'traditional/sod/authority',
    component: 'view.audit-sod-authority',
    meta: {
      title: '授权矩阵 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_csa_scheme',
    path: 'traditional/csa/scheme',
    component: 'view.audit-csa-scheme',
    meta: {
      title: 'CSA 方案 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_csa_task',
    path: 'traditional/csa/task',
    component: 'view.audit-csa-task',
    meta: {
      title: '我的填报任务 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_csa_summary',
    path: 'traditional/csa/summary',
    component: 'view.audit-csa-summary',
    meta: {
      title: 'CSA 汇总看板 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_test_plan',
    path: 'traditional/test/plan',
    component: 'view.audit-test-plan',
    meta: {
      title: '控制测试计划 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_test_execute',
    path: 'traditional/test/execute',
    component: 'view.audit-test-execute',
    meta: {
      title: '控制测试执行 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_deficiency_list',
    path: 'traditional/deficiency/list',
    component: 'view.audit-deficiency-list',
    meta: {
      title: '缺陷台账 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_deficiency_detail',
    path: 'traditional/deficiency/detail/:id',
    component: 'view.audit-deficiency-detail',
    meta: {
      title: '缺陷详情 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_evaluation_report',
    path: 'traditional/evaluation/report',
    component: 'view.audit-evaluation-report',
    meta: {
      title: '内控评价报告 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_external_access',
    path: 'traditional/external/access',
    component: 'view.audit-external-access',
    meta: {
      title: '外部账号授权 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_external_finding',
    path: 'traditional/external/finding',
    component: 'view.audit-external-finding',
    meta: {
      title: '外审发现 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_rcm_matrix',
    path: 'traditional/rcm/matrix',
    component: 'view.audit-rcm-matrix',
    meta: {
      title: 'RCM 操作矩阵 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_warn_indicator',
    path: 'traditional/warn/indicator',
    component: 'view.audit-warn-indicator',
    meta: {
      title: '预警指标字典 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_warn_rule',
    path: 'traditional/warn/rule',
    component: 'view.audit-warn-rule',
    meta: {
      title: '预警规则配置 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_warn_event',
    path: 'traditional/warn/event',
    component: 'view.audit-warn-event',
    meta: {
      title: '预警事件 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_warn_ticket',
    path: 'traditional/warn/ticket',
    component: 'view.audit-warn-ticket',
    meta: {
      title: '预警工单 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_warn_report',
    path: 'traditional/warn/report',
    component: 'view.audit-warn-report',
    meta: {
      title: '预警报告 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_warn_index',
    path: 'traditional/warn/index',
    component: 'view.audit-warn-index',
    meta: {
      title: '风险预警指数 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_warn_benchmark',
    path: 'traditional/warn/benchmark',
    component: 'view.audit-warn-benchmark',
    meta: {
      title: '预警对标管理 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_warn_dq',
    path: 'traditional/warn/dq',
    component: 'view.audit-warn-dq',
    meta: {
      title: '数据质量监控 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_quant_limit',
    path: 'traditional/quant/limit',
    component: 'view.audit-quant-limit',
    meta: {
      title: '风险偏好与限额 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_quant_conduction',
    path: 'traditional/quant/conduction',
    component: 'view.audit-quant-conduction',
    meta: {
      title: '风险传导链 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_quant_scenario',
    path: 'traditional/quant/scenario',
    component: 'view.audit-quant-scenario',
    meta: {
      title: '情景与压力测试 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_quant_sim',
    path: 'traditional/quant/sim',
    component: 'view.audit-quant-sim',
    meta: {
      title: '蒙特卡洛模拟 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_quant_health',
    path: 'traditional/quant/health',
    component: 'view.audit-quant-health',
    meta: {
      title: '企业健康度 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_quant_profile',
    path: 'traditional/quant/profile',
    component: 'view.audit-quant-profile',
    meta: {
      title: '企业风险画像 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_quant_mining',
    path: 'traditional/quant/mining',
    component: 'view.audit-quant-mining',
    meta: {
      title: '流程挖掘 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_quant_model_run',
    path: 'traditional/quant/model-run',
    component: 'view.audit-quant-model-run',
    meta: {
      title: '审计模型运算中心 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_erm_appetite',
    path: 'traditional/erm/appetite',
    component: 'view.audit-erm-appetite',
    meta: {
      title: '风险偏好声明 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_erm_rcsa',
    path: 'traditional/erm/rcsa',
    component: 'view.audit-erm-rcsa',
    meta: {
      title: 'RCSA 自评估 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_erm_kri',
    path: 'traditional/erm/kri',
    component: 'view.audit-erm-kri',
    meta: {
      title: '关键风险指标 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_erm_event',
    path: 'traditional/erm/event',
    component: 'view.audit-erm-event',
    meta: {
      title: '风险事件库 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_erm_portfolio',
    path: 'traditional/erm/portfolio',
    component: 'view.audit-erm-portfolio',
    meta: {
      title: '风险组合视图 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_erm_limit_monitor',
    path: 'traditional/erm/limit-monitor',
    component: 'view.audit-erm-limit-monitor',
    meta: {
      title: '限额监控台账 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_erm_report',
    path: 'traditional/erm/report',
    component: 'view.audit-erm-report',
    meta: {
      title: '全面风险报告 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_compliance_gov',
    path: 'traditional/compliance/gov',
    component: 'view.audit-compliance-gov',
    meta: {
      title: '合规治理 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_compliance_obligation',
    path: 'traditional/compliance/obligation',
    component: 'view.audit-compliance-obligation',
    meta: {
      title: '合规义务库 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_compliance_risk',
    path: 'traditional/compliance/risk',
    component: 'view.audit-compliance-risk',
    meta: {
      title: '合规风险点库 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_compliance_law_change',
    path: 'traditional/compliance/law-change',
    component: 'view.audit-compliance-law-change',
    meta: {
      title: '法规变更跟踪 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_compliance_review',
    path: 'traditional/compliance/review',
    component: 'view.audit-compliance-review',
    meta: {
      title: '合规审查工作台 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_compliance_review_detail',
    path: 'traditional/compliance/review/:id',
    component: 'view.audit-compliance-review-detail',
    meta: {
      title: '合规审查详情 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_compliance_check',
    path: 'traditional/compliance/check',
    component: 'view.audit-compliance-check',
    meta: {
      title: '合规检查 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_compliance_case',
    path: 'traditional/compliance/case',
    component: 'view.audit-compliance-case',
    meta: {
      title: '合规案件 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_compliance_penalty',
    path: 'traditional/compliance/penalty',
    component: 'view.audit-compliance-penalty',
    meta: {
      title: '合规处罚台账 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_compliance_whistle',
    path: 'traditional/compliance/whistle',
    component: 'view.audit-compliance-whistle',
    meta: {
      title: '举报保护 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_compliance_manual',
    path: 'traditional/compliance/manual',
    component: 'view.audit-compliance-manual',
    meta: {
      title: '合规手册与制度 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_compliance_training',
    path: 'traditional/compliance/training',
    component: 'view.audit-compliance-training',
    meta: {
      title: '合规培训与承诺 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_compliance_assess',
    path: 'traditional/compliance/assess',
    component: 'view.audit-compliance-assess',
    meta: {
      title: '合规考核与免责 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_compliance_report',
    path: 'traditional/compliance/report',
    component: 'view.audit-compliance-report',
    meta: {
      title: '合规报告与管理评审 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_universe_list',
    path: 'traditional/universe/list',
    component: 'view.audit-universe-list',
    meta: {
      title: '审计对象库 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_universe_assessment',
    path: 'traditional/universe/assessment',
    component: 'view.audit-universe-assessment',
    meta: {
      title: '对象风险评估 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_universe_detail',
    path: 'traditional/universe/detail/:id',
    component: 'view.audit-universe-detail',
    meta: {
      title: '审计对象画像 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_plan_list',
    path: 'traditional/plan/list',
    component: 'view.audit-plan-list',
    meta: {
      title: '年度审计计划 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_plan_editor',
    path: 'traditional/plan/editor',
    component: 'view.audit-plan-editor',
    meta: {
      title: '计划编辑器 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_plan_adjust',
    path: 'traditional/plan/adjust',
    component: 'view.audit-plan-adjust',
    meta: {
      title: '计划调整 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_plan_monitor',
    path: 'traditional/plan/monitor',
    component: 'view.audit-plan-monitor',
    meta: {
      title: '计划执行监控 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_plan_rolling',
    path: 'traditional/plan/rolling',
    component: 'view.audit-plan-rolling',
    meta: {
      title: '三年滚动计划 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_project_list',
    path: 'traditional/project/list',
    component: 'view.audit-project-list',
    meta: {
      title: '审计项目列表 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_project_home',
    path: 'traditional/project/:id/home',
    component: 'view.audit-project-home',
    meta: {
      title: '项目工作台 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_project_team',
    path: 'traditional/project/:id/team',
    component: 'view.audit-project-team',
    meta: {
      title: '项目团队 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_project_independence',
    path: 'traditional/project/:id/independence',
    component: 'view.audit-project-independence',
    meta: {
      title: '独立性声明 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_project_pre_audit',
    path: 'traditional/project/:id/pre-audit',
    component: 'view.audit-project-pre-audit',
    meta: {
      title: '审前调查 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_project_scheme',
    path: 'traditional/project/:id/scheme',
    component: 'view.audit-project-scheme',
    meta: {
      title: '审计方案 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_project_programs',
    path: 'traditional/project/:id/programs',
    component: 'view.audit-project-programs',
    meta: {
      title: '审计程序 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_project_tasks',
    path: 'traditional/project/:id/tasks',
    component: 'view.audit-project-tasks',
    meta: {
      title: '项目任务 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_project_milestones',
    path: 'traditional/project/:id/milestones',
    component: 'view.audit-project-milestones',
    meta: {
      title: '里程碑甘特 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_project_sampling',
    path: 'traditional/project/:id/sampling',
    component: 'view.audit-project-sampling',
    meta: {
      title: '抽样计算器 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_pbc_list',
    path: 'traditional/pbc/list',
    component: 'view.audit-pbc-list',
    meta: {
      title: 'PBC 资料清单 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_portal_pbc',
    path: 'traditional/portal/pbc',
    component: 'view.audit-portal-pbc',
    meta: {
      title: '被审计单位资料门户 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_finding_list',
    path: 'traditional/finding/list',
    component: 'view.audit-finding-list',
    meta: {
      title: '审计发现 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_finding_detail',
    path: 'traditional/finding/detail/:id',
    component: 'view.audit-finding-detail',
    meta: {
      title: '审计发现详情 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_report_list',
    path: 'traditional/report/list',
    component: 'view.audit-report-list',
    meta: {
      title: '审计报告 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_report_editor',
    path: 'traditional/report/editor/:id',
    component: 'view.audit-report-editor',
    meta: {
      title: '报告编辑器 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_review_detail',
    path: 'traditional/review/:id',
    component: 'view.audit-review-detail',
    meta: {
      title: '报告复核 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_archive_list',
    path: 'traditional/archive/list',
    component: 'view.audit-archive-list',
    meta: {
      title: '审计档案 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_workpaper_templates',
    path: 'traditional/workpaper/templates',
    component: 'view.audit-workpaper-templates',
    meta: {
      title: '底稿模板库 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_workpaper_library',
    path: 'traditional/workpaper/library',
    component: 'view.audit-workpaper-library',
    meta: {
      title: '底稿检索库 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_workpaper_qa',
    path: 'traditional/workpaper/qa',
    component: 'view.audit-workpaper-qa',
    meta: {
      title: '底稿 QA 检查 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_workpaper_borrow',
    path: 'traditional/workpaper/borrow',
    component: 'view.audit-workpaper-borrow',
    meta: {
      title: '底稿借阅 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_workpaper_editor',
    path: 'traditional/workpaper/editor/:id',
    component: 'view.audit-workpaper-editor',
    meta: {
      title: '底稿编辑器 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_workpaper_index',
    path: 'traditional/workpaper/:projectId/index',
    component: 'view.audit-workpaper-index',
    meta: {
      title: '底稿目录 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_evidence_list',
    path: 'traditional/evidence/list',
    component: 'view.audit-evidence-list',
    meta: {
      title: '证据台账 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_evidence_detail',
    path: 'traditional/evidence/detail/:id',
    component: 'view.audit-evidence-detail',
    meta: {
      title: '证据详情 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_interview_list',
    path: 'traditional/interview/list',
    component: 'view.audit-interview-list',
    meta: {
      title: '访谈与会议 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_issue_list',
    path: 'traditional/issue/list',
    component: 'view.audit-issue-list',
    meta: {
      title: '问题台账 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_issue_detail',
    path: 'traditional/issue/detail/:id',
    component: 'view.audit-issue-detail',
    meta: {
      title: '问题详情 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_remediation_my',
    path: 'traditional/remediation/my',
    component: 'view.audit-remediation-my',
    meta: {
      title: '我的整改任务 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_remediation_dashboard',
    path: 'traditional/remediation/dashboard',
    component: 'view.audit-remediation-dashboard',
    meta: {
      title: '整改看板 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_remediation_escalation',
    path: 'traditional/remediation/escalation',
    component: 'view.audit-remediation-escalation',
    meta: {
      title: '督办中心 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_remediation_detail',
    path: 'traditional/remediation/:id',
    component: 'view.audit-remediation-detail',
    meta: {
      title: '整改详情 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_accountability_list',
    path: 'traditional/accountability/list',
    component: 'view.audit-accountability-list',
    meta: {
      title: '问责建议 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_clue_list',
    path: 'traditional/clue/list',
    component: 'view.audit-clue-list',
    meta: {
      title: '线索移送 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_analytics_source',
    path: 'traditional/analytics/source',
    component: 'view.audit-analytics-source',
    meta: {
      title: '数据源登记 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_analytics_collect',
    path: 'traditional/analytics/collect',
    component: 'view.audit-analytics-collect',
    meta: {
      title: '数据采集任务 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_analytics_governance',
    path: 'traditional/analytics/governance',
    component: 'view.audit-analytics-governance',
    meta: {
      title: '数据治理与标准 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_analytics_indicator',
    path: 'traditional/analytics/indicator',
    component: 'view.audit-analytics-indicator',
    meta: {
      title: '审计指标库 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_analytics_model',
    path: 'traditional/analytics/model',
    component: 'view.audit-analytics-model',
    meta: {
      title: '审计模型设计器 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_analytics_run',
    path: 'traditional/analytics/run',
    component: 'view.audit-analytics-run',
    meta: {
      title: '模型运行与结果 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_analytics_doubt',
    path: 'traditional/analytics/doubt',
    component: 'view.audit-analytics-doubt',
    meta: {
      title: '审计疑点列表 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_analytics_monitor',
    path: 'traditional/analytics/monitor',
    component: 'view.audit-analytics-monitor',
    meta: {
      title: '数据监测方案 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_analytics_alert',
    path: 'traditional/analytics/alert',
    component: 'view.audit-analytics-alert',
    meta: {
      title: '数据预警中心 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_analytics_analysis',
    path: 'traditional/analytics/analysis',
    component: 'view.audit-analytics-analysis',
    meta: {
      title: '自助分析 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_analytics_security',
    path: 'traditional/analytics/security',
    component: 'view.audit-analytics-security',
    meta: {
      title: '数据安全与脱敏 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_copilot_suggestions',
    path: 'traditional/copilot/suggestions',
    component: 'view.audit-copilot-suggestions',
    meta: {
      title: 'AI 建议中心 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_copilot_trace',
    path: 'traditional/copilot/trace',
    component: 'view.audit-copilot-trace',
    meta: {
      title: 'AI 轨迹查看 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_copilot_eval',
    path: 'traditional/copilot/eval',
    component: 'view.audit-copilot-eval',
    meta: {
      title: 'EvalOps 评测控制台 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_std_coverage',
    path: 'traditional/std/coverage',
    component: 'view.audit-std-coverage',
    meta: {
      title: '标准覆盖看板 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_std_portal',
    path: 'traditional/std/portal',
    component: 'view.audit-std-portal',
    meta: {
      title: '业务领域门户 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_std_handbook_version',
    path: 'traditional/std/handbook-version',
    component: 'view.audit-std-handbook-version',
    meta: {
      title: '内控手册版本管理 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_std_trace',
    path: 'traditional/std/trace',
    component: 'view.audit-std-trace',
    meta: {
      title: '六维贯通关联视图 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_rulebook_list',
    path: 'traditional/rulebook/list',
    component: 'view.audit-rulebook-list',
    meta: {
      title: '实施细则领域库 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_rulebook_detail_id',
    path: 'traditional/rulebook/detail/:id',
    component: 'view.audit-rulebook-detail-id',
    meta: {
      title: '实施细则领域详情 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_rulebook_auth_matrix',
    path: 'traditional/rulebook/auth-matrix',
    component: 'view.audit-rulebook-auth-matrix',
    meta: {
      title: '授权审批矩阵 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_rulebook_checklist',
    path: 'traditional/rulebook/checklist',
    component: 'view.audit-rulebook-checklist',
    meta: {
      title: '内控检查表题库 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_fraud_risk',
    path: 'traditional/fraud/risk',
    component: 'view.audit-fraud-risk',
    meta: {
      title: '舞弊风险库 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_fraud_case',
    path: 'traditional/fraud/case',
    component: 'view.audit-fraud-case',
    meta: {
      title: '舞弊案例警示教育 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_portal_report',
    path: 'traditional/portal/report',
    component: 'view.audit-portal-report',
    meta: {
      title: '举报入口 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_portal_report_query',
    path: 'traditional/portal/report/query',
    component: 'view.audit-portal-report-query',
    meta: {
      title: '举报进度查询 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_fraud_ticket',
    path: 'traditional/fraud/ticket',
    component: 'view.audit-fraud-ticket',
    meta: {
      title: '举报办理工作台 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_fraud_ticket_id',
    path: 'traditional/fraud/ticket/:id',
    component: 'view.audit-fraud-ticket-id',
    meta: {
      title: '举报件详情 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_fraud_investigation',
    path: 'traditional/fraud/investigation',
    component: 'view.audit-fraud-investigation',
    meta: {
      title: '调查项目管理 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_fraud_conflict',
    path: 'traditional/fraud/conflict',
    component: 'view.audit-fraud-conflict',
    meta: {
      title: '利益冲突申报 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_fraud_gift',
    path: 'traditional/fraud/gift',
    component: 'view.audit-fraud-gift',
    meta: {
      title: '礼品登记与上交 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_fraud_integrity',
    path: 'traditional/fraud/integrity',
    component: 'view.audit-fraud-integrity',
    meta: {
      title: '廉洁承诺签署 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_fraud_graph',
    path: 'traditional/fraud/graph',
    component: 'view.audit-fraud-graph',
    meta: {
      title: '廉洁关系图谱 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_resource_staff',
    path: 'traditional/resource/staff',
    component: 'view.audit-resource-staff',
    meta: {
      title: '审计人员库 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_resource_plan',
    path: 'traditional/resource/plan',
    component: 'view.audit-resource-plan',
    meta: {
      title: '资源排期与负荷 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_timesheet_my',
    path: 'traditional/timesheet/my',
    component: 'view.audit-timesheet-my',
    meta: {
      title: '我的工时填报 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_timesheet_approve',
    path: 'traditional/timesheet/approve',
    component: 'view.audit-timesheet-approve',
    meta: {
      title: '工时审批 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_resource_org',
    path: 'traditional/resource/org',
    component: 'view.audit-resource-org',
    meta: {
      title: '审计机构与制度 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_resource_performance',
    path: 'traditional/resource/performance',
    component: 'view.audit-resource-performance',
    meta: {
      title: '审计绩效考核 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_knowledge_list',
    path: 'traditional/knowledge/list',
    component: 'view.audit-knowledge-list',
    meta: {
      title: '审计知识库 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_knowledge_rag',
    path: 'traditional/knowledge/rag',
    component: 'view.audit-knowledge-rag',
    meta: {
      title: '法规智能问答 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_knowledge_achievement',
    path: 'traditional/knowledge/achievement',
    component: 'view.audit-knowledge-achievement',
    meta: {
      title: '审计成果与建议库 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_insight_dashboard',
    path: 'traditional/insight/dashboard',
    component: 'view.audit-insight-dashboard',
    meta: {
      title: '领导审计驾驶舱 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_insight_committee',
    path: 'traditional/insight/committee',
    component: 'view.audit-insight-committee',
    meta: {
      title: '审计委员会工作报告 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_insight_statistics',
    path: 'traditional/insight/statistics',
    component: 'view.audit-insight-statistics',
    meta: {
      title: '审计多维统计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_insight_profile',
    path: 'traditional/insight/profile',
    component: 'view.audit-insight-profile',
    meta: {
      title: '单位与干部画像 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_insight_briefing',
    path: 'traditional/insight/briefing',
    component: 'view.audit-insight-briefing',
    meta: {
      title: '要情专报 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_insight_subscription',
    path: 'traditional/insight/subscription',
    component: 'view.audit-insight-subscription',
    meta: {
      title: '分发订阅与回执 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_insight_bi',
    path: 'traditional/insight/bi',
    component: 'view.audit-insight-bi',
    meta: {
      title: '自助看板 BI · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_quality_program',
    path: 'traditional/quality/program',
    component: 'view.audit-quality-program',
    meta: {
      title: '质量体系与检查计划 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_quality_score',
    path: 'traditional/quality/score',
    component: 'view.audit-quality-score',
    meta: {
      title: '审计质量评分 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_archive_borrow',
    path: 'traditional/archive/borrow',
    component: 'view.audit-archive-borrow',
    meta: {
      title: '档案借阅与保管 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_quality_log',
    path: 'traditional/quality/log',
    component: 'view.audit-quality-log',
    meta: {
      title: '操作日志检索 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_quality_secrecy',
    path: 'traditional/quality/secrecy',
    component: 'view.audit-quality-secrecy',
    meta: {
      title: '保密与密级配置 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_quality_compliance_check',
    path: 'traditional/quality/compliance-check',
    component: 'view.audit-quality-compliance-check',
    meta: {
      title: '合规检查（轻量） · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_config_scope',
    path: 'traditional/config/scope',
    component: 'view.audit-config-scope',
    meta: {
      title: '项目隔离与外部账号 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_config_template',
    path: 'traditional/config/template',
    component: 'view.audit-config-template',
    meta: {
      title: '文书模板 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_config_calendar',
    path: 'traditional/config/calendar',
    component: 'view.audit-config-calendar',
    meta: {
      title: '日历与节假日 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_config_notify',
    path: 'traditional/config/notify',
    component: 'view.audit-config-notify',
    meta: {
      title: '消息模板与订阅 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_config_integration',
    path: 'traditional/config/integration',
    component: 'view.audit-config-integration',
    meta: {
      title: '开放应用与 Webhook · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_special_econ_resp',
    path: 'traditional/special/econ-resp',
    component: 'view.audit-special-econ-resp',
    meta: {
      title: '经济责任审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_special_eng',
    path: 'traditional/special/eng',
    component: 'view.audit-special-eng',
    meta: {
      title: '工程审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_special_contract',
    path: 'traditional/special/contract',
    component: 'view.audit-special-contract',
    meta: {
      title: '合同采购审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_special_expense',
    path: 'traditional/special/expense',
    component: 'view.audit-special-expense',
    meta: {
      title: '费用资金审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_special_it',
    path: 'traditional/special/it',
    component: 'view.audit-special-it',
    meta: {
      title: 'IT 审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_special_inv',
    path: 'traditional/special/inv',
    component: 'view.audit-special-inv',
    meta: {
      title: '投资后评价 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_special_overseas',
    path: 'traditional/special/overseas',
    component: 'view.audit-special-overseas',
    meta: {
      title: '境外审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_special_inspection',
    path: 'traditional/special/inspection',
    component: 'view.audit-special-inspection',
    meta: {
      title: '迎检管理 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_special_scene',
    path: 'traditional/special/scene',
    component: 'view.audit-special-scene',
    meta: {
      title: '审计场景包中心 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_special_center',
    path: 'traditional/special/center',
    component: 'view.audit-special-center',
    meta: {
      title: '专项审计中心 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_special_policy',
    path: 'traditional/special/policy',
    component: 'view.audit-special-policy',
    meta: {
      title: '政策落实跟踪审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_special_performance',
    path: 'traditional/special/performance',
    component: 'view.audit-special-performance',
    meta: {
      title: '绩效审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_special_followup',
    path: 'traditional/special/followup',
    component: 'view.audit-special-followup',
    meta: {
      title: '整改回头看审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_special_finance',
    path: 'traditional/special/finance',
    component: 'view.audit-special-finance',
    meta: {
      title: '财务收支审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_special_budget',
    path: 'traditional/special/budget',
    component: 'view.audit-special-budget',
    meta: {
      title: '预算执行审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_special_receivable',
    path: 'traditional/special/receivable',
    component: 'view.audit-special-receivable',
    meta: {
      title: '收入与应收审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_special_tax',
    path: 'traditional/special/tax',
    component: 'view.audit-special-tax',
    meta: {
      title: '税务与发票审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_special_rd',
    path: 'traditional/special/rd',
    component: 'view.audit-special-rd',
    meta: {
      title: '科研经费审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_special_funds',
    path: 'traditional/special/funds',
    component: 'view.audit-special-funds',
    meta: {
      title: '专项资金审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_special_comp',
    path: 'traditional/special/comp',
    component: 'view.audit-special-comp',
    meta: {
      title: '薪酬与三公经费审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_special_bidding',
    path: 'traditional/special/bidding',
    component: 'view.audit-special-bidding',
    meta: {
      title: '招投标审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_special_supply',
    path: 'traditional/special/supply',
    component: 'view.audit-special-supply',
    meta: {
      title: '供应商与供应链审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_special_treasury',
    path: 'traditional/special/treasury',
    component: 'view.audit-special-treasury',
    meta: {
      title: '资金与司库审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_special_asset',
    path: 'traditional/special/asset',
    component: 'view.audit-special-asset',
    meta: {
      title: '资产与存货审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_special_trade',
    path: 'traditional/special/trade',
    component: 'view.audit-special-trade',
    meta: {
      title: '融资性贸易审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_special_equity',
    path: 'traditional/special/equity',
    component: 'view.audit-special-equity',
    meta: {
      title: '股权投资与并购审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_special_loss',
    path: 'traditional/special/loss',
    component: 'view.audit-special-loss',
    meta: {
      title: '亏损企业治理审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_special_cyber',
    path: 'traditional/special/cyber',
    component: 'view.audit-special-cyber',
    meta: {
      title: '网络安全与数据合规审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_special_digital',
    path: 'traditional/special/digital',
    component: 'view.audit-special-digital',
    meta: {
      title: '数字化转型与数据资产审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_special_fraud',
    path: 'traditional/special/fraud',
    component: 'view.audit-special-fraud',
    meta: {
      title: '反舞弊专项审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_special_compliance',
    path: 'traditional/special/compliance',
    component: 'view.audit-special-compliance',
    meta: {
      title: '合规管理专项审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_special_ehs',
    path: 'traditional/special/ehs',
    component: 'view.audit-special-ehs',
    meta: {
      title: '安全环保与双碳审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_special_natural',
    path: 'traditional/special/natural',
    component: 'view.audit-special-natural',
    meta: {
      title: '自然资源资产离任审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_assurance_map',
    path: 'traditional/assurance/map',
    component: 'view.audit-assurance-map',
    meta: {
      title: '保证地图 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_assurance_plan',
    path: 'traditional/assurance/plan',
    component: 'view.audit-assurance-plan',
    meta: {
      title: '年度保证计划 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_assurance_reliance',
    path: 'traditional/assurance/reliance',
    component: 'view.audit-assurance-reliance',
    meta: {
      title: '依赖与利用 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_assurance_external',
    path: 'traditional/assurance/external',
    component: 'view.audit-assurance-external',
    meta: {
      title: '外部审计协同 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_assurance_gap',
    path: 'traditional/assurance/gap',
    component: 'view.audit-assurance-gap',
    meta: {
      title: '保证缺口分析 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_assurance_one_issue',
    path: 'traditional/assurance/one-issue',
    component: 'view.audit-assurance-one-issue',
    meta: {
      title: '问题一本账 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_assurance_synergy',
    path: 'traditional/assurance/synergy',
    component: 'view.audit-assurance-synergy',
    meta: {
      title: '监督协同 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_assurance_inspection',
    path: 'traditional/assurance/inspection',
    component: 'view.audit-assurance-inspection',
    meta: {
      title: '检查与督查 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_assurance_report',
    path: 'traditional/assurance/report',
    component: 'view.audit-assurance-report',
    meta: {
      title: '综合监督报告 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_processmining_view',
    path: 'traditional/processmining/view',
    component: 'view.audit-processmining-view',
    meta: {
      title: '流程挖掘视图 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_processmining_ccm',
    path: 'traditional/processmining/ccm',
    component: 'view.audit-processmining-ccm',
    meta: {
      title: '持续监控 CCM · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_automation_rpa',
    path: 'traditional/automation/rpa',
    component: 'view.audit-automation-rpa',
    meta: {
      title: 'RPA 机器人 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_automation_agenttest',
    path: 'traditional/automation/agenttest',
    component: 'view.audit-automation-agenttest',
    meta: {
      title: '智能体测试 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_automation_idp',
    path: 'traditional/automation/idp',
    component: 'view.audit-automation-idp',
    meta: {
      title: '智能文档处理 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_automation_gov',
    path: 'traditional/automation/gov',
    component: 'view.audit-automation-gov',
    meta: {
      title: '自动化治理 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_governance_data',
    path: 'traditional/governance/data',
    component: 'view.audit-governance-data',
    meta: {
      title: '数据治理审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_governance_privacy',
    path: 'traditional/governance/privacy',
    component: 'view.audit-governance-privacy',
    meta: {
      title: '隐私保护审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_governance_ai',
    path: 'traditional/governance/ai',
    component: 'view.audit-governance-ai',
    meta: {
      title: 'AI 治理审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_governance_ai_audit',
    path: 'traditional/governance/ai-audit',
    component: 'view.audit-governance-ai-audit',
    meta: {
      title: 'AI 审计作业 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_governance_ai_redteam',
    path: 'traditional/governance/ai-redteam',
    component: 'view.audit-governance-ai-redteam',
    meta: {
      title: 'AI 红队测试 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_governance_it',
    path: 'traditional/governance/it',
    component: 'view.audit-governance-it',
    meta: {
      title: 'IT 治理审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_governance_esg',
    path: 'traditional/governance/esg',
    component: 'view.audit-governance-esg',
    meta: {
      title: 'ESG 审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_governance_related',
    path: 'traditional/governance/related',
    component: 'view.audit-governance-related',
    meta: {
      title: '关联交易审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_governance_overseas',
    path: 'traditional/governance/overseas',
    component: 'view.audit-governance-overseas',
    meta: {
      title: '境外经营审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_governance_emerging',
    path: 'traditional/governance/emerging',
    component: 'view.audit-governance-emerging',
    meta: {
      title: '新兴风险审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_strategy_audit',
    path: 'traditional/strategy/audit',
    component: 'view.audit-strategy-audit',
    meta: {
      title: '战略审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_strategy_performance',
    path: 'traditional/strategy/performance',
    component: 'view.audit-strategy-performance',
    meta: {
      title: '经营绩效审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_strategy_management',
    path: 'traditional/strategy/management',
    component: 'view.audit-strategy-management',
    meta: {
      title: '管理审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_strategy_value',
    path: 'traditional/strategy/value',
    component: 'view.audit-strategy-value',
    meta: {
      title: '价值审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_strategy_investment',
    path: 'traditional/strategy/investment',
    component: 'view.audit-strategy-investment',
    meta: {
      title: '投资审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_strategy_econ_resp',
    path: 'traditional/strategy/econ-resp',
    component: 'view.audit-strategy-econ-resp',
    meta: {
      title: '战略经济责任审计 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_strategy_research',
    path: 'traditional/strategy/research',
    component: 'view.audit-strategy-research',
    meta: {
      title: '战略研究 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_strategy_diagnosis',
    path: 'traditional/strategy/diagnosis',
    component: 'view.audit-strategy-diagnosis',
    meta: {
      title: '战略诊断 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_penetration_org',
    path: 'traditional/penetration/org',
    component: 'view.audit-penetration-org',
    meta: {
      title: '组织穿透 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_penetration_metric',
    path: 'traditional/penetration/metric',
    component: 'view.audit-penetration-metric',
    meta: {
      title: '指标穿透 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_penetration_model',
    path: 'traditional/penetration/model',
    component: 'view.audit-penetration-model',
    meta: {
      title: '模型穿透 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_penetration_loop',
    path: 'traditional/penetration/loop',
    component: 'view.audit-penetration-loop',
    meta: {
      title: '穿透闭环 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_penetration_synergy',
    path: 'traditional/penetration/synergy',
    component: 'view.audit-penetration-synergy',
    meta: {
      title: '穿透协同 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_penetration_transfer',
    path: 'traditional/penetration/transfer',
    component: 'view.audit-penetration-transfer',
    meta: {
      title: '线索移送 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_penetration_hierarchy',
    path: 'traditional/penetration/hierarchy',
    component: 'view.audit-penetration-hierarchy',
    meta: {
      title: '层级穿透 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_quality_charter',
    path: 'traditional/quality/charter',
    component: 'view.audit-quality-charter',
    meta: {
      title: '审计章程 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_quality_qaip',
    path: 'traditional/quality/qaip',
    component: 'view.audit-quality-qaip',
    meta: {
      title: '质量保证与改进程序 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_quality_cqm',
    path: 'traditional/quality/cqm',
    component: 'view.audit-quality-cqm',
    meta: {
      title: '质量控制手册 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_quality_iaq',
    path: 'traditional/quality/iaq',
    component: 'view.audit-quality-iaq',
    meta: {
      title: '内部质量评估 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_quality_backcheck',
    path: 'traditional/quality/backcheck',
    component: 'view.audit-quality-backcheck',
    meta: {
      title: '复盘回检 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_quality_post_review',
    path: 'traditional/quality/post-review',
    component: 'view.audit-quality-post-review',
    meta: {
      title: '项目后评审 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_quality_kpi',
    path: 'traditional/quality/kpi',
    component: 'view.audit-quality-kpi',
    meta: {
      title: '质量 KPI · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_quality_eqa',
    path: 'traditional/quality/eqa',
    component: 'view.audit-quality-eqa',
    meta: {
      title: '外部质量评估 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_quality_methodology',
    path: 'traditional/quality/methodology',
    component: 'view.audit-quality-methodology',
    meta: {
      title: '审计方法论 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_talent_staff',
    path: 'traditional/talent/staff',
    component: 'view.audit-talent-staff',
    meta: {
      title: '人才档案 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_talent_competency',
    path: 'traditional/talent/competency',
    component: 'view.audit-talent-competency',
    meta: {
      title: '胜任力模型 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_talent_training',
    path: 'traditional/talent/training',
    component: 'view.audit-talent-training',
    meta: {
      title: '培训管理 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_talent_expert',
    path: 'traditional/talent/expert',
    component: 'view.audit-talent-expert',
    meta: {
      title: '专家库 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_knowledge_graph',
    path: 'traditional/knowledge/graph',
    component: 'view.audit-knowledge-graph',
    meta: {
      title: '审计知识图谱 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_knowledge_case',
    path: 'traditional/knowledge/case',
    component: 'view.audit-knowledge-case',
    meta: {
      title: '审计案例库 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_knowledge_law',
    path: 'traditional/knowledge/law',
    component: 'view.audit-knowledge-law',
    meta: {
      title: '法规库 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_knowledge_contrib',
    path: 'traditional/knowledge/contrib',
    component: 'view.audit-knowledge-contrib',
    meta: {
      title: '知识贡献激励 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_board_pack',
    path: 'traditional/board/pack',
    component: 'view.audit-board-pack',
    meta: {
      title: '董事会审计包 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_board_meeting',
    path: 'traditional/board/meeting',
    component: 'view.audit-board-meeting',
    meta: {
      title: '董事会会议管理 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_board_pre_review',
    path: 'traditional/board/pre-review',
    component: 'view.audit-board-pre-review',
    meta: {
      title: '会前预审 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_board_resolution',
    path: 'traditional/board/resolution',
    component: 'view.audit-board-resolution',
    meta: {
      title: '决议跟踪 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_board_opinion',
    path: 'traditional/board/opinion',
    component: 'view.audit-board-opinion',
    meta: {
      title: '审计意见 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_board_duty',
    path: 'traditional/board/duty',
    component: 'view.audit-board-duty',
    meta: {
      title: '董事履职记录 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_board_inquiry',
    path: 'traditional/board/inquiry',
    component: 'view.audit-board-inquiry',
    meta: {
      title: '质询与问询 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_board_evaluation',
    path: 'traditional/board/evaluation',
    component: 'view.audit-board-evaluation',
    meta: {
      title: '董事会评价 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_regtech_news',
    path: 'traditional/regtech/news',
    component: 'view.audit-regtech-news',
    meta: {
      title: '监管资讯 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_regtech_report',
    path: 'traditional/regtech/report',
    component: 'view.audit-regtech-report',
    meta: {
      title: '监管报送 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_regtech_inquiry',
    path: 'traditional/regtech/inquiry',
    component: 'view.audit-regtech-inquiry',
    meta: {
      title: '监管问询 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_regtech_penalty',
    path: 'traditional/regtech/penalty',
    component: 'view.audit-regtech-penalty',
    meta: {
      title: '监管处罚案例 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_regtech_simulation',
    path: 'traditional/regtech/simulation',
    component: 'view.audit-regtech-simulation',
    meta: {
      title: '合规沙盘模拟 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_regtech_cert',
    path: 'traditional/regtech/cert',
    component: 'view.audit-regtech-cert',
    meta: {
      title: '证照与资质 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_copilot_governance',
    path: 'traditional/copilot/governance',
    component: 'view.audit-copilot-governance',
    meta: {
      title: '模型治理 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_grc_org',
    path: 'traditional/grc/org',
    component: 'view.audit-grc-org',
    meta: {
      title: '内控组织与职责 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_grc_plan',
    path: 'traditional/grc/plan',
    component: 'view.audit-grc-plan',
    meta: {
      title: '内控年度计划 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_grc_decision',
    path: 'traditional/grc/decision',
    component: 'view.audit-grc-decision',
    meta: {
      title: '决策事项管理 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_grc_authority',
    path: 'traditional/grc/authority',
    component: 'view.audit-grc-authority',
    meta: {
      title: '授权体系 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_grc_policy',
    path: 'traditional/grc/policy',
    component: 'view.audit-grc-policy',
    meta: {
      title: '制度管理 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_grc_kpi',
    path: 'traditional/grc/kpi',
    component: 'view.audit-grc-kpi',
    meta: {
      title: '内控 KPI · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_grc_eval_report',
    path: 'traditional/grc/eval-report',
    component: 'view.audit-grc-eval-report',
    meta: {
      title: '内控评价报告 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_grc_workbench',
    path: 'traditional/grc/workbench',
    component: 'view.audit-grc-workbench',
    meta: {
      title: '内控工作台 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_grc_training',
    path: 'traditional/grc/training',
    component: 'view.audit-grc-training',
    meta: {
      title: '内控培训 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_grc_risk_report',
    path: 'traditional/grc/risk-report',
    component: 'view.audit-grc-risk-report',
    meta: {
      title: '风险报告 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_grc_culture',
    path: 'traditional/grc/culture',
    component: 'view.audit-grc-culture',
    meta: {
      title: '内控文化 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_grc_inspect',
    path: 'traditional/grc/inspect',
    component: 'view.audit-grc-inspect',
    meta: {
      title: '内控检查 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_grc_arch',
    path: 'traditional/grc/arch',
    component: 'view.audit-grc-arch',
    meta: {
      title: 'GRC 架构总览 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_grc_lang',
    path: 'traditional/grc/lang',
    component: 'view.audit-grc-lang',
    meta: {
      title: 'GRC 语言与定义 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_grc_control_merge',
    path: 'traditional/grc/control-merge',
    component: 'view.audit-grc-control-merge',
    meta: {
      title: '控制整合 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_grc_synergy',
    path: 'traditional/grc/synergy',
    component: 'view.audit-grc-synergy',
    meta: {
      title: 'GRC 协同 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_grc_maturity',
    path: 'traditional/grc/maturity',
    component: 'view.audit-grc-maturity',
    meta: {
      title: 'GRC 成熟度 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_grc_mgmt_review',
    path: 'traditional/grc/mgmt-review',
    component: 'view.audit-grc-mgmt-review',
    meta: {
      title: '管理评审 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_grc_report',
    path: 'traditional/grc/report',
    component: 'view.audit-grc-report',
    meta: {
      title: 'GRC 报告 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_grc_env',
    path: 'traditional/grc/env',
    component: 'view.audit-grc-env',
    meta: {
      title: 'GRC 环境扫描 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_grc_capability',
    path: 'traditional/grc/capability',
    component: 'view.audit-grc-capability',
    meta: {
      title: 'GRC 能力模型 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_grc_pilot',
    path: 'traditional/grc/pilot',
    component: 'view.audit-grc-pilot',
    meta: {
      title: 'GRC 试点管理 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_grc_improve',
    path: 'traditional/grc/improve',
    component: 'view.audit-grc-improve',
    meta: {
      title: 'GRC 持续改进 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_grc_overseas',
    path: 'traditional/grc/overseas',
    component: 'view.audit-grc-overseas',
    meta: {
      title: 'GRC 境外拓展 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_grc_culture_activity',
    path: 'traditional/grc/culture-activity',
    component: 'view.audit-grc-culture-activity',
    meta: {
      title: 'GRC 文化活动 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_ics_workbench',
    path: 'traditional/ics/workbench',
    component: 'view.audit-ics-workbench',
    meta: {
      title: '内控运营工作台 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_ics_defect',
    path: 'traditional/ics/defect',
    component: 'view.audit-ics-defect',
    meta: {
      title: '缺陷认定与穿行测试 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_ics_evaluate',
    path: 'traditional/ics/evaluate',
    component: 'view.audit-ics-evaluate',
    meta: {
      title: '监督评价与三年全覆盖 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_ics_monitor',
    path: 'traditional/ics/monitor',
    component: 'view.audit-ics-monitor',
    meta: {
      title: '季度跟踪与内控驾驶舱 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_sod_catalog',
    path: 'traditional/sod/catalog',
    component: 'view.audit-sod-catalog',
    meta: {
      title: '不相容岗位清单库 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_sod_assess',
    path: 'traditional/sod/assess',
    component: 'view.audit-sod-assess',
    meta: {
      title: 'SoD 年度自评与抽查 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_mre_center',
    path: 'traditional/mre/center',
    component: 'view.audit-mre-center',
    meta: {
      title: '重大经营风险事件报告中心 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_mre_track',
    path: 'traditional/mre/track',
    component: 'view.audit-mre-track',
    meta: {
      title: '重大风险事件跟踪与销号 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_mre_standard',
    path: 'traditional/mre/standard',
    component: 'view.audit-mre-standard',
    meta: {
      title: '分级标准与舆情评估 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_cm2_cockpit',
    path: 'traditional/cm2/cockpit',
    component: 'view.audit-cm2-cockpit',
    meta: {
      title: '合规管理驾驶舱 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_cm2_risk',
    path: 'traditional/cm2/risk',
    component: 'view.audit-cm2-risk',
    meta: {
      title: '合规义务与风险评估 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_cm2_review',
    path: 'traditional/cm2/review',
    component: 'view.audit-cm2-review',
    meta: {
      title: '合规审查与强制咨询 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_cm2_handbook',
    path: 'traditional/cm2/handbook',
    component: 'view.audit-cm2-handbook',
    meta: {
      title: '合规手册与承诺申报 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_cm2_operation',
    path: 'traditional/cm2/operation',
    component: 'view.audit-cm2-operation',
    meta: {
      title: '合规运行管理 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_framework_checkup',
    path: 'traditional/framework/checkup',
    component: 'view.audit-framework-checkup',
    meta: {
      title: '框架对标体检 · 传统视图（兜底）',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'audit_traditional_missing',
    path: 'traditional/:pathMatch(.*)*',
    component: 'view.audit-traditional-index',
    meta: { title: '传统视图（兜底）', constant: true, hideInMenu: true }
  }
];

/** 供传统目录页使用：返回全部可用旧页（不含目录/catch-all），路径为 /audit/traditional 下的相对路径 */
export function getTraditionalPages(): TraditionalPageInfo[] {
  return AUDIT_TRADITIONAL_ROUTES.filter(
    route => route.name !== 'audit_traditional_index' && route.name !== 'audit_traditional_missing'
  ).map(route => {
    const relPath = route.path.slice('traditional/'.length);
    return {
      name: route.name,
      path: relPath,
      fullPath: `/audit/traditional/${relPath}`,
      title: route.meta.title.endsWith(TRADITIONAL_TITLE_SUFFIX)
        ? route.meta.title.slice(0, -TRADITIONAL_TITLE_SUFFIX.length)
        : route.meta.title
    };
  });
}
