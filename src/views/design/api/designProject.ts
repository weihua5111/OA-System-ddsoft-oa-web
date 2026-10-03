/**
 * 20260821-陈伟华-AI 设计项目 API
 * 对接后端 DesignProjectController（/design/project），用于 /ai-project 新建项目与项目列表。
 * 复用 design 统一请求封装（与 design.ts 一致，走 /dev-api 代理）。
 */
import request from '@/views/design/utils/request';

/** 布局模式选项：value 与后端 sys_design_project.layout_mode 取值一致 */
export const DESIGN_PROJECT_LAYOUT_OPTIONS = [
  { label: '左侧菜单模式', value: 'sider' },
  { label: '左侧混合模式', value: 'sider-mix' },
  { label: '左侧混合顶部优先', value: 'sider-mix-top' },
  { label: '顶部菜单模式', value: 'top' },
  { label: '顶部混合侧边优先', value: 'top-mix-sider' },
  { label: '顶部混合头部优先', value: 'top-mix-header' }
] as const;

/** 布局模式 value → 显示名 */
export const DESIGN_PROJECT_LAYOUT_MAP: Record<string, string> = {
  sider: '左侧菜单模式',
  'sider-mix': '左侧混合模式',
  'sider-mix-top': '左侧混合顶部优先',
  top: '顶部菜单模式',
  'top-mix-sider': '顶部混合侧边优先',
  'top-mix-header': '顶部混合头部优先'
};

/** 新建项目入参（department/users/roles/maintainers 均为 JSON 字符串，元素 {id,name}） */
export interface DesignProjectPayload {
  name: string;
  description?: string;
  department?: string;
  users?: string;
  roles?: string;
  maintainers?: string;
  layoutMode?: string;
  templateId?: string;
}

/** 项目详情（后端 VO 返回，JSON 字符串字段由调用方解析） */
export interface DesignProjectItem {
  id: string;
  name: string;
  description?: string;
  department?: string;
  users?: string;
  roles?: string;
  maintainers?: string;
  layoutMode?: string;
  templateId?: string;
  createTime?: string;
}

/** 新建项目 */
export function createDesignProject(data: DesignProjectPayload) {
  return request({
    url: '/design/project',
    method: 'post',
    data,
    withCredentials: true
  });
}

/** 获取我的项目列表 */
export function getDesignProjectList() {
  return request({
    url: '/design/project/list',
    method: 'get',
    withCredentials: true
  });
}

/** 更新项目（需携带 id） */
export function updateDesignProject(data: DesignProjectPayload & { id: string }) {
  return request({
    url: '/design/project',
    method: 'put',
    data,
    withCredentials: true
  });
}

/** 删除项目（后端为软删除：del_flag='2'，并级联软删除该项目下页面） */
export function deleteDesignProject(id: string) {
  return request({
    url: `/design/project/${id}`,
    method: 'delete',
    withCredentials: true
  });
}
