import type { ModuleAiNativeConfig } from '../moduleEntry';

const ROLE_STATUS_OPTIONS = [
  { label: '正常', value: '0' },
  { label: '停用', value: '1' }
];

const DATA_SCOPE_OPTIONS = [
  { label: '全部', value: '1' },
  { label: '自定', value: '2' },
  { label: '本部门', value: '3' },
  { label: '本部门及以下', value: '4' },
  { label: '仅本人', value: '5' },
  { label: '部门及以下或本人', value: '6' }
];

/**
 * 角色管理（/role/role、/role/user-level）AI 原生语义入口配置（20261228-FE-ADMIN-MODULES）。
 * 读动作 org.role.query 对齐 spec/actions/org.role.query.json 入参与输出列（L0），
 * resultColumns 取自后端真实返回 key（OrgPlatformReadActionService / org-role-query.output.json）；
 * 写动作经抽屉表单 → /action/invoke → 网关确认（L4 双人复核）→ 执行留痕，风险等级对齐 spec/actions
 * （create/update/status/data-scope/auth-user.grant/auth-user.revoke 为 L2，delete 为 L4）。
 */
export const roleAiNativeConfig: ModuleAiNativeConfig = {
  moduleId: 'role',
  uiSchemaId: 'org-governance',
  featureId: 'ORG-GOVERNANCE',
  title: '角色管理',
  classicRoute: '/role/role',
  classicComponent: 'src/views/_business/role/role/index.vue',
  routePrefixes: ['/role/role', '/role/user-level', '/system/role', '/system/user-level', '/svc/role'],
  intents: [
    {
      id: 'org-role-query',
      label: '查询角色',
      utterance: '查询角色列表',
      keywords: ['角色列表', '查询角色', '角色查询', '角色'],
      action: 'org.role.query',
      description: '按关键词/角色 ID/角色标识/状态只读查询当前租户角色列表。',
      riskLevel: 0,
      inputs: [
        { name: 'keyword', label: '角色关键词', placeholder: '可空，如：管理员' },
        { name: 'roleId', label: '角色 ID', placeholder: '可空，角色 ID' },
        { name: 'roleKey', label: '角色标识', placeholder: '可空，如：admin' },
        { name: 'status', label: '角色状态', options: ROLE_STATUS_OPTIONS },
        { name: 'limit', label: '最多返回条数', numeric: true, placeholder: '1~30，默认 10' }
      ],
      resultHint: 'list',
      resultColumns: ['roleId', 'roleName', 'roleKey', 'roleSort', 'dataScope', 'status', 'remark']
    },
    {
      id: 'org-role-create',
      label: '新增角色',
      utterance: '新增一个角色',
      keywords: ['新增角色', '创建角色', '添加角色'],
      action: 'org.role.create',
      description: '新增角色及菜单授权（L2 写操作，经网关确认后执行并留痕）。',
      riskLevel: 2,
      inputs: [
        { name: 'roleName', label: '角色名称', required: true, placeholder: '必填，角色名称' },
        { name: 'roleKey', label: '角色权限字符', required: true, placeholder: '必填，如 admin' },
        { name: 'roleSort', label: '显示顺序', required: true, numeric: true, placeholder: '必填，数字' },
        { name: 'dataScope', label: '数据范围', options: DATA_SCOPE_OPTIONS },
        { name: 'menuIds', label: '关联菜单 ID 列表', json: true, placeholder: '可空，JSON 数组，如 [1,2,3]' },
        { name: 'status', label: '角色状态', options: ROLE_STATUS_OPTIONS },
        { name: 'remark', label: '备注', placeholder: '可空' }
      ]
    },
    {
      id: 'org-role-update',
      label: '编辑角色',
      utterance: '编辑角色信息',
      keywords: ['编辑角色', '修改角色', '更新角色'],
      action: 'org.role.update',
      description: '编辑角色信息及菜单授权（L2 写操作，需显式传入 menuIds，经网关确认后执行并留痕）。',
      riskLevel: 2,
      inputs: [
        { name: 'roleId', label: '角色 ID', required: true, placeholder: '必填，角色 ID' },
        { name: 'roleName', label: '角色名称', placeholder: '可空' },
        { name: 'roleKey', label: '角色权限字符', placeholder: '可空' },
        { name: 'roleSort', label: '显示顺序', numeric: true, placeholder: '可空，数字' },
        { name: 'dataScope', label: '数据范围', options: DATA_SCOPE_OPTIONS },
        {
          name: 'menuIds',
          label: '关联菜单 ID 列表',
          required: true,
          json: true,
          placeholder: '必填，JSON 数组，如 [1,2,3]；[] 表示清空授权'
        },
        { name: 'status', label: '角色状态', options: ROLE_STATUS_OPTIONS },
        { name: 'remark', label: '备注', placeholder: '可空' }
      ]
    },
    {
      id: 'org-role-status',
      label: '启停角色',
      utterance: '设置角色启用或停用状态',
      keywords: ['启停角色', '启用角色', '停用角色', '角色状态'],
      action: 'org.role.status',
      description: '设置角色启用/停用状态（L2 写操作，经网关确认后执行并留痕）。',
      riskLevel: 2,
      inputs: [
        { name: 'roleId', label: '角色 ID', required: true, placeholder: '必填，角色 ID' },
        { name: 'status', label: '目标状态', required: true, options: ROLE_STATUS_OPTIONS }
      ]
    },
    {
      id: 'org-role-data-scope',
      label: '设置角色数据权限',
      utterance: '配置角色数据权限范围',
      keywords: ['角色数据权限', '数据权限', '数据范围'],
      action: 'org.role.data-scope',
      description: '设置角色数据权限范围与部门授权（L2 写操作，dataScope=2 时需填部门列表，经网关确认后执行并留痕）。',
      riskLevel: 2,
      inputs: [
        { name: 'roleId', label: '角色 ID', required: true, placeholder: '必填，角色 ID' },
        { name: 'dataScope', label: '数据范围', options: DATA_SCOPE_OPTIONS },
        {
          name: 'deptIds',
          label: '自定数据权限部门 ID 列表',
          json: true,
          placeholder: '可空，JSON 数组，如 [1,2]；dataScope=2 时必填'
        },
        { name: 'remark', label: '备注', placeholder: '可空' }
      ]
    },
    {
      id: 'org-role-auth-user-grant',
      label: '授权角色用户',
      utterance: '给角色授权用户',
      keywords: ['授权角色用户', '角色授权用户', '角色分配用户'],
      action: 'org.role.auth-user.grant',
      description: '给角色授予用户（L2 写操作，经网关确认后执行并留痕）。',
      riskLevel: 2,
      inputs: [
        { name: 'roleId', label: '角色 ID', required: true, placeholder: '必填，角色 ID' },
        { name: 'userIds', label: '授权用户 ID 列表', required: true, json: true, placeholder: 'JSON 数组，如 [1,2]' }
      ]
    },
    {
      id: 'org-role-auth-user-revoke',
      label: '取消角色用户授权',
      utterance: '取消角色的用户授权',
      keywords: ['取消角色授权', '取消用户授权', '移除角色用户'],
      action: 'org.role.auth-user.revoke',
      description: '取消角色的用户授权（L2 写操作，经网关确认后执行并留痕）。',
      riskLevel: 2,
      inputs: [
        { name: 'roleId', label: '角色 ID', required: true, placeholder: '必填，角色 ID' },
        {
          name: 'userIds',
          label: '取消授权用户 ID 列表',
          required: true,
          json: true,
          placeholder: 'JSON 数组，如 [1,2]'
        }
      ]
    },
    {
      id: 'org-role-delete',
      label: '删除角色',
      utterance: '删除指定角色',
      keywords: ['删除角色', '移除角色'],
      action: 'org.role.delete',
      description: '删除角色（L4 高风险写操作，后端契约 agent_allowed=false 且需双人复核，回经典页人工办理）。',
      riskLevel: 4,
      handoffOnly: true,
      handoffReason:
        'L4 高风险删除动作，后端契约 agent_allowed=false 且要求双人复核，请前往经典页面核对影响范围后人工办理。',
      inputs: [
        { name: 'roleIds', label: '角色 ID 列表', required: true, json: true, placeholder: 'JSON 数组，如 [1,2]' }
      ]
    }
  ]
};
