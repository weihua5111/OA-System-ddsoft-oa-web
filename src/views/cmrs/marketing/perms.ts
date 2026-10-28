/**
 * 营销域按钮权限点
 *
 * 20261026-chenweihua：code 与 sys_menu 的 F 节点逐字符一致
 * （oa-service 的 V20261026_02__crm_permissions.sql），页面里禁止出现权限码字面量
 * （ESLint no-restricted-syntax 会拦），统一从这里引用常量。
 *
 * 活动状态流转与客户关怀处理都复用 edit：这两个动作各自只改一行里的一个字段，
 * 后端也只有 edit 这一个修改入口（契约 §4.5），拆成独立 code 会在授权树上
 * 出现两个语义相同的按钮节点，勾选权限时反而说不清该勾哪个。
 */
export const MARKETING_PERMS = {
  target: {
    list: { code: 'crm:target:list', name: '业绩目标查询' },
    query: { code: 'crm:target:query', name: '业绩目标详情' },
    add: { code: 'crm:target:add', name: '业绩目标新增' },
    edit: { code: 'crm:target:edit', name: '业绩目标修改' },
    remove: { code: 'crm:target:remove', name: '业绩目标删除' }
  },
  campaign: {
    list: { code: 'crm:campaign:list', name: '营销活动查询' },
    query: { code: 'crm:campaign:query', name: '营销活动详情' },
    add: { code: 'crm:campaign:add', name: '营销活动新增' },
    edit: { code: 'crm:campaign:edit', name: '营销活动修改' },
    remove: { code: 'crm:campaign:remove', name: '营销活动删除' }
  },
  competitor: {
    list: { code: 'crm:competitor:list', name: '竞争对手查询' },
    query: { code: 'crm:competitor:query', name: '竞争对手详情' },
    add: { code: 'crm:competitor:add', name: '竞争对手新增' },
    edit: { code: 'crm:competitor:edit', name: '竞争对手修改' },
    remove: { code: 'crm:competitor:remove', name: '竞争对手删除' }
  },
  customerCare: {
    list: { code: 'crm:customer-care:list', name: '客户关怀查询' },
    query: { code: 'crm:customer-care:query', name: '客户关怀详情' },
    add: { code: 'crm:customer-care:add', name: '客户关怀新增' },
    edit: { code: 'crm:customer-care:edit', name: '客户关怀修改' },
    remove: { code: 'crm:customer-care:remove', name: '客户关怀删除' }
  },
  smsTask: {
    list: { code: 'crm:sms-task:list', name: '短信群发查询' },
    query: { code: 'crm:sms-task:query', name: '短信群发详情' },
    add: { code: 'crm:sms-task:add', name: '短信群发新增' },
    edit: { code: 'crm:sms-task:edit', name: '短信群发修改' },
    remove: { code: 'crm:sms-task:remove', name: '短信群发删除' },
    audit: { code: 'crm:sms-task:audit', name: '短信群发审核' }
  },
  emailTask: {
    list: { code: 'crm:email-task:list', name: '邮件群发查询' },
    query: { code: 'crm:email-task:query', name: '邮件群发详情' },
    add: { code: 'crm:email-task:add', name: '邮件群发新增' },
    edit: { code: 'crm:email-task:edit', name: '邮件群发修改' },
    remove: { code: 'crm:email-task:remove', name: '邮件群发删除' },
    audit: { code: 'crm:email-task:audit', name: '邮件群发审核' }
  }
} as const;
