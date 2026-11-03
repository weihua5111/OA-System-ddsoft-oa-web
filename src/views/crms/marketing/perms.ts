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
    audit: { code: 'crm:sms-task:audit', name: '短信群发审核' },
    send: { code: 'crm:sms-task:send', name: '短信群发发送' }
  },
  emailTask: {
    list: { code: 'crm:email-task:list', name: '邮件群发查询' },
    query: { code: 'crm:email-task:query', name: '邮件群发详情' },
    add: { code: 'crm:email-task:add', name: '邮件群发新增' },
    edit: { code: 'crm:email-task:edit', name: '邮件群发修改' },
    remove: { code: 'crm:email-task:remove', name: '邮件群发删除' },
    audit: { code: 'crm:email-task:audit', name: '邮件群发审核' },
    send: { code: 'crm:email-task:send', name: '邮件群发发送' }
  },
  /**
   * 20261102-chenweihua：模板库与自动祝福（BP-07）。
   *
   * <p>短信模板与邮件模板分两张表，权限码也分开 ——
   * 两边各自授权时不该连坐。
   */
  smsTemplate: {
    list: { code: 'crm:sms-template:list', name: '短信模板查询' },
    query: { code: 'crm:sms-template:query', name: '短信模板详情' },
    add: { code: 'crm:sms-template:add', name: '短信模板新增' },
    edit: { code: 'crm:sms-template:edit', name: '短信模板修改' },
    remove: { code: 'crm:sms-template:remove', name: '短信模板删除' }
  },
  emailTemplate: {
    list: { code: 'crm:email-template:list', name: '邮件模板查询' },
    query: { code: 'crm:email-template:query', name: '邮件模板详情' },
    add: { code: 'crm:email-template:add', name: '邮件模板新增' },
    edit: { code: 'crm:email-template:edit', name: '邮件模板修改' },
    remove: { code: 'crm:email-template:remove', name: '邮件模板删除' }
  },
  templateCategory: {
    list: { code: 'crm:template-category:list', name: '模板分类查询' },
    query: { code: 'crm:template-category:query', name: '模板分类详情' },
    add: { code: 'crm:template-category:add', name: '模板分类新增' },
    edit: { code: 'crm:template-category:edit', name: '模板分类修改' },
    remove: { code: 'crm:template-category:remove', name: '模板分类删除' }
  },
  blessingConfig: {
    query: { code: 'crm:blessing-config:query', name: '自动祝福配置读取' },
    edit: { code: 'crm:blessing-config:edit', name: '自动祝福配置保存' }
  },
  blessingHoliday: {
    list: { code: 'crm:blessing-holiday:list', name: '节假日清单查询' },
    query: { code: 'crm:blessing-holiday:query', name: '节假日清单详情' },
    add: { code: 'crm:blessing-holiday:add', name: '节假日清单新增' },
    edit: { code: 'crm:blessing-holiday:edit', name: '节假日清单修改' },
    remove: { code: 'crm:blessing-holiday:remove', name: '节假日清单删除' }
  }
} as const;
