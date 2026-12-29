import type { ModuleAiNativeConfig } from '../moduleEntry';

/**
 * 文件管理（/filemanager/filemanager）AI 原生语义入口配置（20261226-chenweihua）。
 * 读动作复用 file.list / file.detail（已接入 Action Gateway 只读扩展），
 * 写动作复用既有 file.folder.create / file.rename / file.move / file.delete；
 * 入参严格对齐 spec/schema/action/*.input.json（additionalProperties=false）。
 */
export const filemanagerAiNativeConfig: ModuleAiNativeConfig = {
  moduleId: 'filemanager',
  uiSchemaId: 'filemanager',
  featureId: 'FILEMANAGER',
  title: '文件管理',
  classicRoute: '/filemanager/filemanager/traditional',
  classicComponent: 'src/views/_business/filemanager/filemanager/index.vue',
  // 仅传统兜底页挂通用 FAB 抽屉；AI 原生工作台自带语义入口，避免重复悬浮球
  routePrefixes: ['/filemanager/filemanager/traditional'],
  intents: [
    {
      id: 'file-list',
      label: '查询文件列表',
      utterance: '查询我的文件',
      keywords: ['文件列表', '我的文件', '查文件', '搜索文件'],
      action: 'file.list',
      description: '查询当前用户可见的文件（本人创建、公开或已授权），返回文件摘要列表。',
      riskLevel: 0,
      inputs: [
        { name: 'keyword', label: '文件名关键词', placeholder: '可空，如：合同' },
        { name: 'limit', label: '最多返回条数', numeric: true, placeholder: '1~30，默认 10' }
      ],
      resultHint: 'list',
      resultColumns: ['fileName', 'fileType', 'fileSize', 'updateTime']
    },
    {
      id: 'file-detail',
      label: '查看文件详情',
      utterance: '查看文件详情',
      keywords: ['文件详情', '文件信息', '文件元数据'],
      action: 'file.detail',
      description: '按文件 ID 查看单个可见文件的元数据（沿用经典详情接口的读权限校验）。',
      riskLevel: 0,
      inputs: [{ name: 'id', label: '文件 ID', required: true, placeholder: '数字记录 ID' }],
      resultHint: 'detail'
    },
    {
      id: 'file-folder-create',
      label: '新建文件夹',
      utterance: '新建文件夹',
      keywords: ['创建文件夹', '新建目录'],
      action: 'file.folder.create',
      description: '以当前用户身份创建文件夹，留空父目录 ID 表示根目录。',
      riskLevel: 1,
      inputs: [
        { name: 'folderName', label: '文件夹名称', required: true, placeholder: '不超过 200 字' },
        { name: 'parentId', label: '父目录 ID', placeholder: '可空，表示根目录' }
      ],
      resultHint: 'detail'
    },
    {
      id: 'file-rename',
      label: '重命名文件',
      utterance: '重命名文件',
      keywords: ['改名', '文件重命名'],
      action: 'file.rename',
      description: '修改文件名称（写操作，提交后由网关确认闸门生成确认单）。',
      riskLevel: 2,
      inputs: [
        { name: 'id', label: '文件 ID', required: true, placeholder: '数字记录 ID' },
        { name: 'fileName', label: '新文件名', required: true, placeholder: '不超过 200 字' }
      ],
      resultHint: 'detail'
    },
    {
      id: 'file-move',
      label: '移动文件',
      utterance: '移动文件到目录',
      keywords: ['移动文件', '移动到', '调整目录'],
      action: 'file.move',
      description: '把文件移动到目标目录；目标目录 ID 留空表示移动到根目录（写操作，需确认）。',
      riskLevel: 2,
      inputs: [
        { name: 'id', label: '文件 ID', required: true, placeholder: '数字记录 ID' },
        { name: 'parentId', label: '目标目录 ID', required: true, allowEmpty: true, placeholder: '留空=根目录' }
      ],
      resultHint: 'detail'
    },
    {
      id: 'file-delete',
      label: '删除文件',
      utterance: '删除文件',
      keywords: ['删除文件', '移除文件'],
      action: 'file.delete',
      description: '删除文件（L4 高风险写操作：需人工确认，且禁止 Agent 自动执行）。',
      riskLevel: 4,
      inputs: [{ name: 'id', label: '文件 ID', required: true, placeholder: '数字记录 ID' }],
      resultHint: 'detail'
    }
  ]
};
