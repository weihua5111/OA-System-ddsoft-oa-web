/**
 * 按钮权限目录（自动生成，请勿手改）。
 *
 * 由 `node scripts/scan-perms.mjs` 生成，数据源与 docs/generated/perms-catalog.json 一致。
 * 用途：角色授权弹框把「代码里有、sys_menu 里没有」的权限点渲染为灰色虚拟 F 节点。
 * 规范见 docs/20261015-按钮权限开发规范.md；改动请重跑扫描脚本，不要直接编辑本文件。
 * 生成时间：2026-10-31T05:45:52.879Z
 */

/** 页面代码里实际使用到的按钮权限点 */
export interface PagePermEntry {
  /** 页面路由名，用于与 sys_menu.route_name 对接 */
  routeName: string;
  /** 页面路由路径，仅用于人工核对 */
  path: string;
  /** 页面入口文件，仅用于人工核对 */
  file: string;
  /** 该页面按钮权限点，按 code 字典序 */
  perms: Array<{ code: string; name: string | null }>;
}

/** 路由名 -> 该页面代码里的按钮权限点。仅收录有按钮的路由。 */
export const PAGE_PERMS: PagePermEntry[] = [
  {
    routeName: 'app-classify',
    path: '/app-classify',
    file: 'src/views/_business/app-classify/index.vue',
    perms: [
      { code: 'system:appClassify:add', name: null },
      { code: 'system:appClassify:edit', name: null },
      { code: 'system:appClassify:list', name: null },
      { code: 'system:appClassify:remove', name: null }
    ]
  },
  {
    routeName: 'basic-settings-copy',
    path: '/basic-settings-copy',
    file: 'src/views/_common/basic-settings-copy/index.vue',
    perms: [
      { code: 'monitor:online:forceLogout', name: null },
      { code: 'monitor:operlog:export', name: null },
      { code: 'monitor:operlog:remove', name: null }
    ]
  },
  {
    routeName: 'cms_cms_article',
    path: '/cms/cms/article',
    file: 'src/views/_business/cms/cms/article/index.vue',
    perms: [
      { code: 'cms:article:add', name: null },
      { code: 'cms:article:edit', name: null },
      { code: 'cms:article:query', name: null },
      { code: 'cms:article:remove', name: null }
    ]
  },
  {
    routeName: 'cms_cms_beian',
    path: '/cms/cms/beian',
    file: 'src/views/_business/cms/cms/beian/index.vue',
    perms: [
      { code: 'cms:beian:add', name: null },
      { code: 'cms:beian:edit', name: null },
      { code: 'cms:beian:remove', name: null }
    ]
  },
  {
    routeName: 'cms_cms_carousel',
    path: '/cms/cms/carousel',
    file: 'src/views/_business/cms/cms/carousel/index.vue',
    perms: [
      { code: 'cms:carousel:add', name: null },
      { code: 'cms:carousel:edit', name: null },
      { code: 'cms:carousel:remove', name: null }
    ]
  },
  {
    routeName: 'cms_cms_category',
    path: '/cms/cms/category',
    file: 'src/views/_business/cms/cms/category/index.vue',
    perms: [
      { code: 'cms:category:add', name: null },
      { code: 'cms:category:edit', name: null },
      { code: 'cms:category:remove', name: null }
    ]
  },
  {
    routeName: 'cms_cms_domain',
    path: '/cms/cms/domain',
    file: 'src/views/_business/cms/cms/domain/index.vue',
    perms: [
      { code: 'cms:domain:add', name: null },
      { code: 'cms:domain:edit', name: null },
      { code: 'cms:domain:remove', name: null },
      { code: 'cms:domain:verify', name: null }
    ]
  },
  {
    routeName: 'cms_cms_friendship-link',
    path: '/cms/cms/friendship-link',
    file: 'src/views/_business/cms/cms/friendship-link/index.vue',
    perms: [
      { code: 'cms:friendshipLink:add', name: null },
      { code: 'cms:friendshipLink:audit', name: null },
      { code: 'cms:friendshipLink:edit', name: null },
      { code: 'cms:friendshipLink:remove', name: null }
    ]
  },
  {
    routeName: 'cms_cms_guestbook',
    path: '/cms/cms/guestbook',
    file: 'src/views/_business/cms/cms/guestbook/index.vue',
    perms: [
      { code: 'cms:guestbook:audit', name: null },
      { code: 'cms:guestbook:query', name: null },
      { code: 'cms:guestbook:reply', name: null }
    ]
  },
  {
    routeName: 'cms_cms_link',
    path: '/cms/cms/link',
    file: 'src/views/_business/cms/cms/link/index.vue',
    perms: [
      { code: 'cms:link:add', name: null },
      { code: 'cms:link:edit', name: null },
      { code: 'cms:link:remove', name: null }
    ]
  },
  {
    routeName: 'cms_cms_message',
    path: '/cms/cms/message',
    file: 'src/views/_business/cms/cms/message/index.vue',
    perms: [
      { code: 'cms:message:audit', name: null },
      { code: 'cms:message:remove', name: null },
      { code: 'cms:message:reply', name: null },
      { code: 'cms:message:view', name: null }
    ]
  },
  {
    routeName: 'cms_cms_partner',
    path: '/cms/cms/partner',
    file: 'src/views/_business/cms/cms/partner/index.vue',
    perms: [
      { code: 'cms:partner:add', name: null },
      { code: 'cms:partner:edit', name: null },
      { code: 'cms:partner:remove', name: null }
    ]
  },
  {
    routeName: 'cms_cms_seo',
    path: '/cms/cms/seo',
    file: 'src/views/_business/cms/cms/seo/index.vue',
    perms: [
      { code: 'cms:seo:add', name: null },
      { code: 'cms:seo:edit', name: null },
      { code: 'cms:seo:remove', name: null }
    ]
  },
  {
    routeName: 'cms_cms_site',
    path: '/cms/cms/site',
    file: 'src/views/_business/cms/cms/site/index.vue',
    perms: [
      { code: 'cms:site:add', name: null },
      { code: 'cms:site:edit', name: null },
      { code: 'cms:site:remove', name: null }
    ]
  },
  {
    routeName: 'crms_approval_list',
    path: '/crms/approval/list',
    file: 'src/views/crms/approval/list/index.vue',
    perms: [
      { code: 'crm:approval:add', name: '审批单新增' },
      { code: 'crm:approval:approve', name: '审批单审批' },
      { code: 'crm:approval:edit', name: '审批单修改' },
      { code: 'crm:approval:list', name: '审批单查询' },
      { code: 'crm:approval:query', name: '审批单详情' },
      { code: 'crm:approval:remove', name: '审批单删除' },
      { code: 'crm:approval:revoke', name: '审批单撤销' }
    ]
  },
  {
    routeName: 'crms_config_message',
    path: '/crms/config/message',
    file: 'src/views/crms/config/message/index.vue',
    perms: [
      { code: 'crm:message:list', name: null },
      { code: 'crm:message:remove', name: null },
      { code: 'system:notice:add', name: null },
      { code: 'system:notice:list', name: null },
      { code: 'system:notice:remove', name: null }
    ]
  },
  {
    routeName: 'crms_config_notice',
    path: '/crms/config/notice',
    file: 'src/views/crms/config/notice/index.vue',
    perms: [
      { code: 'crm:message:list', name: null },
      { code: 'crm:message:remove', name: null },
      { code: 'system:notice:add', name: null },
      { code: 'system:notice:list', name: null },
      { code: 'system:notice:remove', name: null }
    ]
  },
  {
    routeName: 'crms_contact_detail',
    path: '/crms/contact/detail',
    file: 'src/views/crms/contact/detail/index.vue',
    perms: [
      { code: 'crm:contact:add', name: '新增联系人' },
      { code: 'crm:contact:edit', name: '修改联系人' },
      { code: 'crm:contact:list', name: '联系人查询' },
      { code: 'crm:contact:query', name: '联系人详情' },
      { code: 'crm:contact:remove', name: '删除联系人' },
      { code: 'crm:followup:add', name: '新增跟进记录' },
      { code: 'crm:followup:edit', name: '修改跟进记录' },
      { code: 'crm:followup:list', name: '跟进记录查询' },
      { code: 'crm:followup:query', name: '跟进记录详情' },
      { code: 'crm:followup:remove', name: '删除跟进记录' }
    ]
  },
  {
    routeName: 'crms_contact_list',
    path: '/crms/contact/list',
    file: 'src/views/crms/contact/list/index.vue',
    perms: [
      { code: 'crm:contact:add', name: '新增联系人' },
      { code: 'crm:contact:edit', name: '修改联系人' },
      { code: 'crm:contact:list', name: '联系人查询' },
      { code: 'crm:contact:query', name: '联系人详情' },
      { code: 'crm:contact:remove', name: '删除联系人' },
      { code: 'crm:followup:add', name: '新增跟进记录' },
      { code: 'crm:followup:edit', name: '修改跟进记录' },
      { code: 'crm:followup:list', name: '跟进记录查询' },
      { code: 'crm:followup:query', name: '跟进记录详情' },
      { code: 'crm:followup:remove', name: '删除跟进记录' }
    ]
  },
  {
    routeName: 'crms_customer_detail',
    path: '/crms/customer/detail',
    file: 'src/views/crms/customer/detail/index.vue',
    perms: [
      { code: 'crm:customer:add', name: '新增客户' },
      { code: 'crm:customer:claim', name: '领取客户' },
      { code: 'crm:customer:edit', name: '修改客户' },
      { code: 'crm:customer:list', name: '客户查询' },
      { code: 'crm:customer:merge', name: '合并客户' },
      { code: 'crm:customer:query', name: '客户详情' },
      { code: 'crm:customer:remove', name: '删除客户' },
      { code: 'crm:customer:transfer', name: '转移客户' },
      { code: 'crm:followup:add', name: '新增跟进记录' },
      { code: 'crm:followup:edit', name: '修改跟进记录' },
      { code: 'crm:followup:list', name: '跟进记录查询' },
      { code: 'crm:followup:query', name: '跟进记录详情' },
      { code: 'crm:followup:remove', name: '删除跟进记录' }
    ]
  },
  {
    routeName: 'crms_customer_filter',
    path: '/crms/customer/filter',
    file: 'src/views/crms/customer/filter/index.vue',
    perms: [
      { code: 'crm:customer:add', name: '新增客户' },
      { code: 'crm:customer:claim', name: '领取客户' },
      { code: 'crm:customer:edit', name: '修改客户' },
      { code: 'crm:customer:list', name: '客户查询' },
      { code: 'crm:customer:merge', name: '合并客户' },
      { code: 'crm:customer:query', name: '客户详情' },
      { code: 'crm:customer:remove', name: '删除客户' },
      { code: 'crm:customer:transfer', name: '转移客户' }
    ]
  },
  {
    routeName: 'crms_customer_list',
    path: '/crms/customer/list',
    file: 'src/views/crms/customer/list/index.vue',
    perms: [
      { code: 'crm:customer:add', name: '新增客户' },
      { code: 'crm:customer:claim', name: '领取客户' },
      { code: 'crm:customer:edit', name: '修改客户' },
      { code: 'crm:customer:list', name: '客户查询' },
      { code: 'crm:customer:merge', name: '合并客户' },
      { code: 'crm:customer:query', name: '客户详情' },
      { code: 'crm:customer:remove', name: '删除客户' },
      { code: 'crm:customer:transfer', name: '转移客户' }
    ]
  },
  {
    routeName: 'crms_customer_public',
    path: '/crms/customer/public',
    file: 'src/views/crms/customer/public/index.vue',
    perms: [
      { code: 'crm:customer:add', name: '新增客户' },
      { code: 'crm:customer:claim', name: '领取客户' },
      { code: 'crm:customer:edit', name: '修改客户' },
      { code: 'crm:customer:list', name: '客户查询' },
      { code: 'crm:customer:merge', name: '合并客户' },
      { code: 'crm:customer:query', name: '客户详情' },
      { code: 'crm:customer:remove', name: '删除客户' },
      { code: 'crm:customer:transfer', name: '转移客户' }
    ]
  },
  {
    routeName: 'crms_customer_trash',
    path: '/crms/customer/trash',
    file: 'src/views/crms/customer/trash/index.vue',
    perms: [
      { code: 'crm:customer:add', name: '新增客户' },
      { code: 'crm:customer:claim', name: '领取客户' },
      { code: 'crm:customer:edit', name: '修改客户' },
      { code: 'crm:customer:list', name: '客户查询' },
      { code: 'crm:customer:merge', name: '合并客户' },
      { code: 'crm:customer:query', name: '客户详情' },
      { code: 'crm:customer:remove', name: '删除客户' },
      { code: 'crm:customer:transfer', name: '转移客户' }
    ]
  },
  {
    routeName: 'crms_dashboard',
    path: '/crms/dashboard',
    file: 'src/views/crms/dashboard/index.vue',
    perms: [
      { code: 'crm:schedule:add', name: '日程新增' },
      { code: 'crm:schedule:edit', name: '日程修改' },
      { code: 'crm:schedule:list', name: '日程查询' },
      { code: 'crm:schedule:query', name: '日程详情' },
      { code: 'crm:schedule:remove', name: '日程删除' },
      { code: 'crm:stat:view', name: '统计查看' },
      { code: 'crm:task:add', name: '任务新增' },
      { code: 'crm:task:edit', name: '任务修改' },
      { code: 'crm:task:list', name: '任务查询' },
      { code: 'crm:task:query', name: '任务详情' },
      { code: 'crm:task:remove', name: '任务删除' },
      { code: 'crm:work-report:add', name: '工作报告新增' },
      { code: 'crm:work-report:edit', name: '工作报告修改' },
      { code: 'crm:work-report:list', name: '工作报告查询' },
      { code: 'crm:work-report:query', name: '工作报告详情' },
      { code: 'crm:work-report:remove', name: '工作报告删除' }
    ]
  },
  {
    routeName: 'crms_finance_expense',
    path: '/crms/finance/expense',
    file: 'src/views/crms/finance/expense/index.vue',
    perms: [
      { code: 'crm:expense:add', name: '费用新增' },
      { code: 'crm:expense:edit', name: '费用修改' },
      { code: 'crm:expense:list', name: '费用查询' },
      { code: 'crm:expense:query', name: '费用详情' },
      { code: 'crm:expense:remove', name: '费用删除' },
      { code: 'crm:invoice:add', name: '发票新增' },
      { code: 'crm:invoice:edit', name: '发票修改' },
      { code: 'crm:invoice:list', name: '发票查询' },
      { code: 'crm:invoice:query', name: '发票详情' },
      { code: 'crm:invoice:remove', name: '发票删除' },
      { code: 'crm:payment-plan:add', name: '回款计划新增' },
      { code: 'crm:payment-plan:edit', name: '回款计划修改' },
      { code: 'crm:payment-plan:list', name: '回款计划查询' },
      { code: 'crm:payment-plan:query', name: '回款计划详情' },
      { code: 'crm:payment-plan:remove', name: '回款计划删除' },
      { code: 'crm:payment:add', name: '回款单新增' },
      { code: 'crm:payment:approve', name: '回款单审批' },
      { code: 'crm:payment:edit', name: '回款单修改' },
      { code: 'crm:payment:list', name: '回款单查询' },
      { code: 'crm:payment:query', name: '回款单详情' },
      { code: 'crm:payment:remove', name: '回款单删除' },
      { code: 'crm:payment:submit', name: '回款单提交审批' },
      { code: 'crm:refund:add', name: '退款单新增' },
      { code: 'crm:refund:approve', name: '退款单审批' },
      { code: 'crm:refund:edit', name: '退款单修改' },
      { code: 'crm:refund:list', name: '退款单查询' },
      { code: 'crm:refund:query', name: '退款单详情' },
      { code: 'crm:refund:remove', name: '退款单删除' },
      { code: 'crm:refund:submit', name: '退款单提交审批' },
      { code: 'crm:reimbursement:add', name: '报销单新增' },
      { code: 'crm:reimbursement:approve', name: '报销单审批' },
      { code: 'crm:reimbursement:edit', name: '报销单修改' },
      { code: 'crm:reimbursement:list', name: '报销单查询' },
      { code: 'crm:reimbursement:query', name: '报销单详情' },
      { code: 'crm:reimbursement:remove', name: '报销单删除' },
      { code: 'crm:reimbursement:submit', name: '报销单提交审批' }
    ]
  },
  {
    routeName: 'crms_finance_invoice',
    path: '/crms/finance/invoice',
    file: 'src/views/crms/finance/invoice/index.vue',
    perms: [
      { code: 'crm:expense:add', name: '费用新增' },
      { code: 'crm:expense:edit', name: '费用修改' },
      { code: 'crm:expense:list', name: '费用查询' },
      { code: 'crm:expense:query', name: '费用详情' },
      { code: 'crm:expense:remove', name: '费用删除' },
      { code: 'crm:invoice:add', name: '发票新增' },
      { code: 'crm:invoice:edit', name: '发票修改' },
      { code: 'crm:invoice:list', name: '发票查询' },
      { code: 'crm:invoice:query', name: '发票详情' },
      { code: 'crm:invoice:remove', name: '发票删除' },
      { code: 'crm:payment-plan:add', name: '回款计划新增' },
      { code: 'crm:payment-plan:edit', name: '回款计划修改' },
      { code: 'crm:payment-plan:list', name: '回款计划查询' },
      { code: 'crm:payment-plan:query', name: '回款计划详情' },
      { code: 'crm:payment-plan:remove', name: '回款计划删除' },
      { code: 'crm:payment:add', name: '回款单新增' },
      { code: 'crm:payment:approve', name: '回款单审批' },
      { code: 'crm:payment:edit', name: '回款单修改' },
      { code: 'crm:payment:list', name: '回款单查询' },
      { code: 'crm:payment:query', name: '回款单详情' },
      { code: 'crm:payment:remove', name: '回款单删除' },
      { code: 'crm:payment:submit', name: '回款单提交审批' },
      { code: 'crm:refund:add', name: '退款单新增' },
      { code: 'crm:refund:approve', name: '退款单审批' },
      { code: 'crm:refund:edit', name: '退款单修改' },
      { code: 'crm:refund:list', name: '退款单查询' },
      { code: 'crm:refund:query', name: '退款单详情' },
      { code: 'crm:refund:remove', name: '退款单删除' },
      { code: 'crm:refund:submit', name: '退款单提交审批' },
      { code: 'crm:reimbursement:add', name: '报销单新增' },
      { code: 'crm:reimbursement:approve', name: '报销单审批' },
      { code: 'crm:reimbursement:edit', name: '报销单修改' },
      { code: 'crm:reimbursement:list', name: '报销单查询' },
      { code: 'crm:reimbursement:query', name: '报销单详情' },
      { code: 'crm:reimbursement:remove', name: '报销单删除' },
      { code: 'crm:reimbursement:submit', name: '报销单提交审批' }
    ]
  },
  {
    routeName: 'crms_finance_payment',
    path: '/crms/finance/payment',
    file: 'src/views/crms/finance/payment/index.vue',
    perms: [
      { code: 'crm:expense:add', name: '费用新增' },
      { code: 'crm:expense:edit', name: '费用修改' },
      { code: 'crm:expense:list', name: '费用查询' },
      { code: 'crm:expense:query', name: '费用详情' },
      { code: 'crm:expense:remove', name: '费用删除' },
      { code: 'crm:invoice:add', name: '发票新增' },
      { code: 'crm:invoice:edit', name: '发票修改' },
      { code: 'crm:invoice:list', name: '发票查询' },
      { code: 'crm:invoice:query', name: '发票详情' },
      { code: 'crm:invoice:remove', name: '发票删除' },
      { code: 'crm:payment-plan:add', name: '回款计划新增' },
      { code: 'crm:payment-plan:edit', name: '回款计划修改' },
      { code: 'crm:payment-plan:list', name: '回款计划查询' },
      { code: 'crm:payment-plan:query', name: '回款计划详情' },
      { code: 'crm:payment-plan:remove', name: '回款计划删除' },
      { code: 'crm:payment:add', name: '回款单新增' },
      { code: 'crm:payment:approve', name: '回款单审批' },
      { code: 'crm:payment:edit', name: '回款单修改' },
      { code: 'crm:payment:list', name: '回款单查询' },
      { code: 'crm:payment:query', name: '回款单详情' },
      { code: 'crm:payment:remove', name: '回款单删除' },
      { code: 'crm:payment:submit', name: '回款单提交审批' },
      { code: 'crm:refund:add', name: '退款单新增' },
      { code: 'crm:refund:approve', name: '退款单审批' },
      { code: 'crm:refund:edit', name: '退款单修改' },
      { code: 'crm:refund:list', name: '退款单查询' },
      { code: 'crm:refund:query', name: '退款单详情' },
      { code: 'crm:refund:remove', name: '退款单删除' },
      { code: 'crm:refund:submit', name: '退款单提交审批' },
      { code: 'crm:reimbursement:add', name: '报销单新增' },
      { code: 'crm:reimbursement:approve', name: '报销单审批' },
      { code: 'crm:reimbursement:edit', name: '报销单修改' },
      { code: 'crm:reimbursement:list', name: '报销单查询' },
      { code: 'crm:reimbursement:query', name: '报销单详情' },
      { code: 'crm:reimbursement:remove', name: '报销单删除' },
      { code: 'crm:reimbursement:submit', name: '报销单提交审批' }
    ]
  },
  {
    routeName: 'crms_finance_payment_detail',
    path: '/crms/finance/payment/detail',
    file: 'src/views/crms/finance/payment/detail/index.vue',
    perms: [
      { code: 'crm:expense:add', name: '费用新增' },
      { code: 'crm:expense:edit', name: '费用修改' },
      { code: 'crm:expense:list', name: '费用查询' },
      { code: 'crm:expense:query', name: '费用详情' },
      { code: 'crm:expense:remove', name: '费用删除' },
      { code: 'crm:invoice:add', name: '发票新增' },
      { code: 'crm:invoice:edit', name: '发票修改' },
      { code: 'crm:invoice:list', name: '发票查询' },
      { code: 'crm:invoice:query', name: '发票详情' },
      { code: 'crm:invoice:remove', name: '发票删除' },
      { code: 'crm:payment-plan:add', name: '回款计划新增' },
      { code: 'crm:payment-plan:edit', name: '回款计划修改' },
      { code: 'crm:payment-plan:list', name: '回款计划查询' },
      { code: 'crm:payment-plan:query', name: '回款计划详情' },
      { code: 'crm:payment-plan:remove', name: '回款计划删除' },
      { code: 'crm:payment:add', name: '回款单新增' },
      { code: 'crm:payment:approve', name: '回款单审批' },
      { code: 'crm:payment:edit', name: '回款单修改' },
      { code: 'crm:payment:list', name: '回款单查询' },
      { code: 'crm:payment:query', name: '回款单详情' },
      { code: 'crm:payment:remove', name: '回款单删除' },
      { code: 'crm:payment:submit', name: '回款单提交审批' },
      { code: 'crm:refund:add', name: '退款单新增' },
      { code: 'crm:refund:approve', name: '退款单审批' },
      { code: 'crm:refund:edit', name: '退款单修改' },
      { code: 'crm:refund:list', name: '退款单查询' },
      { code: 'crm:refund:query', name: '退款单详情' },
      { code: 'crm:refund:remove', name: '退款单删除' },
      { code: 'crm:refund:submit', name: '退款单提交审批' },
      { code: 'crm:reimbursement:add', name: '报销单新增' },
      { code: 'crm:reimbursement:approve', name: '报销单审批' },
      { code: 'crm:reimbursement:edit', name: '报销单修改' },
      { code: 'crm:reimbursement:list', name: '报销单查询' },
      { code: 'crm:reimbursement:query', name: '报销单详情' },
      { code: 'crm:reimbursement:remove', name: '报销单删除' },
      { code: 'crm:reimbursement:submit', name: '报销单提交审批' }
    ]
  },
  {
    routeName: 'crms_finance_payment-plan',
    path: '/crms/finance/payment-plan',
    file: 'src/views/crms/finance/payment-plan/index.vue',
    perms: [
      { code: 'crm:expense:add', name: '费用新增' },
      { code: 'crm:expense:edit', name: '费用修改' },
      { code: 'crm:expense:list', name: '费用查询' },
      { code: 'crm:expense:query', name: '费用详情' },
      { code: 'crm:expense:remove', name: '费用删除' },
      { code: 'crm:invoice:add', name: '发票新增' },
      { code: 'crm:invoice:edit', name: '发票修改' },
      { code: 'crm:invoice:list', name: '发票查询' },
      { code: 'crm:invoice:query', name: '发票详情' },
      { code: 'crm:invoice:remove', name: '发票删除' },
      { code: 'crm:payment-plan:add', name: '回款计划新增' },
      { code: 'crm:payment-plan:edit', name: '回款计划修改' },
      { code: 'crm:payment-plan:list', name: '回款计划查询' },
      { code: 'crm:payment-plan:query', name: '回款计划详情' },
      { code: 'crm:payment-plan:remove', name: '回款计划删除' },
      { code: 'crm:payment:add', name: '回款单新增' },
      { code: 'crm:payment:approve', name: '回款单审批' },
      { code: 'crm:payment:edit', name: '回款单修改' },
      { code: 'crm:payment:list', name: '回款单查询' },
      { code: 'crm:payment:query', name: '回款单详情' },
      { code: 'crm:payment:remove', name: '回款单删除' },
      { code: 'crm:payment:submit', name: '回款单提交审批' },
      { code: 'crm:refund:add', name: '退款单新增' },
      { code: 'crm:refund:approve', name: '退款单审批' },
      { code: 'crm:refund:edit', name: '退款单修改' },
      { code: 'crm:refund:list', name: '退款单查询' },
      { code: 'crm:refund:query', name: '退款单详情' },
      { code: 'crm:refund:remove', name: '退款单删除' },
      { code: 'crm:refund:submit', name: '退款单提交审批' },
      { code: 'crm:reimbursement:add', name: '报销单新增' },
      { code: 'crm:reimbursement:approve', name: '报销单审批' },
      { code: 'crm:reimbursement:edit', name: '报销单修改' },
      { code: 'crm:reimbursement:list', name: '报销单查询' },
      { code: 'crm:reimbursement:query', name: '报销单详情' },
      { code: 'crm:reimbursement:remove', name: '报销单删除' },
      { code: 'crm:reimbursement:submit', name: '报销单提交审批' }
    ]
  },
  {
    routeName: 'crms_finance_refund',
    path: '/crms/finance/refund',
    file: 'src/views/crms/finance/refund/index.vue',
    perms: [
      { code: 'crm:expense:add', name: '费用新增' },
      { code: 'crm:expense:edit', name: '费用修改' },
      { code: 'crm:expense:list', name: '费用查询' },
      { code: 'crm:expense:query', name: '费用详情' },
      { code: 'crm:expense:remove', name: '费用删除' },
      { code: 'crm:invoice:add', name: '发票新增' },
      { code: 'crm:invoice:edit', name: '发票修改' },
      { code: 'crm:invoice:list', name: '发票查询' },
      { code: 'crm:invoice:query', name: '发票详情' },
      { code: 'crm:invoice:remove', name: '发票删除' },
      { code: 'crm:payment-plan:add', name: '回款计划新增' },
      { code: 'crm:payment-plan:edit', name: '回款计划修改' },
      { code: 'crm:payment-plan:list', name: '回款计划查询' },
      { code: 'crm:payment-plan:query', name: '回款计划详情' },
      { code: 'crm:payment-plan:remove', name: '回款计划删除' },
      { code: 'crm:payment:add', name: '回款单新增' },
      { code: 'crm:payment:approve', name: '回款单审批' },
      { code: 'crm:payment:edit', name: '回款单修改' },
      { code: 'crm:payment:list', name: '回款单查询' },
      { code: 'crm:payment:query', name: '回款单详情' },
      { code: 'crm:payment:remove', name: '回款单删除' },
      { code: 'crm:payment:submit', name: '回款单提交审批' },
      { code: 'crm:refund:add', name: '退款单新增' },
      { code: 'crm:refund:approve', name: '退款单审批' },
      { code: 'crm:refund:edit', name: '退款单修改' },
      { code: 'crm:refund:list', name: '退款单查询' },
      { code: 'crm:refund:query', name: '退款单详情' },
      { code: 'crm:refund:remove', name: '退款单删除' },
      { code: 'crm:refund:submit', name: '退款单提交审批' },
      { code: 'crm:reimbursement:add', name: '报销单新增' },
      { code: 'crm:reimbursement:approve', name: '报销单审批' },
      { code: 'crm:reimbursement:edit', name: '报销单修改' },
      { code: 'crm:reimbursement:list', name: '报销单查询' },
      { code: 'crm:reimbursement:query', name: '报销单详情' },
      { code: 'crm:reimbursement:remove', name: '报销单删除' },
      { code: 'crm:reimbursement:submit', name: '报销单提交审批' }
    ]
  },
  {
    routeName: 'crms_finance_refund_detail',
    path: '/crms/finance/refund/detail',
    file: 'src/views/crms/finance/refund/detail/index.vue',
    perms: [
      { code: 'crm:expense:add', name: '费用新增' },
      { code: 'crm:expense:edit', name: '费用修改' },
      { code: 'crm:expense:list', name: '费用查询' },
      { code: 'crm:expense:query', name: '费用详情' },
      { code: 'crm:expense:remove', name: '费用删除' },
      { code: 'crm:invoice:add', name: '发票新增' },
      { code: 'crm:invoice:edit', name: '发票修改' },
      { code: 'crm:invoice:list', name: '发票查询' },
      { code: 'crm:invoice:query', name: '发票详情' },
      { code: 'crm:invoice:remove', name: '发票删除' },
      { code: 'crm:payment-plan:add', name: '回款计划新增' },
      { code: 'crm:payment-plan:edit', name: '回款计划修改' },
      { code: 'crm:payment-plan:list', name: '回款计划查询' },
      { code: 'crm:payment-plan:query', name: '回款计划详情' },
      { code: 'crm:payment-plan:remove', name: '回款计划删除' },
      { code: 'crm:payment:add', name: '回款单新增' },
      { code: 'crm:payment:approve', name: '回款单审批' },
      { code: 'crm:payment:edit', name: '回款单修改' },
      { code: 'crm:payment:list', name: '回款单查询' },
      { code: 'crm:payment:query', name: '回款单详情' },
      { code: 'crm:payment:remove', name: '回款单删除' },
      { code: 'crm:payment:submit', name: '回款单提交审批' },
      { code: 'crm:refund:add', name: '退款单新增' },
      { code: 'crm:refund:approve', name: '退款单审批' },
      { code: 'crm:refund:edit', name: '退款单修改' },
      { code: 'crm:refund:list', name: '退款单查询' },
      { code: 'crm:refund:query', name: '退款单详情' },
      { code: 'crm:refund:remove', name: '退款单删除' },
      { code: 'crm:refund:submit', name: '退款单提交审批' },
      { code: 'crm:reimbursement:add', name: '报销单新增' },
      { code: 'crm:reimbursement:approve', name: '报销单审批' },
      { code: 'crm:reimbursement:edit', name: '报销单修改' },
      { code: 'crm:reimbursement:list', name: '报销单查询' },
      { code: 'crm:reimbursement:query', name: '报销单详情' },
      { code: 'crm:reimbursement:remove', name: '报销单删除' },
      { code: 'crm:reimbursement:submit', name: '报销单提交审批' }
    ]
  },
  {
    routeName: 'crms_finance_reimbursement',
    path: '/crms/finance/reimbursement',
    file: 'src/views/crms/finance/reimbursement/index.vue',
    perms: [
      { code: 'crm:expense:add', name: '费用新增' },
      { code: 'crm:expense:edit', name: '费用修改' },
      { code: 'crm:expense:list', name: '费用查询' },
      { code: 'crm:expense:query', name: '费用详情' },
      { code: 'crm:expense:remove', name: '费用删除' },
      { code: 'crm:invoice:add', name: '发票新增' },
      { code: 'crm:invoice:edit', name: '发票修改' },
      { code: 'crm:invoice:list', name: '发票查询' },
      { code: 'crm:invoice:query', name: '发票详情' },
      { code: 'crm:invoice:remove', name: '发票删除' },
      { code: 'crm:payment-plan:add', name: '回款计划新增' },
      { code: 'crm:payment-plan:edit', name: '回款计划修改' },
      { code: 'crm:payment-plan:list', name: '回款计划查询' },
      { code: 'crm:payment-plan:query', name: '回款计划详情' },
      { code: 'crm:payment-plan:remove', name: '回款计划删除' },
      { code: 'crm:payment:add', name: '回款单新增' },
      { code: 'crm:payment:approve', name: '回款单审批' },
      { code: 'crm:payment:edit', name: '回款单修改' },
      { code: 'crm:payment:list', name: '回款单查询' },
      { code: 'crm:payment:query', name: '回款单详情' },
      { code: 'crm:payment:remove', name: '回款单删除' },
      { code: 'crm:payment:submit', name: '回款单提交审批' },
      { code: 'crm:refund:add', name: '退款单新增' },
      { code: 'crm:refund:approve', name: '退款单审批' },
      { code: 'crm:refund:edit', name: '退款单修改' },
      { code: 'crm:refund:list', name: '退款单查询' },
      { code: 'crm:refund:query', name: '退款单详情' },
      { code: 'crm:refund:remove', name: '退款单删除' },
      { code: 'crm:refund:submit', name: '退款单提交审批' },
      { code: 'crm:reimbursement:add', name: '报销单新增' },
      { code: 'crm:reimbursement:approve', name: '报销单审批' },
      { code: 'crm:reimbursement:edit', name: '报销单修改' },
      { code: 'crm:reimbursement:list', name: '报销单查询' },
      { code: 'crm:reimbursement:query', name: '报销单详情' },
      { code: 'crm:reimbursement:remove', name: '报销单删除' },
      { code: 'crm:reimbursement:submit', name: '报销单提交审批' }
    ]
  },
  {
    routeName: 'crms_finance_reimbursement_detail',
    path: '/crms/finance/reimbursement/detail',
    file: 'src/views/crms/finance/reimbursement/detail/index.vue',
    perms: [
      { code: 'crm:expense:add', name: '费用新增' },
      { code: 'crm:expense:edit', name: '费用修改' },
      { code: 'crm:expense:list', name: '费用查询' },
      { code: 'crm:expense:query', name: '费用详情' },
      { code: 'crm:expense:remove', name: '费用删除' },
      { code: 'crm:invoice:add', name: '发票新增' },
      { code: 'crm:invoice:edit', name: '发票修改' },
      { code: 'crm:invoice:list', name: '发票查询' },
      { code: 'crm:invoice:query', name: '发票详情' },
      { code: 'crm:invoice:remove', name: '发票删除' },
      { code: 'crm:payment-plan:add', name: '回款计划新增' },
      { code: 'crm:payment-plan:edit', name: '回款计划修改' },
      { code: 'crm:payment-plan:list', name: '回款计划查询' },
      { code: 'crm:payment-plan:query', name: '回款计划详情' },
      { code: 'crm:payment-plan:remove', name: '回款计划删除' },
      { code: 'crm:payment:add', name: '回款单新增' },
      { code: 'crm:payment:approve', name: '回款单审批' },
      { code: 'crm:payment:edit', name: '回款单修改' },
      { code: 'crm:payment:list', name: '回款单查询' },
      { code: 'crm:payment:query', name: '回款单详情' },
      { code: 'crm:payment:remove', name: '回款单删除' },
      { code: 'crm:payment:submit', name: '回款单提交审批' },
      { code: 'crm:refund:add', name: '退款单新增' },
      { code: 'crm:refund:approve', name: '退款单审批' },
      { code: 'crm:refund:edit', name: '退款单修改' },
      { code: 'crm:refund:list', name: '退款单查询' },
      { code: 'crm:refund:query', name: '退款单详情' },
      { code: 'crm:refund:remove', name: '退款单删除' },
      { code: 'crm:refund:submit', name: '退款单提交审批' },
      { code: 'crm:reimbursement:add', name: '报销单新增' },
      { code: 'crm:reimbursement:approve', name: '报销单审批' },
      { code: 'crm:reimbursement:edit', name: '报销单修改' },
      { code: 'crm:reimbursement:list', name: '报销单查询' },
      { code: 'crm:reimbursement:query', name: '报销单详情' },
      { code: 'crm:reimbursement:remove', name: '报销单删除' },
      { code: 'crm:reimbursement:submit', name: '报销单提交审批' }
    ]
  },
  {
    routeName: 'crms_followup_list',
    path: '/crms/followup/list',
    file: 'src/views/crms/followup/list/index.vue',
    perms: [
      { code: 'crm:followup:add', name: '新增跟进记录' },
      { code: 'crm:followup:edit', name: '修改跟进记录' },
      { code: 'crm:followup:list', name: '跟进记录查询' },
      { code: 'crm:followup:query', name: '跟进记录详情' },
      { code: 'crm:followup:remove', name: '删除跟进记录' }
    ]
  },
  {
    routeName: 'crms_lead_detail',
    path: '/crms/lead/detail',
    file: 'src/views/crms/lead/detail/index.vue',
    perms: [
      { code: 'crm:followup:add', name: '新增跟进记录' },
      { code: 'crm:followup:edit', name: '修改跟进记录' },
      { code: 'crm:followup:list', name: '跟进记录查询' },
      { code: 'crm:followup:query', name: '跟进记录详情' },
      { code: 'crm:followup:remove', name: '删除跟进记录' },
      { code: 'crm:lead:add', name: '新增线索' },
      { code: 'crm:lead:claim', name: '领取线索' },
      { code: 'crm:lead:convert', name: '线索转客户' },
      { code: 'crm:lead:edit', name: '修改线索' },
      { code: 'crm:lead:list', name: '线索查询' },
      { code: 'crm:lead:query', name: '线索详情' },
      { code: 'crm:lead:remove', name: '删除线索' },
      { code: 'crm:lead:transfer', name: '转移线索' }
    ]
  },
  {
    routeName: 'crms_lead_list',
    path: '/crms/lead/list',
    file: 'src/views/crms/lead/list/index.vue',
    perms: [
      { code: 'crm:followup:add', name: '新增跟进记录' },
      { code: 'crm:followup:edit', name: '修改跟进记录' },
      { code: 'crm:followup:list', name: '跟进记录查询' },
      { code: 'crm:followup:query', name: '跟进记录详情' },
      { code: 'crm:followup:remove', name: '删除跟进记录' },
      { code: 'crm:lead:add', name: '新增线索' },
      { code: 'crm:lead:claim', name: '领取线索' },
      { code: 'crm:lead:convert', name: '线索转客户' },
      { code: 'crm:lead:edit', name: '修改线索' },
      { code: 'crm:lead:list', name: '线索查询' },
      { code: 'crm:lead:query', name: '线索详情' },
      { code: 'crm:lead:remove', name: '删除线索' },
      { code: 'crm:lead:transfer', name: '转移线索' }
    ]
  },
  {
    routeName: 'crms_lead_public',
    path: '/crms/lead/public',
    file: 'src/views/crms/lead/public/index.vue',
    perms: [
      { code: 'crm:followup:add', name: '新增跟进记录' },
      { code: 'crm:followup:edit', name: '修改跟进记录' },
      { code: 'crm:followup:list', name: '跟进记录查询' },
      { code: 'crm:followup:query', name: '跟进记录详情' },
      { code: 'crm:followup:remove', name: '删除跟进记录' },
      { code: 'crm:lead:add', name: '新增线索' },
      { code: 'crm:lead:claim', name: '领取线索' },
      { code: 'crm:lead:convert', name: '线索转客户' },
      { code: 'crm:lead:edit', name: '修改线索' },
      { code: 'crm:lead:list', name: '线索查询' },
      { code: 'crm:lead:query', name: '线索详情' },
      { code: 'crm:lead:remove', name: '删除线索' },
      { code: 'crm:lead:transfer', name: '转移线索' }
    ]
  },
  {
    routeName: 'crms_marketing_campaign',
    path: '/crms/marketing/campaign',
    file: 'src/views/crms/marketing/campaign/index.vue',
    perms: [
      { code: 'crm:campaign:add', name: '营销活动新增' },
      { code: 'crm:campaign:edit', name: '营销活动修改' },
      { code: 'crm:campaign:list', name: '营销活动查询' },
      { code: 'crm:campaign:query', name: '营销活动详情' },
      { code: 'crm:campaign:remove', name: '营销活动删除' },
      { code: 'crm:competitor:add', name: '竞争对手新增' },
      { code: 'crm:competitor:edit', name: '竞争对手修改' },
      { code: 'crm:competitor:list', name: '竞争对手查询' },
      { code: 'crm:competitor:query', name: '竞争对手详情' },
      { code: 'crm:competitor:remove', name: '竞争对手删除' },
      { code: 'crm:customer-care:add', name: '客户关怀新增' },
      { code: 'crm:customer-care:edit', name: '客户关怀修改' },
      { code: 'crm:customer-care:list', name: '客户关怀查询' },
      { code: 'crm:customer-care:query', name: '客户关怀详情' },
      { code: 'crm:customer-care:remove', name: '客户关怀删除' },
      { code: 'crm:email-task:add', name: '邮件群发新增' },
      { code: 'crm:email-task:audit', name: '邮件群发审核' },
      { code: 'crm:email-task:edit', name: '邮件群发修改' },
      { code: 'crm:email-task:list', name: '邮件群发查询' },
      { code: 'crm:email-task:query', name: '邮件群发详情' },
      { code: 'crm:email-task:remove', name: '邮件群发删除' },
      { code: 'crm:sms-task:add', name: '短信群发新增' },
      { code: 'crm:sms-task:audit', name: '短信群发审核' },
      { code: 'crm:sms-task:edit', name: '短信群发修改' },
      { code: 'crm:sms-task:list', name: '短信群发查询' },
      { code: 'crm:sms-task:query', name: '短信群发详情' },
      { code: 'crm:sms-task:remove', name: '短信群发删除' },
      { code: 'crm:target:add', name: '业绩目标新增' },
      { code: 'crm:target:edit', name: '业绩目标修改' },
      { code: 'crm:target:list', name: '业绩目标查询' },
      { code: 'crm:target:query', name: '业绩目标详情' },
      { code: 'crm:target:remove', name: '业绩目标删除' }
    ]
  },
  {
    routeName: 'crms_marketing_campaign_detail',
    path: '/crms/marketing/campaign/detail',
    file: 'src/views/crms/marketing/campaign/detail/index.vue',
    perms: [
      { code: 'crm:campaign:add', name: '营销活动新增' },
      { code: 'crm:campaign:edit', name: '营销活动修改' },
      { code: 'crm:campaign:list', name: '营销活动查询' },
      { code: 'crm:campaign:query', name: '营销活动详情' },
      { code: 'crm:campaign:remove', name: '营销活动删除' },
      { code: 'crm:competitor:add', name: '竞争对手新增' },
      { code: 'crm:competitor:edit', name: '竞争对手修改' },
      { code: 'crm:competitor:list', name: '竞争对手查询' },
      { code: 'crm:competitor:query', name: '竞争对手详情' },
      { code: 'crm:competitor:remove', name: '竞争对手删除' },
      { code: 'crm:customer-care:add', name: '客户关怀新增' },
      { code: 'crm:customer-care:edit', name: '客户关怀修改' },
      { code: 'crm:customer-care:list', name: '客户关怀查询' },
      { code: 'crm:customer-care:query', name: '客户关怀详情' },
      { code: 'crm:customer-care:remove', name: '客户关怀删除' },
      { code: 'crm:email-task:add', name: '邮件群发新增' },
      { code: 'crm:email-task:audit', name: '邮件群发审核' },
      { code: 'crm:email-task:edit', name: '邮件群发修改' },
      { code: 'crm:email-task:list', name: '邮件群发查询' },
      { code: 'crm:email-task:query', name: '邮件群发详情' },
      { code: 'crm:email-task:remove', name: '邮件群发删除' },
      { code: 'crm:sms-task:add', name: '短信群发新增' },
      { code: 'crm:sms-task:audit', name: '短信群发审核' },
      { code: 'crm:sms-task:edit', name: '短信群发修改' },
      { code: 'crm:sms-task:list', name: '短信群发查询' },
      { code: 'crm:sms-task:query', name: '短信群发详情' },
      { code: 'crm:sms-task:remove', name: '短信群发删除' },
      { code: 'crm:target:add', name: '业绩目标新增' },
      { code: 'crm:target:edit', name: '业绩目标修改' },
      { code: 'crm:target:list', name: '业绩目标查询' },
      { code: 'crm:target:query', name: '业绩目标详情' },
      { code: 'crm:target:remove', name: '业绩目标删除' }
    ]
  },
  {
    routeName: 'crms_marketing_competitor',
    path: '/crms/marketing/competitor',
    file: 'src/views/crms/marketing/competitor/index.vue',
    perms: [
      { code: 'crm:campaign:add', name: '营销活动新增' },
      { code: 'crm:campaign:edit', name: '营销活动修改' },
      { code: 'crm:campaign:list', name: '营销活动查询' },
      { code: 'crm:campaign:query', name: '营销活动详情' },
      { code: 'crm:campaign:remove', name: '营销活动删除' },
      { code: 'crm:competitor:add', name: '竞争对手新增' },
      { code: 'crm:competitor:edit', name: '竞争对手修改' },
      { code: 'crm:competitor:list', name: '竞争对手查询' },
      { code: 'crm:competitor:query', name: '竞争对手详情' },
      { code: 'crm:competitor:remove', name: '竞争对手删除' },
      { code: 'crm:customer-care:add', name: '客户关怀新增' },
      { code: 'crm:customer-care:edit', name: '客户关怀修改' },
      { code: 'crm:customer-care:list', name: '客户关怀查询' },
      { code: 'crm:customer-care:query', name: '客户关怀详情' },
      { code: 'crm:customer-care:remove', name: '客户关怀删除' },
      { code: 'crm:email-task:add', name: '邮件群发新增' },
      { code: 'crm:email-task:audit', name: '邮件群发审核' },
      { code: 'crm:email-task:edit', name: '邮件群发修改' },
      { code: 'crm:email-task:list', name: '邮件群发查询' },
      { code: 'crm:email-task:query', name: '邮件群发详情' },
      { code: 'crm:email-task:remove', name: '邮件群发删除' },
      { code: 'crm:sms-task:add', name: '短信群发新增' },
      { code: 'crm:sms-task:audit', name: '短信群发审核' },
      { code: 'crm:sms-task:edit', name: '短信群发修改' },
      { code: 'crm:sms-task:list', name: '短信群发查询' },
      { code: 'crm:sms-task:query', name: '短信群发详情' },
      { code: 'crm:sms-task:remove', name: '短信群发删除' },
      { code: 'crm:target:add', name: '业绩目标新增' },
      { code: 'crm:target:edit', name: '业绩目标修改' },
      { code: 'crm:target:list', name: '业绩目标查询' },
      { code: 'crm:target:query', name: '业绩目标详情' },
      { code: 'crm:target:remove', name: '业绩目标删除' }
    ]
  },
  {
    routeName: 'crms_marketing_customer-care',
    path: '/crms/marketing/customer-care',
    file: 'src/views/crms/marketing/customer-care/index.vue',
    perms: [
      { code: 'crm:campaign:add', name: '营销活动新增' },
      { code: 'crm:campaign:edit', name: '营销活动修改' },
      { code: 'crm:campaign:list', name: '营销活动查询' },
      { code: 'crm:campaign:query', name: '营销活动详情' },
      { code: 'crm:campaign:remove', name: '营销活动删除' },
      { code: 'crm:competitor:add', name: '竞争对手新增' },
      { code: 'crm:competitor:edit', name: '竞争对手修改' },
      { code: 'crm:competitor:list', name: '竞争对手查询' },
      { code: 'crm:competitor:query', name: '竞争对手详情' },
      { code: 'crm:competitor:remove', name: '竞争对手删除' },
      { code: 'crm:customer-care:add', name: '客户关怀新增' },
      { code: 'crm:customer-care:edit', name: '客户关怀修改' },
      { code: 'crm:customer-care:list', name: '客户关怀查询' },
      { code: 'crm:customer-care:query', name: '客户关怀详情' },
      { code: 'crm:customer-care:remove', name: '客户关怀删除' },
      { code: 'crm:email-task:add', name: '邮件群发新增' },
      { code: 'crm:email-task:audit', name: '邮件群发审核' },
      { code: 'crm:email-task:edit', name: '邮件群发修改' },
      { code: 'crm:email-task:list', name: '邮件群发查询' },
      { code: 'crm:email-task:query', name: '邮件群发详情' },
      { code: 'crm:email-task:remove', name: '邮件群发删除' },
      { code: 'crm:sms-task:add', name: '短信群发新增' },
      { code: 'crm:sms-task:audit', name: '短信群发审核' },
      { code: 'crm:sms-task:edit', name: '短信群发修改' },
      { code: 'crm:sms-task:list', name: '短信群发查询' },
      { code: 'crm:sms-task:query', name: '短信群发详情' },
      { code: 'crm:sms-task:remove', name: '短信群发删除' },
      { code: 'crm:target:add', name: '业绩目标新增' },
      { code: 'crm:target:edit', name: '业绩目标修改' },
      { code: 'crm:target:list', name: '业绩目标查询' },
      { code: 'crm:target:query', name: '业绩目标详情' },
      { code: 'crm:target:remove', name: '业绩目标删除' }
    ]
  },
  {
    routeName: 'crms_marketing_email-task',
    path: '/crms/marketing/email-task',
    file: 'src/views/crms/marketing/email-task/index.vue',
    perms: [
      { code: 'crm:campaign:add', name: '营销活动新增' },
      { code: 'crm:campaign:edit', name: '营销活动修改' },
      { code: 'crm:campaign:list', name: '营销活动查询' },
      { code: 'crm:campaign:query', name: '营销活动详情' },
      { code: 'crm:campaign:remove', name: '营销活动删除' },
      { code: 'crm:competitor:add', name: '竞争对手新增' },
      { code: 'crm:competitor:edit', name: '竞争对手修改' },
      { code: 'crm:competitor:list', name: '竞争对手查询' },
      { code: 'crm:competitor:query', name: '竞争对手详情' },
      { code: 'crm:competitor:remove', name: '竞争对手删除' },
      { code: 'crm:customer-care:add', name: '客户关怀新增' },
      { code: 'crm:customer-care:edit', name: '客户关怀修改' },
      { code: 'crm:customer-care:list', name: '客户关怀查询' },
      { code: 'crm:customer-care:query', name: '客户关怀详情' },
      { code: 'crm:customer-care:remove', name: '客户关怀删除' },
      { code: 'crm:email-task:add', name: '邮件群发新增' },
      { code: 'crm:email-task:audit', name: '邮件群发审核' },
      { code: 'crm:email-task:edit', name: '邮件群发修改' },
      { code: 'crm:email-task:list', name: '邮件群发查询' },
      { code: 'crm:email-task:query', name: '邮件群发详情' },
      { code: 'crm:email-task:remove', name: '邮件群发删除' },
      { code: 'crm:sms-task:add', name: '短信群发新增' },
      { code: 'crm:sms-task:audit', name: '短信群发审核' },
      { code: 'crm:sms-task:edit', name: '短信群发修改' },
      { code: 'crm:sms-task:list', name: '短信群发查询' },
      { code: 'crm:sms-task:query', name: '短信群发详情' },
      { code: 'crm:sms-task:remove', name: '短信群发删除' },
      { code: 'crm:target:add', name: '业绩目标新增' },
      { code: 'crm:target:edit', name: '业绩目标修改' },
      { code: 'crm:target:list', name: '业绩目标查询' },
      { code: 'crm:target:query', name: '业绩目标详情' },
      { code: 'crm:target:remove', name: '业绩目标删除' }
    ]
  },
  {
    routeName: 'crms_marketing_sms-task',
    path: '/crms/marketing/sms-task',
    file: 'src/views/crms/marketing/sms-task/index.vue',
    perms: [
      { code: 'crm:campaign:add', name: '营销活动新增' },
      { code: 'crm:campaign:edit', name: '营销活动修改' },
      { code: 'crm:campaign:list', name: '营销活动查询' },
      { code: 'crm:campaign:query', name: '营销活动详情' },
      { code: 'crm:campaign:remove', name: '营销活动删除' },
      { code: 'crm:competitor:add', name: '竞争对手新增' },
      { code: 'crm:competitor:edit', name: '竞争对手修改' },
      { code: 'crm:competitor:list', name: '竞争对手查询' },
      { code: 'crm:competitor:query', name: '竞争对手详情' },
      { code: 'crm:competitor:remove', name: '竞争对手删除' },
      { code: 'crm:customer-care:add', name: '客户关怀新增' },
      { code: 'crm:customer-care:edit', name: '客户关怀修改' },
      { code: 'crm:customer-care:list', name: '客户关怀查询' },
      { code: 'crm:customer-care:query', name: '客户关怀详情' },
      { code: 'crm:customer-care:remove', name: '客户关怀删除' },
      { code: 'crm:email-task:add', name: '邮件群发新增' },
      { code: 'crm:email-task:audit', name: '邮件群发审核' },
      { code: 'crm:email-task:edit', name: '邮件群发修改' },
      { code: 'crm:email-task:list', name: '邮件群发查询' },
      { code: 'crm:email-task:query', name: '邮件群发详情' },
      { code: 'crm:email-task:remove', name: '邮件群发删除' },
      { code: 'crm:sms-task:add', name: '短信群发新增' },
      { code: 'crm:sms-task:audit', name: '短信群发审核' },
      { code: 'crm:sms-task:edit', name: '短信群发修改' },
      { code: 'crm:sms-task:list', name: '短信群发查询' },
      { code: 'crm:sms-task:query', name: '短信群发详情' },
      { code: 'crm:sms-task:remove', name: '短信群发删除' },
      { code: 'crm:target:add', name: '业绩目标新增' },
      { code: 'crm:target:edit', name: '业绩目标修改' },
      { code: 'crm:target:list', name: '业绩目标查询' },
      { code: 'crm:target:query', name: '业绩目标详情' },
      { code: 'crm:target:remove', name: '业绩目标删除' }
    ]
  },
  {
    routeName: 'crms_marketing_target',
    path: '/crms/marketing/target',
    file: 'src/views/crms/marketing/target/index.vue',
    perms: [
      { code: 'crm:campaign:add', name: '营销活动新增' },
      { code: 'crm:campaign:edit', name: '营销活动修改' },
      { code: 'crm:campaign:list', name: '营销活动查询' },
      { code: 'crm:campaign:query', name: '营销活动详情' },
      { code: 'crm:campaign:remove', name: '营销活动删除' },
      { code: 'crm:competitor:add', name: '竞争对手新增' },
      { code: 'crm:competitor:edit', name: '竞争对手修改' },
      { code: 'crm:competitor:list', name: '竞争对手查询' },
      { code: 'crm:competitor:query', name: '竞争对手详情' },
      { code: 'crm:competitor:remove', name: '竞争对手删除' },
      { code: 'crm:customer-care:add', name: '客户关怀新增' },
      { code: 'crm:customer-care:edit', name: '客户关怀修改' },
      { code: 'crm:customer-care:list', name: '客户关怀查询' },
      { code: 'crm:customer-care:query', name: '客户关怀详情' },
      { code: 'crm:customer-care:remove', name: '客户关怀删除' },
      { code: 'crm:email-task:add', name: '邮件群发新增' },
      { code: 'crm:email-task:audit', name: '邮件群发审核' },
      { code: 'crm:email-task:edit', name: '邮件群发修改' },
      { code: 'crm:email-task:list', name: '邮件群发查询' },
      { code: 'crm:email-task:query', name: '邮件群发详情' },
      { code: 'crm:email-task:remove', name: '邮件群发删除' },
      { code: 'crm:sms-task:add', name: '短信群发新增' },
      { code: 'crm:sms-task:audit', name: '短信群发审核' },
      { code: 'crm:sms-task:edit', name: '短信群发修改' },
      { code: 'crm:sms-task:list', name: '短信群发查询' },
      { code: 'crm:sms-task:query', name: '短信群发详情' },
      { code: 'crm:sms-task:remove', name: '短信群发删除' },
      { code: 'crm:target:add', name: '业绩目标新增' },
      { code: 'crm:target:edit', name: '业绩目标修改' },
      { code: 'crm:target:list', name: '业绩目标查询' },
      { code: 'crm:target:query', name: '业绩目标详情' },
      { code: 'crm:target:remove', name: '业绩目标删除' }
    ]
  },
  {
    routeName: 'crms_office_schedule',
    path: '/crms/office/schedule',
    file: 'src/views/crms/office/schedule/index.vue',
    perms: [
      { code: 'crm:schedule:add', name: '日程新增' },
      { code: 'crm:schedule:edit', name: '日程修改' },
      { code: 'crm:schedule:list', name: '日程查询' },
      { code: 'crm:schedule:query', name: '日程详情' },
      { code: 'crm:schedule:remove', name: '日程删除' },
      { code: 'crm:task:add', name: '任务新增' },
      { code: 'crm:task:edit', name: '任务修改' },
      { code: 'crm:task:list', name: '任务查询' },
      { code: 'crm:task:query', name: '任务详情' },
      { code: 'crm:task:remove', name: '任务删除' },
      { code: 'crm:work-report:add', name: '工作报告新增' },
      { code: 'crm:work-report:edit', name: '工作报告修改' },
      { code: 'crm:work-report:list', name: '工作报告查询' },
      { code: 'crm:work-report:query', name: '工作报告详情' },
      { code: 'crm:work-report:remove', name: '工作报告删除' }
    ]
  },
  {
    routeName: 'crms_office_task',
    path: '/crms/office/task',
    file: 'src/views/crms/office/task/index.vue',
    perms: [
      { code: 'crm:schedule:add', name: '日程新增' },
      { code: 'crm:schedule:edit', name: '日程修改' },
      { code: 'crm:schedule:list', name: '日程查询' },
      { code: 'crm:schedule:query', name: '日程详情' },
      { code: 'crm:schedule:remove', name: '日程删除' },
      { code: 'crm:task:add', name: '任务新增' },
      { code: 'crm:task:edit', name: '任务修改' },
      { code: 'crm:task:list', name: '任务查询' },
      { code: 'crm:task:query', name: '任务详情' },
      { code: 'crm:task:remove', name: '任务删除' },
      { code: 'crm:work-report:add', name: '工作报告新增' },
      { code: 'crm:work-report:edit', name: '工作报告修改' },
      { code: 'crm:work-report:list', name: '工作报告查询' },
      { code: 'crm:work-report:query', name: '工作报告详情' },
      { code: 'crm:work-report:remove', name: '工作报告删除' }
    ]
  },
  {
    routeName: 'crms_office_task_detail',
    path: '/crms/office/task/detail',
    file: 'src/views/crms/office/task/detail/index.vue',
    perms: [
      { code: 'crm:schedule:add', name: '日程新增' },
      { code: 'crm:schedule:edit', name: '日程修改' },
      { code: 'crm:schedule:list', name: '日程查询' },
      { code: 'crm:schedule:query', name: '日程详情' },
      { code: 'crm:schedule:remove', name: '日程删除' },
      { code: 'crm:task:add', name: '任务新增' },
      { code: 'crm:task:edit', name: '任务修改' },
      { code: 'crm:task:list', name: '任务查询' },
      { code: 'crm:task:query', name: '任务详情' },
      { code: 'crm:task:remove', name: '任务删除' },
      { code: 'crm:work-report:add', name: '工作报告新增' },
      { code: 'crm:work-report:edit', name: '工作报告修改' },
      { code: 'crm:work-report:list', name: '工作报告查询' },
      { code: 'crm:work-report:query', name: '工作报告详情' },
      { code: 'crm:work-report:remove', name: '工作报告删除' }
    ]
  },
  {
    routeName: 'crms_office_task_followup',
    path: '/crms/office/task/followup',
    file: 'src/views/crms/office/task/followup/index.vue',
    perms: [
      { code: 'crm:schedule:add', name: '日程新增' },
      { code: 'crm:schedule:edit', name: '日程修改' },
      { code: 'crm:schedule:list', name: '日程查询' },
      { code: 'crm:schedule:query', name: '日程详情' },
      { code: 'crm:schedule:remove', name: '日程删除' },
      { code: 'crm:task:add', name: '任务新增' },
      { code: 'crm:task:edit', name: '任务修改' },
      { code: 'crm:task:list', name: '任务查询' },
      { code: 'crm:task:query', name: '任务详情' },
      { code: 'crm:task:remove', name: '任务删除' },
      { code: 'crm:work-report:add', name: '工作报告新增' },
      { code: 'crm:work-report:edit', name: '工作报告修改' },
      { code: 'crm:work-report:list', name: '工作报告查询' },
      { code: 'crm:work-report:query', name: '工作报告详情' },
      { code: 'crm:work-report:remove', name: '工作报告删除' }
    ]
  },
  {
    routeName: 'crms_office_work-report',
    path: '/crms/office/work-report',
    file: 'src/views/crms/office/work-report/index.vue',
    perms: [
      { code: 'crm:schedule:add', name: '日程新增' },
      { code: 'crm:schedule:edit', name: '日程修改' },
      { code: 'crm:schedule:list', name: '日程查询' },
      { code: 'crm:schedule:query', name: '日程详情' },
      { code: 'crm:schedule:remove', name: '日程删除' },
      { code: 'crm:task:add', name: '任务新增' },
      { code: 'crm:task:edit', name: '任务修改' },
      { code: 'crm:task:list', name: '任务查询' },
      { code: 'crm:task:query', name: '任务详情' },
      { code: 'crm:task:remove', name: '任务删除' },
      { code: 'crm:work-report:add', name: '工作报告新增' },
      { code: 'crm:work-report:edit', name: '工作报告修改' },
      { code: 'crm:work-report:list', name: '工作报告查询' },
      { code: 'crm:work-report:query', name: '工作报告详情' },
      { code: 'crm:work-report:remove', name: '工作报告删除' }
    ]
  },
  {
    routeName: 'crms_opportunity_detail',
    path: '/crms/opportunity/detail',
    file: 'src/views/crms/opportunity/detail/index.vue',
    perms: [
      { code: 'crm:expense:add', name: '费用新增' },
      { code: 'crm:followup:add', name: '跟进新增' },
      { code: 'crm:opportunity:add', name: '商机新增' },
      { code: 'crm:opportunity:convert', name: '商机转换' },
      { code: 'crm:opportunity:edit', name: '商机修改' },
      { code: 'crm:opportunity:list', name: '商机查询' },
      { code: 'crm:opportunity:query', name: '商机详情' },
      { code: 'crm:opportunity:remove', name: '商机删除' },
      { code: 'crm:opportunity:transfer', name: '商机转移' },
      { code: 'crm:task:add', name: '任务新增' }
    ]
  },
  {
    routeName: 'crms_opportunity_list',
    path: '/crms/opportunity/list',
    file: 'src/views/crms/opportunity/list/index.vue',
    perms: [
      { code: 'crm:expense:add', name: '费用新增' },
      { code: 'crm:followup:add', name: '跟进新增' },
      { code: 'crm:opportunity:add', name: '商机新增' },
      { code: 'crm:opportunity:convert', name: '商机转换' },
      { code: 'crm:opportunity:edit', name: '商机修改' },
      { code: 'crm:opportunity:list', name: '商机查询' },
      { code: 'crm:opportunity:query', name: '商机详情' },
      { code: 'crm:opportunity:remove', name: '商机删除' },
      { code: 'crm:opportunity:transfer', name: '商机转移' },
      { code: 'crm:task:add', name: '任务新增' }
    ]
  },
  {
    routeName: 'crms_order_detail',
    path: '/crms/order/detail',
    file: 'src/views/crms/order/detail/index.vue',
    perms: [
      { code: 'crm:approval:revoke', name: '审批单撤销' },
      { code: 'crm:followup:add', name: '跟进新增' },
      { code: 'crm:order:add', name: '订单新增' },
      { code: 'crm:order:approve', name: '订单审批' },
      { code: 'crm:order:edit', name: '订单修改' },
      { code: 'crm:order:list', name: '订单查询' },
      { code: 'crm:order:query', name: '订单详情' },
      { code: 'crm:order:remove', name: '订单删除' },
      { code: 'crm:order:submit', name: '订单提交审批' },
      { code: 'crm:order:transfer', name: '订单转移' }
    ]
  },
  {
    routeName: 'crms_order_list',
    path: '/crms/order/list',
    file: 'src/views/crms/order/list/index.vue',
    perms: [
      { code: 'crm:approval:revoke', name: '审批单撤销' },
      { code: 'crm:followup:add', name: '跟进新增' },
      { code: 'crm:order:add', name: '订单新增' },
      { code: 'crm:order:approve', name: '订单审批' },
      { code: 'crm:order:edit', name: '订单修改' },
      { code: 'crm:order:list', name: '订单查询' },
      { code: 'crm:order:query', name: '订单详情' },
      { code: 'crm:order:remove', name: '订单删除' },
      { code: 'crm:order:submit', name: '订单提交审批' },
      { code: 'crm:order:transfer', name: '订单转移' }
    ]
  },
  {
    routeName: 'crms_record_call',
    path: '/crms/record/call',
    file: 'src/views/crms/record/call/index.vue',
    perms: [
      { code: 'crm:call-record:list', name: '通话记录查询' },
      { code: 'crm:call-record:query', name: '通话记录详情' },
      { code: 'crm:call-record:remove', name: '通话记录删除' },
      { code: 'crm:export-record:list', name: '导出记录查询' },
      { code: 'crm:export-record:query', name: '导出记录详情' },
      { code: 'crm:export-record:remove', name: '导出记录删除' },
      { code: 'crm:import-record:list', name: '导入记录查询' },
      { code: 'crm:import-record:query', name: '导入记录详情' },
      { code: 'crm:import-record:remove', name: '导入记录删除' },
      { code: 'crm:sms-record:list', name: '短信记录查询' },
      { code: 'crm:sms-record:query', name: '短信记录详情' },
      { code: 'crm:sms-record:remove', name: '短信记录删除' }
    ]
  },
  {
    routeName: 'crms_record_export',
    path: '/crms/record/export',
    file: 'src/views/crms/record/export/index.vue',
    perms: [
      { code: 'crm:call-record:list', name: '通话记录查询' },
      { code: 'crm:call-record:query', name: '通话记录详情' },
      { code: 'crm:call-record:remove', name: '通话记录删除' },
      { code: 'crm:export-record:list', name: '导出记录查询' },
      { code: 'crm:export-record:query', name: '导出记录详情' },
      { code: 'crm:export-record:remove', name: '导出记录删除' },
      { code: 'crm:import-record:list', name: '导入记录查询' },
      { code: 'crm:import-record:query', name: '导入记录详情' },
      { code: 'crm:import-record:remove', name: '导入记录删除' },
      { code: 'crm:sms-record:list', name: '短信记录查询' },
      { code: 'crm:sms-record:query', name: '短信记录详情' },
      { code: 'crm:sms-record:remove', name: '短信记录删除' }
    ]
  },
  {
    routeName: 'crms_record_sms',
    path: '/crms/record/sms',
    file: 'src/views/crms/record/sms/index.vue',
    perms: [
      { code: 'crm:call-record:list', name: '通话记录查询' },
      { code: 'crm:call-record:query', name: '通话记录详情' },
      { code: 'crm:call-record:remove', name: '通话记录删除' },
      { code: 'crm:export-record:list', name: '导出记录查询' },
      { code: 'crm:export-record:query', name: '导出记录详情' },
      { code: 'crm:export-record:remove', name: '导出记录删除' },
      { code: 'crm:import-record:list', name: '导入记录查询' },
      { code: 'crm:import-record:query', name: '导入记录详情' },
      { code: 'crm:import-record:remove', name: '导入记录删除' },
      { code: 'crm:sms-record:list', name: '短信记录查询' },
      { code: 'crm:sms-record:query', name: '短信记录详情' },
      { code: 'crm:sms-record:remove', name: '短信记录删除' }
    ]
  },
  {
    routeName: 'crms_request_list',
    path: '/crms/request/list',
    file: 'src/views/crms/request/list/index.vue',
    perms: [
      { code: 'crm:approval:add', name: '办工申请新增' },
      { code: 'crm:approval:approve', name: '办工申请审批' },
      { code: 'crm:approval:edit', name: '办工申请修改' },
      { code: 'crm:approval:list', name: '办工申请查询' },
      { code: 'crm:approval:query', name: '办工申请详情' },
      { code: 'crm:approval:remove', name: '办工申请删除' },
      { code: 'crm:approval:revoke', name: '办工申请撤销' }
    ]
  },
  {
    routeName: 'crms_stat_customer',
    path: '/crms/stat/customer',
    file: 'src/views/crms/stat/customer/index.vue',
    perms: [
      { code: 'crm:schedule:add', name: '日程新增' },
      { code: 'crm:schedule:edit', name: '日程修改' },
      { code: 'crm:schedule:list', name: '日程查询' },
      { code: 'crm:schedule:query', name: '日程详情' },
      { code: 'crm:schedule:remove', name: '日程删除' },
      { code: 'crm:stat:view', name: '统计查看' },
      { code: 'crm:task:add', name: '任务新增' },
      { code: 'crm:task:edit', name: '任务修改' },
      { code: 'crm:task:list', name: '任务查询' },
      { code: 'crm:task:query', name: '任务详情' },
      { code: 'crm:task:remove', name: '任务删除' },
      { code: 'crm:work-report:add', name: '工作报告新增' },
      { code: 'crm:work-report:edit', name: '工作报告修改' },
      { code: 'crm:work-report:list', name: '工作报告查询' },
      { code: 'crm:work-report:query', name: '工作报告详情' },
      { code: 'crm:work-report:remove', name: '工作报告删除' }
    ]
  },
  {
    routeName: 'crms_stat_performance',
    path: '/crms/stat/performance',
    file: 'src/views/crms/stat/performance/index.vue',
    perms: [
      { code: 'crm:schedule:add', name: '日程新增' },
      { code: 'crm:schedule:edit', name: '日程修改' },
      { code: 'crm:schedule:list', name: '日程查询' },
      { code: 'crm:schedule:query', name: '日程详情' },
      { code: 'crm:schedule:remove', name: '日程删除' },
      { code: 'crm:stat:view', name: '统计查看' },
      { code: 'crm:task:add', name: '任务新增' },
      { code: 'crm:task:edit', name: '任务修改' },
      { code: 'crm:task:list', name: '任务查询' },
      { code: 'crm:task:query', name: '任务详情' },
      { code: 'crm:task:remove', name: '任务删除' },
      { code: 'crm:work-report:add', name: '工作报告新增' },
      { code: 'crm:work-report:edit', name: '工作报告修改' },
      { code: 'crm:work-report:list', name: '工作报告查询' },
      { code: 'crm:work-report:query', name: '工作报告详情' },
      { code: 'crm:work-report:remove', name: '工作报告删除' }
    ]
  },
  {
    routeName: 'crms_stat_process',
    path: '/crms/stat/process',
    file: 'src/views/crms/stat/process/index.vue',
    perms: [
      { code: 'crm:schedule:add', name: '日程新增' },
      { code: 'crm:schedule:edit', name: '日程修改' },
      { code: 'crm:schedule:list', name: '日程查询' },
      { code: 'crm:schedule:query', name: '日程详情' },
      { code: 'crm:schedule:remove', name: '日程删除' },
      { code: 'crm:stat:view', name: '统计查看' },
      { code: 'crm:task:add', name: '任务新增' },
      { code: 'crm:task:edit', name: '任务修改' },
      { code: 'crm:task:list', name: '任务查询' },
      { code: 'crm:task:query', name: '任务详情' },
      { code: 'crm:task:remove', name: '任务删除' },
      { code: 'crm:work-report:add', name: '工作报告新增' },
      { code: 'crm:work-report:edit', name: '工作报告修改' },
      { code: 'crm:work-report:list', name: '工作报告查询' },
      { code: 'crm:work-report:query', name: '工作报告详情' },
      { code: 'crm:work-report:remove', name: '工作报告删除' }
    ]
  },
  {
    routeName: 'crms_stat_rank',
    path: '/crms/stat/rank',
    file: 'src/views/crms/stat/rank/index.vue',
    perms: [
      { code: 'crm:schedule:add', name: '日程新增' },
      { code: 'crm:schedule:edit', name: '日程修改' },
      { code: 'crm:schedule:list', name: '日程查询' },
      { code: 'crm:schedule:query', name: '日程详情' },
      { code: 'crm:schedule:remove', name: '日程删除' },
      { code: 'crm:stat:view', name: '统计查看' },
      { code: 'crm:task:add', name: '任务新增' },
      { code: 'crm:task:edit', name: '任务修改' },
      { code: 'crm:task:list', name: '任务查询' },
      { code: 'crm:task:query', name: '任务详情' },
      { code: 'crm:task:remove', name: '任务删除' },
      { code: 'crm:work-report:add', name: '工作报告新增' },
      { code: 'crm:work-report:edit', name: '工作报告修改' },
      { code: 'crm:work-report:list', name: '工作报告查询' },
      { code: 'crm:work-report:query', name: '工作报告详情' },
      { code: 'crm:work-report:remove', name: '工作报告删除' }
    ]
  },
  {
    routeName: 'crms_stat_report_work-report-detail',
    path: '/crms/stat/report/work-report-detail',
    file: 'src/views/crms/stat/report/work-report-detail/index.vue',
    perms: [
      { code: 'crm:schedule:add', name: '日程新增' },
      { code: 'crm:schedule:edit', name: '日程修改' },
      { code: 'crm:schedule:list', name: '日程查询' },
      { code: 'crm:schedule:query', name: '日程详情' },
      { code: 'crm:schedule:remove', name: '日程删除' },
      { code: 'crm:task:add', name: '任务新增' },
      { code: 'crm:task:edit', name: '任务修改' },
      { code: 'crm:task:list', name: '任务查询' },
      { code: 'crm:task:query', name: '任务详情' },
      { code: 'crm:task:remove', name: '任务删除' },
      { code: 'crm:work-report:add', name: '工作报告新增' },
      { code: 'crm:work-report:edit', name: '工作报告修改' },
      { code: 'crm:work-report:list', name: '工作报告查询' },
      { code: 'crm:work-report:query', name: '工作报告详情' },
      { code: 'crm:work-report:remove', name: '工作报告删除' }
    ]
  },
  {
    routeName: 'crms_stat_summary',
    path: '/crms/stat/summary',
    file: 'src/views/crms/stat/summary/index.vue',
    perms: [
      { code: 'crm:schedule:add', name: '日程新增' },
      { code: 'crm:schedule:edit', name: '日程修改' },
      { code: 'crm:schedule:list', name: '日程查询' },
      { code: 'crm:schedule:query', name: '日程详情' },
      { code: 'crm:schedule:remove', name: '日程删除' },
      { code: 'crm:stat:view', name: '统计查看' },
      { code: 'crm:task:add', name: '任务新增' },
      { code: 'crm:task:edit', name: '任务修改' },
      { code: 'crm:task:list', name: '任务查询' },
      { code: 'crm:task:query', name: '任务详情' },
      { code: 'crm:task:remove', name: '任务删除' },
      { code: 'crm:work-report:add', name: '工作报告新增' },
      { code: 'crm:work-report:edit', name: '工作报告修改' },
      { code: 'crm:work-report:list', name: '工作报告查询' },
      { code: 'crm:work-report:query', name: '工作报告详情' },
      { code: 'crm:work-report:remove', name: '工作报告删除' }
    ]
  },
  {
    routeName: 'crms_stat_target-achievement',
    path: '/crms/stat/target-achievement',
    file: 'src/views/crms/stat/target-achievement/index.vue',
    perms: [
      { code: 'crm:campaign:add', name: '营销活动新增' },
      { code: 'crm:campaign:edit', name: '营销活动修改' },
      { code: 'crm:campaign:list', name: '营销活动查询' },
      { code: 'crm:campaign:query', name: '营销活动详情' },
      { code: 'crm:campaign:remove', name: '营销活动删除' },
      { code: 'crm:competitor:add', name: '竞争对手新增' },
      { code: 'crm:competitor:edit', name: '竞争对手修改' },
      { code: 'crm:competitor:list', name: '竞争对手查询' },
      { code: 'crm:competitor:query', name: '竞争对手详情' },
      { code: 'crm:competitor:remove', name: '竞争对手删除' },
      { code: 'crm:customer-care:add', name: '客户关怀新增' },
      { code: 'crm:customer-care:edit', name: '客户关怀修改' },
      { code: 'crm:customer-care:list', name: '客户关怀查询' },
      { code: 'crm:customer-care:query', name: '客户关怀详情' },
      { code: 'crm:customer-care:remove', name: '客户关怀删除' },
      { code: 'crm:email-task:add', name: '邮件群发新增' },
      { code: 'crm:email-task:audit', name: '邮件群发审核' },
      { code: 'crm:email-task:edit', name: '邮件群发修改' },
      { code: 'crm:email-task:list', name: '邮件群发查询' },
      { code: 'crm:email-task:query', name: '邮件群发详情' },
      { code: 'crm:email-task:remove', name: '邮件群发删除' },
      { code: 'crm:schedule:add', name: '日程新增' },
      { code: 'crm:schedule:edit', name: '日程修改' },
      { code: 'crm:schedule:list', name: '日程查询' },
      { code: 'crm:schedule:query', name: '日程详情' },
      { code: 'crm:schedule:remove', name: '日程删除' },
      { code: 'crm:sms-task:add', name: '短信群发新增' },
      { code: 'crm:sms-task:audit', name: '短信群发审核' },
      { code: 'crm:sms-task:edit', name: '短信群发修改' },
      { code: 'crm:sms-task:list', name: '短信群发查询' },
      { code: 'crm:sms-task:query', name: '短信群发详情' },
      { code: 'crm:sms-task:remove', name: '短信群发删除' },
      { code: 'crm:stat:view', name: '统计查看' },
      { code: 'crm:target:add', name: '业绩目标新增' },
      { code: 'crm:target:edit', name: '业绩目标修改' },
      { code: 'crm:target:list', name: '业绩目标查询' },
      { code: 'crm:target:query', name: '业绩目标详情' },
      { code: 'crm:target:remove', name: '业绩目标删除' },
      { code: 'crm:task:add', name: '任务新增' },
      { code: 'crm:task:edit', name: '任务修改' },
      { code: 'crm:task:list', name: '任务查询' },
      { code: 'crm:task:query', name: '任务详情' },
      { code: 'crm:task:remove', name: '任务删除' },
      { code: 'crm:work-report:add', name: '工作报告新增' },
      { code: 'crm:work-report:edit', name: '工作报告修改' },
      { code: 'crm:work-report:list', name: '工作报告查询' },
      { code: 'crm:work-report:query', name: '工作报告详情' },
      { code: 'crm:work-report:remove', name: '工作报告删除' }
    ]
  },
  {
    routeName: 'crms_work-order_detail',
    path: '/crms/work-order/detail',
    file: 'src/views/crms/work-order/detail/index.vue',
    perms: [
      { code: 'crm:work-order:add', name: '工单新增' },
      { code: 'crm:work-order:edit', name: '工单修改' },
      { code: 'crm:work-order:list', name: '工单查询' },
      { code: 'crm:work-order:query', name: '工单详情' },
      { code: 'crm:work-order:remove', name: '工单删除' }
    ]
  },
  {
    routeName: 'crms_work-order_list',
    path: '/crms/work-order/list',
    file: 'src/views/crms/work-order/list/index.vue',
    perms: [
      { code: 'crm:work-order:add', name: '工单新增' },
      { code: 'crm:work-order:edit', name: '工单修改' },
      { code: 'crm:work-order:list', name: '工单查询' },
      { code: 'crm:work-order:query', name: '工单详情' },
      { code: 'crm:work-order:remove', name: '工单删除' }
    ]
  },
  {
    routeName: 'demo_demo',
    path: '/demo/demo',
    file: 'src/views/_common/demo/demo_m/demo/index.vue',
    perms: [
      { code: 'demo:demo:add', name: null },
      { code: 'demo:demo:edit', name: null },
      { code: 'demo:demo:export', name: null },
      { code: 'demo:demo:remove', name: null }
    ]
  },
  {
    routeName: 'demo_demo_m_demo',
    path: '/demo/demo/m/demo',
    file: 'src/views/_common/demo/demo_m/demo/index.vue',
    perms: [
      { code: 'demo:demo:add', name: null },
      { code: 'demo:demo:edit', name: null },
      { code: 'demo:demo:export', name: null },
      { code: 'demo:demo:remove', name: null }
    ]
  },
  {
    routeName: 'demo_demo_m_tree',
    path: '/demo/demo/m/tree',
    file: 'src/views/_common/demo/demo_m/tree/index.vue',
    perms: [
      { code: 'demo:tree:add', name: null },
      { code: 'demo:tree:edit', name: null },
      { code: 'demo:tree:remove', name: null }
    ]
  },
  {
    routeName: 'monitor_monitor_m_online',
    path: '/monitor/monitor/m/online',
    file: 'src/views/_common/monitor/monitor_m/online/index.vue',
    perms: [
      { code: 'monitor:logininfor:export', name: null },
      { code: 'monitor:logininfor:remove', name: null },
      { code: 'monitor:online:forceLogout', name: null }
    ]
  },
  {
    routeName: 'monitor_monitor_m_operlog',
    path: '/monitor/monitor/m/operlog',
    file: 'src/views/_common/monitor/monitor_m/operlog/index.vue',
    perms: [
      { code: 'monitor:operlog:export', name: null },
      { code: 'monitor:operlog:remove', name: null }
    ]
  },
  {
    routeName: 'monitor_monitor_m_scheduler',
    path: '/monitor/monitor/m/scheduler',
    file: 'src/views/_common/monitor/monitor_m/scheduler/index.vue',
    perms: [
      { code: 'monitor:scheduler:add', name: null },
      { code: 'monitor:scheduler:delete', name: null },
      { code: 'monitor:scheduler:edit', name: null },
      { code: 'monitor:scheduler:execute', name: null },
      { code: 'monitor:scheduler:export', name: null },
      { code: 'monitor:scheduler:log:clean', name: null },
      { code: 'monitor:scheduler:log:delete', name: null },
      { code: 'monitor:scheduler:log:export', name: null },
      { code: 'monitor:scheduler:log:view', name: null },
      { code: 'monitor:scheduler:pause', name: null },
      { code: 'monitor:scheduler:resume', name: null },
      { code: 'monitor:scheduler:statistic', name: null }
    ]
  },
  {
    routeName: 'monitor_monitor_m_websocket',
    path: '/monitor/monitor/m/websocket',
    file: 'src/views/_common/monitor/monitor_m/websocket/index.vue',
    perms: [{ code: 'monitor:online:forceLogout', name: null }]
  },
  {
    routeName: 'role_role',
    path: '/role/role',
    file: 'src/views/_business/role/role/index.vue',
    perms: [
      { code: 'system:role:add', name: '新增角色' },
      { code: 'system:role:edit', name: '修改角色' },
      { code: 'system:role:export', name: '导出角色' },
      { code: 'system:role:query', name: '角色查询' },
      { code: 'system:role:remove', name: '删除角色' }
    ]
  },
  {
    routeName: 'system_system_temp_migrate_client',
    path: '/system/system/temp/migrate/client',
    file: 'src/views/_common/system/system_temp_migrate/client/index.vue',
    perms: [
      { code: 'system:client:add', name: null },
      { code: 'system:client:edit', name: null },
      { code: 'system:client:export', name: null },
      { code: 'system:client:remove', name: null }
    ]
  },
  {
    routeName: 'system_system_temp_migrate_config',
    path: '/system/system/temp/migrate/config',
    file: 'src/views/_common/system/system_temp_migrate/config/index.vue',
    perms: [
      { code: 'system:config:add', name: null },
      { code: 'system:config:edit', name: null },
      { code: 'system:config:export', name: null },
      { code: 'system:config:remove', name: null }
    ]
  },
  {
    routeName: 'system_system_temp_migrate_context-menu',
    path: '/system/system/temp/migrate/context-menu',
    file: 'src/views/_common/system/system_temp_migrate/context-menu/index.vue',
    perms: [
      { code: 'system:contextMenu:add', name: null },
      { code: 'system:contextMenu:edit', name: null },
      { code: 'system:contextMenu:remove', name: null }
    ]
  },
  {
    routeName: 'system_system_temp_migrate_dept',
    path: '/system/system/temp/migrate/dept',
    file: 'src/views/_common/system/system_temp_migrate/dept/index.vue',
    perms: [
      { code: 'system:dept:add', name: null },
      { code: 'system:dept:edit', name: null },
      { code: 'system:dept:import', name: null },
      { code: 'system:dept:remove', name: null }
    ]
  },
  {
    routeName: 'system_system_temp_migrate_dict',
    path: '/system/system/temp/migrate/dict',
    file: 'src/views/_common/system/system_temp_migrate/dict/index.vue',
    perms: [
      { code: 'system:dict:add', name: null },
      { code: 'system:dict:edit', name: null },
      { code: 'system:dict:export', name: null },
      { code: 'system:dict:remove', name: null },
      { code: 'system:user:add', name: null },
      { code: 'system:user:export', name: null },
      { code: 'system:user:remove', name: null }
    ]
  },
  {
    routeName: 'system_system_temp_migrate_menu',
    path: '/system/system/temp/migrate/menu',
    file: 'src/views/_common/system/system_temp_migrate/menu/index.vue',
    perms: [
      { code: 'system:menu:add', name: null },
      { code: 'system:menu:edit', name: null },
      { code: 'system:menu:remove', name: null }
    ]
  },
  {
    routeName: 'system_system_temp_migrate_menu-type',
    path: '/system/system/temp/migrate/menu-type',
    file: 'src/views/_common/system/system_temp_migrate/menu-type/index.vue',
    perms: [
      { code: 'system:menuType:add', name: null },
      { code: 'system:menuType:copy', name: null },
      { code: 'system:menuType:edit', name: null },
      { code: 'system:menuType:remove', name: null },
      { code: 'system:menuType:setDefault', name: null }
    ]
  },
  {
    routeName: 'system_system_temp_migrate_notice',
    path: '/system/system/temp/migrate/notice',
    file: 'src/views/_common/system/system_temp_migrate/notice/index.vue',
    perms: [
      { code: 'system:notice:add', name: null },
      { code: 'system:notice:edit', name: null },
      { code: 'system:notice:query', name: null },
      { code: 'system:notice:remove', name: null }
    ]
  },
  {
    routeName: 'system_system_temp_migrate_oss',
    path: '/system/system/temp/migrate/oss',
    file: 'src/views/_common/system/system_temp_migrate/oss/index.vue',
    perms: [
      { code: 'system:oss:delete', name: null },
      { code: 'system:oss:download', name: null }
    ]
  },
  {
    routeName: 'system_system_temp_migrate_oss-config',
    path: '/system/system/temp/migrate/oss-config',
    file: 'src/views/_common/system/system_temp_migrate/oss-config/index.vue',
    perms: [
      { code: 'system:ossConfig:add', name: null },
      { code: 'system:ossConfig:edit', name: null },
      { code: 'system:ossConfig:remove', name: null }
    ]
  },
  {
    routeName: 'system_system_temp_migrate_post',
    path: '/system/system/temp/migrate/post',
    file: 'src/views/_common/system/system_temp_migrate/post/index.vue',
    perms: [
      { code: 'system:post:add', name: null },
      { code: 'system:post:edit', name: null },
      { code: 'system:post:export', name: null },
      { code: 'system:post:remove', name: null }
    ]
  },
  {
    routeName: 'system_system_temp_migrate_role',
    path: '/system/system/temp/migrate/role',
    file: 'src/views/_common/system/system_temp_migrate/role/index.vue',
    perms: [
      { code: 'system:role:add', name: null },
      { code: 'system:role:edit', name: null },
      { code: 'system:role:export', name: null },
      { code: 'system:role:remove', name: null }
    ]
  },
  {
    routeName: 'system_system_temp_migrate_tenant',
    path: '/system/system/temp/migrate/tenant',
    file: 'src/views/_common/system/system_temp_migrate/tenant/index.vue',
    perms: [
      { code: 'system:tenant:add', name: null },
      { code: 'system:tenant:delete', name: null },
      { code: 'system:tenant:edit', name: null },
      { code: 'system:tenant:export', name: null }
    ]
  },
  {
    routeName: 'system_system_temp_migrate_tenant-package',
    path: '/system/system/temp/migrate/tenant-package',
    file: 'src/views/_common/system/system_temp_migrate/tenant-package/index.vue',
    perms: [
      { code: 'system:tenantPackage:add', name: null },
      { code: 'system:tenantPackage:edit', name: null },
      { code: 'system:tenantPackage:export', name: null },
      { code: 'system:tenantPackage:remove', name: null }
    ]
  },
  {
    routeName: 'system_system_temp_migrate_user',
    path: '/system/system/temp/migrate/user',
    file: 'src/views/_common/system/system_temp_migrate/user/index.vue',
    perms: [
      { code: 'system:user:add', name: null },
      { code: 'system:user:edit', name: null },
      { code: 'system:user:export', name: null },
      { code: 'system:user:import', name: null },
      { code: 'system:user:remove', name: null },
      { code: 'system:user:resetPwd', name: null }
    ]
  },
  {
    routeName: 'system-design',
    path: '/system-design',
    file: 'src/views/_business/system-design/index.vue',
    perms: [
      { code: 'system:systemDesign:add', name: null },
      { code: 'system:systemDesign:edit', name: null },
      { code: 'system:systemDesign:remove', name: null }
    ]
  },
  {
    routeName: 'tool_tool_gen',
    path: '/tool/tool/gen',
    file: 'src/views/_business/tool/tool/gen/index.vue',
    perms: [
      { code: 'tool:gen:delete', name: null },
      { code: 'tool:gen:edit', name: null },
      { code: 'tool:gen:genCode', name: null },
      { code: 'tool:gen:preview', name: null },
      { code: 'tool:gen:refresh', name: null }
    ]
  },
  {
    routeName: 'tools_tools_dictionary',
    path: '/tools/tools/dictionary',
    file: 'src/views/_business/tools/tools/dictionary/index.vue',
    perms: [
      { code: 'system:dict:add', name: '新增字典' },
      { code: 'system:dict:edit', name: '修改字典' },
      { code: 'system:dict:export', name: '导出字典' },
      { code: 'system:dict:query', name: '字典查询' },
      { code: 'system:dict:remove', name: '删除字典' }
    ]
  },
  {
    routeName: 'user',
    path: '/user',
    file: 'src/views/_business/user/index.vue',
    perms: [
      { code: 'system:user:add', name: '新增用户' },
      { code: 'system:user:edit', name: '修改用户' },
      { code: 'system:user:export', name: '导出用户' },
      { code: 'system:user:import', name: '导入用户' },
      { code: 'system:user:query', name: '用户查询' },
      { code: 'system:user:remove', name: '删除用户' },
      { code: 'system:user:resetPwd', name: '重置密码' }
    ]
  }
];

/** 路由名 -> 该页面的按钮权限点（便于按 route_name 直接查） */
export const PAGE_PERMS_BY_ROUTE: Record<string, PagePermEntry> = PAGE_PERMS.reduce(
  (acc, cur) => {
    acc[cur.routeName] = cur;
    return acc;
  },
  {} as Record<string, PagePermEntry>
);
