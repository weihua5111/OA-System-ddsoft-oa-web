import type { ModuleAiNativeConfig } from '../moduleEntry';

/**
 * 数据查询（/data-query/list）AI 原生语义入口配置（20261226-chenweihua）。
 * 配置列表/详情/启停与公开查询全部走 dataquery.*（委派 DataQueryManageService / DataQueryOpenService），
 * 查询结果按 QueryResultVO（resultColumns + rows）投影为只读表格。
 */
export const dataqueryAiNativeConfig: ModuleAiNativeConfig = {
  moduleId: 'dataquery',
  uiSchemaId: 'dataquery',
  featureId: 'DATAQUERY',
  title: '数据查询',
  classicRoute: '/data-query/list',
  classicComponent: 'src/views/dataquery/list.vue',
  routePrefixes: ['/data-query'],
  intents: [
    {
      id: 'dataquery-config-list',
      label: '查询配置列表',
      utterance: '查看数据查询系统配置',
      keywords: ['数据查询配置', '查询系统列表', '数据查询系统'],
      action: 'dataquery.config.list',
      description: '分页查询数据查询系统配置（按系统名关键词过滤）。',
      riskLevel: 0,
      inputs: [
        { name: 'keyword', label: '系统名关键词', placeholder: '可空，如：订单' },
        { name: 'pageNum', label: '页码', numeric: true, placeholder: '默认 1' },
        { name: 'pageSize', label: '每页条数', numeric: true, placeholder: '默认 20，上限 100' }
      ],
      resultHint: 'list'
    },
    {
      id: 'dataquery-config-detail',
      label: '查看配置详情',
      utterance: '查看数据查询配置详情',
      keywords: ['查询配置详情', '数据查询详情'],
      action: 'dataquery.config.detail',
      description: '按配置 ID 查看数据查询配置详情。',
      riskLevel: 0,
      inputs: [{ name: 'id', label: '配置 ID', required: true, placeholder: '配置 ID 字符串' }],
      resultHint: 'detail'
    },
    {
      id: 'dataquery-query-run',
      label: '执行数据查询',
      utterance: '按访问码执行数据查询',
      keywords: ['执行查询', '运行查询', '数据查询'],
      action: 'dataquery.query.run',
      description: '按访问码与条件数组执行公开数据查询，限流/过期/次数/停用规则由领域服务判定。',
      riskLevel: 0,
      inputs: [
        { name: 'code', label: '查询访问码', required: true, placeholder: '系统的查询访问码' },
        {
          name: 'conditions',
          label: '查询条件',
          json: true,
          placeholder: 'JSON 数组，如 [{"idx":0,"value":"x"}]，可空'
        }
      ],
      resultHint: 'queryResult'
    },
    {
      id: 'dataquery-config-status',
      label: '启停配置',
      utterance: '启用或停用数据查询配置',
      keywords: ['启用配置', '停用配置', '配置启停'],
      action: 'dataquery.config.status',
      description: '启用或停用数据查询配置（L2 写操作，提交后由网关生成确认单）。',
      riskLevel: 2,
      inputs: [
        { name: 'id', label: '配置 ID', required: true, placeholder: '配置 ID 字符串' },
        {
          name: 'status',
          label: '目标状态',
          required: true,
          options: [
            { label: '请选择状态…', value: '' },
            { label: '启用', value: '1' },
            { label: '停用', value: '0' }
          ]
        }
      ],
      resultHint: 'detail'
    }
  ]
};
