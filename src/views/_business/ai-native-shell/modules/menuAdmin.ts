import type { ModuleAiNativeConfig } from '../moduleEntry';

const MENU_TYPE_STATUS_OPTIONS = [
  { label: '停用', value: '0' },
  { label: '启用', value: '1' }
];

const MENU_TYPE_DEFAULT_OPTIONS = [
  { label: '否', value: '0' },
  { label: '是', value: '1' }
];

const MENU_NODE_TYPE_OPTIONS = [
  { label: '目录（M）', value: 'M' },
  { label: '菜单（C）', value: 'C' },
  { label: '按钮（F）', value: 'F' }
];

/**
 * 菜单管理（/menu-admin）AI 原生语义入口配置（20261228-FE-ADMIN-MODULES）。
 * 读动作 menu.type.list / menu.node.list 仅使用 spec/actions 已声明入参与输出列（L0），
 * resultColumns 取自后端真实返回 key（SysMenuType 字段 / queryMenuNodes 行字段）；
 * 写动作经抽屉表单 → /action/invoke → 网关确认（L4 双人复核）→ 执行留痕，风险等级对齐 spec/actions
 * （save/copy/set-default/sort/node.save 为 L2，delete 为 L4）。
 */
export const menuAdminAiNativeConfig: ModuleAiNativeConfig = {
  moduleId: 'menu-admin',
  uiSchemaId: 'menu-admin',
  featureId: 'MENU-ADMIN',
  title: '菜单管理',
  classicRoute: '/menu-admin/home',
  classicComponent: 'src/views/_common/menu-admin/Home/index.vue',
  routePrefixes: ['/menu-admin', '/menu-admin/home', '/menu-admin/group-app-center2', '/system/menu', '/svc/menu'],
  intents: [
    {
      id: 'menu-type-list',
      label: '查询菜单类型',
      utterance: '查询菜单类型列表',
      keywords: ['菜单类型', '菜单类型列表', '菜单分类'],
      action: 'menu.type.list',
      description: '只读查询菜单类型列表（可按类型 ID 与启用状态过滤）。',
      riskLevel: 0,
      inputs: [
        { name: 'typeId', label: '菜单类型 ID', placeholder: '可空，菜单类型 ID' },
        { name: 'id', label: '菜单类型 ID（别名）', placeholder: '可空，typeId 别名' },
        { name: 'enabledOnly', label: '仅启用类型', boolean: true }
      ],
      resultHint: 'list',
      resultColumns: ['name', 'type', 'status', 'isDefault', 'orderNum', 'layout', 'remark']
    },
    {
      id: 'menu-node-list',
      label: '查询菜单节点',
      utterance: '查询菜单节点列表',
      keywords: ['菜单节点', '菜单节点列表', '菜单树'],
      action: 'menu.node.list',
      description: '按菜单类型/父节点/显示状态只读查询菜单节点（返回扩展字段）。',
      riskLevel: 0,
      inputs: [
        { name: 'type', label: '菜单类型 ID', placeholder: '可空，菜单类型 ID' },
        { name: 'parentId', label: '父节点 ID', placeholder: '可空，0 表示根节点' },
        { name: 'isShow', label: '是否显示', placeholder: '可空，1 显示 / 0 隐藏' }
      ],
      resultHint: 'list',
      resultColumns: ['name', 'type', 'parentId', 'sort', 'path', 'component', 'perms', 'status']
    },
    {
      id: 'menu-type-save',
      label: '保存菜单类型',
      utterance: '新增或修改菜单类型',
      keywords: ['保存菜单类型', '新增菜单类型', '修改菜单类型'],
      action: 'menu.type.save',
      description: '新增或修改菜单类型（L2 写操作，menuTypeId 为空新增，经网关确认后执行并留痕）。',
      riskLevel: 2,
      inputs: [
        { name: 'menuTypeId', label: '菜单类型 ID', placeholder: '可空，为空表示新增' },
        { name: 'name', label: '菜单类型名称', required: true, placeholder: '必填，名称唯一' },
        { name: 'layout', label: '布局', placeholder: '可空' },
        { name: 'icon', label: '图标', placeholder: '可空' },
        { name: 'orderNum', label: '显示顺序', numeric: true, placeholder: '可空，数字' },
        { name: 'status', label: '状态', options: MENU_TYPE_STATUS_OPTIONS },
        { name: 'isDefault', label: '是否默认', options: MENU_TYPE_DEFAULT_OPTIONS }
      ]
    },
    {
      id: 'menu-type-delete',
      label: '删除菜单类型',
      utterance: '删除指定菜单类型',
      keywords: ['删除菜单类型', '移除菜单类型'],
      action: 'menu.type.delete',
      description: '删除菜单类型（L4 高风险写操作，后端契约 agent_allowed=false 且需双人复核，回经典页人工办理）。',
      riskLevel: 4,
      handoffOnly: true,
      handoffReason:
        'L4 高风险删除动作，后端契约 agent_allowed=false 且要求双人复核，请前往经典页面核对影响范围后人工办理。',
      inputs: [{ name: 'typeId', label: '菜单类型 ID', required: true, placeholder: '必填，菜单类型 ID' }]
    },
    {
      id: 'menu-type-set-default',
      label: '设为默认菜单类型',
      utterance: '把菜单类型设为默认',
      keywords: ['设为默认', '默认菜单类型', '设置默认菜单类型'],
      action: 'menu.type.set-default',
      description: '把指定菜单类型设为默认（L2 写操作，经网关确认后执行并留痕）。',
      riskLevel: 2,
      inputs: [{ name: 'typeId', label: '菜单类型 ID', required: true, placeholder: '必填，设为默认的菜单类型 ID' }]
    },
    {
      id: 'menu-type-copy',
      label: '复制菜单类型',
      utterance: '复制现有菜单类型',
      keywords: ['复制菜单类型', '拷贝菜单类型'],
      action: 'menu.type.copy',
      description: '复制菜单类型（L2 写操作，需填写新名称，经网关确认后执行并留痕）。',
      riskLevel: 2,
      inputs: [
        { name: 'typeId', label: '源菜单类型 ID', required: true, placeholder: '必填，源菜单类型 ID' },
        { name: 'newName', label: '新菜单类型名称', required: true, placeholder: '必填，新名称且唯一' }
      ]
    },
    {
      id: 'menu-node-save',
      label: '保存菜单节点',
      utterance: '新增或修改菜单节点',
      keywords: ['保存菜单节点', '新增菜单节点', '修改菜单节点'],
      action: 'menu.node.save',
      description: '新增或修改菜单节点（L2 写操作，menuId 为空新增，经网关确认后执行并留痕）。',
      riskLevel: 2,
      inputs: [
        { name: 'menuId', label: '菜单节点 ID', placeholder: '可空，为空表示新增' },
        { name: 'name', label: '菜单名称', required: true, placeholder: '必填，菜单名称' },
        { name: 'parentId', label: '父节点 ID', placeholder: '可空，0 或空为根节点' },
        { name: 'type', label: '所属菜单类型 ID', required: true, placeholder: '必填，菜单类型 ID' },
        { name: 'sort', label: '排序号', numeric: true, placeholder: '可空，数字' },
        { name: 'path', label: '路由地址', placeholder: '可空，如 /system/user' },
        { name: 'component', label: '组件路径', placeholder: '可空' },
        { name: 'perms', label: '权限标识', placeholder: '可空，如 system:user:list' },
        { name: 'icon', label: '图标', placeholder: '可空' },
        { name: 'menuType', label: '菜单类型', options: MENU_NODE_TYPE_OPTIONS },
        { name: 'isShow', label: '是否显示', numeric: true, placeholder: '可空，1 显示 / 0 隐藏，默认 1' },
        { name: 'status', label: '状态', placeholder: '可空，0 正常 / 1 停用，默认 0' }
      ]
    },
    {
      id: 'menu-node-delete',
      label: '删除菜单节点',
      utterance: '删除指定菜单节点',
      keywords: ['删除菜单节点', '移除菜单节点'],
      action: 'menu.node.delete',
      description: '删除菜单节点（L4 高风险写操作，后端契约 agent_allowed=false 且需双人复核，回经典页人工办理）。',
      riskLevel: 4,
      handoffOnly: true,
      handoffReason:
        'L4 高风险删除动作，后端契约 agent_allowed=false 且要求双人复核，请前往经典页面核对影响范围后人工办理。',
      inputs: [{ name: 'menuId', label: '菜单节点 ID', required: true, placeholder: '必填，菜单节点 ID' }]
    },
    {
      id: 'menu-node-sort',
      label: '调整菜单节点排序',
      utterance: '调整菜单节点顺序',
      keywords: ['菜单节点排序', '调整排序', '节点排序'],
      action: 'menu.node.sort',
      description: '调整菜单节点排序（L2 写操作，经网关确认后执行并留痕）。',
      riskLevel: 2,
      inputs: [
        { name: 'menuId', label: '菜单节点 ID', required: true, placeholder: '必填，菜单节点 ID' },
        { name: 'sort', label: '新排序号', required: true, numeric: true, placeholder: '必填，数字' }
      ]
    }
  ]
};
