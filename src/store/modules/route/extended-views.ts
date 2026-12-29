import type { RouteComponent } from 'vue-router';

export const extendedViews: Record<string, RouteComponent | (() => Promise<RouteComponent>)> = {
  // 20261219-chenweihua：容量预警页（GET /admin/capacity/overview）。路由见 routes/index.ts 的 capacity。
  // 必须在此登记：transform.ts 的 getViewName() 在 views[view] 不存在时抛错，整条路由会被丢弃 → 404。
  capacity: () => import('@/views/capacity/index.vue'),
  // 20261219-chenweihua：设备/资产管理静态演示（自包含外壳 + 13 个页面，静态数据）。后端落地后整组移除。
  assetShell: () => import('@/views/asset/asset-shell.vue'),
  asset_dashboard: () => import('@/views/asset/dashboard.vue'),
  asset_ledger: () => import('@/views/asset/ledger.vue'),
  // 20261220-chenweihua：资产详情独立页；不登记会被 transform.ts 丢弃整条路由 → 404。
  asset_ledger_detail: () => import('@/views/asset/ledger-detail.vue'),
  asset_category: () => import('@/views/asset/category.vue'),
  asset_location: () => import('@/views/asset/location.vue'),
  asset_bill: () => import('@/views/asset/bill.vue'),
  asset_finance: () => import('@/views/asset/finance.vue'),
  asset_maintenance: () => import('@/views/asset/maintenance.vue'),
  asset_work_order: () => import('@/views/asset/work-order.vue'),
  asset_spare: () => import('@/views/asset/spare.vue'),
  asset_inventory: () => import('@/views/asset/inventory.vue'),
  asset_alert: () => import('@/views/asset/alert.vue'),
  asset_report: () => import('@/views/asset/report.vue'),
  asset_setting: () => import('@/views/asset/setting.vue'),
  // F0：员工自助 / 专项合规台账 / 购置验收（沿用 asset 外壳，路由见 routes/index.ts）。
  asset_self_service: () => import('@/views/asset/self-service.vue'),
  asset_compliance: () => import('@/views/asset/compliance.vue'),
  asset_purchase: () => import('@/views/asset/purchase.vue'),
  // F1 三赛道：IDC 机房 / 制造效能 / ITSM 服务。
  asset_idc: () => import('@/views/asset/idc.vue'),
  // DCIM 设备管理：6 域专业子系统。
  asset_dcim: () => import('@/views/asset/dcim/index.vue'),
  asset_mfg: () => import('@/views/asset/mfg.vue'),
  asset_itsm: () => import('@/views/asset/itsm.vue'),

  // 20261218-chenweihua：会议中心静态演示（全功能外壳 + 9 个页面）。后端落地后整组移除。
  meetingCenterShell: () => import('@/views/meeting-center/meeting-center-shell.vue'),
  meeting_center_dashboard: () => import('@/views/meeting-center/dashboard.vue'),
  meeting_center_room: () => import('@/views/meeting-center/room.vue'),
  meeting_center_room_detail: () => import('@/views/meeting-center/room-detail.vue'),
  meeting_center_reservation: () => import('@/views/meeting-center/reservation.vue'),
  meeting_center_meeting: () => import('@/views/meeting-center/meeting.vue'),
  meeting_center_detail: () => import('@/views/meeting-center/detail.vue'),
  meeting_center_execute: () => import('@/views/meeting-center/execute.vue'),
  meeting_center_task: () => import('@/views/meeting-center/task.vue'),
  meeting_center_archive: () => import('@/views/meeting-center/archive.vue'),
  meeting_signin: () => import('@/views/meeting-center/signin.vue'),

  // 20260422-Fix: CRM路由双层crm问题 - 在此注册扁平化CRM视图（从 src/views/crm/ 目录）
  // 路由: /crm/crm -> /crm/list, /crm/dashboard, /crm/lead, /crm/opportunity, /crm/statistics
  //       /crm/contact, /crm/followup, /crm/contract, /crm/order, /crm/project,
  //       /crm/task, /crm/product, /crm/service, /crm/work-order, /crm/marketing,
  //       /crm/purchase, /crm/advanced
  crmShell: () => import('@/views/crm/crm-shell.vue'),
  // 20261123-chenweihua：新版 CRM 中台（/crms）独立子系统外壳，手法与 crmShell / partnerShell 相同。
  // 父路由以 view.crmsShell 引用（routes/index.ts 的 crmRoutes[0]），侧栏由 crmRoutes 派生，不另抄菜单。
  crmsShell: () => import('@/views/crms/shell/crms-shell.vue'),
  crm_crm: () => import('@/views/crm/index.vue'),
  crm_dashboard: () => import('@/views/crm/dashboard/index.vue'),
  crm_list: () => import('@/views/crm/list/index.vue'),
  'crm_public-pool': () => import('@/views/crm/public-pool/index.vue'),
  crm_lead: () => import('@/views/crm/lead/index.vue'),
  crm_opportunity: () => import('@/views/crm/opportunity/index.vue'),
  crm_statistics: () => import('@/views/crm/statistics/index.vue'),
  crm_contact: () => import('@/views/crm/contact/index.vue'),
  crm_followup: () => import('@/views/crm/followup/index.vue'),
  crm_contract: () => import('@/views/crm/contract/index.vue'),
  crm_order: () => import('@/views/crm/order/index.vue'),
  crm_project: () => import('@/views/crm/project/index.vue'),
  crm_task: () => import('@/views/crm/task/index.vue'),
  crm_product: () => import('@/views/crm/product/index.vue'),
  crm_service: () => import('@/views/crm/service/index.vue'),
  'crm_work-order': () => import('@/views/crm/work-order/index.vue'),
  crm_marketing: () => import('@/views/crm/marketing/index.vue'),
  crm_purchase: () => import('@/views/crm/purchase/index.vue'),
  crm_advanced: () => import('@/views/crm/advanced/index.vue'),

  'tool_gen_edit-table': () => import('@/views/_business/tool/tool/gen/edit-table.vue'),
  wecom_edit: () => import('@/views/wecom/wecom-edit.vue'),
  wecom_hall: () => import('@/views/wecom/wecom-hall.vue'),
  wecom_hall_id: () => import('@/views/wecom/hall/[id].vue'),
  wecom_services: () => import('@/views/wecom/wecom-services.vue'),
  // 20261109-chenweihua：应用独立页（不含左侧导航），路由见 routes/index.ts 的 wecom-apps-standalone
  wecom_apps_standalone: () => import('@/views/wecom/wecom-apps-standalone.vue'),
  // 20261109-chenweihua：服务页后台配置独立页，路由见 routes/index.ts 的 wecom-services-config
  wecom_services_config: () => import('@/views/wecom/wecom-services-config.vue'),

  // 20260916-chenweihua: Studio 综合设计工具（低代码可视化编辑 + 高性能预览 + 白板）
  // 必须在此登记：transform.ts 的 getViewName() 在 views[view] 不存在时抛错，
  // 整条路由会被 catch 后丢弃，结果是路由表里没有 /studio → 404（/system/role 踩过同样的坑）。
  // 视图目录是 src/views/studio/，列表页 index.vue 与编辑器 editor/index.vue 各占一个入口，
  // 两个子路由分别引用，缺任何一个都会让对应子路由在 getViewName() 处抛错 → 404。
  studio: () => import('@/views/studio/index.vue'),
  studio_editor: () => import('@/views/studio/editor/index.vue'),
  // 站内只读预览（P1-T27-01）
  studio_preview: () => import('@/views/studio/preview/index.vue'),

  // 20261113-chenweihua：伙伴管理静态演示（决策 D4 临时演示层，后端落地后整组移除）。
  // 免登录放行见 guard/route.ts（仅 dev）。
  // 20261115-chenweihua：外壳 partner-shell 由「各子页自己包一层 Frame」改为 /partner 父路由的常驻组件，
  // 子页只在外壳的 main 内容区里换，侧栏/顶栏不再随跳转重建（原来每跳一页整壳重挂，观感等同整页刷新）。
  // 为什么必须挂在父路由这一层：App.vue 根 RouterView 没有 key，顶层布局组件天然常驻；
  // 而 GlobalContent 的 <component> 用 tabStore.getTabIdByRoute(route)（即叶子 route.path）作 key，
  // 任何夹在 GlobalContent 里面的中间层外壳都会随子路由变化被 remount，达不到常驻效果。
  partnerShell: () => import('@/views/partner/partner-shell.vue'),
  partner_dashboard: () => import('@/views/partner/dashboard.vue'),
  partner_list: () => import('@/views/partner/list.vue'),
  partner_detail: () => import('@/views/partner/detail.vue'),
  partner_admission: () => import('@/views/partner/admission.vue'),
  partner_qualification: () => import('@/views/partner/qualification.vue'),
  partner_category: () => import('@/views/partner/category.vue'),
  partner_blacklist: () => import('@/views/partner/blacklist.vue'),
  partner_invitation: () => import('@/views/partner/invitation.vue'),
  partner_srm: () => import('@/views/partner/srm.vue'),
  partner_drm: () => import('@/views/partner/drm.vue'),
  partner_prm: () => import('@/views/partner/prm.vue'),
  partner_cockpit: () => import('@/views/partner/cockpit.vue'),
  partner_contract: () => import('@/views/partner/contract.vue'),
  partner_portal: () => import('@/views/partner/portal.vue'),
  // 20261114-chenweihua：治理与激励增量页（配套 docs/20261114-伙伴前端增量-实现约定.md）
  partner_tier: () => import('@/views/partner/tier.vue'),
  partner_compliance: () => import('@/views/partner/compliance.vue'),
  partner_health: () => import('@/views/partner/health.vue'),
  partner_qbr: () => import('@/views/partner/qbr.vue'),
  partner_incentive: () => import('@/views/partner/incentive.vue'),
  partner_price_protection: () => import('@/views/partner/price-protection.vue'),
  partner_channel_stock: () => import('@/views/partner/channel-stock.vue'),
  partner_marketing: () => import('@/views/partner/marketing.vue'),
  // 20261114-chenweihua：采购执行与结算域（寻源比价 / 订单履约 / 对账付款 / 绩效记分卡）
  partner_sourcing: () => import('@/views/partner/sourcing.vue'),
  partner_orders: () => import('@/views/partner/orders.vue'),
  partner_scorecard: () => import('@/views/partner/scorecard.vue'),
  partner_reconciliation: () => import('@/views/partner/reconciliation.vue'),
  // 20261114-chenweihua：渠道商务与生态域（价盘 / 授权 / 渠道订单 / 联合商机 / 伙伴自助门户）
  partner_pricebook: () => import('@/views/partner/pricebook.vue'),
  partner_authorization: () => import('@/views/partner/authorization.vue'),
  // 20261115-chenweihua：X2 提货配额（渠道域，配额占用与释放）
  partner_quota: () => import('@/views/partner/quota.vue'),
  partner_channel_orders: () => import('@/views/partner/channel-orders.vue'),
  partner_joint_opportunity: () => import('@/views/partner/joint-opportunity.vue'),
  // 20261226-chenweihua：联合商机拆出的四个子页（侧栏「联合商机」子菜单）
  partner_joint_opportunity_leads: () => import('@/views/partner/joint-opportunity-leads.vue'),
  partner_joint_opportunity_solutions: () => import('@/views/partner/joint-opportunity-solutions.vue'),
  partner_joint_opportunity_milestones: () => import('@/views/partner/joint-opportunity-milestones.vue'),
  partner_joint_opportunity_certs: () => import('@/views/partner/joint-opportunity-certs.vue'),
  partner_partner_portal: () => import('@/views/partner/partner-portal.vue'),
  // 20261114-chenweihua：服务赋能与风险合规域（工单知识库 / 培训认证 / 变更管理 / 审计整改 / 退出承接）
  partner_tickets: () => import('@/views/partner/tickets.vue'),
  partner_training: () => import('@/views/partner/training.vue'),
  partner_change: () => import('@/views/partner/change.vue'),
  partner_audit: () => import('@/views/partner/audit.vue'),
  partner_exit: () => import('@/views/partner/exit.vue'),
  partner_samples: () => import('@/views/partner/samples.vue'),
  // 20261115-chenweihua：分析与平台域（§12.2 D 域第 4 波）
  partner_analytics: () => import('@/views/partner/analytics.vue'),
  partner_approvals: () => import('@/views/partner/approvals.vue'),
  partner_notifications: () => import('@/views/partner/notifications.vue'),
  partner_integration: () => import('@/views/partner/integration.vue'),

  // 20261115-mavis：采购网站门户（Procurement Portal）
  // 内部招标作业台（挂 /partner 父路由下，页面文件在 views/partner/procurement/<page>/index.vue）
  partner_procurement_dashboard: () => import('@/views/partner/procurement/dashboard/index.vue'),
  partner_procurement_projects: () => import('@/views/partner/procurement/projects/index.vue'),
  partner_procurement_project_detail: () => import('@/views/partner/procurement/project-detail/index.vue'),
  partner_procurement_plan: () => import('@/views/partner/procurement/plan/index.vue'),
  partner_procurement_notices: () => import('@/views/partner/procurement/notices/index.vue'),
  partner_procurement_registrations: () => import('@/views/partner/procurement/registrations/index.vue'),
  partner_procurement_deposits: () => import('@/views/partner/procurement/deposits/index.vue'),
  partner_procurement_bids: () => import('@/views/partner/procurement/bids/index.vue'),
  partner_procurement_openings: () => import('@/views/partner/procurement/openings/index.vue'),
  partner_procurement_evaluations: () => import('@/views/partner/procurement/evaluations/index.vue'),
  partner_procurement_awards: () => import('@/views/partner/procurement/awards/index.vue'),
  partner_procurement_suppliers: () => import('@/views/partner/procurement/suppliers/index.vue'),
  partner_procurement_experts: () => import('@/views/partner/procurement/experts/index.vue'),
  partner_procurement_cockpit: () => import('@/views/partner/procurement/cockpit/index.vue'),
  partner_procurement_audit: () => import('@/views/partner/procurement/audit/index.vue'),

  // 20261115-mavis：对外采购网站（顶级 /procurement，页面文件在 views/partner/procurement/site/）
  procurement_home: () => import('@/views/partner/procurement/site/home.vue'),
  procurement_notices: () => import('@/views/partner/procurement/site/notices.vue'),
  procurement_notice_detail: () => import('@/views/partner/procurement/site/notice-detail.vue'),
  procurement_results: () => import('@/views/partner/procurement/site/results.vue'),
  procurement_login: () => import('@/views/partner/procurement/site/login.vue'),
  procurement_register: () => import('@/views/partner/procurement/site/register.vue'),
  procurement_register_status: () => import('@/views/partner/procurement/site/register-status.vue'),
  procurement_workbench: () => import('@/views/partner/procurement/site/workbench.vue'),
  procurement_bid_center: () => import('@/views/partner/procurement/site/workbench-bid.vue'),
  procurement_expert_center: () => import('@/views/partner/procurement/site/workbench-expert.vue'),
  procurement_dealer_center: () => import('@/views/partner/procurement/site/workbench-dealer.vue'),
  procurement_partner_center: () => import('@/views/partner/procurement/site/workbench-partner.vue'),
  procurement_apply: () => import('@/views/partner/procurement/site/apply.vue'),
  procurement_rules: () => import('@/views/partner/procurement/site/rules.vue'),
  procurement_feedback: () => import('@/views/partner/procurement/site/feedback.vue'),
  procurement_contact: () => import('@/views/partner/procurement/site/contact.vue'),
  procurement_news: () => import('@/views/partner/procurement/site/news.vue'),
  procurement_dashboard: () => import('@/views/partner/procurement/site/dashboard.vue'),

  // 20261115-chenweihua：考试管理系统静态演示（决策 E1 临时演示层，后端落地后整组移除）。
  // 外壳 exam-shell 挂 /exam 父路由常驻（与 partnerShell 同一手法），免登录放行见 guard/route.ts（仅 dev）。
  examShell: () => import('@/views/exam/exam-shell.vue'),
  exam_dashboard: () => import('@/views/exam/dashboard.vue'),
  exam_questions: () => import('@/views/exam/questions.vue'),
  exam_papers: () => import('@/views/exam/papers.vue'),
  exam_exams: () => import('@/views/exam/exams.vue'),
  exam_exam_detail: () => import('@/views/exam/exam-detail.vue'),
  exam_candidates: () => import('@/views/exam/candidates.vue'),
  exam_monitor: () => import('@/views/exam/monitor.vue'),
  exam_grading: () => import('@/views/exam/grading.vue'),
  exam_scores: () => import('@/views/exam/scores.vue'),
  exam_analytics: () => import('@/views/exam/analytics.vue'),
  exam_certificates: () => import('@/views/exam/certificates.vue'),
  exam_settings: () => import('@/views/exam/settings.vue'),
  exam_logs: () => import('@/views/exam/logs.vue'),
  exam_my_exams: () => import('@/views/exam/my-exams.vue'),
  exam_take_exam: () => import('@/views/exam/take-exam.vue'),
  exam_exam_result: () => import('@/views/exam/exam-result.vue'),
  exam_my_scores: () => import('@/views/exam/my-scores.vue'),
  exam_my_certs: () => import('@/views/exam/my-certs.vue'),

  // 20260809-ChenWeihua-Fix: /system/role 404 修复
  // 角色管理 view key（system_role、system_role_auth_user、system_role_auth-user）
  // 由 elegant-router 自动扫描 _demo 目录生成，但项目里实际的视图目录是 _business/role/role/，
  // 所以必须在 extendedViews 里手动注册映射，否则 transformElegantRoutesToVueRoutes
  // 在 getViewName() 抛 "View component not found"，整条路由被丢弃 → 404。
  system_role: () => import('@/views/_business/role/role/index.vue'),
  system_user_level: () => import('@/views/_business/role/user-level/index.vue'),
  // 20261116-重复用户管理页(_business/user)下线，统一指向在用的 temp/migrate/user
  system_user: () => import('@/views/_common/system/system_temp_migrate/user/index.vue'),
  system_role_auth_user: () => import('@/views/_business/role/role/index.vue'),
  'system_role_auth-user': () => import('@/views/_business/role/role/index.vue'),
  // 兼容驼峰命名（参考 personnelManagement_* 已有的处理方式）
  systemRole_index: () => import('@/views/_business/role/role/index.vue'),
  systemRole_auth_user: () => import('@/views/_business/role/role/index.vue'),

  // 20260424-Fix: Backend returns component names that don't match elegant-router naming convention.
  // The elegant-router uses underscore-separated names like "community_community_article" for nested paths,
  // but the backend returns flattened names like "community_index", etc.
  // Adding aliases here so dynamic routes from backend can resolve to the correct view files.

  // Community module aliases
  community_index: () => import('@/views/_business/community/community/index.vue'),

  // Demo module aliases
  // demo_demo maps to the demo_m/demo path
  demo_demo: () => import('@/views/_common/demo/demo_m/demo/index.vue'),

  // PersonnelManagement module aliases
  // Backend returns camelCase names, but imports.ts uses lowercase. Adding camelCase aliases.
  personnelManagement_index: () => import('@/views/_business/personnelManagement/index.vue'),
  personnelManagement_archives: () => import('@/views/_business/personnelManagement/archives.vue'),
  personnelManagement_wages: () => import('@/views/_business/personnelManagement/wages.vue'),
  personnelManagement_contract: () => import('@/views/_business/personnelManagement/contract/index.vue'),

  // Business module aliases
  business_special_index: () => import('@/views/_business/business/business/special/index.vue'),
  business_portfolio_index: () => import('@/views/_business/business/business/portfolio/index.vue'),

  // Attendance module

  // OA Task module
  oa_task_index: () => import('@/views/_business/oa/oa/task/index.vue'),

  // Community module
  community_community_contract_home: () => import('@/views/_business/community/community/contract/index.vue'),
  community_community_contract_index: () => import('@/views/_business/community/community/contract/index.vue'),
  community_community_contract_detail: () => import('@/views/_business/community/community/contract/index.vue'),
  community_community_contract_add: () => import('@/views/_business/community/community/contract/index.vue'),

  // Workflow module (wrong naming in dynamicConstantRoutes)
  workflow_task_index: () => import('@/views/_business/workflow/workflow/task/index.vue'),
  workflow_start_index: () => import('@/views/_business/workflow/workflow/start/index.vue'),
  workflow_definition_index: () => import('@/views/_business/workflow/workflow/definition/index.vue'),
  workflow_category_index: () => import('@/views/_business/workflow/workflow/category/index.vue'),
  workflow_monitor_index: () => import('@/views/_business/workflow/workflow/monitor/index.vue'),
  'workflow_ledger_data-view': () => import('@/views/_business/workflow/workflow/ledger/data-view.vue'),
  'workflow_property-settings_index': () => import('@/views/_business/workflow/workflow/property-settings/index.vue'),
  'workflow_guide-config_index': () => import('@/views/_business/workflow/workflow/guide-config/index.vue'),
  'workflow_bpmn-editor_index': () => import('@/views/_business/workflow/workflow/bpmn-editor/index.vue'),
  'workflow_simple-flow-editor_index': () => import('@/views/_business/workflow/workflow/simple-flow-editor/index.vue'),
  // 'workflow_form_index': () => import('@/views/_business/workflow/workflow/form/index.vue'),  // ← 不存在（只有 index_[instanceId]_[definitionId].vue 和 detail.vue），注释掉避免 dep-scan 失败
  workflow_external_index: () => import('@/views/_business/workflow/workflow/external/index.vue'),
  // 20261102-外部匿名发起页（流程定义勾选「外部使用」后展示的新建流程 URL 的落地页）。
  // 这个 key 只被 router/routes/builtin.ts 的 WORKFLOW_EXTERNAL_ANON_START_ROUTE 引用；
  // 不登记就找不到视图，transformElegantRoutesToVueRoutes 会抛错并丢掉整条路由 → 外部链接 404。
  workflow_external_anon_start: () => import('@/views/_business/workflow/workflow/external/anon-start.vue'),
  // 20261111-chenweihua：文件「外部免登录分享」落地页（分享弹窗生成的免登录链接的落地页）。
  // 同样只被 router/routes/builtin.ts 的 FILEMANAGER_SHARE_ANON_ROUTE 引用；
  // anon.vue 是扁平页面（扫描只认 index.vue / [param].vue），不登记就找不到视图 → 链接 404。
  filemanager_share_anon: () => import('@/views/_business/filemanager/share/anon.vue'),
  // 20261116-chenweihua：数据查询系统四页（views/dataquery/*.vue 是扁平文件）。
  // 前三个由 router/routes/index.ts 的 data-query 父路由引用；dataquery_open 只被
  // builtin.ts 的 DATAQUERY_OPEN_ANON_ROUTE 引用。不登记就找不到视图，
  // transformElegantRoutesToVueRoutes 会抛错并丢掉整条路由 → 页面 404 / 公开链接打不开。
  'dataquery-list': () => import('@/views/dataquery/list.vue'),
  'dataquery-edit': () => import('@/views/dataquery/edit.vue'),
  'dataquery-detail': () => import('@/views/dataquery/detail.vue'),
  dataquery_open: () => import('@/views/dataquery/open.vue'),
  // 20261215-chenweihua：表单附件「扫码上传」手机端落地页（免登录）。
  // 只被 router/routes/builtin.ts 的 FORM_CREATE_SCAN_UPLOAD_ANON_ROUTE 引用；
  // mobile.vue 是扁平文件（扫描只认 index.vue / [param].vue），不登记整条路由会被静默丢弃 → 404。
  form_create_scan_upload: () => import('@/views/FormCreate/scan-upload/mobile.vue'),
  workflow_freeflow_index: () => import('@/views/_business/workflow/workflow/freeflow/index.vue'),
  workflow_freeflow_app_page: () => import('@/views/_business/workflow/workflow/freeflow/appPage.vue'),
  workflow_freeflow_applicationAllList: () =>
    import('@/views/_business/workflow/workflow/freeflow/applicationAllList.vue'),
  workflow_freeflow_professionalApp: () => import('@/views/_business/workflow/workflow/freeflow/professionalApp.vue'),
  workflow_freeflow_quickAppDetail: () => import('@/views/_business/workflow/workflow/freeflow/quickAppDetail.vue'),
  workflow_freeflow_appAllocation: () => import('@/views/_business/workflow/workflow/freeflow/appAllocation.vue'),
  workflow_taskMini_index: () => import('@/views/_business/workflow/workflow/taskMini/index.vue'),
  workflow_taskMini_configure: () => import('@/views/_business/workflow/workflow/taskMini/configure.vue'),
  workflow_approval_index: () => import('@/views/_business/workflow/workflow/approval/index.vue'),
  workflow_approval_detail: () => import('@/views/_business/workflow/workflow/approval/detail.vue'),
  workflow_approval_record: () => import('@/views/_business/workflow/workflow/approval/record.vue'),

  // 20260723-新增：表单物理业务表管理（管理员）
  'workflow_form-table-manager': () => import('@/views/_business/workflow/workflow/admin/FormTableManager.vue'),
  'workflow_admin_form-table-manager': () => import('@/views/_business/workflow/workflow/admin/FormTableManager.vue'),

  // Contract module (wrong naming in dynamicConstantRoutes)
  contract_index: () => import('@/views/_business/contract/contract/dashboard/index.vue'),
  contract_list_index: () => import('@/views/_business/contract/contract/list/index.vue'),
  contract_detail_index: () => import('@/views/_business/contract/contract/detail/index.vue'),
  contract_form_AddContract: () => import('@/views/_business/contract/contract/form/AddContract.vue'),
  contract_plan_index: () => import('@/views/_business/contract/contract/plan/index.vue'),
  // 20261116-chenweihua：/oa/contract/homes 独立访问外壳（自带左侧合同菜单 + 子路由内容区），
  // 路由见 routes/index.ts 的 oa-contract-homes
  'oa-contract-homes': () => import('@/views/_business/contract/contract/homes-shell.vue'),

  // 新版合同中心：父路由常驻外壳 + 六个子页，视图键必须在此登记，否则 transform 会丢整条路由。
  'contract-hub-shell': () => import('@/views/contract-hub/components/ContractShell.vue'),
  'contract-hub-workbench': () => import('@/views/contract-hub/workbench/index.vue'),
  'contract-hub-ledger': () => import('@/views/contract-hub/ledger/index.vue'),
  'contract-hub-detail': () => import('@/views/contract-hub/detail/index.vue'),
  'contract-hub-parties': () => import('@/views/contract-hub/parties/index.vue'),
  'contract-hub-insights': () => import('@/views/contract-hub/insights/index.vue'),
  'contract-hub-governance': () => import('@/views/contract-hub/governance/index.vue'),
  'contract-hub-templates': () => import('@/views/contract-hub/templates/index.vue'),
  'contract-hub-seals': () => import('@/views/contract-hub/seals/index.vue'),
  'contract-hub-obligations': () => import('@/views/contract-hub/obligations/index.vue'),
  'contract-hub-renewals': () => import('@/views/contract-hub/renewals/index.vue'),
  'contract-hub-matching': () => import('@/views/contract-hub/matching/index.vue'),
  'contract-hub-family': () => import('@/views/contract-hub/family/index.vue'),
  'contract-hub-audit': () => import('@/views/contract-hub/audit/index.vue'),

  // Other missing views
  monitor_flowengine_monitor: () => import('@/views/_business/monitor/flowengine-monitor/index.vue'),
  icon_index: () => import('@/views/_business/icon/index.vue'),
  theme_index: () => import('@/views/_business/theme/index.vue'),
  tools_dictionary_index: () => import('@/views/_business/tools/tools/dictionary/index.vue'),
  tools_watermark_WatermarkExtractor: () => import('@/views/_business/tools/tools/watermark/WatermarkExtractor.vue'),
  'address-book_index': () => import('@/views/_business/address-book/address-book/index.vue'),
  // Monitor module
  monitor_dashboard_index: () => import('@/views/_common/monitor/monitor_m/dashboard/index.vue'),
  monitor_scheduler_index: () => import('@/views/_common/monitor/monitor_m/scheduler/index.vue'),
  // 20261117-chenweihua：慢接口/慢SQL监控（/monitor/slow-log），页面为手工新增，需在此登记
  'monitor_slow-log_index': () => import('@/views/monitor/slow-log/index.vue'),
  // 20261118-chenweihua：慢页面监控（/monitor/slow-page），手工新增页面同样必须登记
  'monitor_slow-page_index': () => import('@/views/monitor/slow-page/index.vue'),
  monitor_alert_index: () => import('@/views/_common/monitor/monitor_m/alert/index.vue'),
  monitor_thread_index: () => import('@/views/_common/monitor/monitor_m/thread/index.vue'),
  monitor_redis_index: () => import('@/views/_common/monitor/monitor_m/redis/index.vue'),
  monitor_redis: () => import('@/views/_common/monitor/monitor_m/redis/index.vue'),
  monitor_online_index: () => import('@/views/_common/monitor/monitor_m/online/index.vue'),
  monitor_websocket_index: () => import('@/views/_common/monitor/monitor_m/websocket/index.vue'),
  // 与 imports.ts 生成的 key 一致
  monitor_monitor_m_redis: () => import('@/views/_common/monitor/monitor_m/redis/index.vue'),

  // OnlineForm module
  // 20260629-陈伟华-移除 onlineform_onlineform_edit（LuckySheet 协作编辑已下线）
  // 20260703-移除 onlineform_onlineform_form-demo（表单示例已下线）
  'onlineform_onlineform_page-config': () => import('@/views/_business/onlineform/onlineform/page-config/index.vue'),

  // menu-admin
  menu_admin: () => import('@/views/_common/menu-admin/index.vue'),
  'menu-admin_home': () => import('@/views/_common/menu-admin/Home/index.vue'),

  // Personal Setting
  // 覆盖 elegantViews 中的 personal_setting，使用 personal_setting/index.vue
  personal_setting: () => import('@/views/_business/personal_setting/index.vue'),

  // FormCreate 表单设计器
  'form-create-dataForm': () => import('@/views/FormCreate/dataForm.vue'),

  // 20260716-修复 404：流程详情页路由注册
  // 场景：approval/index.vue 第 412 行"查看"按钮 router.push 到
  //       /workflow/form/detail/:instanceId/:definitionId。
  //       但 extended-views 没有注册对应 view key，路由表也没注册对应 path。
  //       导致直接 404，无法渲染 detail.vue。
  // 修复：在 extended-views 视图字典里手工注册两个 view key（驼峰+下划线两种），
  //       都指向我们已经重写完毕的 detail.vue（79KB / 2246 行，100% 对齐 tr 旧前端）。
  workflow_form_detail: () => import('@/views/_business/workflow/workflow/form/detail.vue'),
  workflow_workflow_form_detail: () => import('@/views/_business/workflow/workflow/form/detail.vue'),

  // 20260811-企业微信帮助中心「查看更多」 → 视频培训库（独立路由页）
  // 触发位置：wecom-services.vue .side-more（帮助中心右上角）
  // 行为：SPA 跳转 /wecom/training，可被 router.push / window.open 使用；
  //   window.open 时 BaseLayout 检测 window.opener 自动隐藏导航框架，
  //   复用 builtin.ts 中 workflow-form-detail 的处理方式。
  wecom_training: () => import('@/views/wecom/wecom-training/index.vue'),

  // 20260812-服务设置页「应用」9 个子项视图（单级、无导航、纯内容）
  //   基础设置（原文章管理）：系统基础配置（主题、语言、缩放等）
  'basic-settings': () => import('@/views/_common/basic-settings/index.vue'),
  //   20260813-基础设置副本（/svc/basic-copy）：由「系统监控」卡片打开，
  //   与 /svc/basic 内容一致但完全独立，后续修改不影响原页面
  'basic-settings-copy': () => import('@/views/_common/basic-settings-copy/index.vue'),
  //   20260813-安全备份（/svc/backup）：由「安全备份」卡片打开，
  //   数据库全量备份 + 定时全量备份设置（当前为前端模拟 UI）
  backup: () => import('@/views/_common/backup/index.vue'),
  //   用户管理（原产品发布）：系统用户 CRUD
  system_system_temp_migrate_user: () => import('@/views/_common/system/system_temp_migrate/user/index.vue'),
  //   部门管理（原文件上传）：组织架构/部门树
  system_system_temp_migrate_dept: () => import('@/views/_common/system/system_temp_migrate/dept/index.vue'),
  //   角色管理（原会员管理）：已有 system_role，再补 underscore 别名
  system_system_role: () => import('@/views/_business/role/role/index.vue'),
  //   菜单管理（原百度优化）：菜单中心首页
  'settings_menu-admin_home': () => import('@/views/_common/menu-admin/Home/index.vue'),
  //   字典管理（原在线查询）：数据字典配置
  system_system_temp_migrate_dict: () => import('@/views/_common/system/system_temp_migrate/dict/index.vue'),
  //   岗位管理（原知识付费）：岗位信息管理
  system_system_temp_migrate_post: () => import('@/views/_common/system/system_temp_migrate/post/index.vue'),
  //   参数设置（原表单管理）：系统参数配置
  system_system_temp_migrate_config: () => import('@/views/_common/system/system_temp_migrate/config/index.vue'),
  // 20261030-chenweihua-修复生产「租户管理/租户套餐管理」点开 404：
  //   后端 sys_menu(menu_id=121/122) 的 component 是 RuoYi 原生路径 system/tenant/index、
  //   system/tenantPackage/index，parseRouter 规范化（去 /index → _转- → /转_ → 驼峰转 kebab → 小写）
  //   后得到的视图键是 system_tenant / system_tenant-package；
  //   而本分叉这两个页面实际位于 _common/system/system_temp_migrate/ 下，
  //   elegant 生成的键是 system_system_temp_migrate_tenant(-package)，
  //   imports.ts / extendedViews 里都没有短键 → safeGetViewName 三次尝试全部落空 →
  //   transform 抛 View component "system_tenant" not found → 整条路由被 catch 丢弃 → 404。
  //   与上方 system_role / system_user 同一类问题，按同一范式只补别名、不复制页面。
  system_tenant: () => import('@/views/_common/system/system_temp_migrate/tenant/index.vue'),
  'system_tenant-package': () => import('@/views/_common/system/system_temp_migrate/tenant-package/index.vue'),

  // 20261030-chenweihua-生产 dynamic 模式「后端菜单存在但视图找不到」的 20 条别名
  //
  // 【为什么需要这一批】与上面 system_tenant 完全同一类问题，只是范围更大：
  //   sys_menu 里 RuoYi 原生菜单的 component 是后端风格路径（system/menu/index 等），
  //   parseRouter 规范化链（去 /index → 段内 _ 转 - → / 转 _ → 驼峰转 kebab → 小写，
  //   见 store/modules/route/index.ts 的 isBackendNonStandard 分支）产出的视图键是
  //   system_menu / monitor_online 这种「短键」；
  //   而本分叉把这些页面搬到了 _common/system/system_temp_migrate/、
  //   _common/monitor/monitor_m/ 等目录下，elegant-router 只按目录结构生成
  //   system_system_temp_migrate_menu / monitor_monitor_m_online 这种「长键」。
  //   safeGetViewName 的三次尝试（原样 → _ 转 - → - 转 _）都够不到长键 →
  //   transform 抛 View component "x" not found → safeTransformRoute catch 后 return []
  //   ⇒ 整条路由不进路由表 ⇒ 后台点了就 404。
  //
  // 【处理方式】只补别名、不搬文件、不改后端菜单数据：与 system_role / system_user /
  //   system_tenant 既有范式一致，代价最小、回滚最容易。
  // 【指向原则】优先指向真实对应页面；后端有专用页面但尚未实现（NEmpty 占位）的，
  //   就指向那个占位页，保持「菜单能进、提示建设中」，不硬塞无关页面。
  //   menu_id 一并写在每行后面，便于以后核对 sys_menu 数据变化。

  // system 模块（11 条）
  // 20261116-重复菜单管理页(temp/migrate/menu)下线，统一指向在用的 /menu-admin/home
  system_menu: () => import('@/views/_common/menu-admin/Home/index.vue'), // 102 菜单管理
  system_dept: () => import('@/views/_common/system/system_temp_migrate/dept/index.vue'), // 103 部门管理
  system_post: () => import('@/views/_common/system/system_temp_migrate/post/index.vue'), // 104 岗位管理
  system_dict: () => import('@/views/_common/system/system_temp_migrate/dict/index.vue'), // 105 字典管理
  system_config: () => import('@/views/_common/system/system_temp_migrate/config/index.vue'), // 106 参数设置
  // 20261128-chenweihua：107 通知公告的临时页（_common/system/system_temp_migrate/notice）
  //   已随 48c63a4c 下线并注释掉本条映射，但后端 sys_menu 仍在下发
  //   component=system/notice/index（parseRouter 规范化后是短键 system_notice）。
  //   dynamic 模式下 safeGetViewName 三次尝试都取不到视图 → 抛
  //   View component "system_notice" not found → 整条路由被 safeTransformRoute 丢弃，
  //   表现为控制台报错 + 点菜单 404。
  //   按本文件既有范式「只补别名、不复制页面」：指向在用的公告管理页
  //   （crms/config/notice，同一 /system/notice/list 数据源与 sys_notice 表）。
  system_notice: () => import('@/views/crms/config/notice/index.vue'), // 107 通知公告
  system_oss: () => import('@/views/_common/system/system_temp_migrate/oss/index.vue'), // 118 文件管理
  system_client: () => import('@/views/_common/system/system_temp_migrate/client/index.vue'), // 123 客户端管理
  // 133 文件配置管理：component=system/oss/config → 规范化 system_oss_config
  system_oss_config: () => import('@/views/_common/system/system_temp_migrate/oss-config/index.vue'),
  // 132 字典数据：component=system/dict/data → system_dict_data。
  //   目录里没有独立页面，只有 dict/modules/data.vue（后端迁过来的占位页，
  //   defineOptions name 正是 SystemDictData），路由挂在字典管理的子路径上，指向它最贴切。
  system_dict_data: () => import('@/views/_common/system/system_temp_migrate/dict/modules/data.vue'),
  // 131 分配角色：component=system/user/authRole（驼峰）→ system_user_auth-role。
  //   同理指向 user/auth-role.vue 占位页（name=SystemUserAuthRole），
  //   与既有 system_role_auth_user → 角色页 的「授权子页指向模块页」做法同级。
  'system_user_auth-role': () => import('@/views/_common/system/system_temp_migrate/user/auth-role.vue'),

  // monitor 模块：monitor_m 目录下已有同名页面（6 条）
  monitor_online: () => import('@/views/_common/monitor/monitor_m/online/index.vue'), // 109 在线用户
  monitor_cache: () => import('@/views/_common/monitor/monitor_m/cache/index.vue'), // 113 缓存监控
  monitor_operlog: () => import('@/views/_common/monitor/monitor_m/operlog/index.vue'), // 500 操作日志
  // 501 登录日志：前端没有单独的 logininfor 页面，登录日志整体做在
  //   monitor_m/online/index.vue 的「登录日志」Tab 里（含解锁/清空/导出，权限位
  //   monitor:logininfor:* 也在该页），所以这里与 monitor_online 指向同一页面。
  monitor_logininfor: () => import('@/views/_common/monitor/monitor_m/online/index.vue'),
  // 117 Admin监控：monitor_m/admin.vue 是后端迁来的专用占位页（name=MonitorAdmin），
  //   比借用 flowengine-monitor 更贴切。该文件是 monitor_m 下的扁平 .vue，
  //   当前 imports.ts 里没有对应键，只能在这里手工登记。
  monitor_admin: () => import('@/views/_common/monitor/monitor_m/admin.vue'),
  // 120 任务调度中心：monitor_m/snailjob.vue（name=MonitorSnailjob，任务管理+执行日志两 Tab），
  //   同样是扁平文件、imports.ts 里没有，这里按后端规范化出的短键登记。
  monitor_snailjob: () => import('@/views/_common/monitor/monitor_m/snailjob.vue'),

  // 其余 3 条：模块目录名与后端 component 层级不同
  demo_tree: () => import('@/views/_common/demo/demo_m/tree/index.vue'), // 1506 测试树表：demo/tree/index
  tool_gen: () => import('@/views/_business/tool/tool/gen/index.vue'), // 115 代码生成：tool/gen/index
  // 2073606573050147215 表单物理表管理：component=workflow_admin_form-table-manager，
  //   规范化时「段内 _ 先转 -」→ workflow-admin-form-table-manager（全连字符）。
  //   本文件上方已有的 workflow_form-table-manager / workflow_admin_form-table-manager
  //   都带下划线，safeGetViewName 的三次尝试覆盖不到这个键，故再登记一条连字符形式。
  'workflow-admin-form-table-manager': () => import('@/views/_business/workflow/workflow/admin/FormTableManager.vue'),

  //   分类管理（原在线支付）：应用分类
  //   20261214-恢复：ec2764af 删除本键后，builtin 的 /svc/classify 引用它会解析不到。
  'settings_app-classify': () => import('@/views/_business/app-classify/index.vue'),

  // 20261030-chenweihua-「业务类型管理」页（菜单 href=/app-classify/business-type）：
  //   BusinessTypePage.vue 是目录下的扁平文件，elegant-router 只扫 index.vue 生成路由，
  //   所以这个视图从来没进 views 表；customRoutes 里新增的 app-classify-business-type
  //   路由（src/router/routes/index.ts）引用它，必须在此登记键名，
  //   否则 safeGetViewName 抛 "View component not found" → 整条路由被 catch 丢弃 → 404。
  //   20261214-恢复：随 ec2764af 被删，与页面、路由一并恢复。
  'app-classify-business-type': () => import('@/views/_business/app-classify/BusinessTypePage.vue'),

  // 20260813-招标采购交易平台（/svc/bidding）
  bidding: () => import('@/views/_common/bidding/index.vue'),

  // 20260816-客户门户 / 办事大厅 / 服务事项中心 / 服务事项 独立页（BlankLayout + constant 免登录）
  // elegant-router 自动扫描会重新生成 imports.ts，手工注册的 view key 会被覆盖；
  // 因此这些 customRoutes 引用的视图统一在此登记（kebab-case 与 snake_case 双份，供 store 路由解析）
  'customer-portal': () => import('@/views/_business/customer-portal/index.vue'),
  customer_portal: () => import('@/views/_business/customer-portal/index.vue'),
  'service-hall': () => import('@/views/_business/service-hall/index.vue'),
  service_hall: () => import('@/views/_business/service-hall/index.vue'),
  'service-center': () => import('@/views/_business/service-center/index.vue'),
  service_center: () => import('@/views/_business/service-center/index.vue'),
  'service-items': () => import('@/views/_business/service-items/index.vue'),
  service_items: () => import('@/views/_business/service-items/index.vue'),
  'affair-progress': () => import('@/views/_business/affair-progress/index.vue'),
  affair_progress: () => import('@/views/_business/affair-progress/index.vue'),
  'icon-generator': () => import('@/views/_business/icon-generator/index.vue'),
  icon_generator: () => import('@/views/_business/icon-generator/index.vue'),

  // 20260822-协同任务管理系统（/collab-task，规划见 docs/20260822-协同任务管理系统功能规划.md）
  // customRoutes 中注册了 /collab-task 六大模块，视图统一在此登记（与 customRoutes 的
  // component: 'view.collab-task_xxx' 一一对应），避免被 elegant-router 自动扫描覆盖。
  'collab-task_dashboard_global': () => import('@/views/collab-task/dashboard/global/index.vue'),
  'collab-task_lifecycle_create': () => import('@/views/collab-task/lifecycle/create/index.vue'),
  'collab-task_lifecycle_structure': () => import('@/views/collab-task/lifecycle/structure/index.vue'),
  'collab-task_lifecycle_assign': () => import('@/views/collab-task/lifecycle/assign/index.vue'),
  'collab-task_lifecycle_update': () => import('@/views/collab-task/lifecycle/update/index.vue'),
  'collab-task_lifecycle_audit': () => import('@/views/collab-task/lifecycle/audit/index.vue'),
  'collab-task_lifecycle_status': () => import('@/views/collab-task/lifecycle/status/index.vue'),
  'collab-task_views_gantt': () => import('@/views/collab-task/views/gantt/index.vue'),
  'collab-task_views_mindmap': () => import('@/views/collab-task/views/mindmap/index.vue'),
  'collab-task_views_chart': () => import('@/views/collab-task/views/chart/index.vue'),
  'collab-task_views_kanban': () => import('@/views/collab-task/views/kanban/index.vue'),
  'collab-task_views_list': () => import('@/views/collab-task/views/list/index.vue'),
  'collab-task_views_calendar': () => import('@/views/collab-task/views/calendar/index.vue'),
  'collab-task_collab_collab': () => import('@/views/collab-task/collab/collab/index.vue'),
  'collab-task_collab_share': () => import('@/views/collab-task/collab/share/index.vue'),
  'collab-task_collab_files': () => import('@/views/collab-task/collab/files/index.vue'),
  'collab-task_collab_report': () => import('@/views/collab-task/collab/report/index.vue'),
  'collab-task_collab_notify': () => import('@/views/collab-task/collab/notify/index.vue'),
  'collab-task_monitor_view': () => import('@/views/collab-task/monitor/view/index.vue'),
  'collab-task_monitor_ops': () => import('@/views/collab-task/monitor/ops/index.vue'),
  'collab-task_monitor_query': () => import('@/views/collab-task/monitor/query/index.vue'),
  'collab-task_monitor_risk': () => import('@/views/collab-task/monitor/risk/index.vue'),
  'collab-task_report_report': () => import('@/views/collab-task/report/report/index.vue'),
  'collab-task_report_detail-table': () => import('@/views/collab-task/report/detail-table/index.vue'),
  'collab-task_report_custom': () => import('@/views/collab-task/report/custom/index.vue'),
  'collab-task_config': () => import('@/views/collab-task/config/index.vue'),
  'collab-task_workload': () => import('@/views/collab-task/workload/index.vue'),
  'collab-task_report_detail': () => import('@/views/collab-task/report/detail/index.vue'),
  // 20261107-chenweihua：任务进度工作台（独立路由，数据只存浏览器本地，不依赖 collab-task 的接口与 mock）
  'collab-task_workbench': () => import('@/views/collab-task/workbench/index.vue'),
  'collab-task_workbench-next': () => import('@/views/collab-task/workbench-next/index.vue'),
  // 20261116-chenweihua：ct 重构新 IA（T0-09），对接 /oa/ct/* 新契约
  'collab-task_my': () => import('@/views/collab-task/my/index.vue'),
  'collab-task_space': () => import('@/views/collab-task/space/index.vue'),
  'collab-task_task_detail': () => import('@/views/collab-task/task/detail/[id].vue'),

  // 20260823-信息文章发布平台（/info/*，见 docs/信息文章发布平台-需求分析与实施计划.md §8）
  // routes/index.ts dynamicConstantRoutes 已注册 /info/system 等 constant 路由；
  // 20261106：详情/发布页收口到 views/info/news/，旧 views/info/article/ 的三个 view key 已移除，
  // /info/article/** 保留为跳转别名（不再需要组件映射）。
  // 20261104-信息平台新版页面（按设计稿实现，静态数据）
  // 20261119-chenweihua：/info 常驻外壳（左导航 + 通用顶栏 + 右侧内容区），
  // 由 routes/index.ts 的 info 父路由以 view.infoShell 引用（手法同 indicatorShell / partnerShell）。
  infoShell: () => import('@/views/info/info-shell.vue'),
  info_portal: () => import('@/views/info/portal/index.vue'),
  info_portal_column: () => import('@/views/info/portal/column.vue'),
  info_news_list: () => import('@/views/info/news/list.vue'),
  info_news_detail: () => import('@/views/info/news/detail.vue'),
  info_news_stat: () => import('@/views/info/news/stat.vue'),
  info_news_publish: () => import('@/views/info/news/publish.vue'),
  info_system_config: () => import('@/views/info/system/config.vue'),
  // 20261106：公告管理页（manage/notice/page 与 notice/delete 接口此前的唯一消费方缺失）
  info_system_notice: () => import('@/views/info/system/notice.vue'),

  // 20260829-Avue CRUD 试点页面
  'avue-demo': () => import('@/views/avue-demo/index.vue'),
  'avue-config': () => import('@/views/avue-config/index.vue'),
  'avue-config-list': () => import('@/views/avue-config-list/index.vue'),
  'avue-config-preview': () => import('@/views/avue-config-preview/index.vue'),

  // 20261010-chenweihua：OKR 目标管理系统（/okr 十三模块）
  // 必须在此登记：transform.ts 的 getViewName() 在views[view] 不存在时抛错，
  // 整条路由会被 catch 后丢弃，结果是路由表里没有该路径 → 404 且控制台无报错
  // （/system/role 与 /studio 都踩过）。key 与 customRoutes 的 component: 'view.xxx' 严格一一对应。
  'okr-dashboard': () => import('@/views/okr/dashboard/index.vue'),
  'okr-cycle': () => import('@/views/okr/cycle/index.vue'),
  'okr-objective': () => import('@/views/okr/objective/index.vue'),
  'okr-objective-detail': () => import('@/views/okr/objective/detail.vue'),
  // 20261110-chenweihua：OKR 关系图谱页（/okr/graph?id=xxx），配套路由在 router/routes/index.ts 手工登记
  'okr-graph': () => import('@/views/okr/graph/index.vue'),
  'okr-key-result': () => import('@/views/okr/key-result/index.vue'),
  'okr-key-result-detail': () => import('@/views/okr/key-result/detail.vue'),
  'okr-checkin': () => import('@/views/okr/checkin/index.vue'),
  'okr-checkin-calendar': () => import('@/views/okr/checkin/calendar.vue'),
  'okr-review': () => import('@/views/okr/review/index.vue'),
  'okr-score': () => import('@/views/okr/score/index.vue'),
  'okr-change': () => import('@/views/okr/change/index.vue'),
  'okr-risk': () => import('@/views/okr/risk/index.vue'),
  'okr-stat': () => import('@/views/okr/stat/index.vue'),
  'okr-gantt': () => import('@/views/okr/gantt/index.vue'),
  // 20261116-chenweihua：/okr/dashboards 独立访问壳（自带左侧模块菜单 + 看板内容），
  // 路由见 routes/index.ts 的 okr-dashboards（layout.blank）
  'okr-dashboards': () => import('@/views/okr/okr-dashboards.vue'),

  // 20261015-chenweihua：customRoutes 引用了却从未登记的 6 个视图
  // 由 scripts/fix-elegant-router.mjs 的「view 引用交叉校验」发现：这些 key 只出现在
  // router/routes/index.ts 的 component: 'view.xxx' 里，imports.ts 与本文件都没有。
  // transform 阶段 getViewName() 抛错 → 整条路由被 catch 后 return [] →
  // 页面 404，控制台只留一行不起眼的 "View component ... not found"。
  // 根因：组件文件写成了扁平 .vue（不在 index.vue 目录里），elegant-router 的
  // routeName 推导覆盖不到，必须手工登记。key 与 customRoutes 的引用严格一一对应。
  answer_detail: () => import('@/views/_business/answer/detail.vue'),
  // 20261127-chenweihua：/answer 独立子系统常驻外壳（侧栏 + 顶栏 + 内容区），手法同 partnerShell / pmShell；
  // 父路由以 view.answerShell 引用，子页全部 hideInMenu（主菜单只留「问答」一个入口）。
  answerShell: () => import('@/views/_business/answer/answer-shell.vue'),
  // 20261126-chenweihua：问答重构 T19。ask/my/admin 与 detail 同因（扁平 .vue 扫不出路由名），
  // key 与 routes/index.ts 新增 constant 路由的 component: 'view.xxx' 严格一一对应。
  answer_ask: () => import('@/views/_business/answer/ask.vue'),
  answer_my: () => import('@/views/_business/answer/my.vue'),
  answer_admin: () => import('@/views/_business/answer/admin.vue'),
  // 20261126-chenweihua：后端菜单种子（V20261126_01）component 为 _business/answer/index|admin，
  // parseRouter 规范化链（去 /index → _ 转 - → / 转 _）产出 -business_answer / -business_answer_admin，
  // 与扫描器产出的 answer key 不同名；不登记这两条，菜单路由在 getViewName 处抛错被静默丢弃 → 404。
  '-business_answer': () => import('@/views/_business/answer/index.vue'),
  '-business_answer_admin': () => import('@/views/_business/answer/admin.vue'),
  'workflow_workflow_ledger_data-view': () => import('@/views/_business/workflow/workflow/ledger/data-view.vue'),
  // 20261026-陈伟华：workflow_freeflow_applicationAllList 本文件早段（freeflow 组）已登记，
  // 此批为补漏扫描产物、重复了同名键（esbuild 报 Duplicate key），删除本条。
  workflow_workflow_taskMini_configure: () => import('@/views/_business/workflow/workflow/taskMini/configure.vue'),
  workflow_workflow_approval_detail: () => import('@/views/_business/workflow/workflow/approval/detail.vue'),
  workflow_workflow_approval_record: () => import('@/views/_business/workflow/workflow/approval/record.vue'),
  // 20261117-chenweihua：/workflow/workflow/starts 独立访问外壳（自带左侧流程菜单 + 子路由内容区），
  // 路由见 routes/index.ts 的 workflow-starts
  'workflow-starts': () => import('@/views/_business/workflow/workflow/starts-shell.vue'),
  // 20261117-chenweihua：审批业务报表视图（全局菜单 /workflow/workflow/report 与外壳 /starts/report 共用）
  workflow_workflow_report: () => import('@/views/_business/workflow/workflow/report/index.vue'),

  // 20261021-chenweihua：腾讯日历「日程管理」复刻页（/rili-calendar）
  // 手工登记的原因与上面一致：transform.ts 的 getViewName() 找不到 view 时会抛错并
  // 丢弃整条路由（表现为 404 且控制台无明显报错）。key 与 customRoutes 的
  // component: 'layout.blank$view.rili-calendar' 严格一一对应。
  'rili-calendar': () => import('@/views/_business/rili-calendar/index.vue'),

  // 20261026-chenweihua：CRM 客户关系管理中台（/crms 46 个视图）
  // 必须在此登记：transform.ts 的 getViewName() 在 views[view] 不存在时抛错，
  // 整条路由会被 catch 后丢弃，结果是路由表里没有该路径 → 404（控制台无报错）。
  // key 与 customRoutes 的 component: 'view.xxx' 严格一一对应。
  'crms-dashboard': () => import('@/views/crms/dashboard/index.vue'),
  'crms-customer-list': () => import('@/views/crms/customer/list/index.vue'),
  'crms-customer-public': () => import('@/views/crms/customer/public/index.vue'),
  'crms-customer-trash': () => import('@/views/crms/customer/trash/index.vue'),
  'crms-customer-filter': () => import('@/views/crms/customer/filter/index.vue'),
  'crms-lead-list': () => import('@/views/crms/lead/list/index.vue'),
  'crms-lead-public': () => import('@/views/crms/lead/public/index.vue'),
  'crms-contact-list': () => import('@/views/crms/contact/list/index.vue'),
  'crms-followup-list': () => import('@/views/crms/followup/list/index.vue'),
  'crms-customer-detail': () => import('@/views/crms/customer/detail/index.vue'),
  'crms-opportunity-list': () => import('@/views/crms/opportunity/list/index.vue'),
  'crms-opportunity-detail': () => import('@/views/crms/opportunity/detail/index.vue'),
  // 20261029-chenweihua：原型《产品报价》《确认报价》《选择产品》三张页面
  'crms-opportunity-quote-list': () => import('@/views/crms/opportunity/quote/list/index.vue'),
  'crms-opportunity-quote-confirm': () => import('@/views/crms/opportunity/quote/confirm/index.vue'),
  'crms-opportunity-quote-select': () => import('@/views/crms/opportunity/quote/select/index.vue'),
  'crms-order-list': () => import('@/views/crms/order/list/index.vue'),
  'crms-order-detail': () => import('@/views/crms/order/detail/index.vue'),
  'crms-finance-payment-plan': () => import('@/views/crms/finance/payment-plan/index.vue'),
  'crms-finance-payment': () => import('@/views/crms/finance/payment/index.vue'),
  'crms-finance-refund': () => import('@/views/crms/finance/refund/index.vue'),
  'crms-finance-invoice': () => import('@/views/crms/finance/invoice/index.vue'),
  'crms-finance-expense': () => import('@/views/crms/finance/expense/index.vue'),
  'crms-finance-reimbursement': () => import('@/views/crms/finance/reimbursement/index.vue'),
  'crms-approval-list': () => import('@/views/crms/approval/list/index.vue'),
  'crms-work-order-list': () => import('@/views/crms/work-order/list/index.vue'),
  'crms-work-order-detail': () => import('@/views/crms/work-order/detail/index.vue'),
  'crms-marketing-target': () => import('@/views/crms/marketing/target/index.vue'),
  'crms-marketing-campaign': () => import('@/views/crms/marketing/campaign/index.vue'),
  // 20261030-chenweihua：原型《活动详情》（8 页签 + 活动日志），整页形态
  'crms-marketing-campaign-detail': () => import('@/views/crms/marketing/campaign/detail/index.vue'),
  'crms-marketing-competitor': () => import('@/views/crms/marketing/competitor/index.vue'),
  'crms-marketing-customer-care': () => import('@/views/crms/marketing/customer-care/index.vue'),
  'crms-marketing-sms-task': () => import('@/views/crms/marketing/sms-task/index.vue'),
  'crms-marketing-email-task': () => import('@/views/crms/marketing/email-task/index.vue'),
  // 20261029-chenweihua：原型《生日/节假日自动祝福功能设置》《祝福记录》《短信模板》《邮件模板》
  // 的 1:1 实现（blessing / template 两个目录）。
  'crms-marketing-blessing-birthday': () => import('@/views/crms/marketing/blessing/birthday.vue'),
  'crms-marketing-blessing-holiday': () => import('@/views/crms/marketing/blessing/holiday.vue'),
  'crms-marketing-blessing-record': () => import('@/views/crms/marketing/blessing/record.vue'),
  'crms-marketing-template-sms': () => import('@/views/crms/marketing/template/sms.vue'),
  'crms-marketing-template-email': () => import('@/views/crms/marketing/template/email.vue'),
  'crms-office-task': () => import('@/views/crms/office/task/index.vue'),
  // 20261029-chenweihua：原型《跟进任务》—— 卡片形态的任务列表
  'crms-office-task-followup': () => import('@/views/crms/office/task/followup/index.vue'),
  'crms-office-schedule': () => import('@/views/crms/office/schedule/index.vue'),
  'crms-office-work-report': () => import('@/views/crms/office/work-report/index.vue'),
  'crms-office-attendance': () => import('@/views/crms/office/attendance/index.vue'),
  'crms-office-attendance-statistics': () => import('@/views/crms/office/attendance-statistics/index.vue'),
  'crms-office-mobile-checkin': () => import('@/views/crms/office/mobile-checkin/index.vue'),
  'crms-office-performance': () => import('@/views/crms/office/performance/index.vue'),
  'crms-office-commission': () => import('@/views/crms/office/commission/index.vue'),
  'crms-office-document': () => import('@/views/crms/office/document/index.vue'),
  'crms-record-call': () => import('@/views/crms/record/call/index.vue'),
  'crms-record-sms': () => import('@/views/crms/record/sms/index.vue'),
  'crms-record-import': () => import('@/views/crms/record/import/index.vue'),
  'crms-record-export': () => import('@/views/crms/record/export/index.vue'),
  'crms-request-list': () => import('@/views/crms/request/list/index.vue'),
  // 20261103-chenweihua（BP-03）：申请单详情独立页（原型是整页版式，不是弹窗）
  'crms-request-detail': () => import('@/views/crms/request/detail/index.vue'),
  'crms-stat-process': () => import('@/views/crms/stat/process/index.vue'),
  'crms-stat-performance': () => import('@/views/crms/stat/performance/index.vue'),
  'crms-stat-rank': () => import('@/views/crms/stat/rank/index.vue'),
  'crms-stat-customer': () => import('@/views/crms/stat/customer/index.vue'),
  'crms-stat-summary': () => import('@/views/crms/stat/summary/index.vue'),
  // 20261029-chenweihua：原型《新增客户》《新增商机》两页其实是同一张「目标达成统计」页的两个页签
  'crms-stat-target-achievement': () => import('@/views/crms/stat/target-achievement/index.vue'),

  // 20261109-chenweihua：流程业务表格独立页（应用配置 → 预览业务表格，新窗口打开）
  // 路由见 router/routes/builtin.ts 的 workflow-business-table，layout.blank 无导航外壳。
  // 必须在此登记：transform.ts 的 getViewName() 找不到 view 会抛错 → 整条路由被丢弃 → 404。
  'workflow_business-table': () => import('@/views/_business/workflow/workflow/business-table/index.vue'),

  // 20261112-chenweihua：帮文库分类页 / 文档页
  //   路由：/help-docs/category/:id、/help-docs/doc/:id，手写登记在 customRoutes
  //   （src/router/routes/index.ts 的 help-docs_category / help-docs_doc）。
  //   为什么要手工登记：这两个页面是 views/help-docs/ 目录下的扁平文件
  //   （category.vue / doc.vue），同目录已有 index.vue，elegant-router 按「目录 + index.vue」
  //   只产出一条 help-docs，扁平兄弟文件不在生成范围内，所以 imports.ts 里从来没有
  //   help-docs_category / help-docs_doc 这两个键；transform 阶段 safeGetViewName 的三次尝试
  //   （原样 → _ 转 - → - 转 _）全部落空 → 抛 View component not found → safeTransformRoute
  //   catch 后 return [] ⇒ 整条路由不进路由表 ⇒ 从文库首页点分类/文档一律 404，
  //   控制台只留一行 "Error transforming route ..."。
  //   与 app-classify-business-type、filemanager_share_anon 同一类问题，按同一范式处理。
  'help-docs_category': () => import('@/views/help-docs/category.vue'),
  'help-docs_doc': () => import('@/views/help-docs/doc.vue'),
  // 20261115-chenweihua：帮文库【我的记录】页（阅读记录/收藏记录），不登记这里路由会 404
  'help-docs_records': () => import('@/views/help-docs/records.vue'),
  // 20261113-chenweihua：Teable 多维表格生产级四页（workspace 数据库列表 / base 表列表 /
  // table 记录网格 / share 分享嵌入）。view. 前缀经此解析，路由见 routes/index.ts customRoutes。
  teable_workspace: () => import('@/views/_business/teable/teable/index.vue'),
  teable_base: () => import('@/views/_business/teable/teable/base.vue'),
  teable_table: () => import('@/views/_business/teable/teable/table.vue'),
  teable_share: () => import('@/views/_business/teable/teable/share.vue'),

  // 20261114：合作伙伴管理（/partner）静态数据版
  // 数据来自 src/views/partner/mock/，接后端时替换为 service/api。
  'partner-dashboard': () => import('@/views/partner/dashboard/index.vue'),
  'partner-mdm-list': () => import('@/views/partner/mdm/list/index.vue'),
  'partner-mdm-detail': () => import('@/views/partner/mdm/detail/index.vue'),
  'partner-supplier-list': () => import('@/views/partner/supplier/list/index.vue'),
  'partner-supplier-admission': () => import('@/views/partner/supplier/admission/index.vue'),
  'partner-dealer-list': () => import('@/views/partner/dealer/list/index.vue'),
  'partner-dealer-authorization': () => import('@/views/partner/dealer/authorization/index.vue'),
  'partner-eco-list': () => import('@/views/partner/eco/list/index.vue'),

  // 20261115-chenweihua：指标在线动态监测（/indicator）
  // 视图为扁平文件，elegant-router 不产出同名生成版，故只在此登记。
  // 20261119-chenweihua：外壳 indicator-shell 挂 /indicator 父路由常驻（与 partnerShell 同一手法），
  // 左导航 + 通用顶栏 + 内容区 RouterView，子页只换内容区。
  indicatorShell: () => import('@/views/indicator/indicator-shell.vue'),
  'indicator-home': () => import('@/views/indicator/home.vue'),
  'indicator-monitor': () => import('@/views/indicator/monitor.vue'),
  'indicator-detail': () => import('@/views/indicator/detail.vue'),
  'indicator-dict': () => import('@/views/indicator/dict.vue'),
  'indicator-alert': () => import('@/views/indicator/alert.vue'),
  'indicator-quality': () => import('@/views/indicator/quality.vue'),
  'indicator-ticket': () => import('@/views/indicator/ticket.vue'),
  'indicator-assess': () => import('@/views/indicator/assess.vue'),
  'indicator-scene': () => import('@/views/indicator/scene.vue'),
  'indicator-ops': () => import('@/views/indicator/ops.vue'),
  'indicator-lineage': () => import('@/views/indicator/lineage.vue'),
  'indicator-subscribe': () => import('@/views/indicator/subscribe.vue'),

  // 20261115-chenweihua：人事 P0 演示视图登记（与 routes/index.ts 的 /hr 块对应）
  hr_workspace: () => import('@/views/hr/workspace.vue'),
  hr_core_org: () => import('@/views/hr/core/org.vue'),
  hr_core_job_level: () => import('@/views/hr/core/job-level.vue'),
  hr_core_roster: () => import('@/views/hr/core/roster.vue'),
  hr_core_profile: () => import('@/views/hr/core/profile.vue'),
  hr_core_onboarding: () => import('@/views/hr/core/onboarding.vue'),
  hr_core_regularization: () => import('@/views/hr/core/regularization.vue'),
  hr_core_transfer: () => import('@/views/hr/core/transfer.vue'),
  hr_core_offboarding: () => import('@/views/hr/core/offboarding.vue'),
  hr_core_contract: () => import('@/views/hr/core/contract.vue'),
  hr_core_reward_punishment: () => import('@/views/hr/core/reward-punishment.vue'),
  hr_core_certificate: () => import('@/views/hr/core/certificate.vue'),
  hr_core_talent: () => import('@/views/hr/core/talent.vue'),
  hr_core_blacklist: () => import('@/views/hr/core/blacklist.vue'),
  hr_core_change_log: () => import('@/views/hr/core/change-log.vue'),
  hr_core_reminder: () => import('@/views/hr/core/reminder.vue'),

  // 20261116-chenweihua：人事 P1 考勤假期视图登记（Task 3，与 routes/index.ts 的 hr_att_* 对应）
  hr_att_shift: () => import('@/views/hr/attendance/shift.vue'),
  hr_att_group: () => import('@/views/hr/attendance/group.vue'),
  hr_att_schedule: () => import('@/views/hr/attendance/schedule.vue'),
  hr_att_punch: () => import('@/views/hr/attendance/punch.vue'),
  hr_att_leave_type: () => import('@/views/hr/attendance/leave-type.vue'),
  hr_att_leave_balance: () => import('@/views/hr/attendance/leave-balance.vue'),
  hr_att_request: () => import('@/views/hr/attendance/request.vue'),
  hr_att_daily: () => import('@/views/hr/attendance/daily.vue'),
  hr_att_monthly: () => import('@/views/hr/attendance/monthly.vue'),
  hr_att_exception: () => import('@/views/hr/attendance/exception.vue'),

  // 20261116-chenweihua：人事 P2 薪酬福利视图登记（Task 3，与 routes/index.ts 的 hr_pay_* 对应）
  hr_pay_salary_structure: () => import('@/views/hr/payroll/salary-structure.vue'),
  hr_pay_salary_profile: () => import('@/views/hr/payroll/salary-profile.vue'),
  hr_pay_social_scheme: () => import('@/views/hr/payroll/social-scheme.vue'),
  hr_pay_social_enrollment: () => import('@/views/hr/payroll/social-enrollment.vue'),
  hr_pay_tax_deduction: () => import('@/views/hr/payroll/tax-deduction.vue'),
  hr_pay_payroll_run: () => import('@/views/hr/payroll/payroll-run.vue'),
  hr_pay_payslip: () => import('@/views/hr/payroll/payslip.vue'),
  hr_pay_bank_export: () => import('@/views/hr/payroll/bank-export.vue'),

  // 20261116-chenweihua：人事 P3 招聘视图登记（Task 3，与 routes/index.ts 的 hr_rec_* 对应）
  hr_rec_demand: () => import('@/views/hr/recruit/demand.vue'),
  hr_rec_posting: () => import('@/views/hr/recruit/posting.vue'),
  hr_rec_candidate: () => import('@/views/hr/recruit/candidate.vue'),
  hr_rec_interview: () => import('@/views/hr/recruit/interview.vue'),
  hr_rec_offer: () => import('@/views/hr/recruit/offer.vue'),

  // 20261116-chenweihua：人事 P3 绩效视图登记（Task 3，与 routes/index.ts 的 hr_perf_* 对应）
  hr_perf_indicator: () => import('@/views/hr/performance/indicator.vue'),
  hr_perf_plan: () => import('@/views/hr/performance/plan.vue'),
  hr_perf_task: () => import('@/views/hr/performance/task.vue'),
  hr_perf_calibration: () => import('@/views/hr/performance/calibration.vue'),

  // 20261116-chenweihua：人事 P3 培训视图登记（Task 3，与 routes/index.ts 的 hr_trn_* 对应）
  hr_trn_course: () => import('@/views/hr/training/course.vue'),
  hr_trn_plan: () => import('@/views/hr/training/plan.vue'),
  hr_trn_enrollment: () => import('@/views/hr/training/enrollment.vue'),
  hr_trn_record: () => import('@/views/hr/training/record.vue'),

  // 20261117-chenweihua：人事 P4 自助门户视图登记（Task 2，与 routes/index.ts 的 hr_por_* 对应）
  hr_por_my_profile: () => import('@/views/hr/portal/my-profile.vue'),
  hr_por_my_payslip: () => import('@/views/hr/portal/my-payslip.vue'),
  hr_por_my_leave: () => import('@/views/hr/portal/my-leave.vue'),
  hr_por_my_request: () => import('@/views/hr/portal/my-request.vue'),
  hr_por_my_cert: () => import('@/views/hr/portal/my-cert.vue'),
  hr_por_my_training: () => import('@/views/hr/portal/my-training.vue'),
  hr_por_my_performance: () => import('@/views/hr/portal/my-performance.vue'),

  // 20261117-chenweihua：人事 P4 分析域视图登记（Task 2，与 routes/index.ts 的 hr_analysis_* 对应）
  hr_analysis_dashboard: () => import('@/views/hr/analysis/dashboard.vue'),
  hr_analysis_report: () => import('@/views/hr/analysis/report.vue'),

  // 20261127-chenweihua：通用项目管理 PM（与 routes/index.ts 的 pm 家族对应）
  // 20261127-chenweihua：/pm 独立子系统常驻外壳（侧栏 + 顶栏 + 内容区），手法同 partnerShell / crmShell；
  // 父路由以 view.pmShell 引用，子页全部 hideInMenu（主菜单只留一个入口）。
  pmShell: () => import('@/views/pm/pm-shell.vue'),
  pm_index: () => import('@/views/pm/index/index.vue'),
  pm_programs: () => import('@/views/pm/programs/index.vue'),
  pm_projects: () => import('@/views/pm/projects/index.vue'),
  pm_project_detail: () => import('@/views/pm/projects/detail/index.vue'),
  pm_my: () => import('@/views/pm/my/index.vue'),
  pm_reports: () => import('@/views/pm/reports/index.vue'),
  pm_resources: () => import('@/views/pm/resources/index.vue'),
  pm_types: () => import('@/views/pm/types/index.vue'),
  pm_recycle: () => import('@/views/pm/recycle/index.vue'),
  pm_notifications: () => import('@/views/pm/notifications/index.vue'),

  // 20261221-chenweihua：AI 智能体平台 14 个页面（views/_business/ai/*）。
  //   · 两套键同时登记：后端 sys_menu(component=_business/ai/<page>/index) 规范化后是
  //     -business_ai_<page>；customRoutes 静态路由引用 ai_<page>。
  //   · 缺任何一条都会触发 getViewName() 抛错 → 整条路由被静默丢弃 → 404。
  '-business_ai_dashboard': () => import('@/views/_business/ai/dashboard/index.vue'),
  // 20261222-chenweihua：AI 独立外壳（左侧 AI 导航 + 右侧子页出口），父路由 /ai 使用。
  aiShell: () => import('@/views/_business/ai/shell/AiShell.vue'),
  '-business_ai_model': () => import('@/views/_business/ai/model/index.vue'),
  // 20261225：模型配置页（左下角入口，双注册）。
  '-business_ai_model-config': () => import('@/views/_business/ai/model-config/index.vue'),
  'ai_model-config': () => import('@/views/_business/ai/model-config/index.vue'),
  '-business_ai_agent': () => import('@/views/_business/ai/agent/index.vue'),
  '-business_ai_capability': () => import('@/views/_business/ai/capability/index.vue'),
  '-business_ai_approval': () => import('@/views/_business/ai/approval/index.vue'),
  '-business_ai_run': () => import('@/views/_business/ai/run/index.vue'),
  '-business_ai_knowledge': () => import('@/views/_business/ai/knowledge/index.vue'),
  '-business_ai_prompt': () => import('@/views/_business/ai/prompt/index.vue'),
  '-business_ai_workflow': () => import('@/views/_business/ai/workflow/index.vue'),
  '-business_ai_automation': () => import('@/views/_business/ai/automation/index.vue'),
  '-business_ai_skill': () => import('@/views/_business/ai/skill/index.vue'),
  '-business_ai_eval': () => import('@/views/_business/ai/eval/index.vue'),
  '-business_ai_personal': () => import('@/views/_business/ai/personal/index.vue'),
  '-business_ai_assistant': () => import('@/views/_business/ai/assistant/index.vue'),
  ai_dashboard: () => import('@/views/_business/ai/dashboard/index.vue'),
  // 20261225-chenweihua：AI 治理中心两页（customRoutes 静态路由键；无 sys_menu 节点，不登记 -business_ 键）。
  ai_system_registry: () => import('@/views/_business/ai/center/SystemRegistryPage.vue'),
  ai_fde_delivery: () => import('@/views/_business/ai/center/FdeDeliveryPage.vue'),
  ai_model: () => import('@/views/_business/ai/model/index.vue'),
  ai_agent: () => import('@/views/_business/ai/agent/index.vue'),
  ai_capability: () => import('@/views/_business/ai/capability/index.vue'),
  ai_approval: () => import('@/views/_business/ai/approval/index.vue'),
  ai_run: () => import('@/views/_business/ai/run/index.vue'),
  ai_knowledge: () => import('@/views/_business/ai/knowledge/index.vue'),
  ai_prompt: () => import('@/views/_business/ai/prompt/index.vue'),
  ai_workflow: () => import('@/views/_business/ai/workflow/index.vue'),
  ai_automation: () => import('@/views/_business/ai/automation/index.vue'),
  ai_skill: () => import('@/views/_business/ai/skill/index.vue'),
  ai_eval: () => import('@/views/_business/ai/eval/index.vue'),
  ai_personal: () => import('@/views/_business/ai/personal/index.vue'),
  ai_assistant: () => import('@/views/_business/ai/assistant/index.vue'),
  // 20261225：AI 原生管理/运营 3 页（知识 RAG 运营 / UI Schema 管理 / 策略内核治理）。
  // 同样双注册：后端 sys_menu 规范化键（-business_ai_<page>）与 customRoutes 静态路由键（ai_<page>）。
  '-business_ai_knowledge-ops': () => import('@/views/_business/ai/knowledge-ops/index.vue'),
  '-business_ai_ui-schema-admin': () => import('@/views/_business/ai/ui-schema-admin/index.vue'),
  '-business_ai_policy-admin': () => import('@/views/_business/ai/policy-admin/index.vue'),
  '-business_ai_team-space': () => import('@/views/_business/ai/team-space/index.vue'),
  'ai_knowledge-ops': () => import('@/views/_business/ai/knowledge-ops/index.vue'),
  'ai_ui-schema-admin': () => import('@/views/_business/ai/ui-schema-admin/index.vue'),
  'ai_policy-admin': () => import('@/views/_business/ai/policy-admin/index.vue'),
  'ai_team-space': () => import('@/views/_business/ai/team-space/index.vue'),

  // 20261225-chenweihua：内控审计独立子系统（/audit，W0/W1：风险分类 / 风险库与评估 / 热力图 / 控制库 / RCM / 留痕）。
  // 父路由 /audit 以 view.auditShell 引用（routes/index.ts 的 customRoutes 末段），子页全部 hideInMenu；
  // 缺任何一条 transform.ts 的 getViewName() 会抛错 → 整条路由被丢弃 → 404。
  auditShell: () => import('@/views/audit/audit-shell.vue'),
  // 20261227：审计子系统 404 页（未知 /audit/** 路由在审计壳层内渲染，不再落到全站 404）。
  'audit-not-found': () => import('@/views/audit/not-found.vue'),
  // 20261227-W5：AI 原生工作台（/audit/workspace，三栏 + 块画布 + 命令面板）。
  'audit-workspace': () => import('@/views/audit/workspace/AiNativeWorkspace.vue'),
  // 20261228-AUDIT-100：/audit 全部旧业务路由统一渲染 AI 原生路由页（不再渲染传统旧页/不保留双轨）。
  'audit-ai-page': () => import('@/views/audit/ai-native/AiNativeRoutePage.vue'),
  // 20261228-AUDIT-FALLBACK：显式传统视图（兜底）目录/缺页说明页（/audit/traditional 与无旧页路径）。
  'audit-traditional-index': () => import('@/views/audit/traditional/TraditionalDirectory.vue'),
  // 20261228-chenweihua：流程 AI 原生工作台（路由见 routes/index.ts 的 workflow-ai-workspace）
  'workflow-ai-workspace': () => import('@/views/_business/workflow/ai-native/workspace/WorkflowAiWorkspace.vue'),
  // 20261228-chenweihua：文件管理 AI 原生工作台（默认入口 /filemanager/filemanager）
  'filemanager-ai-workspace': () =>
    import('@/views/_business/filemanager/ai-native/workspace/FilemanagerAiWorkspace.vue'),
  // 20261227：信息架构 v2 Hub 页签容器（旧页仍可由重定向或页签按需加载，不删旧页面）
  'audit-dashboard-hub': () => import('@/views/audit/dashboard-hub.vue'),
  'audit-policy-hub': () => import('@/views/audit/policy-hub.vue'),
  'audit-authority-hub': () => import('@/views/audit/authority-hub.vue'),
  'audit-rcm-hub': () => import('@/views/audit/rcm-hub.vue'),
  'audit-profile-hub': () => import('@/views/audit/profile-hub.vue'),
  'audit-partner-hub': () => import('@/views/audit/partner-hub.vue'),
  'audit-report-center': () => import('@/views/audit/report-center.vue'),
  'audit-dashboard': () => import('@/views/audit/dashboard.vue'),
  'audit-risk-category': () => import('@/views/audit/risk-category.vue'),
  'audit-risk-list': () => import('@/views/audit/risk-list.vue'),
  'audit-risk-heatmap': () => import('@/views/audit/risk-heatmap.vue'),
  'audit-control-list': () => import('@/views/audit/control-list.vue'),
  'audit-rcm-list': () => import('@/views/audit/rcm-list.vue'),
  'audit-rcm-detail': () => import('@/views/audit/rcm-detail.vue'),
  'audit-logs': () => import('@/views/audit/logs.vue'),
  // 20261225-chenweihua：GRC 风险内控一体化增量页（V3.1 W32–W36 + 指标×风险联动 + 穿透式监管）。
  'audit-grc-cockpit': () => import('@/views/audit/grc-cockpit.vue'),
  'audit-indicator-linkage': () => import('@/views/audit/indicator-linkage.vue'),
  'audit-penetration': () => import('@/views/audit/penetration.vue'),
  'audit-profile-enterprise': () => import('@/views/audit/profile-enterprise.vue'),
  'audit-profile-intel': () => import('@/views/audit/profile-intel.vue'),
  'audit-debt-penetration': () => import('@/views/audit/debt-penetration.vue'),
  'audit-docai-center': () => import('@/views/audit/docai-center.vue'),
  'audit-partner-credit': () => import('@/views/audit/partner-credit.vue'),
  'audit-inventory-quant': () => import('@/views/audit/inventory-quant.vue'),
  'audit-strategy-eva': () => import('@/views/audit/strategy-eva.vue'),
  'audit-platform-center': () => import('@/views/audit/platform-center.vue'),
  // 20261226：FE-AUDIT-101..114 未建页面落地（12 个独立路由 + 2 个 platform/center 新 Tab）。
  'audit-erm-response': () => import('@/views/audit/erm/response.vue'),
  'audit-quant-contract': () => import('@/views/audit/quant/contract.vue'),
  'audit-profile2-watch': () => import('@/views/audit/profile2/watch.vue'),
  'audit-partner2-profile': () => import('@/views/audit/partner2/profile.vue'),
  'audit-strategy-map': () => import('@/views/audit/strategy/map.vue'),
  'audit-strategy-forecast': () => import('@/views/audit/strategy/forecast.vue'),
  'audit-platform-mining-ext': () => import('@/views/audit/platform/mining-ext.vue'),
  'audit-mobile-preview': () => import('@/views/audit/mobile-preview.vue'),
  // 20261225-chenweihua：W26 标准库三页（业务领域树 / 手册条目库 / 四级风险地图）。
  'audit-std-biz-domain': () => import('@/views/audit/std/biz-domain.vue'),
  'audit-std-handbook': () => import('@/views/audit/std/handbook.vue'),
  'audit-std-risk-map': () => import('@/views/audit/std/risk-map.vue'),
  // 20261225-chenweihua：W1 后半——内控看板 / 流程库 / 制度库 / SoD 规则 / 冲突清单 / 授权矩阵。
  'audit-control-dashboard': () => import('@/views/audit/control/dashboard.vue'),
  'audit-control-process': () => import('@/views/audit/control/process.vue'),
  'audit-control-policy': () => import('@/views/audit/control/policy.vue'),
  'audit-sod-rule': () => import('@/views/audit/sod/rule.vue'),
  'audit-sod-conflict': () => import('@/views/audit/sod/conflict.vue'),
  'audit-sod-authority': () => import('@/views/audit/sod/authority.vue'),
  // 20261225-chenweihua：W1 后半——CSA 方案 / 填报任务 / 汇总看板 / 控制测试计划 / 执行。
  'audit-csa-scheme': () => import('@/views/audit/csa/scheme.vue'),
  'audit-csa-task': () => import('@/views/audit/csa/task.vue'),
  'audit-csa-summary': () => import('@/views/audit/csa/summary.vue'),
  'audit-test-plan': () => import('@/views/audit/test/plan.vue'),
  'audit-test-execute': () => import('@/views/audit/test/execute.vue'),
  // 20261225-chenweihua：W1 后半——缺陷台账 / 缺陷详情 / 评价报告 / 外部授权 / 外审发现。
  'audit-deficiency-list': () => import('@/views/audit/deficiency/list.vue'),
  'audit-deficiency-detail': () => import('@/views/audit/deficiency/detail.vue'),
  'audit-evaluation-report': () => import('@/views/audit/evaluation/report.vue'),
  'audit-external-access': () => import('@/views/audit/external/access.vue'),
  'audit-external-finding': () => import('@/views/audit/external/finding.vue'),
  // 20261225-chenweihua：子页面建设 P0（RCM 矩阵 / W28 预警 / W29+ERM / W15 合规 / W2–W5 审计作业）。
  'audit-board-pack': () => import('@/views/audit/board/pack.vue'),
  'audit-board-meeting': () => import('@/views/audit/board/meeting.vue'),
  'audit-board-pre-review': () => import('@/views/audit/board/pre-review.vue'),
  'audit-board-resolution': () => import('@/views/audit/board/resolution.vue'),
  'audit-board-opinion': () => import('@/views/audit/board/opinion.vue'),
  'audit-board-duty': () => import('@/views/audit/board/duty.vue'),
  'audit-board-inquiry': () => import('@/views/audit/board/inquiry.vue'),
  'audit-board-evaluation': () => import('@/views/audit/board/evaluation.vue'),
  'audit-regtech-news': () => import('@/views/audit/regtech/news.vue'),
  'audit-regtech-report': () => import('@/views/audit/regtech/report.vue'),
  'audit-regtech-inquiry': () => import('@/views/audit/regtech/inquiry.vue'),
  'audit-regtech-penalty': () => import('@/views/audit/regtech/penalty.vue'),
  'audit-regtech-simulation': () => import('@/views/audit/regtech/simulation.vue'),
  'audit-regtech-cert': () => import('@/views/audit/regtech/cert.vue'),
  'audit-copilot-governance': () => import('@/views/audit/copilot/governance.vue'),
  'audit-grc-org': () => import('@/views/audit/grc/org.vue'),
  'audit-grc-plan': () => import('@/views/audit/grc/plan.vue'),
  'audit-grc-decision': () => import('@/views/audit/grc/decision.vue'),
  'audit-grc-authority': () => import('@/views/audit/grc/authority.vue'),
  'audit-grc-policy': () => import('@/views/audit/grc/policy.vue'),
  'audit-grc-kpi': () => import('@/views/audit/grc/kpi.vue'),
  'audit-grc-eval-report': () => import('@/views/audit/grc/eval-report.vue'),
  'audit-grc-workbench': () => import('@/views/audit/grc/workbench.vue'),
  'audit-grc-training': () => import('@/views/audit/grc/training.vue'),
  'audit-grc-risk-report': () => import('@/views/audit/grc/risk-report.vue'),
  'audit-grc-culture': () => import('@/views/audit/grc/culture.vue'),
  'audit-grc-inspect': () => import('@/views/audit/grc/inspect.vue'),
  'audit-grc-arch': () => import('@/views/audit/grc/arch.vue'),
  'audit-grc-lang': () => import('@/views/audit/grc/lang.vue'),
  'audit-grc-control-merge': () => import('@/views/audit/grc/control-merge.vue'),
  'audit-grc-synergy': () => import('@/views/audit/grc/synergy.vue'),
  'audit-grc-maturity': () => import('@/views/audit/grc/maturity.vue'),
  'audit-grc-mgmt-review': () => import('@/views/audit/grc/mgmt-review.vue'),
  'audit-grc-report': () => import('@/views/audit/grc/report.vue'),
  'audit-grc-env': () => import('@/views/audit/grc/env.vue'),
  'audit-grc-capability': () => import('@/views/audit/grc/capability.vue'),
  'audit-grc-pilot': () => import('@/views/audit/grc/pilot.vue'),
  'audit-grc-improve': () => import('@/views/audit/grc/improve.vue'),
  'audit-grc-overseas': () => import('@/views/audit/grc/overseas.vue'),
  'audit-grc-culture-activity': () => import('@/views/audit/grc/culture-activity.vue'),
  'audit-ics-workbench': () => import('@/views/audit/ics/workbench.vue'),
  'audit-ics-defect': () => import('@/views/audit/ics/defect.vue'),
  'audit-ics-evaluate': () => import('@/views/audit/ics/evaluate.vue'),
  'audit-ics-monitor': () => import('@/views/audit/ics/monitor.vue'),
  'audit-sod-catalog': () => import('@/views/audit/sod/catalog.vue'),
  'audit-sod-assess': () => import('@/views/audit/sod/assess.vue'),
  'audit-mre-center': () => import('@/views/audit/mre/center.vue'),
  'audit-mre-track': () => import('@/views/audit/mre/track.vue'),
  'audit-mre-standard': () => import('@/views/audit/mre/standard.vue'),
  'audit-cm2-cockpit': () => import('@/views/audit/cm2/cockpit.vue'),
  'audit-cm2-risk': () => import('@/views/audit/cm2/risk.vue'),
  'audit-cm2-review': () => import('@/views/audit/cm2/review.vue'),
  'audit-cm2-handbook': () => import('@/views/audit/cm2/handbook.vue'),
  'audit-cm2-operation': () => import('@/views/audit/cm2/operation.vue'),
  'audit-framework-checkup': () => import('@/views/audit/framework/checkup.vue'),
  // 20261225-chenweihua：子页面建设 P0（RCM 矩阵 / W28 预警 / W29+ERM / W15 合规 / W2–W5 审计作业）。
  'audit-processmining-view': () => import('@/views/audit/processmining/view.vue'),
  'audit-processmining-ccm': () => import('@/views/audit/processmining/ccm.vue'),
  'audit-automation-rpa': () => import('@/views/audit/automation/rpa.vue'),
  'audit-automation-agenttest': () => import('@/views/audit/automation/agenttest.vue'),
  'audit-automation-idp': () => import('@/views/audit/automation/idp.vue'),
  'audit-automation-gov': () => import('@/views/audit/automation/gov.vue'),
  'audit-governance-data': () => import('@/views/audit/governance/data.vue'),
  'audit-governance-privacy': () => import('@/views/audit/governance/privacy.vue'),
  'audit-governance-ai': () => import('@/views/audit/governance/ai.vue'),
  'audit-governance-ai-audit': () => import('@/views/audit/governance/ai-audit.vue'),
  'audit-governance-ai-redteam': () => import('@/views/audit/governance/ai-redteam.vue'),
  'audit-governance-it': () => import('@/views/audit/governance/it.vue'),
  'audit-governance-esg': () => import('@/views/audit/governance/esg.vue'),
  'audit-governance-related': () => import('@/views/audit/governance/related.vue'),
  'audit-governance-overseas': () => import('@/views/audit/governance/overseas.vue'),
  'audit-governance-emerging': () => import('@/views/audit/governance/emerging.vue'),
  'audit-strategy-audit': () => import('@/views/audit/strategy/audit.vue'),
  'audit-strategy-performance': () => import('@/views/audit/strategy/performance.vue'),
  'audit-strategy-management': () => import('@/views/audit/strategy/management.vue'),
  'audit-strategy-value': () => import('@/views/audit/strategy/value.vue'),
  'audit-strategy-investment': () => import('@/views/audit/strategy/investment.vue'),
  'audit-strategy-econ-resp': () => import('@/views/audit/strategy/econ-resp.vue'),
  'audit-strategy-research': () => import('@/views/audit/strategy/research.vue'),
  'audit-strategy-diagnosis': () => import('@/views/audit/strategy/diagnosis.vue'),
  'audit-penetration-org': () => import('@/views/audit/penetration/org.vue'),
  'audit-penetration-metric': () => import('@/views/audit/penetration/metric.vue'),
  'audit-penetration-model': () => import('@/views/audit/penetration/model.vue'),
  'audit-penetration-loop': () => import('@/views/audit/penetration/loop.vue'),
  'audit-penetration-synergy': () => import('@/views/audit/penetration/synergy.vue'),
  'audit-penetration-transfer': () => import('@/views/audit/penetration/transfer.vue'),
  'audit-penetration-hierarchy': () => import('@/views/audit/penetration/hierarchy.vue'),
  'audit-quality-charter': () => import('@/views/audit/quality/charter.vue'),
  'audit-quality-qaip': () => import('@/views/audit/quality/qaip.vue'),
  'audit-quality-cqm': () => import('@/views/audit/quality/cqm.vue'),
  'audit-quality-iaq': () => import('@/views/audit/quality/iaq.vue'),
  'audit-quality-backcheck': () => import('@/views/audit/quality/backcheck.vue'),
  'audit-quality-post-review': () => import('@/views/audit/quality/post-review.vue'),
  'audit-quality-kpi': () => import('@/views/audit/quality/kpi.vue'),
  'audit-quality-eqa': () => import('@/views/audit/quality/eqa.vue'),
  'audit-quality-methodology': () => import('@/views/audit/quality/methodology.vue'),
  'audit-talent-staff': () => import('@/views/audit/talent/staff.vue'),
  'audit-talent-competency': () => import('@/views/audit/talent/competency.vue'),
  'audit-talent-training': () => import('@/views/audit/talent/training.vue'),
  'audit-talent-expert': () => import('@/views/audit/talent/expert.vue'),
  'audit-knowledge-graph': () => import('@/views/audit/knowledge/graph.vue'),
  'audit-knowledge-case': () => import('@/views/audit/knowledge/case.vue'),
  'audit-knowledge-law': () => import('@/views/audit/knowledge/law.vue'),
  'audit-knowledge-contrib': () => import('@/views/audit/knowledge/contrib.vue'),
  // 20261225-chenweihua：子页面建设 P0（RCM 矩阵 / W28 预警 / W29+ERM / W15 合规 / W2–W5 审计作业）。
  'audit-fraud-risk': () => import('@/views/audit/fraud/risk.vue'),
  'audit-fraud-case': () => import('@/views/audit/fraud/case.vue'),
  'audit-portal-report': () => import('@/views/audit/portal/report.vue'),
  'audit-portal-report-query': () => import('@/views/audit/portal/report/query.vue'),
  'audit-fraud-ticket': () => import('@/views/audit/fraud/ticket.vue'),
  'audit-fraud-ticket-id': () => import('@/views/audit/fraud/ticket-detail.vue'),
  'audit-fraud-investigation': () => import('@/views/audit/fraud/investigation.vue'),
  'audit-fraud-conflict': () => import('@/views/audit/fraud/conflict.vue'),
  'audit-fraud-gift': () => import('@/views/audit/fraud/gift.vue'),
  'audit-fraud-integrity': () => import('@/views/audit/fraud/integrity.vue'),
  'audit-fraud-graph': () => import('@/views/audit/fraud/graph.vue'),
  'audit-resource-staff': () => import('@/views/audit/resource/staff.vue'),
  'audit-resource-plan': () => import('@/views/audit/resource/plan.vue'),
  'audit-timesheet-my': () => import('@/views/audit/timesheet/my.vue'),
  'audit-timesheet-approve': () => import('@/views/audit/timesheet/approve.vue'),
  'audit-resource-org': () => import('@/views/audit/resource/org.vue'),
  'audit-resource-performance': () => import('@/views/audit/resource/performance.vue'),
  'audit-knowledge-list': () => import('@/views/audit/knowledge/list.vue'),
  'audit-knowledge-rag': () => import('@/views/audit/knowledge/rag.vue'),
  'audit-knowledge-achievement': () => import('@/views/audit/knowledge/achievement.vue'),
  'audit-insight-dashboard': () => import('@/views/audit/insight/dashboard.vue'),
  'audit-insight-committee': () => import('@/views/audit/insight/committee.vue'),
  'audit-insight-statistics': () => import('@/views/audit/insight/statistics.vue'),
  'audit-insight-profile': () => import('@/views/audit/insight/profile.vue'),
  'audit-insight-briefing': () => import('@/views/audit/insight/briefing.vue'),
  'audit-insight-subscription': () => import('@/views/audit/insight/subscription.vue'),
  'audit-insight-bi': () => import('@/views/audit/insight/bi.vue'),
  'audit-quality-program': () => import('@/views/audit/quality/program.vue'),
  'audit-quality-score': () => import('@/views/audit/quality/score.vue'),
  'audit-archive-borrow': () => import('@/views/audit/archive/borrow.vue'),
  'audit-quality-log': () => import('@/views/audit/quality/log.vue'),
  'audit-quality-secrecy': () => import('@/views/audit/quality/secrecy.vue'),
  'audit-quality-compliance-check': () => import('@/views/audit/quality/compliance-check.vue'),
  'audit-config-scope': () => import('@/views/audit/config/scope.vue'),
  'audit-config-template': () => import('@/views/audit/config/template.vue'),
  'audit-config-calendar': () => import('@/views/audit/config/calendar.vue'),
  'audit-config-notify': () => import('@/views/audit/config/notify.vue'),
  'audit-config-integration': () => import('@/views/audit/config/integration.vue'),
  'audit-special-econ-resp': () => import('@/views/audit/special/econ-resp.vue'),
  'audit-special-eng': () => import('@/views/audit/special/eng.vue'),
  'audit-special-contract': () => import('@/views/audit/special/contract.vue'),
  'audit-special-expense': () => import('@/views/audit/special/expense.vue'),
  'audit-special-it': () => import('@/views/audit/special/it.vue'),
  'audit-special-inv': () => import('@/views/audit/special/inv.vue'),
  'audit-special-overseas': () => import('@/views/audit/special/overseas.vue'),
  'audit-special-inspection': () => import('@/views/audit/special/inspection.vue'),
  'audit-special-scene': () => import('@/views/audit/special/scene.vue'),
  // 20261227：专项审计 2.0 —— 专项审计中心 Hub + 23 类新增专项专题（11 大类 / 46 类专项）
  'audit-special-center': () => import('@/views/audit/special/center.vue'),
  'audit-special-policy': () => import('@/views/audit/special/policy.vue'),
  'audit-special-performance': () => import('@/views/audit/special/performance.vue'),
  'audit-special-followup': () => import('@/views/audit/special/followup.vue'),
  'audit-special-finance': () => import('@/views/audit/special/finance.vue'),
  'audit-special-budget': () => import('@/views/audit/special/budget.vue'),
  'audit-special-receivable': () => import('@/views/audit/special/receivable.vue'),
  'audit-special-tax': () => import('@/views/audit/special/tax.vue'),
  'audit-special-rd': () => import('@/views/audit/special/rd.vue'),
  'audit-special-funds': () => import('@/views/audit/special/funds.vue'),
  'audit-special-comp': () => import('@/views/audit/special/comp.vue'),
  'audit-special-bidding': () => import('@/views/audit/special/bidding.vue'),
  'audit-special-supply': () => import('@/views/audit/special/supply.vue'),
  'audit-special-treasury': () => import('@/views/audit/special/treasury.vue'),
  'audit-special-asset': () => import('@/views/audit/special/asset.vue'),
  'audit-special-trade': () => import('@/views/audit/special/trade.vue'),
  'audit-special-equity': () => import('@/views/audit/special/equity.vue'),
  'audit-special-loss': () => import('@/views/audit/special/loss.vue'),
  'audit-special-cyber': () => import('@/views/audit/special/cyber.vue'),
  'audit-special-digital': () => import('@/views/audit/special/digital.vue'),
  'audit-special-fraud': () => import('@/views/audit/special/fraud.vue'),
  'audit-special-compliance': () => import('@/views/audit/special/compliance.vue'),
  'audit-special-ehs': () => import('@/views/audit/special/ehs.vue'),
  'audit-special-natural': () => import('@/views/audit/special/natural.vue'),
  'audit-assurance-map': () => import('@/views/audit/assurance/map.vue'),
  'audit-assurance-plan': () => import('@/views/audit/assurance/plan.vue'),
  'audit-assurance-reliance': () => import('@/views/audit/assurance/reliance.vue'),
  'audit-assurance-external': () => import('@/views/audit/assurance/external.vue'),
  'audit-assurance-gap': () => import('@/views/audit/assurance/gap.vue'),
  'audit-assurance-one-issue': () => import('@/views/audit/assurance/one-issue.vue'),
  'audit-assurance-synergy': () => import('@/views/audit/assurance/synergy.vue'),
  'audit-assurance-inspection': () => import('@/views/audit/assurance/inspection.vue'),
  'audit-assurance-report': () => import('@/views/audit/assurance/report.vue'),
  // 20261225-chenweihua：子页面建设 P0（RCM 矩阵 / W28 预警 / W29+ERM / W15 合规 / W2–W5 审计作业）。
  'audit-analytics-source': () => import('@/views/audit/analytics/source.vue'),
  'audit-analytics-collect': () => import('@/views/audit/analytics/collect.vue'),
  'audit-analytics-governance': () => import('@/views/audit/analytics/governance.vue'),
  'audit-analytics-indicator': () => import('@/views/audit/analytics/indicator.vue'),
  'audit-analytics-model': () => import('@/views/audit/analytics/model.vue'),
  'audit-analytics-run': () => import('@/views/audit/analytics/run.vue'),
  'audit-analytics-doubt': () => import('@/views/audit/analytics/doubt.vue'),
  'audit-analytics-monitor': () => import('@/views/audit/analytics/monitor.vue'),
  'audit-analytics-alert': () => import('@/views/audit/analytics/alert.vue'),
  'audit-analytics-analysis': () => import('@/views/audit/analytics/analysis.vue'),
  'audit-analytics-security': () => import('@/views/audit/analytics/security.vue'),
  'audit-copilot-suggestions': () => import('@/views/audit/copilot/suggestions.vue'),
  'audit-copilot-trace': () => import('@/views/audit/copilot/trace.vue'),
  'audit-copilot-eval': () => import('@/views/audit/copilot/eval.vue'),
  'audit-std-coverage': () => import('@/views/audit/std/coverage.vue'),
  'audit-std-portal': () => import('@/views/audit/std/portal.vue'),
  'audit-std-handbook-version': () => import('@/views/audit/std/handbook-version.vue'),
  'audit-std-trace': () => import('@/views/audit/std/trace.vue'),
  'audit-rulebook-list': () => import('@/views/audit/rulebook/list.vue'),
  'audit-rulebook-detail-id': () => import('@/views/audit/rulebook/detail.vue'),
  'audit-rulebook-auth-matrix': () => import('@/views/audit/rulebook/auth-matrix.vue'),
  'audit-rulebook-checklist': () => import('@/views/audit/rulebook/checklist.vue'),
  'audit-rcm-matrix': () => import('@/views/audit/rcm/matrix.vue'),
  'audit-warn-indicator': () => import('@/views/audit/warn/indicator.vue'),
  'audit-warn-rule': () => import('@/views/audit/warn/rule.vue'),
  'audit-warn-event': () => import('@/views/audit/warn/event.vue'),
  'audit-warn-ticket': () => import('@/views/audit/warn/ticket.vue'),
  'audit-warn-report': () => import('@/views/audit/warn/report.vue'),
  'audit-warn-index': () => import('@/views/audit/warn/index.vue'),
  'audit-warn-benchmark': () => import('@/views/audit/warn/benchmark.vue'),
  'audit-warn-dq': () => import('@/views/audit/warn/dq.vue'),
  'audit-quant-limit': () => import('@/views/audit/quant/limit.vue'),
  'audit-quant-conduction': () => import('@/views/audit/quant/conduction.vue'),
  'audit-quant-scenario': () => import('@/views/audit/quant/scenario.vue'),
  'audit-quant-sim': () => import('@/views/audit/quant/sim.vue'),
  'audit-quant-health': () => import('@/views/audit/quant/health.vue'),
  'audit-quant-profile': () => import('@/views/audit/quant/profile.vue'),
  'audit-quant-mining': () => import('@/views/audit/quant/mining.vue'),
  'audit-quant-model-run': () => import('@/views/audit/quant/model-run.vue'),
  'audit-erm-appetite': () => import('@/views/audit/erm/appetite.vue'),
  'audit-erm-rcsa': () => import('@/views/audit/erm/rcsa.vue'),
  'audit-erm-kri': () => import('@/views/audit/erm/kri.vue'),
  'audit-erm-event': () => import('@/views/audit/erm/event.vue'),
  'audit-erm-portfolio': () => import('@/views/audit/erm/portfolio.vue'),
  'audit-erm-limit-monitor': () => import('@/views/audit/erm/limit-monitor.vue'),
  'audit-erm-report': () => import('@/views/audit/erm/report.vue'),
  'audit-compliance-gov': () => import('@/views/audit/compliance/gov.vue'),
  'audit-compliance-obligation': () => import('@/views/audit/compliance/obligation.vue'),
  'audit-compliance-risk': () => import('@/views/audit/compliance/risk.vue'),
  'audit-compliance-law-change': () => import('@/views/audit/compliance/law-change.vue'),
  'audit-compliance-review': () => import('@/views/audit/compliance/review.vue'),
  'audit-compliance-review-detail': () => import('@/views/audit/compliance/review-detail.vue'),
  'audit-compliance-check': () => import('@/views/audit/compliance/check.vue'),
  'audit-compliance-case': () => import('@/views/audit/compliance/case.vue'),
  'audit-compliance-penalty': () => import('@/views/audit/compliance/penalty.vue'),
  'audit-compliance-whistle': () => import('@/views/audit/compliance/whistle.vue'),
  'audit-compliance-manual': () => import('@/views/audit/compliance/manual.vue'),
  'audit-compliance-training': () => import('@/views/audit/compliance/training.vue'),
  'audit-compliance-assess': () => import('@/views/audit/compliance/assess.vue'),
  'audit-compliance-report': () => import('@/views/audit/compliance/report.vue'),
  'audit-universe-list': () => import('@/views/audit/universe/list.vue'),
  'audit-universe-assessment': () => import('@/views/audit/universe/assessment.vue'),
  'audit-universe-detail': () => import('@/views/audit/universe/detail.vue'),
  'audit-plan-list': () => import('@/views/audit/plan/list.vue'),
  'audit-plan-editor': () => import('@/views/audit/plan/editor.vue'),
  'audit-plan-adjust': () => import('@/views/audit/plan/adjust.vue'),
  'audit-plan-monitor': () => import('@/views/audit/plan/monitor.vue'),
  'audit-plan-rolling': () => import('@/views/audit/plan/rolling.vue'),
  'audit-project-list': () => import('@/views/audit/project/list.vue'),
  'audit-project-home': () => import('@/views/audit/project/home.vue'),
  'audit-project-team': () => import('@/views/audit/project/team.vue'),
  'audit-project-independence': () => import('@/views/audit/project/independence.vue'),
  'audit-project-pre-audit': () => import('@/views/audit/project/pre-audit.vue'),
  'audit-project-scheme': () => import('@/views/audit/project/scheme.vue'),
  'audit-project-programs': () => import('@/views/audit/project/programs.vue'),
  'audit-project-tasks': () => import('@/views/audit/project/tasks.vue'),
  'audit-project-milestones': () => import('@/views/audit/project/milestones.vue'),
  'audit-project-sampling': () => import('@/views/audit/project/sampling.vue'),
  'audit-pbc-list': () => import('@/views/audit/pbc/list.vue'),
  'audit-portal-pbc': () => import('@/views/audit/portal/pbc.vue'),
  'audit-finding-list': () => import('@/views/audit/finding/list.vue'),
  'audit-finding-detail': () => import('@/views/audit/finding/detail.vue'),
  'audit-report-list': () => import('@/views/audit/report/list.vue'),
  'audit-report-editor': () => import('@/views/audit/report/editor.vue'),
  'audit-review-detail': () => import('@/views/audit/review/detail.vue'),
  'audit-archive-list': () => import('@/views/audit/archive/list.vue'),
  'audit-workpaper-templates': () => import('@/views/audit/workpaper/templates.vue'),
  'audit-workpaper-library': () => import('@/views/audit/workpaper/library.vue'),
  'audit-workpaper-qa': () => import('@/views/audit/workpaper/qa.vue'),
  'audit-workpaper-borrow': () => import('@/views/audit/workpaper/borrow.vue'),
  'audit-workpaper-editor': () => import('@/views/audit/workpaper/editor.vue'),
  'audit-workpaper-index': () => import('@/views/audit/workpaper/index.vue'),
  'audit-evidence-list': () => import('@/views/audit/evidence/list.vue'),
  'audit-evidence-detail': () => import('@/views/audit/evidence/detail.vue'),
  'audit-interview-list': () => import('@/views/audit/interview/list.vue'),
  'audit-issue-list': () => import('@/views/audit/issue/list.vue'),
  'audit-issue-detail': () => import('@/views/audit/issue/detail.vue'),
  'audit-remediation-my': () => import('@/views/audit/remediation/my.vue'),
  'audit-remediation-dashboard': () => import('@/views/audit/remediation/dashboard.vue'),
  'audit-remediation-escalation': () => import('@/views/audit/remediation/escalation.vue'),
  'audit-remediation-detail': () => import('@/views/audit/remediation/detail.vue'),
  'audit-accountability-list': () => import('@/views/audit/accountability/list.vue'),
  'audit-clue-list': () => import('@/views/audit/clue/list.vue'),

  // AI 原生操作投影独立整屏页。路由见 routes/index.ts 的 ai_native_shell，
  // 对应 component: 'layout.blank$view.ai_native_shell'；不登记会被 transform.ts 静默丢弃 → 404。
  ai_native_shell: () => import('@/views/_business/ai-native-shell/AiNativeShellPage.vue'),

  // 20261228-chenweihua：预约服务独立子系统（/reservation）外壳 + 新增的资产档案页。
  // 父路由 /reservation 以 view.reservationShell 引用（routes/index.ts 的 customRoutes 末段），
  // 子页全部 hideInMenu；缺任何一条 transform.ts 的 getViewName() 会抛错 → 整条路由被丢弃 → 404。
  reservationShell: () => import('@/views/_business/reservation/reservation-shell.vue'),
  reservation_admin_asset: () => import('@/views/_business/reservation/admin/asset/index.vue'),

  // 20261229-chenweihua：费控模块独立子系统（路由见 routes/expense-control-routes.ts）。
  // 外壳自包含（侧栏/顶栏/主题注入/演示开关），子页全部 hideInMenu；缺任一 key 会被 transform.ts 丢路由 → 404。
  expenseControlShell: () => import('@/views/expense-control/shell/expense-shell.vue'),
  'expense-control-workspace': () => import('@/views/expense-control/ai-native/workspace/ExpenseAiWorkspace.vue'),
  'expense-control-dashboard': () => import('@/views/expense-control/legacy/dashboard.vue'),
  'expense-control-subject': () => import('@/views/expense-control/legacy/subject.vue'),
  'expense-control-period': () => import('@/views/expense-control/legacy/period.vue'),
  'expense-control-budget': () => import('@/views/expense-control/legacy/budget.vue'),
  'expense-control-adjust': () => import('@/views/expense-control/legacy/adjust.vue'),
  'expense-control-ledger': () => import('@/views/expense-control/legacy/ledger.vue'),
  'expense-control-usage': () => import('@/views/expense-control/legacy/usage.vue'),
  'expense-control-rule': () => import('@/views/expense-control/legacy/rule.vue'),
  'expense-control-report': () => import('@/views/expense-control/legacy/report.vue')
};
