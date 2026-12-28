import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { describe, expect, it } from 'vitest';
import {
  ACTION_WHITELIST,
  MODULE_AI_NATIVE_CONFIGS,
  buildIntentSchema,
  buildResultSchema,
  coerceIntentArgs,
  extractRows,
  findModuleConfigByRoute,
  projectDualTrack,
  resolveModuleIntent,
  validateShellSchema
} from '../index';
import type { ModuleAiNativeConfig, ModuleIntentInput } from '../index';

interface AdminModuleSpec {
  moduleId: string;
  uiSchemaId: string;
  featureId: string;
  title: string;
  classicRoute: string;
  classicComponent: string;
  routePrefixes: string[];
  actions: string[];
}

const ADMIN_MODULES: AdminModuleSpec[] = [
  {
    moduleId: 'app-admin',
    uiSchemaId: 'app-admin',
    featureId: 'APP-ADMIN',
    title: '应用管理',
    classicRoute: '/app-admin',
    classicComponent: 'src/views/_business/app-admin/index.vue',
    routePrefixes: ['/app-admin', '/svc/app-admin', '/wecom/apps-standalone', '/wecom/apps'],
    actions: [
      'app.list',
      'app.classify.list',
      'app.detail',
      'app.create',
      'app.update',
      'app.status',
      'app.delete',
      'app.classify.save',
      'app.classify.delete'
    ]
  },
  {
    moduleId: 'system-user',
    uiSchemaId: 'org-governance',
    featureId: 'ORG-GOVERNANCE',
    title: '用户管理',
    classicRoute: '/system/system/temp/migrate/user',
    classicComponent: 'src/views/_common/system/system_temp_migrate/user/index.vue',
    routePrefixes: ['/system/system/temp/migrate/user', '/system/user', '/svc/user'],
    actions: [
      'org.user.query',
      'org.user.detail',
      'org.user.search',
      'org.user.role.query',
      'org.user.create',
      'org.user.update',
      'org.user.status',
      'org.user.role.grant',
      'org.user.reset-password',
      'org.user.delete'
    ]
  },
  {
    moduleId: 'system-dept',
    uiSchemaId: 'org-governance',
    featureId: 'ORG-GOVERNANCE',
    title: '部门管理',
    classicRoute: '/system/system/temp/migrate/dept',
    classicComponent: 'src/views/_common/system/system_temp_migrate/dept/index.vue',
    routePrefixes: ['/system/system/temp/migrate/dept', '/system/dept', '/svc/dept'],
    actions: [
      'org.dept.query',
      'org.tree.query',
      'org.dept.list',
      'org.dept.create',
      'org.dept.update',
      'org.dept.delete'
    ]
  },
  {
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
    actions: [
      'platform.tenant.query',
      'platform.quota.get',
      'platform.tenant.create',
      'platform.tenant.update',
      'platform.tenant.status',
      'platform.package.save',
      'platform.tenant.switch',
      'platform.package.status',
      'platform.package.sync',
      'platform.quota.update'
    ]
  },
  {
    moduleId: 'system-post',
    uiSchemaId: 'org-governance',
    featureId: 'ORG-GOVERNANCE',
    title: '岗位管理',
    classicRoute: '/system/system/temp/migrate/post',
    classicComponent: 'src/views/_common/system/system_temp_migrate/post/index.vue',
    routePrefixes: ['/system/system/temp/migrate/post', '/system/post', '/svc/post'],
    actions: [
      'org.position.query',
      'org.post.list',
      'org.position.create',
      'org.position.update',
      'org.position.delete'
    ]
  },
  {
    moduleId: 'menu-admin',
    uiSchemaId: 'menu-admin',
    featureId: 'MENU-ADMIN',
    title: '菜单管理',
    classicRoute: '/menu-admin/home',
    classicComponent: 'src/views/_common/menu-admin/Home/index.vue',
    routePrefixes: ['/menu-admin', '/menu-admin/home', '/menu-admin/group-app-center2', '/system/menu', '/svc/menu'],
    actions: [
      'menu.type.list',
      'menu.node.list',
      'menu.type.save',
      'menu.type.delete',
      'menu.type.set-default',
      'menu.type.copy',
      'menu.node.save',
      'menu.node.delete',
      'menu.node.sort'
    ]
  },
  {
    moduleId: 'role',
    uiSchemaId: 'org-governance',
    featureId: 'ORG-GOVERNANCE',
    title: '角色管理',
    classicRoute: '/role/role',
    classicComponent: 'src/views/_business/role/role/index.vue',
    routePrefixes: ['/role/role', '/role/user-level', '/system/role', '/system/user-level', '/svc/role'],
    actions: [
      'org.role.query',
      'org.role.create',
      'org.role.update',
      'org.role.status',
      'org.role.data-scope',
      'org.role.auth-user.grant',
      'org.role.auth-user.revoke',
      'org.role.delete'
    ]
  },
  {
    moduleId: 'portal-carousel',
    uiSchemaId: 'portal-carousel',
    featureId: 'PORTAL-CAROUSEL',
    title: '轮播图管理',
    classicRoute: '/portal/portal/carousel',
    classicComponent: 'src/views/_business/portal/portal/carousel/index.vue',
    routePrefixes: ['/portal/portal/carousel', '/carousel'],
    actions: [
      'carousel.list',
      'carousel.detail',
      'carousel.create',
      'carousel.update',
      'carousel.delete',
      'carousel.image.add',
      'carousel.image.update',
      'carousel.image.delete',
      'carousel.image.sort'
    ]
  },
  {
    moduleId: 'basic-settings',
    uiSchemaId: 'basic-settings',
    featureId: 'BASIC-SETTINGS',
    title: '基础设置',
    classicRoute: '/svc/basic',
    classicComponent: 'src/views/_common/basic-settings/index.vue',
    routePrefixes: ['/basic-settings', '/basic-settings-copy', '/svc/basic', '/svc/basic-copy'],
    actions: ['settings.config.list', 'settings.config.get', 'settings.config.save']
  }
];

/** /wecom/apps 与 /wecom/apps-standalone 是同源 /app-admin 的「应用」页，归应用管理；其余 /wecom/** 仍归 IM 模块。 */
const WECOM_PATHS = ['/wecom', '/wecom/chat', '/wecom/workbench', '/wecom/contact'];

/** 真实路由命中表：[路由路径, 期望命中的 moduleId（null 表示不属于 9 模块）]。 */
const ROUTE_CASES: Array<[string, string | null]> = [
  // elegant router
  ['/basic-settings', 'basic-settings'],
  ['/basic-settings-copy', 'basic-settings'],
  ['/menu-admin/group-app-center2', 'menu-admin'],
  ['/role/user-level', 'role'],
  ['/carousel/carousel', 'portal-carousel'],
  ['/system/system/temp/migrate/tenant-package', 'system-tenant'],
  // builtin.ts / 后端 sys_menu 动态菜单的别名路径（入口不丢失）
  ['/svc/app-admin', 'app-admin'],
  ['/wecom/apps-standalone', 'app-admin'],
  ['/wecom/apps', 'app-admin'],
  ['/svc/user', 'system-user'],
  ['/system/user', 'system-user'],
  ['/svc/dept', 'system-dept'],
  ['/system/dept', 'system-dept'],
  ['/svc/post', 'system-post'],
  ['/system/post', 'system-post'],
  ['/svc/menu', 'menu-admin'],
  ['/system/menu', 'menu-admin'],
  ['/svc/role', 'role'],
  ['/system/role', 'role'],
  ['/system/user-level', 'role'],
  ['/svc/basic', 'basic-settings'],
  ['/svc/basic-copy', 'basic-settings'],
  ['/system/tenant', 'system-tenant'],
  ['/system/tenantPackage', 'system-tenant'],
  // 非 9 模块页面不得误命中
  ['/svc/config', null],
  ['/svc/dict', null],
  ['/workbench', null]
];

/** 21 个只读意图的展示列（后端真实返回 key，禁止技术列）。 */
const EXPECTED_RESULT_COLUMNS: Record<string, string[]> = {
  'app.list': ['appName', 'appGroup', 'appShowStatus', 'sortNo', 'linkType', 'updateTime'],
  'app.classify.list': ['groupName', 'classifyCode', 'parentId', 'sort', 'isShow', 'showInApps', 'status'],
  'app.detail': ['appName', 'appGroup', 'appShowStatus', 'linkType', 'linkUrl', 'openMode', 'updateTime'],
  'org.user.query': ['userId', 'userName', 'nickName', 'deptName', 'phone', 'status', 'createTime'],
  'org.user.detail': ['userId', 'userName', 'nickName', 'deptName', 'phone', 'status'],
  'org.user.role.query': ['roleId', 'roleName', 'roleKey', 'status'],
  'org.user.search': ['userId', 'userName', 'nickName', 'deptId', 'phone'],
  'org.dept.query': ['deptName', 'deptCode', 'parentId', 'leader', 'orderNum', 'status'],
  'org.tree.query': ['deptName', 'deptCode', 'parentId', 'leader', 'orderNum', 'status'],
  'org.dept.list': ['deptId', 'parentId', 'deptName', 'deptCode', 'leader', 'orderNum'],
  'platform.tenant.query': [
    'tenantId',
    'companyName',
    'contactUserName',
    'contactPhone',
    'packageId',
    'accountCount',
    'status',
    'expireTime'
  ],
  'platform.quota.get': ['tenantId', 'maxUsers', 'maxStorageMb', 'monthlyAiTokens', 'rateLimitPerMinute', 'persisted'],
  'org.position.query': ['postId', 'postName', 'postCode', 'postCategory', 'deptId', 'status', 'postSort'],
  'org.post.list': ['postId', 'postName', 'postCode', 'postCategory', 'deptId', 'status'],
  'menu.type.list': ['name', 'type', 'status', 'isDefault', 'orderNum', 'layout', 'remark'],
  'menu.node.list': ['name', 'type', 'parentId', 'sort', 'path', 'component', 'perms', 'status'],
  'org.role.query': ['roleId', 'roleName', 'roleKey', 'roleSort', 'dataScope', 'status', 'remark'],
  'carousel.list': ['name', 'styleId', 'status', 'sortOrder', 'imageCount'],
  'carousel.detail': [
    'name',
    'styleId',
    'gridColumns',
    'autoPlay',
    'displayTime',
    'transitionSpeed',
    'status',
    'imageCount'
  ],
  'settings.config.list': ['configType', 'configContent', 'createTime', 'updateTime'],
  'settings.config.get': ['configType', 'configContent', 'createTime', 'updateTime']
};

/** 后端方法实现（OrgPlatformActionExtension / MenuAdminActionService 等）强校验的必填业务字段。 */
const REQUIRED_WRITE_INPUTS: Record<string, string[]> = {
  'app.create': ['appName'],
  'app.update': ['id'],
  'app.status': ['id', 'appShowStatus'],
  'app.delete': ['ids'],
  'app.classify.save': ['groupName'],
  'app.classify.delete': ['id'],
  'org.user.create': ['userName', 'nickName', 'password'],
  'org.user.update': ['userId'],
  'org.user.status': ['userId', 'status'],
  'org.user.role.grant': ['userId', 'roleIds'],
  'org.user.reset-password': ['userId', 'rawPassword'],
  'org.user.delete': ['userIds'],
  'org.dept.create': ['deptName', 'orderNum'],
  'org.dept.update': ['deptId'],
  'org.dept.delete': ['deptId'],
  'org.position.create': ['deptId', 'postCode', 'postName', 'postSort'],
  'org.position.update': ['postId'],
  'org.position.delete': ['postIds'],
  'platform.tenant.create': ['companyName', 'username', 'password', 'packageId'],
  'platform.tenant.update': ['id'],
  'platform.tenant.status': ['tenantId', 'status'],
  'platform.package.save': ['packageName'],
  'platform.tenant.switch': ['tenantId'],
  'platform.package.status': ['packageId', 'status'],
  'platform.package.sync': ['tenantId', 'packageId'],
  'platform.quota.update': ['tenantId'],
  'menu.type.save': ['name'],
  'menu.type.delete': ['typeId'],
  'menu.type.set-default': ['typeId'],
  'menu.type.copy': ['typeId', 'newName'],
  'menu.node.save': ['name', 'type'],
  'menu.node.delete': ['menuId'],
  'menu.node.sort': ['menuId', 'sort'],
  'org.role.create': ['roleName', 'roleKey', 'roleSort'],
  'org.role.update': ['roleId', 'menuIds'],
  'org.role.status': ['roleId', 'status'],
  'org.role.data-scope': ['roleId'],
  'org.role.auth-user.grant': ['roleId', 'userIds'],
  'org.role.auth-user.revoke': ['roleId', 'userIds'],
  'org.role.delete': ['roleIds'],
  'carousel.create': ['name', 'styleId'],
  'carousel.update': ['id'],
  'carousel.delete': ['id'],
  'carousel.image.add': ['carouselId', 'imageUrl'],
  'carousel.image.update': ['id'],
  'carousel.image.delete': ['id'],
  'carousel.image.sort': ['carouselId', 'imageIds'],
  'settings.config.save': ['configType', 'configContent']
};

/** 后端仓库 action 契约目录（只读参考）；存在时逐个比对入参字段与类型。 */
const SERVICE_SCHEMA_DIR = resolve(process.cwd(), '../ddsoft-oa-service/spec/schema/action');
const HAS_SERVICE_SCHEMA = existsSync(SERVICE_SCHEMA_DIR);

interface ActionInputProperty {
  type?: string | string[];
  enum?: Array<string | number>;
}

interface ActionInputSchema {
  properties?: Record<string, ActionInputProperty>;
  required?: string[];
}

function readActionInputSchema(action: string): ActionInputSchema {
  const dotted = resolve(SERVICE_SCHEMA_DIR, `${action}.input.json`);
  const dashed = resolve(SERVICE_SCHEMA_DIR, `${action.replace(/\./g, '-')}.input.json`);
  const file = existsSync(dotted) ? dotted : dashed;
  expect(existsSync(file), `${action} 缺少 input schema: ${file}`).toBe(true);
  return JSON.parse(readFileSync(file, 'utf8')) as ActionInputSchema;
}

function configOf(moduleId: string): ModuleAiNativeConfig {
  const config = MODULE_AI_NATIVE_CONFIGS.find(item => item.moduleId === moduleId);
  if (!config) throw new Error(`missing module config: ${moduleId}`);
  return config;
}

function intentOf(moduleId: string, action: string) {
  const intent = configOf(moduleId).intents.find(item => item.action === action);
  if (!intent) throw new Error(`missing intent for ${moduleId}: ${action}`);
  return intent;
}

function schemaTypesOf(prop: ActionInputProperty): string[] {
  return Array.isArray(prop.type) ? prop.type : [prop.type ?? ''];
}

function assertInputNamesDeclared(
  intentId: string,
  inputNames: string[],
  properties: Record<string, ActionInputProperty>
): void {
  expect(new Set(inputNames).size, intentId).toBe(inputNames.length);
  for (const name of inputNames) {
    expect(Object.hasOwn(properties, name), `${intentId}:${name} 未在 schema properties 声明`).toBe(true);
  }
}

function assertSchemaRequiredCovered(intentId: string, schema: ActionInputSchema, inputNames: string[]): void {
  // tenantId 多数场景由服务端按当前上下文补齐，前端不强制必填
  const requiredFields = (schema.required ?? []).filter(field => field !== 'tenantId');
  for (const field of requiredFields) {
    expect(inputNames, `${intentId} 缺少 schema 必填字段 ${field}`).toContain(field);
  }
}

function assertEnumInput(intentId: string, input: ModuleIntentInput, prop: ActionInputProperty): void {
  const values = (prop.enum ?? []).map(value => String(value));
  const types = schemaTypesOf(prop);
  if (types.length === 1 && types[0] === 'integer') {
    // 严格 integer 枚举：网关只收 Number，配 numeric 而不能配 options（options 会以字符串提交）
    expect(input.numeric, `${intentId}:${input.name} 整数枚举必须 numeric`).toBe(true);
    expect(input.options, `${intentId}:${input.name} 整数枚举不应配 options`).toBeUndefined();
    return;
  }
  expect(input.options?.length ?? 0, `${intentId}:${input.name} 枚举需配 options`).toBeGreaterThan(0);
  const configured = (input.options ?? []).map(option => option.value);
  for (const option of input.options ?? []) {
    expect(values, `${intentId}:${input.name} 枚举值越界`).toContain(option.value);
  }
  for (const value of new Set(values)) {
    expect(configured, `${intentId}:${input.name} 缺少枚举值 ${value}`).toContain(value);
  }
}

function assertInputControlMatchesSchema(intentId: string, input: ModuleIntentInput, prop: ActionInputProperty): void {
  const types = schemaTypesOf(prop);
  if (prop.enum) {
    assertEnumInput(intentId, input, prop);
  }
  if (types.includes('boolean')) {
    expect(input.boolean, `${intentId}:${input.name} 布尔入参需 boolean`).toBe(true);
  }
  if (types.length === 1 && (types[0] === 'integer' || types[0] === 'number')) {
    expect(input.numeric, `${intentId}:${input.name} 数值入参需 numeric`).toBe(true);
  }
  if (types.includes('array') || types.includes('object')) {
    expect(input.json, `${intentId}:${input.name} 数组/对象入参需 json`).toBe(true);
  }
}

describe('9 个管理模块 AI 原生入口配置与路由匹配', () => {
  it('9 个模块元数据一致，routePrefixes 与 classicRoute 均匹配回自己且经典组件存在', () => {
    for (const expected of ADMIN_MODULES) {
      const config = configOf(expected.moduleId);
      expect(config.uiSchemaId, expected.moduleId).toBe(expected.uiSchemaId);
      expect(config.featureId, expected.moduleId).toBe(expected.featureId);
      expect(config.title, expected.moduleId).toBe(expected.title);
      expect(config.classicRoute, expected.moduleId).toBe(expected.classicRoute);
      expect(config.classicComponent, expected.moduleId).toBe(expected.classicComponent);
      expect(config.routePrefixes, expected.moduleId).toEqual(expected.routePrefixes);
      expect(existsSync(resolve(process.cwd(), config.classicComponent)), config.classicComponent).toBe(true);
      for (const prefix of config.routePrefixes) {
        expect(findModuleConfigByRoute(prefix)?.moduleId, prefix).toBe(expected.moduleId);
      }
      expect(findModuleConfigByRoute(config.classicRoute)?.moduleId, config.classicRoute).toBe(expected.moduleId);
    }
    // 应用管理只管 /wecom/apps 与 /wecom/apps-standalone（同源 /app-admin 的应用页）；其余 /wecom/** 归 IM
    for (const wecomPath of WECOM_PATHS) {
      expect(findModuleConfigByRoute(wecomPath)?.moduleId, wecomPath).toBe('im');
    }
    // elegant router / builtin.ts / 后端 sys_menu 动态菜单的真实路由与别名路径均命中对应模块；
    // /svc/config、/svc/dict、/workbench 等非 9 模块页面不误命中
    for (const [path, expectedModuleId] of ROUTE_CASES) {
      expect(findModuleConfigByRoute(path)?.moduleId ?? null, path).toBe(expectedModuleId);
    }
  });

  it('每个模块意图完整覆盖登记动作，所有 intent.action 都在白名单内且无重复', () => {
    const adminActions: string[] = [];
    for (const expected of ADMIN_MODULES) {
      const config = configOf(expected.moduleId);
      expect(config.intents.length, expected.moduleId).toBeGreaterThan(0);
      expect(
        config.intents.map(intent => intent.action),
        expected.moduleId
      ).toEqual(expected.actions);
      const intentIds = config.intents.map(intent => intent.id);
      expect(new Set(intentIds).size, expected.moduleId).toBe(intentIds.length);
      for (const intent of config.intents) {
        expect(ACTION_WHITELIST as readonly string[], intent.action).toContain(intent.action);
        expect(intent.label, intent.id).toBeTruthy();
        expect(intent.description, intent.id).toBeTruthy();
      }
      adminActions.push(...config.intents.map(intent => intent.action));
    }
    expect(adminActions).toHaveLength(69);
    expect(new Set(adminActions).size).toBe(69);
    for (const action of adminActions) {
      expect(ACTION_WHITELIST as readonly string[], action).toContain(action);
    }
    expect(new Set(ACTION_WHITELIST).size).toBe(ACTION_WHITELIST.length);
  });

  it('只读 L0 带 resultColumns，L2 写意图可执行并声明 inputs，L4(agent_allowed=false) 全部 handoffOnly', () => {
    let readCount = 0;
    let l2Count = 0;
    let l4Count = 0;
    for (const expected of ADMIN_MODULES) {
      for (const intent of configOf(expected.moduleId).intents) {
        if (intent.riskLevel === 0) {
          readCount += 1;
          expect(intent.handoffOnly, intent.id).toBeFalsy();
          expect(intent.resultColumns, intent.id).toEqual(EXPECTED_RESULT_COLUMNS[intent.action]);
          expect(intent.resultColumns?.length ?? 0, intent.id).toBeGreaterThanOrEqual(4);
          expect(intent.resultColumns?.length ?? 0, intent.id).toBeLessThanOrEqual(8);
        } else if (intent.riskLevel === 2) {
          l2Count += 1;
          expect(intent.handoffOnly, intent.id).toBeFalsy();
          expect(intent.handoffReason, intent.id).toBeUndefined();
          expect(intent.inputs?.length ?? 0, intent.id).toBeGreaterThan(0);
          const requiredNames = (intent.inputs ?? []).filter(input => input.required).map(input => input.name);
          for (const field of REQUIRED_WRITE_INPUTS[intent.action] ?? []) {
            expect(requiredNames, `${intent.id} 缺少必填字段 ${field}`).toContain(field);
          }
        } else {
          l4Count += 1;
          expect(intent.riskLevel, intent.id).toBe(4);
          expect(intent.handoffOnly, intent.id).toBe(true);
          expect(intent.handoffReason, intent.id).toBeTruthy();
        }
      }
    }
    expect(readCount).toBe(21);
    expect(l2Count).toBe(38);
    expect(l4Count).toBe(10);
    expect(intentOf('app-admin', 'app.status').riskLevel).toBe(2);
    expect(intentOf('app-admin', 'app.delete').riskLevel).toBe(4);
    expect(intentOf('system-user', 'org.user.reset-password').riskLevel).toBe(2);
    expect(intentOf('system-user', 'org.user.delete').riskLevel).toBe(4);
    expect(intentOf('system-dept', 'org.dept.delete').riskLevel).toBe(4);
    expect(intentOf('system-tenant', 'platform.package.save').riskLevel).toBe(2);
    expect(intentOf('system-tenant', 'platform.tenant.switch').riskLevel).toBe(2);
    expect(intentOf('system-tenant', 'platform.package.status').riskLevel).toBe(2);
    expect(intentOf('system-tenant', 'platform.package.sync').riskLevel).toBe(2);
    expect(intentOf('system-tenant', 'platform.quota.update').riskLevel).toBe(2);
    expect(intentOf('system-post', 'org.position.delete').riskLevel).toBe(4);
    expect(intentOf('menu-admin', 'menu.node.delete').riskLevel).toBe(4);
    expect(intentOf('role', 'org.role.delete').riskLevel).toBe(4);
    expect(intentOf('portal-carousel', 'carousel.image.delete').riskLevel).toBe(4);
    expect(intentOf('basic-settings', 'settings.config.save').riskLevel).toBe(2);
  });

  it('入参字段名落在后端 input schema properties 内，枚举/布尔/整数/JSON 控件与类型一致', () => {
    if (!HAS_SERVICE_SCHEMA) return;
    for (const expected of ADMIN_MODULES) {
      for (const intent of configOf(expected.moduleId).intents) {
        const schema = readActionInputSchema(intent.action);
        const properties = schema.properties ?? {};
        const inputs = intent.inputs ?? [];
        const inputNames = inputs.map(input => input.name);
        assertInputNamesDeclared(intent.id, inputNames, properties);
        assertSchemaRequiredCovered(intent.id, schema, inputNames);
        for (const input of inputs) {
          assertInputControlMatchesSchema(intent.id, input, properties[input.name]);
        }
      }
    }
  });
});

describe('管理层意图解析与入参归一', () => {
  it('关键词/话语确定性命中预期动作，未命中返回 null', () => {
    const cases: Array<[string, string, string]> = [
      ['app-admin', '查询应用列表', 'app.list'],
      ['app-admin', '查看应用分类', 'app.classify.list'],
      ['app-admin', '查看应用详情', 'app.detail'],
      ['app-admin', '删除应用分类', 'app.classify.delete'],
      ['system-user', '查询用户', 'org.user.query'],
      ['system-user', '查看员工详情', 'org.user.detail'],
      ['system-user', '查看用户角色', 'org.user.role.query'],
      ['system-user', '查找员工', 'org.user.search'],
      ['system-user', '重置用户密码', 'org.user.reset-password'],
      ['system-dept', '查询部门', 'org.dept.query'],
      ['system-dept', '查询部门树', 'org.tree.query'],
      ['system-dept', '查看全部部门', 'org.dept.list'],
      ['system-dept', '删除部门', 'org.dept.delete'],
      ['system-tenant', '查询租户', 'platform.tenant.query'],
      ['system-tenant', '查询租户配额', 'platform.quota.get'],
      ['system-tenant', '保存租户套餐', 'platform.package.save'],
      ['system-tenant', '切换租户上下文', 'platform.tenant.switch'],
      ['system-tenant', '启停租户套餐', 'platform.package.status'],
      ['system-tenant', '同步租户套餐', 'platform.package.sync'],
      ['system-tenant', '调整租户配额', 'platform.quota.update'],
      ['system-post', '查询岗位', 'org.position.query'],
      ['system-post', '查看岗位列表', 'org.post.list'],
      ['system-post', '删除岗位', 'org.position.delete'],
      ['menu-admin', '查询菜单类型', 'menu.type.list'],
      ['menu-admin', '查询菜单节点', 'menu.node.list'],
      ['menu-admin', '复制菜单类型', 'menu.type.copy'],
      ['menu-admin', '删除菜单节点', 'menu.node.delete'],
      ['role', '查询角色', 'org.role.query'],
      ['role', '设置角色数据权限', 'org.role.data-scope'],
      ['role', '取消角色授权', 'org.role.auth-user.revoke'],
      ['role', '删除角色', 'org.role.delete'],
      ['portal-carousel', '查询轮播图', 'carousel.list'],
      ['portal-carousel', '查看轮播图详情', 'carousel.detail'],
      ['portal-carousel', '删除轮播图片', 'carousel.image.delete'],
      ['portal-carousel', '调整轮播图片排序', 'carousel.image.sort'],
      ['basic-settings', '查看我的全部设置', 'settings.config.list'],
      ['basic-settings', '查看某项设置', 'settings.config.get'],
      ['basic-settings', '保存基础设置', 'settings.config.save']
    ];
    for (const [moduleId, phrase, action] of cases) {
      expect(resolveModuleIntent(phrase, configOf(moduleId).intents)?.action, `${moduleId}:${phrase}`).toBe(action);
    }
    for (const expected of ADMIN_MODULES) {
      expect(resolveModuleIntent('今天天气如何', configOf(expected.moduleId).intents), expected.moduleId).toBeNull();
    }
  });

  it('coerceIntentArgs 按声明字段归一 limit/boolean/枚举/JSON/必填，非法值在前端拦截', () => {
    const userQuery = intentOf('system-user', 'org.user.query');
    expect(
      coerceIntentArgs(userQuery, { keyword: '张三', deptId: '10', userId: '7', status: '0', limit: '5' })
    ).toEqual({
      args: { keyword: '张三', deptId: '10', userId: '7', status: '0', limit: 5 },
      error: ''
    });
    expect(coerceIntentArgs(userQuery, {}).args).toEqual({});
    expect(coerceIntentArgs(userQuery, { limit: 'abc' }).error).toContain('必须为整数');
    expect(coerceIntentArgs(userQuery, { status: '9' }).error).toContain('不在允许范围');

    const deptQuery = intentOf('system-dept', 'org.dept.query');
    expect(
      coerceIntentArgs(deptQuery, { keyword: '研发', parentId: '1', deptId: '9', status: '1', limit: '10' })
    ).toEqual({
      args: { keyword: '研发', parentId: '1', deptId: '9', status: '1', limit: 10 },
      error: ''
    });

    const classifyList = intentOf('app-admin', 'app.classify.list');
    expect(coerceIntentArgs(classifyList, { tree: '是' })).toEqual({ args: { tree: true }, error: '' });
    expect(coerceIntentArgs(classifyList, { tree: '否' })).toEqual({ args: { tree: false }, error: '' });
    expect(coerceIntentArgs(classifyList, { tree: 'abc' }).error).toContain('必须为 true 或 false');

    const appDetail = intentOf('app-admin', 'app.detail');
    expect(coerceIntentArgs(appDetail, {}).error).toContain('请填写');
    expect(coerceIntentArgs(appDetail, { id: 'app-1' })).toEqual({ args: { id: 'app-1' }, error: '' });

    const carouselDetail = intentOf('portal-carousel', 'carousel.detail');
    expect(coerceIntentArgs(carouselDetail, {}).error).toContain('请填写');

    const menuTypeList = intentOf('menu-admin', 'menu.type.list');
    expect(coerceIntentArgs(menuTypeList, { typeId: '3', enabledOnly: 'true' })).toEqual({
      args: { typeId: '3', enabledOnly: true },
      error: ''
    });

    // 写意图：严格 integer 枚举归一为 Number；枚举选项；JSON 数组；必填拦截
    const appStatus = intentOf('app-admin', 'app.status');
    expect(coerceIntentArgs(appStatus, { id: 'a1', appShowStatus: '1' })).toEqual({
      args: { id: 'a1', appShowStatus: 1 },
      error: ''
    });
    expect(coerceIntentArgs(appStatus, { id: 'a1' }).error).toContain('请填写');
    expect(coerceIntentArgs(appStatus, { id: 'a1', appShowStatus: '2' }).args.appShowStatus).toBe(2);
    expect(coerceIntentArgs(appStatus, { id: 'a1', appShowStatus: 'abc' }).error).toContain('必须为整数');

    const userCreate = intentOf('system-user', 'org.user.create');
    expect(
      coerceIntentArgs(userCreate, {
        userName: 'zhangsan',
        nickName: '张三',
        password: 'P@ss1',
        sex: '0',
        status: '0',
        roleIds: '[1,2]',
        postIds: '[3]'
      })
    ).toEqual({
      args: {
        userName: 'zhangsan',
        nickName: '张三',
        password: 'P@ss1',
        sex: '0',
        status: '0',
        roleIds: [1, 2],
        postIds: [3]
      },
      error: ''
    });
    expect(coerceIntentArgs(userCreate, { userName: 'zhangsan' }).error).toContain('请填写');
    expect(coerceIntentArgs(userCreate, { userName: 'a', nickName: 'b', password: 'c', sex: '9' }).error).toContain(
      '不在允许范围'
    );

    const appDelete = intentOf('app-admin', 'app.delete');
    expect(coerceIntentArgs(appDelete, { ids: '["a1","a2"]' }).args.ids).toEqual(['a1', 'a2']);
    expect(coerceIntentArgs(appDelete, { ids: 'not-json' }).error).toContain('不是合法 JSON');

    const quotaUpdate = intentOf('system-tenant', 'platform.quota.update');
    expect(
      coerceIntentArgs(quotaUpdate, { tenantId: 't1', maxUsers: '-1', maxStorageMb: '1024', rateLimitPerMinute: '600' })
    ).toEqual({
      args: { tenantId: 't1', maxUsers: -1, maxStorageMb: 1024, rateLimitPerMinute: 600 },
      error: ''
    });

    // 基础设置 get/save 共用 20 项白名单枚举
    const settingsGet = intentOf('basic-settings', 'settings.config.get');
    expect(settingsGet.inputs?.map(input => input.name)).toEqual(['configType']);
    expect(settingsGet.inputs?.[0]?.options).toHaveLength(20);
    expect(coerceIntentArgs(settingsGet, {}).error).toContain('请填写');
    expect(coerceIntentArgs(settingsGet, { configType: 'account' })).toEqual({
      args: { configType: 'account' },
      error: ''
    });
    expect(coerceIntentArgs(settingsGet, { configType: 'not-in-whitelist' }).error).toContain('不在允许范围');

    const settingsSave = intentOf('basic-settings', 'settings.config.save');
    expect(settingsSave.inputs?.map(input => input.name)).toEqual(['configType', 'configContent']);
    expect(coerceIntentArgs(settingsSave, { configType: 'account' }).error).toContain('请填写');
    expect(coerceIntentArgs(settingsSave, { configType: 'account', configContent: '{"a":1}' })).toEqual({
      args: { configType: 'account', configContent: '{"a":1}' },
      error: ''
    });
  });
});

describe('管理层意图/结果 Schema 通过白名单校验', () => {
  it('buildIntentSchema 对全部 69 条意图均通过 validateShellSchema 且同源双轨可投影', () => {
    let count = 0;
    for (const expected of ADMIN_MODULES) {
      const config = configOf(expected.moduleId);
      for (const intent of config.intents) {
        const schema = buildIntentSchema(config, intent);
        const validation = validateShellSchema(schema);
        expect(validation.valid, `${config.moduleId}:${intent.id}`).toBe(true);
        expect(validation.errors, `${config.moduleId}:${intent.id}`).toEqual([]);
        expect(validation.fallbackRoute, intent.id).toBe(config.classicRoute);
        const projection = projectDualTrack(schema);
        expect(projection.actions, intent.id).toEqual([intent.action]);
        expect(projection.actionCount, intent.id).toBe(1);
        count += 1;
      }
    }
    expect(count).toBe(69);
  });

  it('buildResultSchema 投影只读结果通过白名单校验并安全化危险文本', () => {
    const carouselList = intentOf('portal-carousel', 'carousel.list');
    const schema = buildResultSchema(configOf('portal-carousel'), carouselList, {
      items: [{ name: '<img src=x onerror=alert(1)>首页轮播', status: 1, imageCount: 2 }],
      count: 1
    });
    expect(validateShellSchema(schema).valid).toBe(true);
    const serialized = JSON.stringify(schema);
    expect(serialized).not.toMatch(/onerror=|script/i);
    expect(serialized).toContain('首页轮播');

    const userQuery = intentOf('system-user', 'org.user.query');
    const listSchema = buildResultSchema(configOf('system-user'), userQuery, {
      items: [
        { userId: 7, nickName: '张三', deptName: '研发部' },
        { userId: 8, nickName: '李四', deptName: '产品部' }
      ],
      count: 2
    });
    expect(validateShellSchema(listSchema).valid).toBe(true);
    expect(JSON.stringify(listSchema)).toContain('张三');

    // 只读结果表按 resultColumns 投影，不再 fallback 展示 uuid 等技术列
    const appList = intentOf('app-admin', 'app.list');
    const appSchema = buildResultSchema(configOf('app-admin'), appList, {
      items: [
        {
          uuid: 'uuid-1',
          modelId: 'model-1',
          appName: '审批',
          appGroup: 'g1',
          appShowStatus: 1,
          sortNo: 2,
          linkType: 'inner',
          updateTime: '2026-12-28 10:00'
        }
      ],
      count: 1
    });
    expect(validateShellSchema(appSchema).valid).toBe(true);
    const appSerialized = JSON.stringify(appSchema);
    expect(appSerialized).toContain('appName');
    expect(appSerialized).toContain('审批');
    expect(appSerialized).not.toContain('uuid-1');
    expect(appSerialized).not.toContain('model-1');

    for (const expected of ADMIN_MODULES) {
      const config = configOf(expected.moduleId);
      for (const intent of config.intents) {
        const resultSchema = buildResultSchema(config, intent, { items: [{ id: '1', name: '样例' }], count: 1 });
        expect(validateShellSchema(resultSchema).valid, `${config.moduleId}:${intent.id}`).toBe(true);
      }
    }
  });

  it('app.detail 查无记录（item 为空对象 + dataReady=false + notice）不投影空白行', () => {
    const detail = intentOf('app-admin', 'app.detail');
    // 20261228-ROOT-MERGE：空 item 且 dataReady=false 时交由 buildResultSchema 展示 notice，不得渲染 1 行空白
    const empty = extractRows(
      { item: {}, dataReady: false, notice: '应用不存在', sourceRefs: ['fe_app:app.detail'] },
      detail.resultHint,
      detail.resultColumns
    );
    expect(empty.rows).toEqual([]);
    expect(empty.count).toBe(0);
    // 正常记录仍投影为一行
    const one = extractRows(
      {
        item: {
          appName: '审批',
          appGroup: 'g1',
          appShowStatus: 1,
          linkType: 'inner',
          linkUrl: '',
          openMode: 'inner',
          updateTime: ''
        },
        dataReady: true
      },
      detail.resultHint,
      detail.resultColumns
    );
    expect(one.rows).toHaveLength(1);
    expect(one.rows[0].appName).toBe('审批');
  });
});
