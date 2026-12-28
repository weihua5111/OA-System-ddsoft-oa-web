import type { ModuleAiNativeConfig } from '../moduleEntry';

const TENANT_STATUS_OPTIONS = [
  { label: '正常', value: '0' },
  { label: '停用', value: '1' }
];

/**
 * 租户管理（/system/system/temp/migrate/tenant、/system/system/temp/migrate/tenant-package）AI 原生语义入口配置
 * （20261228-FE-ADMIN-MODULES）。
 * 读动作 platform.tenant.query / platform.quota.get 对齐 spec/actions 入参与输出列（L0），
 * resultColumns 取自后端真实返回 key（OrgPlatformReadActionService / platform-*.output.json）；
 * 写动作（含 tenant.switch / package.status / package.sync / quota.update）经抽屉表单 → /action/invoke →
 * 网关确认 → 执行留痕，风险等级对齐 spec/actions（均为 L2）。
 */
export const systemTenantAiNativeConfig: ModuleAiNativeConfig = {
  moduleId: 'system-tenant',
  uiSchemaId: 'platform-tenant-governance',
  featureId: 'PLATFORM-TENANT-GOVERNANCE',
  title: '租户管理',
  classicRoute: '/system/system/temp/migrate/tenant',
  classicComponent: 'src/views/_common/system/system_temp_migrate/tenant/index.vue',
  routePrefixes: [
    '/system/system/temp/migrate/tenant',
    '/system/system/temp/migrate/tenant-package',
    '/system/tenant',
    '/system/tenantPackage'
  ],
  intents: [
    {
      id: 'platform-tenant-query',
      label: '查询租户',
      utterance: '查询租户列表',
      keywords: ['租户列表', '查询租户', '租户查询', '租户'],
      action: 'platform.tenant.query',
      description: '平台级只读查询租户档案（按关键词/套餐/状态筛选，PII 字段由后端脱敏）。',
      riskLevel: 0,
      inputs: [
        { name: 'keyword', label: '租户关键词', placeholder: '可空，如：企业名称' },
        { name: 'packageId', label: '套餐 ID', placeholder: '可空，套餐 ID' },
        { name: 'status', label: '租户状态', options: TENANT_STATUS_OPTIONS },
        { name: 'limit', label: '最多返回条数', numeric: true, placeholder: '1~30，默认 20' }
      ],
      resultHint: 'list',
      resultColumns: [
        'tenantId',
        'companyName',
        'contactUserName',
        'contactPhone',
        'packageId',
        'accountCount',
        'status',
        'expireTime'
      ]
    },
    {
      id: 'platform-quota-get',
      label: '查询租户配额',
      utterance: '查看租户配额',
      keywords: ['租户配额', '配额查询', '查看配额'],
      action: 'platform.quota.get',
      description: '只读查看租户的配额配置。',
      riskLevel: 0,
      inputs: [
        { name: 'tenantId', label: '租户编号', placeholder: '可空，缺省为当前租户' },
        { name: 'id', label: '租户主键 ID', placeholder: '可空，兼容字段' }
      ],
      resultHint: 'detail',
      resultColumns: ['tenantId', 'maxUsers', 'maxStorageMb', 'monthlyAiTokens', 'rateLimitPerMinute', 'persisted']
    },
    {
      id: 'platform-tenant-create',
      label: '新增租户',
      utterance: '新增一个租户',
      keywords: ['新增租户', '创建租户', '添加租户'],
      action: 'platform.tenant.create',
      description: '新增租户及初始管理员（L2 写操作，经网关确认后执行并留痕）。',
      riskLevel: 2,
      inputs: [
        { name: 'companyName', label: '企业名称', required: true, placeholder: '必填，企业名称' },
        { name: 'username', label: '初始管理员账号', required: true, placeholder: '必填，管理员登录账号' },
        { name: 'password', label: '初始管理员密码', required: true, placeholder: '必填，初始明文密码' },
        { name: 'packageId', label: '套餐 ID', required: true, placeholder: '必填，租户套餐 ID' },
        { name: 'contactUserName', label: '联系人', placeholder: '可空' },
        { name: 'contactPhone', label: '联系电话', placeholder: '可空' },
        { name: 'accountCount', label: '初始用户名额', numeric: true, placeholder: '可空，-1 不限制' },
        { name: 'expireTime', label: '过期时间', placeholder: '可空，yyyy-MM-dd 或 yyyy-MM-dd HH:mm:ss' },
        { name: 'status', label: '租户状态', options: TENANT_STATUS_OPTIONS }
      ]
    },
    {
      id: 'platform-tenant-update',
      label: '编辑租户',
      utterance: '编辑租户信息',
      keywords: ['编辑租户', '修改租户', '更新租户'],
      action: 'platform.tenant.update',
      description: '编辑租户信息（L2 写操作，未填字段保持现值，经网关确认后执行并留痕）。',
      riskLevel: 2,
      inputs: [
        { name: 'id', label: '租户主键 ID', required: true, placeholder: '必填，租户主键 ID' },
        { name: 'tenantId', label: '租户编号', placeholder: '可空，租户业务编号' },
        { name: 'companyName', label: '企业名称', placeholder: '可空' },
        { name: 'contactUserName', label: '联系人', placeholder: '可空' },
        { name: 'contactPhone', label: '联系电话', placeholder: '可空' },
        { name: 'accountCount', label: '用户名额', numeric: true, placeholder: '可空，-1 不限制' },
        { name: 'expireTime', label: '过期时间', placeholder: '可空，yyyy-MM-dd 或 yyyy-MM-dd HH:mm:ss' },
        { name: 'remark', label: '备注', placeholder: '可空' }
      ]
    },
    {
      id: 'platform-tenant-status',
      label: '启停租户',
      utterance: '设置租户启用或停用状态',
      keywords: ['启停租户', '启用租户', '停用租户', '租户状态'],
      action: 'platform.tenant.status',
      description: '设置租户启用/停用状态（L2 写操作，经网关确认后执行并留痕）。',
      riskLevel: 2,
      inputs: [
        {
          name: 'tenantId',
          label: '租户编号',
          required: true,
          placeholder: '必填，租户业务编号（与主键 ID 至少填一个）'
        },
        { name: 'id', label: '租户主键 ID', placeholder: '可空，与租户编号至少填一个' },
        { name: 'status', label: '目标状态', required: true, options: TENANT_STATUS_OPTIONS }
      ]
    },
    {
      id: 'platform-package-save',
      label: '保存租户套餐',
      utterance: '新增或修改平台套餐',
      keywords: ['保存套餐', '保存租户套餐', '新增套餐', '修改套餐'],
      action: 'platform.package.save',
      description: '新增或修改平台套餐及菜单授权（L2 写操作，packageId 为空新增，经网关确认后执行并留痕）。',
      riskLevel: 2,
      inputs: [
        { name: 'packageId', label: '套餐 ID', placeholder: '可空，空为新增、非空为修改' },
        { name: 'packageName', label: '套餐名称', required: true, placeholder: '必填，套餐名称' },
        { name: 'menuIds', label: '关联菜单 ID 列表', json: true, placeholder: '可空，JSON 数组，如 [1,2,3]' },
        { name: 'menuCheckStrictly', label: '菜单树父子联动', boolean: true },
        { name: 'status', label: '套餐状态', options: TENANT_STATUS_OPTIONS },
        { name: 'remark', label: '备注', placeholder: '可空' }
      ]
    },
    {
      id: 'platform-tenant-switch',
      label: '切换租户上下文',
      utterance: '切换到指定租户',
      keywords: ['切换租户', '切换租户上下文', '进入租户'],
      action: 'platform.tenant.switch',
      description:
        '把当前平台超管的动态租户上下文切换到目标租户（L2 写操作，目标须存在、正常且未过期，经网关确认后执行并留痕）。',
      riskLevel: 2,
      inputs: [
        { name: 'tenantId', label: '目标租户编号', required: true, placeholder: '必填，目标租户业务编号' },
        { name: 'id', label: '租户主键 ID', placeholder: '可空，兼容字段' }
      ]
    },
    {
      id: 'platform-package-status',
      label: '启停租户套餐',
      utterance: '设置租户套餐启用或停用状态',
      keywords: ['启停套餐', '启用套餐', '停用套餐', '套餐状态'],
      action: 'platform.package.status',
      description: '设置租户套餐启用/停用状态（L2 写操作，经网关确认后执行并留痕）。',
      riskLevel: 2,
      inputs: [
        { name: 'packageId', label: '套餐 ID', required: true, placeholder: '必填，套餐 ID' },
        { name: 'status', label: '目标状态', required: true, options: TENANT_STATUS_OPTIONS }
      ]
    },
    {
      id: 'platform-package-sync',
      label: '同步租户套餐',
      utterance: '把套餐菜单同步给租户',
      keywords: ['同步套餐', '同步租户套餐', '套餐同步'],
      action: 'platform.package.sync',
      description: '把指定套餐的菜单权限同步给指定租户（L2 写操作，经网关确认后执行并留痕）。',
      riskLevel: 2,
      inputs: [
        { name: 'tenantId', label: '租户编号', required: true, placeholder: '必填，目标租户业务编号' },
        { name: 'packageId', label: '套餐 ID', required: true, placeholder: '必填，套餐 ID' }
      ]
    },
    {
      id: 'platform-quota-update',
      label: '调整租户配额',
      utterance: '修改租户配额配置',
      keywords: ['调整配额', '修改配额', '设置配额'],
      action: 'platform.quota.update',
      description: '调整租户配额（L2 写操作，-1 表示不限制，未填字段保持现值，经网关确认后执行并留痕）。',
      riskLevel: 2,
      inputs: [
        { name: 'tenantId', label: '租户编号', required: true, placeholder: '必填，目标租户业务编号' },
        { name: 'maxUsers', label: '用户名额', numeric: true, placeholder: '可空，-1 不限制' },
        { name: 'maxStorageMb', label: '存储配额(MB)', numeric: true, placeholder: '可空，-1 不限制' },
        { name: 'monthlyAiTokens', label: '每月 AI token 配额', numeric: true, placeholder: '可空，-1 不限制' },
        { name: 'rateLimitPerMinute', label: '每分钟请求配额', numeric: true, placeholder: '可空，必须大于 0' }
      ]
    }
  ]
};
