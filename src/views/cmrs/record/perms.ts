/**
 * 记录域按钮权限点
 *
 * 20261026-chenweihua：通话 / 短信 / 导入 / 导出记录都是只读列表，
 * 契约 §4.5 只给了 list 与 query 两个权限点，没有增删改 ——
 * 页面里也不画增删改按钮，免得给出一个点了必然 403 的入口。
 *
 * 20261027-chenweihua：原型《通话记录_1》《短信记录_1》《导出记录》的行内与底栏
 * 都有「删除」，后端也提供了 `POST /crm/{module}/{id}/remove`，
 * 所以这里补上 remove 权限点。
 * 但 sys_menu 里目前只落了 list / query 两行（BP 包补 remove 行），
 * 非超管账号会拿不到这个权限点 —— 按钮因此对普通成员不显示，属已知差距。
 */
export const RECORD_PERMS = {
  call: {
    list: { code: 'crm:call-record:list', name: '通话记录查询' },
    query: { code: 'crm:call-record:query', name: '通话记录详情' },
    remove: { code: 'crm:call-record:remove', name: '通话记录删除' }
  },
  sms: {
    list: { code: 'crm:sms-record:list', name: '短信记录查询' },
    query: { code: 'crm:sms-record:query', name: '短信记录详情' },
    remove: { code: 'crm:sms-record:remove', name: '短信记录删除' }
  },
  importRecord: {
    list: { code: 'crm:import-record:list', name: '导入记录查询' },
    query: { code: 'crm:import-record:query', name: '导入记录详情' },
    remove: { code: 'crm:import-record:remove', name: '导入记录删除' }
  },
  exportRecord: {
    list: { code: 'crm:export-record:list', name: '导出记录查询' },
    query: { code: 'crm:export-record:query', name: '导出记录详情' },
    remove: { code: 'crm:export-record:remove', name: '导出记录删除' }
  }
} as const;
