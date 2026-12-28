import type { ModuleAiNativeConfig } from '../moduleEntry';

const DEPT_STATUS_OPTIONS = [
  { label: '正常', value: '0' },
  { label: '停用', value: '1' }
];

/**
 * 部门管理（/system/system/temp/migrate/dept）AI 原生语义入口配置（20261228-FE-ADMIN-MODULES）。
 * 读动作 org.dept.query / org.tree.query 对齐 spec/actions 入参与输出列（L0），
 * resultColumns 取自后端真实返回 key（OrgPlatformReadActionService / org-*.output.json）；
 * 写动作经抽屉表单 → /action/invoke → 网关确认（L4 双人复核）→ 执行留痕，风险等级对齐 spec/actions
 * （create/update 为 L2，delete 为 L4）。
 */
export const systemDeptAiNativeConfig: ModuleAiNativeConfig = {
  moduleId: 'system-dept',
  uiSchemaId: 'org-governance',
  featureId: 'ORG-GOVERNANCE',
  title: '部门管理',
  classicRoute: '/system/system/temp/migrate/dept',
  classicComponent: 'src/views/_common/system/system_temp_migrate/dept/index.vue',
  routePrefixes: ['/system/system/temp/migrate/dept', '/system/dept', '/svc/dept'],
  intents: [
    {
      id: 'org-dept-query',
      label: '查询部门',
      utterance: '查询部门列表',
      keywords: ['部门列表', '查询部门', '部门查询'],
      action: 'org.dept.query',
      description: '按关键词/上级部门/部门 ID/状态只读查询当前租户部门列表。',
      riskLevel: 0,
      inputs: [
        { name: 'keyword', label: '部门关键词', placeholder: '可空，如：研发' },
        { name: 'parentId', label: '上级部门 ID', placeholder: '可空，上级部门 ID' },
        { name: 'deptId', label: '部门 ID', placeholder: '可空，部门 ID' },
        { name: 'status', label: '部门状态', options: DEPT_STATUS_OPTIONS },
        { name: 'limit', label: '最多返回条数', numeric: true, placeholder: '1~30，默认 10' }
      ],
      resultHint: 'list',
      resultColumns: ['deptName', 'deptCode', 'parentId', 'leader', 'orderNum', 'status']
    },
    {
      id: 'org-tree-query',
      label: '查询部门树',
      utterance: '查看组织部门树',
      keywords: ['部门树', '组织树', '组织架构树', '部门树查询'],
      action: 'org.tree.query',
      description: '只读查询当前租户组织部门树（可按根节点/关键词筛选，limit 上限 30）。',
      riskLevel: 0,
      inputs: [
        { name: 'rootId', label: '根部门 ID', placeholder: '可空，根部门 ID' },
        { name: 'parentId', label: '根部门 ID（别名）', placeholder: '可空，rootId 别名' },
        { name: 'keyword', label: '部门关键词', placeholder: '可空，如：研发' },
        { name: 'limit', label: '最多返回条数', numeric: true, placeholder: '1~30，默认 10' }
      ],
      resultHint: 'list',
      resultColumns: ['deptName', 'deptCode', 'parentId', 'leader', 'orderNum', 'status']
    },
    {
      id: 'org-dept-list',
      label: '查看全部部门',
      utterance: '查看全部部门清单',
      keywords: ['全部部门', '部门清单', '查看全部部门', '部门列表查询'],
      action: 'org.dept.list',
      description: '只读查询当前租户组织部门清单（返回部门 ID、上级部门、名称、编码、负责人与排序）。',
      riskLevel: 0,
      inputs: [
        { name: 'keyword', label: '部门关键词', placeholder: '可空，部门名称关键词' },
        { name: 'limit', label: '最多返回条数', numeric: true, placeholder: '1~30，默认 20' }
      ],
      resultHint: 'list',
      resultColumns: ['deptId', 'parentId', 'deptName', 'deptCode', 'leader', 'orderNum']
    },
    {
      id: 'org-dept-create',
      label: '新增部门',
      utterance: '新增一个部门',
      keywords: ['新增部门', '创建部门', '添加部门'],
      action: 'org.dept.create',
      description: '新增部门（L2 写操作，经网关确认后执行并留痕）。',
      riskLevel: 2,
      inputs: [
        { name: 'deptName', label: '部门名称', required: true, placeholder: '必填，部门名称' },
        { name: 'orderNum', label: '显示顺序', required: true, numeric: true, placeholder: '必填，数字，越小越靠前' },
        { name: 'parentId', label: '上级部门 ID', placeholder: '可空，0 或空为顶级部门' },
        { name: 'deptCode', label: '机构编码', placeholder: '可空，6-8 位数字，不填自动生成' },
        { name: 'leader', label: '部门负责人用户 ID', placeholder: '可空，负责人用户 ID' },
        { name: 'deptLevel', label: '部门级别', numeric: true, placeholder: '可空，1~10' },
        { name: 'phone', label: '联系电话', placeholder: '可空' },
        { name: 'status', label: '部门状态', options: DEPT_STATUS_OPTIONS }
      ]
    },
    {
      id: 'org-dept-update',
      label: '编辑部门',
      utterance: '编辑部门信息',
      keywords: ['编辑部门', '修改部门', '更新部门'],
      action: 'org.dept.update',
      description: '编辑部门信息（L2 写操作，未填字段保持现值，经网关确认后执行并留痕）。',
      riskLevel: 2,
      inputs: [
        { name: 'deptId', label: '部门 ID', required: true, placeholder: '必填，部门 ID' },
        { name: 'deptName', label: '部门名称', placeholder: '可空' },
        { name: 'orderNum', label: '显示顺序', numeric: true, placeholder: '可空，数字' },
        { name: 'parentId', label: '上级部门 ID', placeholder: '可空' },
        { name: 'deptCode', label: '机构编码', placeholder: '可空' },
        { name: 'leader', label: '部门负责人用户 ID', placeholder: '可空' },
        { name: 'deptLevel', label: '部门级别', numeric: true, placeholder: '可空，1~10' },
        { name: 'status', label: '部门状态', options: DEPT_STATUS_OPTIONS }
      ]
    },
    {
      id: 'org-dept-delete',
      label: '删除部门',
      utterance: '删除指定部门',
      keywords: ['删除部门', '移除部门'],
      action: 'org.dept.delete',
      description: '删除部门（L4 高风险写操作，后端契约 agent_allowed=false 且需双人复核，回经典页人工办理）。',
      riskLevel: 4,
      handoffOnly: true,
      handoffReason:
        'L4 高风险删除动作，后端契约 agent_allowed=false 且要求双人复核，请前往经典页面核对影响范围后人工办理。',
      inputs: [{ name: 'deptId', label: '部门 ID', required: true, placeholder: '必填，部门 ID' }]
    }
  ]
};
