import type { ModuleAiNativeConfig } from '../moduleEntry';

const USER_STATUS_OPTIONS = [
  { label: '正常', value: '0' },
  { label: '停用', value: '1' }
];

const USER_SEX_OPTIONS = [
  { label: '男', value: '0' },
  { label: '女', value: '1' },
  { label: '未知', value: '2' }
];

/**
 * 用户管理（/system/system/temp/migrate/user）AI 原生语义入口配置（20261228-FE-ADMIN-MODULES）。
 * 读动作 org.user.query / org.user.detail / org.user.role.query 对齐 spec/actions/org.user.*.json 入参与输出列（L0），
 * resultColumns 取自后端真实返回 key（OrgPlatformReadActionService / org-*.output.json）；
 * 写动作经抽屉表单 → /action/invoke → 网关确认（L4 双人复核）→ 执行留痕，风险等级对齐 spec/actions
 * （create/update/status/role.grant/reset-password 为 L2，delete 为 L4）。
 */
export const systemUserAiNativeConfig: ModuleAiNativeConfig = {
  moduleId: 'system-user',
  uiSchemaId: 'org-governance',
  featureId: 'ORG-GOVERNANCE',
  title: '用户管理',
  classicRoute: '/system/system/temp/migrate/user',
  classicComponent: 'src/views/_common/system/system_temp_migrate/user/index.vue',
  routePrefixes: ['/system/system/temp/migrate/user', '/system/user', '/svc/user'],
  intents: [
    {
      id: 'org-user-query',
      label: '查询用户',
      utterance: '查询用户列表',
      keywords: ['用户列表', '查询用户', '用户查询', '用户信息查询'],
      action: 'org.user.query',
      description: '按关键词/部门/用户 ID/状态只读查询当前租户用户列表（PII 字段由后端脱敏）。',
      riskLevel: 0,
      inputs: [
        { name: 'keyword', label: '用户关键词', placeholder: '可空，如：张三 / 手机号' },
        { name: 'deptId', label: '部门 ID', placeholder: '可空，部门 ID' },
        { name: 'userId', label: '用户 ID', placeholder: '可空，用户 ID' },
        { name: 'status', label: '账号状态', options: USER_STATUS_OPTIONS },
        { name: 'limit', label: '最多返回条数', numeric: true, placeholder: '1~30，默认 10' }
      ],
      resultHint: 'list',
      resultColumns: ['userId', 'userName', 'nickName', 'deptName', 'phone', 'status', 'createTime']
    },
    {
      id: 'org-user-detail',
      label: '查看员工详情',
      utterance: '查看指定员工详情',
      keywords: ['员工详情', '用户详情', '员工信息'],
      action: 'org.user.detail',
      description: '按用户 ID 只读查看员工详情（姓名、部门、状态等，PII 由后端脱敏）。',
      riskLevel: 0,
      inputs: [{ name: 'userId', label: '用户 ID', required: true, placeholder: '用户 ID' }],
      resultHint: 'detail',
      resultColumns: ['userId', 'userName', 'nickName', 'deptName', 'phone', 'status']
    },
    {
      id: 'org-user-search',
      label: '查找员工',
      utterance: '按姓名账号或手机号查找员工',
      keywords: ['查找员工', '搜索员工', '员工搜索', '找员工'],
      action: 'org.user.search',
      description: '按姓名/账号/手机号关键词在通讯录中只读查找员工（返回用户 ID、姓名、部门与脱敏手机号）。',
      riskLevel: 0,
      inputs: [{ name: 'keyword', label: '员工关键词', required: true, placeholder: '必填，姓名/账号/手机号关键词' }],
      resultHint: 'list',
      resultColumns: ['userId', 'userName', 'nickName', 'deptId', 'phone']
    },
    {
      id: 'org-user-role-query',
      label: '查看用户角色',
      utterance: '查看用户角色列表',
      keywords: ['用户角色', '用户角色列表', '用户角色查询'],
      action: 'org.user.role.query',
      description: '按用户 ID 只读查询该用户已分配的角色列表。',
      riskLevel: 0,
      inputs: [
        { name: 'userId', label: '用户 ID', placeholder: '可空，用户 ID' },
        { name: 'limit', label: '最多返回条数', numeric: true, placeholder: '1~30，默认 10' }
      ],
      resultHint: 'list',
      resultColumns: ['roleId', 'roleName', 'roleKey', 'status']
    },
    {
      id: 'org-user-create',
      label: '新增用户',
      utterance: '新增一个用户',
      keywords: ['新增用户', '创建用户', '添加用户'],
      action: 'org.user.create',
      description: '新增用户（L2 写操作，经网关确认后执行并留痕）。',
      riskLevel: 2,
      inputs: [
        { name: 'userName', label: '登录账号', required: true, placeholder: '必填，登录账号' },
        { name: 'nickName', label: '用户昵称', required: true, placeholder: '必填，用户姓名/昵称' },
        {
          name: 'password',
          label: '初始密码',
          required: true,
          placeholder: '必填，初始明文密码（服务端 BCrypt 落库）'
        },
        { name: 'deptId', label: '所属部门 ID', placeholder: '可空，部门 ID' },
        { name: 'phonenumber', label: '手机号码', placeholder: '可空' },
        { name: 'email', label: '邮箱', placeholder: '可空' },
        { name: 'sex', label: '性别', options: USER_SEX_OPTIONS },
        { name: 'status', label: '账号状态', options: USER_STATUS_OPTIONS },
        { name: 'roleIds', label: '角色 ID 列表', json: true, placeholder: '可空，JSON 数组，如 [1,2]' },
        { name: 'postIds', label: '岗位 ID 列表', json: true, placeholder: '可空，JSON 数组，如 [1,2]' }
      ]
    },
    {
      id: 'org-user-update',
      label: '编辑用户',
      utterance: '编辑用户信息',
      keywords: ['编辑用户', '修改用户', '更新用户'],
      action: 'org.user.update',
      description: '编辑用户资料（L2 写操作，未填字段保持现值，经网关确认后执行并留痕）。',
      riskLevel: 2,
      inputs: [
        { name: 'userId', label: '用户 ID', required: true, placeholder: '必填，用户 ID' },
        { name: 'userName', label: '登录账号', placeholder: '可空' },
        { name: 'nickName', label: '用户昵称', placeholder: '可空' },
        { name: 'deptId', label: '所属部门 ID', placeholder: '可空' },
        { name: 'phonenumber', label: '手机号码', placeholder: '可空' },
        { name: 'email', label: '邮箱', placeholder: '可空' },
        { name: 'sex', label: '性别', options: USER_SEX_OPTIONS },
        { name: 'status', label: '账号状态', options: USER_STATUS_OPTIONS },
        { name: 'roleIds', label: '角色 ID 列表', json: true, placeholder: '可空，JSON 数组，如 [1,2]' },
        { name: 'postIds', label: '岗位 ID 列表', json: true, placeholder: '可空，JSON 数组，如 [1,2]' }
      ]
    },
    {
      id: 'org-user-status',
      label: '启停用户',
      utterance: '设置用户启用或停用状态',
      keywords: ['启停用户', '启用用户', '停用用户', '用户状态'],
      action: 'org.user.status',
      description: '设置用户账号启用/停用状态（L2 写操作，经网关确认后执行并留痕）。',
      riskLevel: 2,
      inputs: [
        { name: 'userId', label: '用户 ID', required: true, placeholder: '必填，用户 ID' },
        { name: 'status', label: '目标状态', required: true, options: USER_STATUS_OPTIONS }
      ]
    },
    {
      id: 'org-user-role-grant',
      label: '授权用户角色',
      utterance: '给用户分配角色',
      keywords: ['授权用户角色', '用户授权角色', '分配用户角色'],
      action: 'org.user.role.grant',
      description: '给用户授予角色（L2 写操作，经网关确认后执行并留痕）。',
      riskLevel: 2,
      inputs: [
        { name: 'userId', label: '用户 ID', required: true, placeholder: '必填，用户 ID' },
        { name: 'roleIds', label: '角色 ID 列表', required: true, json: true, placeholder: 'JSON 数组，如 [1,2]' }
      ]
    },
    {
      id: 'org-user-reset-password',
      label: '重置用户密码',
      utterance: '重置用户登录密码',
      keywords: ['重置密码', '重置用户密码', '用户密码重置'],
      action: 'org.user.reset-password',
      description: '重置指定用户登录密码（L2 写操作，经网关确认后执行并留痕）。',
      riskLevel: 2,
      inputs: [
        { name: 'userId', label: '用户 ID', required: true, placeholder: '必填，用户 ID' },
        { name: 'rawPassword', label: '新密码', required: true, placeholder: '必填，新明文密码（服务端 BCrypt 落库）' }
      ]
    },
    {
      id: 'org-user-delete',
      label: '删除用户',
      utterance: '删除指定用户',
      keywords: ['删除用户', '移除用户'],
      action: 'org.user.delete',
      description: '删除用户（L4 高风险写操作，后端契约 agent_allowed=false 且需双人复核，回经典页人工办理）。',
      riskLevel: 4,
      handoffOnly: true,
      handoffReason:
        'L4 高风险删除动作，后端契约 agent_allowed=false 且要求双人复核，请前往经典页面核对影响范围后人工办理。',
      inputs: [
        { name: 'userIds', label: '用户 ID 列表', required: true, json: true, placeholder: 'JSON 数组，如 [7,8]' }
      ]
    }
  ]
};
