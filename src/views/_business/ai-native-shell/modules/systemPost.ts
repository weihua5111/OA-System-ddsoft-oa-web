import type { ModuleAiNativeConfig } from '../moduleEntry';

const POST_STATUS_OPTIONS = [
  { label: '正常', value: '0' },
  { label: '停用', value: '1' }
];

/**
 * 岗位管理（/system/system/temp/migrate/post）AI 原生语义入口配置（20261228-FE-ADMIN-MODULES）。
 * 读动作 org.position.query / org.post.list 对齐 spec/actions 入参与输出列（L0），
 * resultColumns 取自后端真实返回 key（OrgPlatformReadActionService / org-*.output.json）；
 * 写动作经抽屉表单 → /action/invoke → 网关确认（L4 双人复核）→ 执行留痕，风险等级对齐 spec/actions
 * （create/update 为 L2，delete 为 L4）。
 */
export const systemPostAiNativeConfig: ModuleAiNativeConfig = {
  moduleId: 'system-post',
  uiSchemaId: 'org-governance',
  featureId: 'ORG-GOVERNANCE',
  title: '岗位管理',
  classicRoute: '/system/system/temp/migrate/post',
  classicComponent: 'src/views/_common/system/system_temp_migrate/post/index.vue',
  routePrefixes: ['/system/system/temp/migrate/post', '/system/post', '/svc/post'],
  intents: [
    {
      id: 'org-position-query',
      label: '查询岗位',
      utterance: '按条件查询岗位',
      keywords: ['查询岗位', '岗位查询', '条件查询岗位'],
      action: 'org.position.query',
      description: '按关键词/岗位/部门/状态只读查询当前租户岗位列表。',
      riskLevel: 0,
      inputs: [
        { name: 'keyword', label: '岗位关键词', placeholder: '可空，如：后端' },
        { name: 'postId', label: '岗位 ID', placeholder: '可空，岗位 ID' },
        { name: 'deptId', label: '部门 ID', placeholder: '可空，部门 ID' },
        { name: 'status', label: '岗位状态', options: POST_STATUS_OPTIONS },
        { name: 'limit', label: '最多返回条数', numeric: true, placeholder: '1~30，默认 10' }
      ],
      resultHint: 'list',
      resultColumns: ['postId', 'postName', 'postCode', 'postCategory', 'deptId', 'status', 'postSort']
    },
    {
      id: 'org-post-list',
      label: '查看岗位列表',
      utterance: '查看全部岗位列表',
      keywords: ['岗位列表', '全部岗位', '岗位目录', '岗位清单'],
      action: 'org.post.list',
      description: '只读查看岗位目录（可按关键词过滤）。',
      riskLevel: 0,
      inputs: [
        { name: 'keyword', label: '岗位关键词', placeholder: '可空，如：后端' },
        { name: 'limit', label: '最多返回条数', numeric: true, placeholder: '1~30，默认 10' }
      ],
      resultHint: 'list',
      resultColumns: ['postId', 'postName', 'postCode', 'postCategory', 'deptId', 'status']
    },
    {
      id: 'org-position-create',
      label: '新增岗位',
      utterance: '新增一个岗位',
      keywords: ['新增岗位', '创建岗位', '添加岗位'],
      action: 'org.position.create',
      description: '新增岗位（L2 写操作，经网关确认后执行并留痕）。',
      riskLevel: 2,
      inputs: [
        { name: 'deptId', label: '所属部门 ID', required: true, placeholder: '必填，所属部门 ID' },
        { name: 'postCode', label: '岗位编码', required: true, placeholder: '必填，岗位编码' },
        { name: 'postName', label: '岗位名称', required: true, placeholder: '必填，岗位名称' },
        { name: 'postSort', label: '显示顺序', required: true, numeric: true, placeholder: '必填，数字' },
        { name: 'postCategory', label: '岗位类别编码', placeholder: '可空' },
        { name: 'status', label: '岗位状态', options: POST_STATUS_OPTIONS },
        { name: 'remark', label: '备注', placeholder: '可空' }
      ]
    },
    {
      id: 'org-position-update',
      label: '编辑岗位',
      utterance: '编辑岗位信息',
      keywords: ['编辑岗位', '修改岗位', '更新岗位'],
      action: 'org.position.update',
      description: '编辑岗位信息（L2 写操作，未填字段保持现值，经网关确认后执行并留痕）。',
      riskLevel: 2,
      inputs: [
        { name: 'postId', label: '岗位 ID', required: true, placeholder: '必填，岗位 ID' },
        { name: 'deptId', label: '所属部门 ID', placeholder: '可空' },
        { name: 'postCode', label: '岗位编码', placeholder: '可空' },
        { name: 'postName', label: '岗位名称', placeholder: '可空' },
        { name: 'postSort', label: '显示顺序', numeric: true, placeholder: '可空，数字' },
        { name: 'postCategory', label: '岗位类别编码', placeholder: '可空' },
        { name: 'status', label: '岗位状态', options: POST_STATUS_OPTIONS },
        { name: 'remark', label: '备注', placeholder: '可空' }
      ]
    },
    {
      id: 'org-position-delete',
      label: '删除岗位',
      utterance: '删除指定岗位',
      keywords: ['删除岗位', '移除岗位'],
      action: 'org.position.delete',
      description: '删除岗位（L4 高风险写操作，后端契约 agent_allowed=false 且需双人复核，回经典页人工办理）。',
      riskLevel: 4,
      handoffOnly: true,
      handoffReason:
        'L4 高风险删除动作，后端契约 agent_allowed=false 且要求双人复核，请前往经典页面核对影响范围后人工办理。',
      inputs: [
        { name: 'postIds', label: '岗位 ID 列表', required: true, json: true, placeholder: 'JSON 数组，如 [1,2]' }
      ]
    }
  ]
};
