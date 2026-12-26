import type { ModuleAiNativeConfig } from '../moduleEntry';

/**
 * 帮文库（/help-docs）AI 原生语义入口配置（20261226-chenweihua）。
 * 读动作走 helpdocs.doc.list / helpdocs.config.get（真实表 fe_file_manager 与 KV help_docs_config）；
 * 整份配置保存为结构化大对象，抽屉不采集，引导回经典页面办理。
 */
export const helpDocsAiNativeConfig: ModuleAiNativeConfig = {
  moduleId: 'help-docs',
  uiSchemaId: 'help-docs',
  featureId: 'HELP-DOCS',
  title: '帮文库',
  classicRoute: '/help-docs',
  classicComponent: 'src/views/help-docs/index.vue',
  routePrefixes: ['/help-docs'],
  intents: [
    {
      id: 'helpdocs-doc-list',
      label: '检索帮文库文档',
      utterance: '搜索帮文库文档',
      keywords: ['帮文库文档', '帮文库搜索', '查找文档', '文档列表'],
      action: 'helpdocs.doc.list',
      description: '按关键词/文件类型全局搜索，或指定文件夹递归、根目录分页查询可见文档。',
      riskLevel: 0,
      inputs: [
        { name: 'keyword', label: '文档关键词', placeholder: '可空，如：入职' },
        { name: 'folderId', label: '文件夹 ID', numeric: true, placeholder: '可空，传入则递归查询' },
        { name: 'pageNo', label: '页码', numeric: true, placeholder: '默认 1' },
        { name: 'pageSize', label: '每页条数', numeric: true, placeholder: '默认 20，上限 100' }
      ],
      resultHint: 'list',
      resultColumns: ['fileName', 'fileType', 'updateTime']
    },
    {
      id: 'helpdocs-config-get',
      label: '查看帮文库配置',
      utterance: '查看帮文库首页配置',
      keywords: ['帮文库配置', '首页配置'],
      action: 'helpdocs.config.get',
      description: '读取帮文库首页配置（KV help_docs_config，只读）。',
      riskLevel: 0,
      resultHint: 'detail'
    },
    {
      id: 'helpdocs-config-save',
      label: '保存帮文库配置',
      utterance: '修改帮文库首页配置',
      keywords: ['保存帮文库配置', '修改帮文库配置'],
      action: 'helpdocs.config.save',
      description: '整份覆盖保存帮文库首页配置（L2 写操作，需确认）。',
      riskLevel: 2,
      handoffOnly: true,
      handoffReason:
        '帮文库首页配置是整份结构化配置，抽屉不采集大对象，请前往经典页面编辑并保存；AI 入口不代填以免误覆盖。'
    }
  ]
};
