/**
 * 选项来源：自定义 / 菜单管理 / 接口。
 * 画布只读快照树，异步只在面板绑定时发生，零帧内请求。
 * 20260922-chenweihua
 */

import { fetchGetMenuByMenuType, fetchGetMenuTypeList } from '@/service/api/system/menu-admin';
import { request } from '@/service/request';
import { buildAdminMenuTree, extractAdminMenuList } from '@/views/design/utils/menuAdminTree';
import { OPTION_TREE_IMPORT_MAX, type SelectOptionItem, menuNodesToOptionTree, normalizeOptionPayload } from './read';

export type MenuTypeOption = { id: string; name: string };

let menuTypePromise: Promise<MenuTypeOption[]> | null = null;

/** 套件列表单飞缓存；失败清空以便重试。 */
export function loadMenuTypeOptions(force = false): Promise<MenuTypeOption[]> {
  if (force) menuTypePromise = null;
  if (!menuTypePromise) {
    menuTypePromise = fetchGetMenuTypeList()
      .then((res: unknown) => {
        const raw = (res as { data?: unknown })?.data ?? res;
        const list = Array.isArray(raw) ? raw : [];
        return list
          .map((item: Record<string, unknown>) => ({
            id: String(item.idStr ?? item.id ?? ''),
            name: String(item.name ?? '').trim() || '未命名'
          }))
          .filter(item => item.id);
      })
      .catch(err => {
        menuTypePromise = null;
        throw err;
      });
  }
  return menuTypePromise;
}

/** 拉菜单树并映射为选项快照。 */
export async function fetchMenuOptionTree(menuTypeId: string): Promise<SelectOptionItem[]> {
  const id = menuTypeId.trim();
  if (!id) return [];
  const res = await fetchGetMenuByMenuType(id, { isShow: 1 });
  const payload = (res as { data?: unknown })?.data ?? res;
  const tree = buildAdminMenuTree(extractAdminMenuList(payload));
  return menuNodesToOptionTree(tree, OPTION_TREE_IMPORT_MAX);
}

/** 接口拉取：期望数组或 { data:[] } / { list:[] }。 */
export async function fetchApiOptionTree(url: string, method: 'GET' | 'POST'): Promise<SelectOptionItem[]> {
  const target = url.trim();
  if (!/^https?:\/\//i.test(target) && !target.startsWith('/')) return [];
  const res = await request({
    url: target,
    method: method === 'POST' ? 'post' : 'get',
    headers: { repeatSubmit: false }
  });
  const payload = (res as { data?: unknown })?.data ?? res;
  return normalizeOptionPayload(payload, OPTION_TREE_IMPORT_MAX);
}
