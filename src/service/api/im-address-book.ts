/**
 * 通讯录权威 API 封装
 *
 * 依赖：src/service/request、统一上传封装 uploadFile；被依赖：views/_business/im/im/address-book/api/index.ts。
 * 20261227-chenweihua：老 jees /api/* 路由在 Spring 后端无映射，这里按真实 Controller 契约
 * 做字段映射，页面不再直连 request 或拼 /api/* 路径。
 */
import { request } from '@/service/request';
import { uploadFile } from '@/service/api/system/personal-setting';
import { assertUploadableFormData } from '@/utils/upload-guard';
import type {
  DeptTreeNode,
  Position,
  UserEditForm,
  UserExportParams,
  UserInfo,
  UserQueryParams
} from '@/views/_business/im/im/address-book/types';

interface SysUserRaw {
  userId?: string | number;
  userName?: string;
  nickName?: string;
  phonenumber?: string;
  email?: string;
  sex?: string;
  status?: string;
  deptId?: string | number;
  deptName?: string;
  avatar?: string | number | null;
  employeeNo?: string;
  userType?: string;
  address?: string;
  idCard?: string;
  education?: string;
  wechat?: string;
  entryDate?: string;
  formalDate?: string;
  userSignature?: string;
  userLevel?: number | null;
  roleIds?: Array<string | number>;
  roles?: Array<{ roleId?: string | number; roleName?: string }>;
  postIds?: Array<string | number>;
  remark?: string;
}

interface SysUserPageRaw {
  total?: number;
  rows?: SysUserRaw[];
}

interface SysUserDetailRaw {
  user?: SysUserRaw;
  roleIds?: Array<string | number>;
  roles?: Array<{ roleId?: string | number; roleName?: string }>;
  postIds?: Array<string | number>;
}

interface SysDeptTreeRaw {
  id?: string | number;
  parentId?: string | number;
  label?: string;
  children?: SysDeptTreeRaw[];
}

interface SysDeptRaw {
  deptId?: string | number;
  deptName?: string;
  parentId?: string | number;
  deptCategory?: string;
  children?: SysDeptRaw[];
}

interface SysRoleRaw {
  roleId?: string | number;
  roleName?: string;
}

interface SysPostRaw {
  postId?: string | number;
  postCode?: string;
  postName?: string;
}

interface DictDataRaw {
  dictValue?: string;
  dictLabel?: string;
  value?: string;
  label?: string;
}

type FlatResult<T> = { data: T; error: unknown; response?: unknown };

interface MappedResult<T> {
  data: T;
  error: unknown;
  response?: unknown;
}

async function mapResponse<T, U>(
  pending: Promise<FlatResult<T>>,
  mapper: (raw: T) => U
): Promise<MappedResult<U>> {
  const result = await pending;
  if (result.error) {
    return { data: undefined as unknown as U, error: result.error, response: result.response };
  }
  return { data: mapper(result.data), error: null, response: result.response };
}

function str(value: string | number | null | undefined): string {
  return value === null || value === undefined ? '' : String(value);
}

function mapSysUser(raw: SysUserRaw): UserInfo {
  const firstPostId = raw.postIds?.[0];
  return {
    id: str(raw.userId),
    name: raw.nickName || raw.userName || '',
    loginName: raw.userName || '',
    photo: str(raw.avatar),
    mobile: raw.phonenumber || '',
    email: raw.email || '',
    sex: raw.sex === undefined ? undefined : Number(raw.sex),
    officeId: str(raw.deptId),
    officeName: raw.deptName || '',
    no: raw.employeeNo || '',
    userType: raw.userType || '',
    address: raw.address || '',
    cardId: raw.idCard || '',
    entryDate: raw.entryDate || '',
    workerDate: raw.formalDate || '',
    grade: raw.userLevel ?? undefined,
    onTheJob: raw.status === '0' ? '1' : '0',
    roleIdList: (raw.roleIds || []).map(str),
    roleName: (raw.roles || []).map(r => r.roleName || '').filter(Boolean).join('、'),
    post: firstPostId === undefined ? undefined : { id: str(firstPostId) }
  };
}

function mapUserEditForm(form: UserEditForm): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    userId: form.id ? Number(form.id) : undefined,
    userName: form.loginName,
    nickName: form.name,
    password: form.newPassword || undefined,
    phonenumber: form.mobile,
    email: form.email,
    sex: form.sex === undefined ? undefined : String(form.sex),
    deptId: form.office?.id ? Number(form.office.id) : undefined,
    mainPostDeptId: form.company?.id ? Number(form.company.id) : undefined,
    roleIds: (form.roleList || []).map(r => Number(r.id)).filter(Number.isFinite),
    employeeNo: form.no,
    address: form.address || form.currentAddress,
    idCard: form.cardId,
    wechat: form.wechatId,
    education: form.degree,
    entryDate: form.entryDate || undefined,
    formalDate: form.workerDate || undefined,
    // 后端 sys_user.avatar 是文件台账 Long ID，非字符串路径；仅当表单保存的是数字台账 ID 时下发
    avatar: form.photo && /^\d+$/.test(form.photo) ? Number(form.photo) : undefined,
    status: form.onTheJob === '1' ? '0' : '1',
    remark: form.updateType
  };
  if (form.post && /^\d+$/.test(form.post)) {
    payload.postIds = [Number(form.post)];
  }
  return payload;
}

function mapDeptTree(nodes: SysDeptTreeRaw[]): DeptTreeNode[] {
  return nodes.map(node => ({
    id: str(node.id),
    name: node.label || '',
    pid: str(node.parentId),
    children: node.children ? mapDeptTree(node.children) : undefined
  }));
}

/** 分页查询用户列表（通讯录） */
export function fetchUserPage(params: UserQueryParams) {
  return mapResponse(
    request<SysUserPageRaw>({
      url: '/system/user/list',
      method: 'get',
      params: {
        pageNum: Math.min(Math.max(params.pageNo || 1, 1), 10000),
        pageSize: Math.min(Math.max(params.pageSize || 30, 1), 100),
        nickName: params.name,
        userName: params.loginName,
        deptId: params.officeId,
        phonenumber: params.mobile,
        status: params.onTheJob === '1' ? '0' : params.onTheJob === '0' ? '1' : undefined
      }
    }) as Promise<FlatResult<SysUserPageRaw>>,
    page => ({ data: (page?.rows || []).map(mapSysUser), totalCount: Number(page?.total || 0) })
  );
}

/** 获取用户详情 */
export function fetchUserDetail(params: { id: string }) {
  return mapResponse(
    request<SysUserDetailRaw>({
      url: `/system/user/${encodeURIComponent(String(params.id))}`,
      method: 'get'
    }) as Promise<FlatResult<SysUserDetailRaw>>,
    detail => {
      const raw: SysUserRaw = detail?.user || {};
      return mapSysUser({
        ...raw,
        roleIds: detail?.roleIds || raw.roleIds,
        roles: detail?.roles || raw.roles
      });
    }
  );
}

/** 新增用户 */
export function fetchSaveUser(data: UserEditForm) {
  return request<void>({
    url: '/system/user',
    method: 'post',
    data: mapUserEditForm(data)
  });
}

/** 新增用户（人员管理别名） */
export function fetchSaveUserNew(data: UserEditForm) {
  return fetchSaveUser(data);
}

/** 更新用户 */
export function fetchUpdateUser(data: UserEditForm) {
  return request<void>({
    url: '/system/user',
    method: 'put',
    data: mapUserEditForm(data)
  });
}

/** 删除用户 */
export function fetchDeleteUser(params: { id: string }) {
  return request<void>({
    url: `/system/user/${encodeURIComponent(String(params.id))}`,
    method: 'delete'
  });
}

/** 部门选择树（按父部门懒加载） */
export function fetchDeptTree(params?: { parentId?: string }) {
  return mapResponse(
    request<SysDeptTreeRaw[]>({
      url: '/system/dept/lazyTree',
      method: 'get',
      params: params?.parentId ? { parentId: params.parentId } : undefined
    }) as Promise<FlatResult<SysDeptTreeRaw[]>>,
    nodes => ({ children: mapDeptTree(nodes || []) })
  );
}

/** 懒加载部门树子节点 */
export function fetchLazyDeptChildren(params: { parentId: string }) {
  return mapResponse(
    request<SysDeptTreeRaw[]>({
      url: '/system/dept/lazyTree',
      method: 'get',
      params: params?.parentId ? { parentId: params.parentId } : undefined
    }) as Promise<FlatResult<SysDeptTreeRaw[]>>,
    nodes => ({ children: mapDeptTree(nodes || []), users: [] as UserInfo[] })
  );
}

/** 公司下拉列表（取组织根部门） */
export function fetchCompanyList() {
  return mapResponse(
    request<SysDeptRaw[]>({
      url: '/system/dept/listAll',
      method: 'get'
    }) as Promise<FlatResult<SysDeptRaw[]>>,
    depts =>
      (depts || [])
        .filter(d => d.parentId === '0' || d.parentId === 0 || d.deptCategory === 'company')
        .map(d => ({ id: str(d.deptId), name: d.deptName || '' }))
  );
}

/** 角色列表 */
export function fetchRoleList() {
  return mapResponse(
    request<SysUserPageRaw>({
      url: '/system/role/list',
      method: 'get',
      params: { pageNum: 1, pageSize: 100 }
    }) as Promise<FlatResult<SysUserPageRaw>>,
    page =>
      ((page as unknown as { rows?: SysRoleRaw[] })?.rows || []).map(r => ({
        id: str(r.roleId),
        name: r.roleName || ''
      }))
  );
}

/** 岗位列表 */
export function fetchPositionList() {
  return mapResponse(
    request<{ rows?: SysPostRaw[] }>({
      url: '/system/post/list',
      method: 'get',
      params: { pageNum: 1, pageSize: 100 }
    }) as Promise<FlatResult<{ rows?: SysPostRaw[] }>>,
    page =>
      (page?.rows || []).map<Position>(p => ({
        id: str(p.postId),
        value: p.postCode || str(p.postId),
        name: p.postName || ''
      }))
  );
}

/** 用户类型字典 */
export function fetchUserTypeList() {
  return mapResponse(
    request<DictDataRaw[]>({
      url: '/system/dict/data/type/sys_user_type',
      method: 'get'
    }) as Promise<FlatResult<DictDataRaw[]>>,
    items =>
      (items || []).map(item => ({
        value: item.dictValue || item.value || '',
        name: item.dictLabel || item.label || ''
      }))
  );
}

/** 上传单个文件（头像等），走规范 §6 唯一上传封装 */
export function fetchUploadFile(formData: FormData) {
  assertUploadableFormData(formData);
  const file = formData.get('file') || formData.get('upfile');
  if (!(file instanceof File)) {
    return Promise.reject(new Error('上传文件缺失'));
  }
  return uploadFile(file, 'im').then(uploaded => {
    const info = Array.isArray(uploaded) ? uploaded[0] : uploaded;
    const href = (info as { fileHref?: string; relativeUrl?: string; url?: string })?.fileHref
      || (info as { relativeUrl?: string })?.relativeUrl
      || (info as { url?: string })?.url;
    if (!href) throw new Error('上传失败：未返回有效文件地址');
    return {
      data: {
        relativeUrl: href,
        name: (info as { fileName?: string })?.fileName || file.name,
        size: Number((info as { fileSize?: number })?.fileSize) || file.size
      },
      error: null
    };
  });
}

/** 通讯录主页面用户分页 */
export function fetchAddressBookUsers(params: {
  name?: string;
  officeId?: string;
  position?: string;
  pageNo?: number;
  pageSize?: number;
}) {
  return mapResponse(
    request<SysUserPageRaw>({
      url: '/system/user/list',
      method: 'get',
      params: {
        pageNum: Math.min(Math.max(params.pageNo || 1, 1), 10000),
        pageSize: Math.min(Math.max(params.pageSize || 30, 1), 100),
        nickName: params.name || undefined,
        deptId: params.officeId || undefined
      }
    }) as Promise<FlatResult<SysUserPageRaw>>,
    page => {
      const rows = (page?.rows || []).map(mapSysUser);
      // 20261227-chenweihua：/system/user/list 不按 postIds 过滤，本页按岗位编码预筛以保持筛选语义可见
      const filtered = params.position
        ? rows.filter(row => row.post?.id === params.position || row.positionName === params.position)
        : rows;
      return { data: filtered, totalCount: Number(page?.total || 0) };
    }
  );
}

/** 下载用户导入模板 */
export function fetchUserTemplate() {
  return request<Blob, 'blob'>({
    url: '/system/user/importTemplate',
    method: 'post',
    responseType: 'blob'
  });
}

/** 下载用户导入模板（别名） */
export function fetchImportTemplate() {
  return fetchUserTemplate();
}

/** 批量导入用户 */
export function fetchImportUser(data: FormData) {
  return fetchImportUsers(data);
}

/** 批量导入用户（别名） */
export function fetchImportUsers(data: FormData) {
  assertUploadableFormData(data);
  return mapResponse(
    request<string>({
      url: '/system/user/importData',
      method: 'post',
      params: { updateSupport: false },
      data
    }) as Promise<FlatResult<string>>,
    analysis => {
      const count = /共\s*(\d+)\s*条/.exec(String(analysis || ''));
      const successCount = count ? Number(count[1]) : 0;
      return { successCount, failCount: 0, message: String(analysis || '导入完成') };
    }
  );
}

/** 导出用户数据 */
export function fetchExportUsers(params?: UserExportParams) {
  return request<Blob, 'blob'>({
    url: '/system/user/export',
    method: 'post',
    data: {
      nickName: params?.name,
      deptId: params?.officeId,
      status: params?.onTheJob === '1' ? '0' : params?.onTheJob === '0' ? '1' : undefined
    },
    responseType: 'blob'
  });
}

/** 获取当前登录用户信息 */
export function fetchCurrentUserInfo() {
  return mapResponse(
    request<SysUserRaw>({
      url: '/system/user/getInfo',
      method: 'get'
    }) as Promise<FlatResult<SysUserRaw>>,
    info => mapSysUser((info as unknown as { user?: SysUserRaw })?.user || info || {})
  );
}
