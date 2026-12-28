/**
 * 20261225-chenweihua：W11 配置中心 · 权限与隔离数据出口（角色 / 用户授权 / 隔离策略 / 外部账号 / 访问日志）。
 * 演示态走 ../demo/ext/cfg-access 内存库；后台态走 /audit/v1/cfg/** 接口；两态返回形状一致。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/cfg-access';
import type { PageData } from '../types';
import type {
  ExternalAccount,
  FieldPermission,
  PermissionModule,
  Role,
  RoleUser,
  ScopePolicy
} from '../demo/ext/cfg-access';

registerNumericKeys(['memberCount', 'days', 'sort']);

export const cfgAccessApi = {
  role: {
    list: () =>
      via(
        () => demo.roleList(),
        () => http<Role[]>({ url: `${BASE}/cfg/role/list`, method: 'get' })
      ),
    detail: (id: string) =>
      via(
        () => demo.roleDetail(id),
        () => http<Role>({ url: `${BASE}/cfg/role/${id}`, method: 'get' })
      ),
    create: (cmd: { name: string; code: string; description: string; deptScope: string }) =>
      via(
        () => demo.roleCreate(cmd),
        () => http<string>({ url: `${BASE}/cfg/role/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: { name: string; description: string; deptScope: string }) =>
      via(
        () => demo.roleUpdate(id, cmd),
        () => http({ url: `${BASE}/cfg/role/${id}/update`, method: 'post', data: cmd })
      ),
    toggleStatus: (id: string) =>
      via(
        () => demo.roleToggleStatus(id),
        () => http({ url: `${BASE}/cfg/role/${id}/status`, method: 'post' })
      ),
    remove: (id: string) =>
      via(
        () => demo.roleRemove(id),
        () => http({ url: `${BASE}/cfg/role/${id}`, method: 'delete' })
      ),
    savePermission: (id: string, modules: PermissionModule[], fields: FieldPermission[]) =>
      via(
        () => demo.roleSavePermission(id, modules, fields),
        () => http({ url: `${BASE}/cfg/role/${id}/permission`, method: 'post', data: { modules, fields } })
      )
  },
  user: {
    page: (params: {
      roleId?: string;
      dept?: string;
      keyword?: string;
      status?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.roleUserPage(params),
        () => http<PageData<RoleUser>>({ url: `${BASE}/cfg/role/user/page`, method: 'get', params })
      ),
    depts: () =>
      via(
        () => demo.roleUserDepts(),
        () => http<string[]>({ url: `${BASE}/cfg/role/user/depts`, method: 'get' })
      ),
    revoke: (userId: string) =>
      via(
        () => demo.roleUserRevoke(userId),
        () => http({ url: `${BASE}/cfg/role/user/${userId}/revoke`, method: 'post' })
      ),
    grant: (roleId: string, cmd: { userName: string; account: string; dept: string }) =>
      via(
        () => demo.roleUserGrant(roleId, cmd),
        () => http<string>({ url: `${BASE}/cfg/role/${roleId}/user/grant`, method: 'post', data: cmd })
      )
  },
  policy: {
    list: () =>
      via(
        () => demo.policyList(),
        () => http<ScopePolicy[]>({ url: `${BASE}/cfg/scope/policy/list`, method: 'get' })
      ),
    toggle: (id: string) =>
      via(
        () => demo.policyToggle(id),
        () => http({ url: `${BASE}/cfg/scope/policy/${id}/toggle`, method: 'post' })
      ),
    update: (id: string, cmd: { name: string; description: string }) =>
      via(
        () => demo.policyUpdate(id, cmd),
        () => http({ url: `${BASE}/cfg/scope/policy/${id}/update`, method: 'post', data: cmd })
      ),
    create: (cmd: {
      name: string;
      code: string;
      ruleType: ScopePolicy['ruleType'];
      description: string;
      ownerName: string;
    }) =>
      via(
        () => demo.policyCreate(cmd),
        () => http<string>({ url: `${BASE}/cfg/scope/policy/create`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.policyRemove(id),
        () => http({ url: `${BASE}/cfg/scope/policy/${id}`, method: 'delete' })
      )
  },
  ext: {
    page: (params: { status?: string; keyword?: string; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.extAccountPage(params),
        () => http<PageData<ExternalAccount>>({ url: `${BASE}/cfg/ext-account/page`, method: 'get', params })
      ),
    toggle: (id: string) =>
      via(
        () => demo.extAccountToggle(id),
        () => http({ url: `${BASE}/cfg/ext-account/${id}/toggle`, method: 'post' })
      ),
    extend: (id: string, months: number) =>
      via(
        () => demo.extAccountExtend(id, months),
        () => http({ url: `${BASE}/cfg/ext-account/${id}/extend`, method: 'post', data: { months } })
      ),
    create: (cmd: { account: string; unit: string; contact: string; source: string; expireAt: string }) =>
      via(
        () => demo.extAccountCreate(cmd),
        () => http<string>({ url: `${BASE}/cfg/ext-account/create`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.extAccountRemove(id),
        () => http({ url: `${BASE}/cfg/ext-account/${id}`, method: 'delete' })
      )
  },
  log: {
    list: (limit?: number) =>
      via(
        () => demo.accessLogList(limit),
        () => http<demo.AccessLog[]>({ url: `${BASE}/cfg/access-log/list`, method: 'get', params: { limit } })
      )
  }
};

export default cfgAccessApi;
