import type { ModuleAiNativeConfig } from '../moduleEntry';

/**
 * IM AI 工作台（/wecom）AI 原生语义入口配置（20261228-chenweihua）。
 * 读动作只读聚合，写动作全部走 Action Gateway 确认/幂等闸门；
 * 入参名称、类型与风险等级严格对齐 IM AI-NATIVE 4.0 冻结契约（21 条 im.* Action）。
 */
const SESSION_TYPE_OPTIONS = [
  { label: '请选择会话类型…', value: '' },
  { label: '好友', value: 'friend' },
  { label: '群聊', value: 'group' }
];

export const imAiNativeConfig: ModuleAiNativeConfig = {
  moduleId: 'im',
  uiSchemaId: 'd2-im-ai-workspace',
  featureId: 'D2-IM-AI-WORKSPACE',
  title: 'IM',
  classicRoute: '/wecom',
  classicComponent: 'src/views/wecom/components/wecom-chat.vue',
  routePrefixes: ['/wecom'],
  intents: [
    {
      id: 'im-unread-aggregate',
      label: '未读聚合',
      utterance: '聚合我的未读消息',
      keywords: ['未读聚合', '未读消息聚合', '未读会话聚合', '聚合未读'],
      action: 'im.unread.aggregate',
      description: '聚合当前用户的未读会话、@我与我未回复会话概览（只读，不改变消息状态）。',
      riskLevel: 0,
      inputs: [{ name: 'limit', label: '最多返回条数', numeric: true, placeholder: '1~50，默认 10' }],
      resultHint: 'auto'
    },
    {
      id: 'im-todo-list',
      label: '待办列表',
      utterance: '查看待办列表',
      keywords: ['待办列表', '待办清单', '查询待办', '我的待办', '查看待办'],
      action: 'im.todo.list',
      description: '查询当前用户的 IM AI 待办（可按会话与状态过滤）。',
      riskLevel: 0,
      inputs: [
        { name: 'sessionId', label: '会话 ID', placeholder: '可空，不超过 128 字' },
        {
          name: 'status',
          label: '待办状态',
          options: [
            { label: '请选择状态…', value: '' },
            { label: '待处理', value: 'PENDING' },
            { label: '已排程', value: 'SCHEDULED' },
            { label: '已完成', value: 'DONE' }
          ]
        },
        { name: 'limit', label: '最多返回条数', numeric: true, placeholder: '1~200，默认 20' }
      ],
      resultHint: 'list',
      resultColumns: ['content', 'status', 'sessionName', 'createdAt']
    },
    {
      id: 'im-todo-persist',
      label: '落库待办',
      utterance: '把消息待办落库',
      keywords: ['落库待办', '保存待办', '待办落库', '新增待办', '创建待办'],
      action: 'im.todo.persist',
      description: '将指定会话中的待办内容落库为 IM AI 待办（L2 写操作，需人工确认）。',
      riskLevel: 2,
      inputs: [
        { name: 'sessionId', label: '会话 ID', required: true, placeholder: '不超过 128 字，如：s-1001' },
        { name: 'content', label: '待办内容', required: true, placeholder: '不超过 1000 字' },
        { name: 'sessionName', label: '会话名称', placeholder: '可空，不超过 200 字' },
        { name: 'sessionType', label: '会话类型', options: SESSION_TYPE_OPTIONS }
      ],
      resultHint: 'detail'
    },
    {
      id: 'im-todo-complete',
      label: '完成待办',
      utterance: '标记待办为已完成',
      keywords: ['完成待办', '待办完成', '标记待办完成', '办结待办'],
      action: 'im.todo.complete',
      description: '把指定 IM AI 待办标记为已完成（L2 写操作，需人工确认）。',
      riskLevel: 2,
      inputs: [{ name: 'id', label: '待办 ID', required: true, numeric: true, placeholder: '数字记录 ID' }],
      resultHint: 'detail'
    },
    {
      id: 'im-todo-remove',
      label: '删除待办',
      utterance: '移除 IM 待办',
      keywords: ['删除待办', '移除待办', '清理待办'],
      action: 'im.todo.remove',
      description: '删除指定 IM AI 待办记录（L2 写操作，需人工确认）。',
      riskLevel: 2,
      inputs: [{ name: 'id', label: '待办 ID', required: true, numeric: true, placeholder: '数字记录 ID' }],
      resultHint: 'detail'
    },
    {
      id: 'im-todo-schedule',
      label: '待办转日程',
      utterance: '把待办转为日程',
      keywords: ['待办转日程', '转日程', '待办排期', '待办安排日程'],
      action: 'im.todo.schedule',
      description: '将指定 IM AI 待办转为日程排期（L2 写操作，需人工确认）。',
      riskLevel: 2,
      inputs: [
        { name: 'id', label: '待办 ID', required: true, numeric: true, placeholder: '数字记录 ID' },
        { name: 'startAt', label: '开始时间', placeholder: '可空，如：2026-12-28 09:00' },
        { name: 'endAt', label: '结束时间', placeholder: '可空，如：2026-12-28 10:00' }
      ],
      resultHint: 'detail'
    },
    {
      id: 'im-digest-generate',
      label: '生成未读摘要',
      utterance: '生成我的未读摘要',
      keywords: ['生成未读摘要', '生成摘要', '未读摘要', '今日摘要'],
      action: 'im.digest.generate',
      description: '基于未读聚合生成摘要文本（模型不可用时回落规则摘要，只读不写入业务表）。',
      riskLevel: 0,
      args: { useModel: true },
      inputs: [{ name: 'limit', label: '最多返回条数', numeric: true, placeholder: '1~50，默认 20' }],
      resultHint: 'auto'
    },
    {
      id: 'im-digest-sub-get',
      label: '查看定时摘要设置',
      utterance: '查看我的定时摘要订阅',
      keywords: ['定时摘要设置', '定时摘要订阅', '查看定时摘要', '摘要订阅查询'],
      action: 'im.digest.sub.get',
      description: '查看当前用户的定时摘要订阅开关与执行时间（只读）。',
      riskLevel: 0,
      resultHint: 'detail'
    },
    {
      id: 'im-digest-sub-save',
      label: '保存定时摘要设置',
      utterance: '设置定时摘要订阅',
      keywords: ['保存定时摘要', '设置定时摘要', '开启定时摘要', '关闭定时摘要', '保存摘要订阅'],
      action: 'im.digest.sub.save',
      description: '保存当前用户的定时摘要开关与执行小时（L2 写操作，需人工确认）。',
      riskLevel: 2,
      inputs: [
        { name: 'runHour', label: '执行小时', numeric: true, placeholder: '0~23，默认 9' },
        { name: 'enabled', label: '是否启用', required: true, boolean: true }
      ],
      resultHint: 'detail'
    },
    {
      id: 'im-takeover-rule-list',
      label: '托管规则列表',
      utterance: '查看 AI 托管规则',
      keywords: ['托管规则列表', '查看托管规则', 'AI托管规则', '查询托管规则'],
      action: 'im.takeover.rule.list',
      description: '查询当前用户的 IM AI 托管关键词规则（只读）。',
      riskLevel: 0,
      resultHint: 'list'
    },
    {
      id: 'im-takeover-rule-save',
      label: '保存托管规则',
      utterance: '设置 AI 托管规则',
      keywords: ['保存托管规则', '设置托管规则', '新增托管规则', '开启托管提醒'],
      action: 'im.takeover.rule.save',
      description: '新增或更新 IM AI 托管关键词规则，仅支持本机提醒（L2 写操作，需人工确认）。',
      riskLevel: 2,
      inputs: [
        { name: 'keyword', label: '触发关键词', required: true, placeholder: '不超过 200 字' },
        {
          name: 'action',
          label: '托管动作',
          options: [
            { label: '请选择动作…', value: '' },
            { label: '本机提醒（REMIND）', value: 'REMIND' }
          ]
        },
        { name: 'enabled', label: '是否启用', boolean: true }
      ],
      resultHint: 'detail'
    },
    {
      id: 'im-faq-list',
      label: 'FAQ 列表',
      utterance: '查看推荐回复知识库',
      keywords: ['FAQ列表', '推荐回复知识库', '知识库列表', '查询FAQ'],
      action: 'im.faq.list',
      description: '按关键词检索推荐回复知识库 FAQ（只读）。',
      riskLevel: 0,
      inputs: [{ name: 'keyword', label: 'FAQ 关键词', placeholder: '可空，不超过 200 字' }],
      resultHint: 'list',
      resultColumns: ['question', 'category', 'hitCount', 'enabled']
    },
    {
      id: 'im-faq-draft',
      label: '起草 FAQ',
      utterance: '用 AI 起草 FAQ 草稿',
      keywords: ['起草FAQ', 'FAQ草稿', '生成FAQ草稿', 'AI起草FAQ'],
      action: 'im.faq.draft',
      description: '根据问题与上下文生成 FAQ 草稿文本，不直接写入知识库（需人工保存生效）。',
      riskLevel: 1,
      inputs: [
        { name: 'question', label: '问题', required: true, placeholder: '不超过 500 字' },
        { name: 'context', label: '补充上下文', placeholder: '可空，不超过 2000 字' }
      ],
      resultHint: 'detail'
    },
    {
      id: 'im-faq-hit',
      label: '采纳 FAQ',
      utterance: '记录 FAQ 被采纳命中',
      keywords: ['采纳FAQ', 'FAQ命中', '记录FAQ采纳', '命中计数'],
      action: 'im.faq.hit',
      description: '记录指定 FAQ 条目被采纳的命中次数（L1 轻量写，仅租户内计数并留痕）。',
      riskLevel: 1,
      inputs: [{ name: 'id', label: 'FAQ ID', required: true, numeric: true, placeholder: '数字记录 ID' }],
      resultHint: 'detail'
    },
    {
      id: 'im-reply-recommend',
      label: '推荐回复',
      utterance: '生成回复推荐话术',
      keywords: ['推荐回复', '回复推荐', '话术推荐', '智能推荐回复'],
      action: 'im.reply.recommend',
      description: '结合当前会话与问题生成回复推荐（返回 FAQ/知识库候选与分数，只读）。',
      riskLevel: 0,
      inputs: [
        { name: 'sessionId', label: '会话 ID', placeholder: '可空，不超过 128 字' },
        { name: 'sessionType', label: '会话类型', options: SESSION_TYPE_OPTIONS },
        { name: 'query', label: '用户问题', placeholder: '可空，不超过 500 字' },
        { name: 'limit', label: '最多返回条数', numeric: true, placeholder: '1~6，默认 3' }
      ],
      resultHint: 'list',
      resultColumns: ['type', 'title', 'answer', 'score']
    },
    {
      id: 'im-digest-history',
      label: '摘要历史',
      utterance: '查看历史摘要记录',
      keywords: ['摘要历史', '历史摘要', '摘要记录', '查看摘要历史'],
      action: 'im.digest.history',
      description: '查看最近生成的未读摘要历史（只读）。',
      riskLevel: 0,
      inputs: [{ name: 'limit', label: '最多返回条数', numeric: true, placeholder: '1~30，默认 10' }],
      resultHint: 'list',
      resultColumns: ['digestDate', 'content', 'createdAt']
    },
    {
      id: 'im-digest-check',
      label: '摘要检查',
      utterance: '检查今日摘要是否生成',
      keywords: ['摘要检查', '检查摘要', '补生成摘要', '摘要生成检查'],
      action: 'im.digest.check',
      description: '按定时摘要订阅检查是否到期并触发当日摘要（L1 写操作）。',
      riskLevel: 1,
      resultHint: 'detail'
    },
    {
      id: 'im-ai-audit-list',
      label: 'AI 审计日志',
      utterance: '查看 AI 审计记录',
      keywords: ['AI审计日志', 'AI审计', '审计日志', 'AI调用审计'],
      action: 'im.ai.audit.list',
      description: '查看当前用户的 IM AI 工作台调用审计记录（只读）。',
      riskLevel: 0,
      inputs: [{ name: 'limit', label: '最多返回条数', numeric: true, placeholder: '1~100，默认 20' }],
      resultHint: 'list',
      resultColumns: ['action', 'sessionId', 'sessionType', 'blocked', 'durationMs', 'createdAt']
    },
    {
      id: 'im-faq-save',
      label: '保存 FAQ',
      utterance: '新增或修改 FAQ 知识',
      keywords: ['保存FAQ', '新增FAQ', '修改FAQ', '更新FAQ'],
      action: 'im.faq.save',
      description: '新增或修改 FAQ 知识条目，未填 id 表示新增（L2 写操作，需人工确认）。',
      riskLevel: 2,
      inputs: [
        { name: 'id', label: 'FAQ ID', numeric: true, placeholder: '可空，修改时填写' },
        { name: 'question', label: '问题', required: true, placeholder: '不超过 500 字' },
        { name: 'answer', label: '答案', required: true, placeholder: '不超过 4000 字' },
        { name: 'keywords', label: '关键词', placeholder: '可空，不超过 500 字' },
        { name: 'category', label: '分类', placeholder: '可空，不超过 64 字' },
        { name: 'enabled', label: '是否启用', boolean: true }
      ],
      resultHint: 'detail'
    },
    {
      id: 'im-faq-delete',
      label: '删除 FAQ',
      utterance: '移除 FAQ 条目',
      keywords: ['删除FAQ', '移除FAQ', '删除知识条目'],
      action: 'im.faq.delete',
      description: '删除指定 FAQ 知识条目（L2 写操作，需人工确认）。',
      riskLevel: 2,
      inputs: [{ name: 'id', label: 'FAQ ID', required: true, numeric: true, placeholder: '数字记录 ID' }],
      resultHint: 'detail'
    },
    {
      id: 'im-takeover-rule-delete',
      label: '删除托管规则',
      utterance: '移除 AI 托管规则',
      keywords: ['删除托管规则', '移除托管规则'],
      action: 'im.takeover.rule.delete',
      description: '删除指定 IM AI 托管关键词规则（L2 写操作，需人工确认）。',
      riskLevel: 2,
      inputs: [{ name: 'id', label: '规则 ID', required: true, numeric: true, placeholder: '数字记录 ID' }],
      resultHint: 'detail'
    }
  ]
};
