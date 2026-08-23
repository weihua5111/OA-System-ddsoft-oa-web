/**
 * 前后端API路径映射文件
 * 统一所有前端API对接后端RuoYi-Vue-Plus-5.X
 *
 * 使用方法：在各模块的api.ts中引用此文件的常量
 */

// ========== CMS内容管理 ==========
export const CMS_API = {
  // 文章管理
  ARTICLE_LIST: '/cms/article/list',
  ARTICLE_DETAIL: '/cms/article',
  ARTICLE_CREATE: '/cms/article',
  ARTICLE_UPDATE: '/cms/article',
  ARTICLE_DELETE: '/cms/article',

  // 分类管理
  CATEGORY_LIST: '/cms/category/list',
  CATEGORY_TREE: '/cms/category/tree',
  CATEGORY_DETAIL: '/cms/category',
  CATEGORY_CREATE: '/cms/category',
  CATEGORY_UPDATE: '/cms/category',
  CATEGORY_DELETE: '/cms/category',

  // 站点管理
  SITE_LIST: '/cms/site/list',
  SITE_DETAIL: '/cms/site',
  SITE_CREATE: '/cms/site',
  SITE_UPDATE: '/cms/site',
  SITE_DELETE: '/cms/site',

  // 轮播图管理
  CAROUSEL_LIST: '/cms/carousel/list',
  CAROUSEL_DETAIL: '/cms/carousel',
  CAROUSEL_CREATE: '/cms/carousel',
  CAROUSEL_UPDATE: '/cms/carousel',
  CAROUSEL_DELETE: '/cms/carousel',
  CAROUSEL_TOGGLE: '/cms/carousel/toggleEnabled',

  // 合作伙伴
  PARTNER_LIST: '/cms/partner/list',
  PARTNER_DETAIL: '/cms/partner',
  PARTNER_CREATE: '/cms/partner',
  PARTNER_UPDATE: '/cms/partner',
  PARTNER_DELETE: '/cms/partner',
  PARTNER_TOGGLE: '/cms/partner/toggleEnabled',

  // 友链管理
  LINK_LIST: '/cms/link/list',
  LINK_DETAIL: '/cms/link',
  LINK_CREATE: '/cms/link',
  LINK_UPDATE: '/cms/link',
  LINK_DELETE: '/cms/link',

  // 留言管理
  MESSAGE_LIST: '/cms/message/list',
  MESSAGE_DETAIL: '/cms/message',
  MESSAGE_CREATE: '/cms/message',
  MESSAGE_REPLY: '/cms/message/reply',
  MESSAGE_AUDIT: '/cms/message/audit',
  MESSAGE_BATCH_AUDIT: '/cms/message/batch/audit',
  MESSAGE_DELETE: '/cms/message',

  // SEO配置
  SEO_LIST: '/cms/seo/list',
  SEO_DETAIL: '/cms/seo',
  SEO_CREATE: '/cms/seo',
  SEO_UPDATE: '/cms/seo',
  SEO_DELETE: '/cms/seo',

  // 域名配置
  DOMAIN_LIST: '/cms/domain/list',
  DOMAIN_DETAIL: '/cms/domain',
  DOMAIN_CREATE: '/cms/domain',
  DOMAIN_UPDATE: '/cms/domain',
  DOMAIN_DELETE: '/cms/domain',
  DOMAIN_VERIFY: '/cms/domain/verify',

  // 备案配置
  BEIAN_LIST: '/cms/beian/list',
  BEIAN_DETAIL: '/cms/beian',
  BEIAN_CREATE: '/cms/beian',
  BEIAN_UPDATE: '/cms/beian',
  BEIAN_DELETE: '/cms/beian',

  // 党员管理
  PARTY_MEMBER_LIST: '/cms/party/member/list',
  PARTY_MEMBER_DETAIL: '/cms/party/member',
};

// ========== BI统计 ==========
export const BI_API = {
  DASHBOARD: '/bi/dashboard',
  OVERVIEW: '/bi/overview',
  PROJECT_STATUS: '/bi/project/status',
  PROJECT_TREND: '/bi/project/trend',
  PROJECT_CATEGORY: '/bi/project/category',
  PROJECT_PROGRESS: '/bi/project/progress',
  TASK_STATUS: '/bi/task/status',
  TASK_PRIORITY: '/bi/task/priority',
  TASK_TREND: '/bi/task/trend',
  TEAM_EFFICIENCY: '/bi/team/efficiency',
  TEAM_WORKLOAD: '/bi/team/workload',
};

// ========== 业务配置 ==========
export const BUSINESS_API = {
  // 业务配置
  CONFIG_LIST: '/business/config/list',
  CONFIG_DETAIL: '/business/config',
  CONFIG_CREATE: '/business/config',
  CONFIG_UPDATE: '/business/config',
  CONFIG_DELETE: '/business/config',

  // 业务专题
  SERVICE_SPECIAL_LIST: '/business/special/service/list',
  WORK_SPECIAL_LIST: '/business/special/work/list',
  APP_SPECIAL_LIST: '/business/special/app/list',
  SPECIAL_SAVE: '/business/special',
  SPECIAL_DELETE: '/business/special',
  SPECIAL_LOGIN_CONFIG: '/business/special/login-config',
};

// ========== 产品/价格/服务 ==========
export const MARKET_API = {
  // 产品管理
  PRODUCT_LIST: '/market/product/list',
  PRODUCT_DETAIL: '/market/product',
  PRODUCT_SAVE: '/market/product',
  PRODUCT_UPDATE: '/market/product',
  PRODUCT_DELETE: '/market/product',
  PRODUCT_COPY: '/market/product',
  PRODUCT_CATEGORY_LIST: '/market/product/category/list',
  PRODUCT_CATEGORY_SAVE: '/market/product/category',

  // 价格管理
  PRICE_LIST: '/market/product/price/list',
  PRICE_DETAIL: '/market/product/price',
  PRICE_SAVE: '/market/product/price',
  PRICE_UPDATE: '/market/product/price',
  PRICE_DELETE: '/market/product/price',
  PRICE_COPY: '/market/product/price',
  PRICE_STATUS: '/market/product/price',

  // 订单管理
  ORDER_LIST: '/market/product/order/list',
  ORDER_DETAIL: '/market/product/order',
  ORDER_PAY: '/market/product/order/pay',
  ORDER_REFUND: '/market/product/order/refund',
  ORDER_WRITEOFF: '/market/product/order/writeoff',
  ORDER_EXPORT: '/market/product/order/export',

  // 服务专题
  SERVICE_LIST: '/market/service/list',
  SERVICE_DETAIL: '/market/service',
  SERVICE_SAVE: '/market/service',

  // 栏目分类
  COLUMN_LIST: '/market/column/list',
  CLASS_LIST: '/market/class/list',
};

// ========== OA办公 ==========
export const OA_API = {
  // 任务管理
  TASK_LIST: '/oa/task/list',
  TASK_DETAIL: '/oa/task/detail',
  TASK_CREATE: '/oa/task',
  TASK_UPDATE: '/oa/task',
  TASK_DELETE: '/oa/task',
  TASK_STATISTICS: '/oa/task/statistics',

  // 会议管理
  MEETING_LIST: '/oa/meeting/list',
  MEETING_DETAIL: '/oa/meeting',
  MEETING_CREATE: '/oa/meeting',
  MEETING_UPDATE: '/oa/meeting',
  MEETING_DELETE: '/oa/meeting',
  MEETING_ROOM_LIST: '/oa/meeting/room/list',
  MEETING_ROOM_SAVE: '/oa/meeting/room',
  MEETING_SIGNUP_LIST: '/oa/meeting/signup/list',
  MEETING_MINUTES_LIST: '/oa/meeting/minutes/list',

  // 合同管理
  CONTRACT_LIST: '/oa/contract/list',
  CONTRACT_DETAIL: '/oa/contract',
  CONTRACT_SAVE: '/oa/contract',
  CONTRACT_UPDATE: '/oa/contract',
  CONTRACT_DELETE: '/oa/contract',
  CONTRACT_NO: '/oa/contract/no',
  CONTRACT_STATISTICS: '/oa/contract/statistics',
  CONTRACT_STATISTICS_PRICE: '/oa/contract/statistics/price',
  CONTRACT_STATISTICS_YEAR: '/oa/contract/statistics/yearCount',
  CONTRACT_TYPE_LIST: '/oa/contract/type/list',

  // 招聘管理
  RECRUIT_POST_LIST: '/recruit/post/list',
  RECRUIT_POST_DETAIL: '/recruit/post',
  RECRUIT_POST_SAVE: '/recruit/post',
  RECRUIT_POST_UPDATE: '/recruit/post',
  RECRUIT_POST_DELETE: '/recruit/post',
  RECRUIT_POST_PUBLISH: '/recruit/post',
  RECRUIT_RESUME_LIST: '/recruit/resume/list',
  RECRUIT_RESUME_DETAIL: '/recruit/resume',
  RECRUIT_RESUME_SAVE: '/recruit/resume',
  RECRUIT_RESUME_AUDIT: '/recruit/resume/audit',
};

// ========== 人员管理 ==========
export const PERSONNEL_API = {
  // 员工列表
  USER_LIST: '/system/user/list',
  USER_DETAIL: '/system/user',
  USER_SAVE: '/system/user',
  USER_UPDATE: '/system/user',
  USER_DELETE: '/system/user',

  // 个人档案
  USER_PROFILE: '/system/user/profile',
  USER_EDUCATION_SAVE: '/system/user/education',
  USER_JOB_SAVE: '/system/user/job',
  USER_CONTACT_SAVE: '/system/user/contact',
  USER_OTHER_SAVE: '/system/user/other',

  // 工资表
  PAYROLL_LIST: '/personnel/payroll/list',
  PAYROLL_DETAIL: '/personnel/payroll',
  PAYROLL_SAVE: '/personnel/payroll',
  PAYROLL_PUBLISH: '/personnel/payroll/publish',
  PAYROLL_DELETE: '/personnel/payroll',

  // 合同
  CONTRACT_LIST: '/personnel/contract/list',
  CONTRACT_SAVE: '/personnel/contract',
  CONTRACT_DELETE: '/personnel/contract',
};

// ========== 工作小结 ==========
export const DOC_SUM_API = {
  DAY_LIST: '/oa/doc-sum/day/list',
  WEEK_LIST: '/oa/doc-sum/week/list',
  MONTH_LIST: '/oa/doc-sum/month/list',
  QUARTER_LIST: '/oa/doc-sum/quarter/list',
  DAY_UPDATE: '/oa/doc-sum/day',
  WEEK_UPDATE: '/oa/doc-sum/week',
};

// ========== 文件管理 ==========
export const FILE_API = {
  // 文件管理器
  FILE_LIST: '/admin/file_manager/list',
  FILE_DETAIL: '/admin/file_manager/detail',
  FILE_CREATE: '/admin/file_manager',
  FILE_UPDATE: '/admin/file_manager',
  FILE_DELETE: '/admin/file_manager',
  FILE_MOVE: '/admin/file_manager/move',
  FILE_COPY: '/admin/file_manager/copy',
  FILE_SEARCH: '/admin/file_manager/search',
  FILE_SHARE: '/admin/file_manager/share',
  FILE_FAVORITE: '/admin/file_manager/favorite',
  FILE_RECENT: '/admin/file_manager/recent',
  FILE_CHILD: '/admin/file_manager/child',

  // 回收站
  RECYCLE_LIST: '/admin/file_manager_del/list',
  RECYCLE_RESTORE: '/admin/file_manager_del/restore',
  RECYCLE_DELETE: '/admin/file_manager_del/delete',

  // 文件日志
  FILE_LOG_LIST: '/admin/file_manager_log/list',

  // 文件上传
  FILE_UPLOAD: '/admin/file_upload',

  // 文件库设置
  LIBRARY_LIST: '/admin/file_manager/haoFileManagerSetting/list',
  LIBRARY_DETAIL: '/admin/file_manager/haoFileManagerSetting',
  LIBRARY_SAVE: '/admin/file_manager/haoFileManagerSetting',

  // 文件权限
  FILE_AUTH_LIST: '/admin/file_auth_manager/list',
  FILE_AUTH_SAVE: '/admin/file_auth_manager',

  // 文件完整性检查
  INTEGRITY_CHECK: '/admin/file_integrity/check',
  INTEGRITY_REPAIR: '/admin/file_integrity/repair',

  // Office预览
  OFFICE_PREVIEW: '/fe/file/office/preview',
  PDF_PREVIEW: '/fe/file/office/pdf',
  EXCEL_PREVIEW: '/fe/file/office/excel',
};

// ========== 知识库/文库 ==========
export const LIBRARY_API = {
  LIBRARY_LIST: '/library/list',
  LIBRARY_DETAIL: '/library',
  LIBRARY_SAVE: '/library',
  LIBRARY_DELETE: '/library',
  LIBRARY_DOCUMENT_LIST: '/library/document/list',
  LIBRARY_DOCUMENT_SAVE: '/library/document',

  // 电子书
  EBOOK_LIST: '/library/ebook/list',
  EBOOK_DETAIL: '/library/ebook',
  EBOOK_SAVE: '/library/ebook',
  EBOOK_DELETE: '/library/ebook',
};

// ========== 监控 ==========
export const MONITOR_API = {
  // 日志
  LOG_LIST: '/monitor/log/list',
  LOG_DETAIL: '/monitor/log',
  LOG_DOWNLOAD: '/monitor/log/download',

  // 告警
  ALERT_LIST: '/monitor/alert/list',
  ALERT_DETAIL: '/monitor/alert',
  ALERT_SAVE: '/monitor/alert',
  ALERT_DELETE: '/monitor/alert',
  ALERT_IGNORE: '/monitor/alert/ignore',

  // 连接池
  CONNECTION_POOL_STATS: '/monitor/connection-pool/stats',
  CONNECTION_POOL_CLEANUP: '/monitor/connection-pool/cleanup',

  // 内存
  MEMORY_STATS: '/monitor/memory/stats',

  // 线程
  THREAD_STATS: '/monitor/thread/stats',

  // GC
  GC_STATS: '/monitor/gc/stats',

  // WebSocket
  WEBSOCKET_STATS: '/monitor/websocket/stats',
  WEBSOCKET_CLEANUP: '/monitor/websocket/cleanup',
};

// ========== 系统管理 ==========
export const SYSTEM_API = {
  // 角色
  ROLE_LIST: '/system/role/list',
  ROLE_DETAIL: '/system/role',
  ROLE_SAVE: '/system/role',
  ROLE_UPDATE: '/system/role',
  ROLE_DELETE: '/system/role',
  ROLE_MENU_TREE: '/system/menu/roleMenuTreeselect',

  // 菜单
  MENU_LIST: '/system/menu/list',
  MENU_TREE: '/system/menu/treeselect',
  MENU_DETAIL: '/system/menu',
  MENU_SAVE: '/system/menu',
  MENU_UPDATE: '/system/menu',
  MENU_DELETE: '/system/menu',

  // 字典
  DICT_TYPE_LIST: '/system/dict/type/list',
  DICT_TYPE_DETAIL: '/system/dict/type',
  DICT_TYPE_SAVE: '/system/dict/type',
  DICT_TYPE_UPDATE: '/system/dict/type',
  DICT_TYPE_DELETE: '/system/dict/type',
  DICT_DATA_LIST: '/system/dict/data/list',
  DICT_DATA_SAVE: '/system/dict/data',
  DICT_DATA_UPDATE: '/system/dict/data',
  DICT_DATA_DELETE: '/system/dict/data',

  // 配置
  CONFIG_LIST: '/system/config/list',
  CONFIG_DETAIL: '/system/config',
  CONFIG_SAVE: '/system/config',
  CONFIG_UPDATE: '/system/config',
  CONFIG_DELETE: '/system/config',
  CONFIG_REFRESH: '/system/config/refreshCache',

  // 用户
  USER_LIST: '/system/user/list',
  USER_DETAIL: '/system/user',
  USER_SAVE: '/system/user',
  USER_UPDATE: '/system/user',
  USER_DELETE: '/system/user',
  USER_STATUS: '/system/user/changeStatus',
  USER_RESET_PWD: '/system/user/resetPwd',
  USER_PROFILE: '/system/user/profile',
  USER_UPDATE_PROFILE: '/system/user/profile',
  USER_UPDATE_PWD: '/system/user/updatePwd',

  // 部门
  DEPT_LIST: '/system/dept/list',
  DEPT_TREE: '/system/dept/treeselect',
  DEPT_DETAIL: '/system/dept',
  DEPT_SAVE: '/system/dept',
  DEPT_UPDATE: '/system/dept',
  DEPT_DELETE: '/system/dept',

  // 岗位
  POST_LIST: '/system/post/list',
  POST_DETAIL: '/system/post',
  POST_SAVE: '/system/post',
  POST_UPDATE: '/system/post',
  POST_DELETE: '/system/post',
};

// ========== 工作流 ==========
export const WORKFLOW_API = {
  // 流程定义
  DEFINITION_LIST: '/workflow/definition/list',
  DEFINITION_DETAIL: '/workflow/definition',
  DEFINITION_SAVE: '/workflow/definition',
  DEFINITION_UPDATE: '/workflow/definition',
  DEFINITION_DELETE: '/workflow/definition',
  DEFINITION_DEPLOY: '/workflow/definition/deploy',
  DEFINITION_DISABLE: '/workflow/definition/disable',
  DEFINITION_ENABLE: '/workflow/definition/enable',

  // 流程模型
  MODEL_LIST: '/flow/model/list',
  MODEL_DETAIL: '/flow/model',
  MODEL_SAVE: '/flow/model',
  MODEL_DELETE: '/flow/model',
  MODEL_DEPLOY: '/flow/model/deploy',
  MODEL_EXPORT: '/flow/model/export',

  // 流程实例
  INSTANCE_LIST: '/workflow/process/instance/list',
  INSTANCE_DETAIL: '/workflow/process/instance',
  INSTANCE_START: '/workflow/process/instance/start',
  INSTANCE_DELETE: '/workflow/process/instance',
  INSTANCE_SUSPEND: '/workflow/process/instance/suspend',
  INSTANCE_ACTIVATE: '/workflow/process/instance/activate',

  // 流程任务
  TASK_LIST: '/workflow/task/list',
  TASK_DETAIL: '/workflow/task',
  TASK_CLAIM: '/workflow/task/claim',
  TASK_COMPLETE: '/workflow/task/complete',
  TASK_DELEGATE: '/workflow/task/delegate',
  TASK_TRANSFER: '/workflow/task/transfer',
  TASK_REJECT: '/workflow/task/reject',

  // 流程监控
  MONITOR_LIST: '/workflow/monitor/list',
  MONITOR_DETAIL: '/workflow/monitor',
  MONITOR_TRACE: '/workflow/monitor/trace',

  // 流程分类
  PROCATE_LIST: '/procate/list',
  PROCATE_TREE: '/procate/tree',
  PROCATE_SAVE: '/procate',
  PROCATE_DELETE: '/procate',

  // 意见
  OPINION_LIST: '/workflow/opinion/list',
  OPINION_SAVE: '/workflow/opinion',

  // 收藏
  BOOKMARK_LIST: '/workflow/bookmark/list',
  BOOKMARK_SAVE: '/workflow/bookmark',
  BOOKMARK_DELETE: '/workflow/bookmark',

  // 表单
  FORM_DESIGN_LIST: '/flow/form/list',
  FORM_DESIGN_DETAIL: '/flow/form',
  FORM_DESIGN_SAVE: '/flow/form',
  FORM_DESIGN_DELETE: '/flow/form',

  // 权限
  PERMISSION_LIST: '/flow/permission/list',
  PERMISSION_SAVE: '/flow/permission',

  // 外部调用
  EXTERNAL_LIST: '/flow/external/list',
  EXTERNAL_QUERY: '/flow/external/query',
};

// ========== 项目管理 ==========
export const PROJECT_API = {
  PROJECT_LIST: '/oa/project/list',
  PROJECT_DETAIL: '/oa/project/detail',
  PROJECT_SAVE: '/oa/project',
  PROJECT_UPDATE: '/oa/project',
  PROJECT_DELETE: '/oa/project',

  TASK_LIST: '/oa/task/list',
  TASK_DETAIL: '/oa/task/detail',
  TASK_SAVE: '/oa/task',
  TASK_UPDATE: '/oa/task',
  TASK_DELETE: '/oa/task',

  MILESTONE_LIST: '/oa/milestone/list',
  MILESTONE_SAVE: '/oa/milestone',
  MILESTONE_DELETE: '/oa/milestone',
};

// ========== 应用市场 ==========
export const MARKETPLACE_API = {
  APP_LIST: '/market/app/list',
  APP_DETAIL: '/market/app',
  APP_SAVE: '/market/app',
  APP_DELETE: '/market/app',
  APP_INSTALL: '/market/app/install',
  APP_UNINSTALL: '/market/app/uninstall',

  CLASSIFY_LIST: '/market/classify/list',
  CLASSIFY_TREE: '/market/classify/tree',
  CLASSIFY_SAVE: '/market/classify',
  CLASSIFY_DELETE: '/market/classify',

  BOUTIQUE_LIST: '/market/boutique/list',
  RECOMMEND_LIST: '/market/recommend/list',
};

// ========== 应用分类 ==========
export const APP_API = {
  // 应用分类
  CLASSIFY_LIST: '/sys/appClassify/list',
  CLASSIFY_TREE: '/sys/appClassify/getTree',
  CLASSIFY_DETAIL: '/sys/appClassify/get',
  CLASSIFY_SAVE: '/sys/appClassify/save',
  CLASSIFY_DELETE: '/sys/appClassify/del',
  CLASSIFY_BATCH_DELETE: '/sys/appClassify/delBatch',
  CLASSIFY_EXPORT: '/sys/appClassify/export',
  CLASSIFY_IMPORT: '/sys/appClassify/import',

  // 应用系统
  APP_LIST: '/sys/app/list',
  APP_DETAIL: '/sys/app',
  APP_SAVE: '/sys/app',
  APP_DELETE: '/sys/app',
  APP_ENABLE: '/sys/app/enable',
  APP_DISABLE: '/sys/app/disable',
  APP_EXPORT: '/sys/app/export',

  // 应用专题
  SPECIAL_LIST: '/business/special/app/list',
  SPECIAL_DETAIL: '/business/special/app',
  SPECIAL_SAVE: '/business/special/app',
  SPECIAL_DELETE: '/business/special/app',

  // 栏目
  COLUMN_LIST: '/module/column/list',
  COLUMN_SAVE: '/module/column',

  // 分类
  CLASS_LIST: '/module/class/list',
  CLASS_SAVE: '/module/class',
};

// ========== 通讯录 ==========
export const ADDRESS_BOOK_API = {
  USER_LIST: '/system/user/list',
  USER_DETAIL: '/system/user',
  USER_EXPORT: '/system/user/export',
  USER_IMPORT: '/system/user/import',
  DEPT_TREE: '/system/dept/treeselect',
};

// ========== 即时通讯 ==========
export const IM_API = {
  SESSION_LIST: '/im/session/list',
  SESSION_DETAIL: '/im/session/detail',
  MESSAGE_LIST: '/im/message/list',
  MESSAGE_SEND: '/im/message/send',
  MESSAGE_READ: '/im/message/read',
  GROUP_LIST: '/im/group/list',
  GROUP_DETAIL: '/im/group/detail',
  GROUP_CREATE: '/im/group',
  GROUP_UPDATE: '/im/group',
  GROUP_DELETE: '/im/group',
};

// ========== 通知 ==========
export const NOTICE_API = {
  NOTICE_LIST: '/system/notice/list',
  NOTICE_DETAIL: '/system/notice',
  NOTICE_SAVE: '/system/notice',
  NOTICE_UPDATE: '/system/notice',
  NOTICE_DELETE: '/system/notice',
};

// ========== 社区 ==========
export const COMMUNITY_API = {
  // 问答
  QUESTION_LIST: '/community/question/list',
  QUESTION_DETAIL: '/community/question',
  QUESTION_SAVE: '/community/question',
  QUESTION_DELETE: '/community/question',

  // 回复
  ANSWER_LIST: '/community/answer/list',
  ANSWER_SAVE: '/community/answer',
  ANSWER_DELETE: '/community/answer',

  // 微博
  MICROBLOG_LIST: '/community/microblog/list',
  MICROBLOG_DETAIL: '/community/microblog',
  MICROBLOG_SAVE: '/community/microblog',
  MICROBLOG_DELETE: '/community/microblog',

  // 作品集
  COLLECTED_WORKS_LIST: '/community/collected-works/list',
  COLLECTED_WORKS_DETAIL: '/community/collected-works',
  COLLECTED_WORKS_SAVE: '/community/collected-works',
  COLLECTED_WORKS_DELETE: '/community/collected-works',
};

// ========== 问卷 ==========
export const QUESTIONNAIRE_API = {
  QUESTIONNAIRE_LIST: '/community/questionnaire/list',
  QUESTIONNAIRE_DETAIL: '/community/questionnaire',
  QUESTIONNAIRE_SAVE: '/community/questionnaire',
  QUESTIONNAIRE_DELETE: '/community/questionnaire',
  QUESTIONNAIRE_PUBLISH: '/community/questionnaire',
  QUESTIONNAIRE_CLOSE: '/community/questionnaire',
  QUESTIONNAIRE_STATISTICS: '/community/questionnaire',
};

// ========== 表单设计 ==========
export const FORM_DESIGN_API = {
  FORM_LIST: '/formDesign/list',
  FORM_PAGE: '/formDesign/page',
  FORM_DETAIL: '/formDesign',
  FORM_SAVE: '/formDesign',
  FORM_DELETE: '/formDesign',
  FORM_DEPLOY: '/formDesign/deploy',
  FORM_UNDEPLOY: '/formDesign/undeploy',
  FORM_VERSIONS: '/formDesign/versions',
  FORM_EXPORT: '/formDesign/export',
  FORM_IMPORT: '/formDesign/import',
  FORM_PREVIEW: '/formDesign/preview',
};

// ========== 在线表单 ==========
export const ONLINE_FORM_API = {
  FORM_LIST: '/fe/onlineform/list',
  FORM_DETAIL: '/fe/onlineform',
  FORM_SAVE: '/fe/onlineform',
  FORM_DELETE: '/fe/onlineform',
  FORM_PUBLISH: '/fe/onlineform/publish',
  FORM_UNPUBLISH: '/fe/onlineform/unpublish',
  FORM_COPY: '/fe/onlineform/copy',
  FORM_SHARE: '/fe/onlineform/share',
  FORM_COMMENT_LIST: '/fe/onlineform/comment/list',
  FORM_COMMENT_SAVE: '/fe/onlineform/comment',
};

// ========== 表单市场 ==========
export const FORM_MARKET_API = {
  FORM_LIST: '/formMarket/list',
  FORM_DETAIL: '/formMarket',
  FORM_PUBLISH: '/formMarket/publish',
  FORM_UNPUBLISH: '/formMarket/unpublish',
  FORM_FAVORITE: '/formMarket/favorite',
  FORM_USE: '/formMarket/use',
  FORM_SEARCH: '/formMarket/search',
};
