import type { ModuleAiNativeConfig } from '../moduleEntry';

/**
 * 应用管理（/app-admin）AI 原生语义入口配置（20261228-FE-ADMIN-MODULES）。
 * 读动作 app.list / app.classify.list / app.detail 对齐 spec/actions/app.*.json 入参与输出列（L0），
 * resultColumns 取自后端真实返回 key（AppApplicationService.convertToMap / AppAdminClassifyEntity|TreeVO）；
 * 写动作经抽屉表单 → /action/invoke → 网关确认（L4 双人复核）→ 执行留痕，风险等级逐条对齐 spec/actions
 * （app.create/update/status/classify.save 为 L2，app.delete/classify.delete 为 L4）。
 * 路由前缀：/wecom/apps 与 /wecom/apps-standalone 是 src/router/routes/index.ts 中的真实路由
 * （企业微信「应用」壳内页与独立页，均以 use-app-admin-source 复用 /app-admin 的同源应用目录数据），
 * 归应用管理模块；因前缀更长，匹配时优先于 IM 模块的 /wecom。
 */
export const appAdminAiNativeConfig: ModuleAiNativeConfig = {
  moduleId: 'app-admin',
  uiSchemaId: 'app-admin',
  featureId: 'APP-ADMIN',
  title: '应用管理',
  classicRoute: '/app-admin',
  classicComponent: 'src/views/_business/app-admin/index.vue',
  routePrefixes: ['/app-admin', '/svc/app-admin', '/wecom/apps-standalone', '/wecom/apps'],
  intents: [
    {
      id: 'app-list',
      label: '查询应用列表',
      utterance: '查询应用目录',
      keywords: ['应用列表', '应用目录', '查询应用', '应用查询'],
      action: 'app.list',
      description: '按应用名称/分类/显示状态/排序条件只读查询全局应用目录（与经典应用列表同源）。',
      riskLevel: 0,
      inputs: [
        { name: 'appName', label: '应用名称', placeholder: '可空，如：审批' },
        { name: 'appGroup', label: '应用分类 ID', placeholder: '可空，应用分类 ID' },
        { name: 'appShowStatus', label: '显示状态', numeric: true, placeholder: '可空，1 上架 / 0 下架' },
        { name: 'order', label: '排序字段', placeholder: '可空，如：sort_no' }
      ],
      resultHint: 'list',
      resultColumns: ['appName', 'appGroup', 'appShowStatus', 'sortNo', 'linkType', 'updateTime']
    },
    {
      id: 'app-classify-list',
      label: '查看应用分类',
      utterance: '查看应用分类列表',
      keywords: ['应用分类', '应用分类列表', '分类查询'],
      action: 'app.classify.list',
      description: '只读查询应用分类目录，可选择返回树形结构。',
      riskLevel: 0,
      inputs: [{ name: 'tree', label: '是否返回树形', boolean: true }],
      resultHint: 'list',
      resultColumns: ['groupName', 'classifyCode', 'parentId', 'sort', 'isShow', 'showInApps', 'status']
    },
    {
      id: 'app-detail',
      label: '查看应用详情',
      utterance: '查看指定应用详情',
      keywords: ['应用详情', '应用详细信息'],
      action: 'app.detail',
      description: '按应用 ID 只读查看应用详情（沿用经典详情读权限校验）。',
      riskLevel: 0,
      inputs: [{ name: 'id', label: '应用 ID', required: true, placeholder: '应用 ID' }],
      resultHint: 'detail',
      resultColumns: ['appName', 'appGroup', 'appShowStatus', 'linkType', 'linkUrl', 'openMode', 'updateTime']
    },
    {
      id: 'app-create',
      label: '新增应用',
      utterance: '新增一个应用',
      keywords: ['新增应用', '创建应用', '添加应用'],
      action: 'app.create',
      description: '新增应用（L2 写操作，经网关确认后执行并留痕）。',
      riskLevel: 2,
      inputs: [
        { name: 'appName', label: '应用名称', required: true, placeholder: '必填，如：审批' },
        { name: 'appNoun', label: '应用简介', placeholder: '可空' },
        { name: 'appGroup', label: '应用分类 ID', placeholder: '可空，应用分类 ID' },
        { name: 'linkType', label: '链接类型', placeholder: '可空，如 inner / outer / bussProcess' },
        { name: 'linkUrl', label: '链接路径', placeholder: '可空，应用访问地址' },
        { name: 'openMode', label: '打开方式', placeholder: '可空，默认 iframe' },
        { name: 'appShowStatus', label: '显示状态', numeric: true, placeholder: '可空，1 上架 / 0 下架，默认 1' },
        { name: 'sortNo', label: '排序号', numeric: true, placeholder: '可空，默认 1' }
      ]
    },
    {
      id: 'app-update',
      label: '编辑应用',
      utterance: '编辑应用信息',
      keywords: ['编辑应用', '修改应用', '更新应用'],
      action: 'app.update',
      description: '编辑应用信息（L2 写操作，未填字段保持现值，经网关确认后执行并留痕）。',
      riskLevel: 2,
      inputs: [
        { name: 'id', label: '应用 ID', required: true, placeholder: '必填，应用 ID' },
        { name: 'appName', label: '应用名称', placeholder: '可空，修改时填新名称' },
        { name: 'appNoun', label: '应用简介', placeholder: '可空' },
        { name: 'appGroup', label: '应用分类 ID', placeholder: '可空' },
        { name: 'linkType', label: '链接类型', placeholder: '可空，如 inner / outer / bussProcess' },
        { name: 'linkUrl', label: '链接路径', placeholder: '可空' },
        { name: 'openMode', label: '打开方式', placeholder: '可空，如 iframe' },
        { name: 'appShowStatus', label: '显示状态', numeric: true, placeholder: '可空，1 上架 / 0 下架' },
        { name: 'sortNo', label: '排序号', numeric: true, placeholder: '可空' }
      ]
    },
    {
      id: 'app-status',
      label: '上下架应用',
      utterance: '设置应用上下架状态',
      keywords: ['上下架应用', '应用上架', '应用下架', '应用启停'],
      action: 'app.status',
      description: '设置应用显示/上下架状态（L2 写操作，经网关确认后执行并留痕）。',
      riskLevel: 2,
      inputs: [
        { name: 'id', label: '应用 ID', required: true, placeholder: '必填，应用 ID' },
        {
          name: 'appShowStatus',
          label: '显示状态',
          required: true,
          numeric: true,
          placeholder: '必填，1 上架 / 0 下架'
        }
      ]
    },
    {
      id: 'app-delete',
      label: '删除应用',
      utterance: '删除指定应用',
      keywords: ['删除应用', '移除应用'],
      action: 'app.delete',
      description: '删除应用（L4 高风险写操作，后端契约 agent_allowed=false 且需双人复核，回经典页人工办理）。',
      riskLevel: 4,
      handoffOnly: true,
      handoffReason:
        'L4 高风险删除动作，后端契约 agent_allowed=false 且要求双人复核，请前往经典页面核对影响范围后人工办理。',
      inputs: [
        { name: 'ids', label: '应用 ID 列表', required: true, json: true, placeholder: 'JSON 数组，如 ["id1","id2"]' }
      ]
    },
    {
      id: 'app-classify-save',
      label: '保存应用分类',
      utterance: '新增或修改应用分类',
      keywords: ['保存应用分类', '新增应用分类', '修改应用分类'],
      action: 'app.classify.save',
      description: '新增或修改应用分类（L2 写操作，id 为空新增，经网关确认后执行并留痕）。',
      riskLevel: 2,
      inputs: [
        { name: 'id', label: '分类 ID', placeholder: '可空，新增不填、编辑时填分类 ID' },
        { name: 'parentId', label: '上级分类 ID', placeholder: '可空' },
        { name: 'groupName', label: '分类名称', required: true, placeholder: '必填，分类名称' },
        { name: 'classifyCode', label: '分类编码', placeholder: '可空，不填自动生成' },
        { name: 'sort', label: '排序', numeric: true, placeholder: '可空，数字' },
        { name: 'isShow', label: '是否显示', placeholder: '可空，1 显示 / 0 隐藏' },
        { name: 'status', label: '状态', numeric: true, placeholder: '可空，0 正常 / 1 停用' },
        { name: 'remark', label: '备注', placeholder: '可空' }
      ]
    },
    {
      id: 'app-classify-delete',
      label: '删除应用分类',
      utterance: '删除指定应用分类',
      keywords: ['删除应用分类', '移除应用分类'],
      action: 'app.classify.delete',
      description: '删除应用分类（L4 高风险写操作，后端契约 agent_allowed=false 且需双人复核，回经典页人工办理）。',
      riskLevel: 4,
      handoffOnly: true,
      handoffReason:
        'L4 高风险删除动作，后端契约 agent_allowed=false 且要求双人复核，请前往经典页面核对影响范围后人工办理。',
      inputs: [{ name: 'id', label: '分类 ID', required: true, placeholder: '必填，分类 ID' }]
    }
  ]
};
