/**
 * 统一权限检查 Hook。
 *
 * 背景：页面级权限 `currentPageAuth` 是下标数组，含义为
 * [read, down, edit, del, create, owner, log]，散落在 index.vue 里的
 * hasXxxPermission 直接用魔法下标 4/5/6 访问，可读性差且易错。
 * 这里把「权限位」固化为具名常量，并对外提供与原函数同名的方法，
 * 让 index.vue 的模板/脚本零改动即可切换。
 */

import { computed } from 'vue';
import type { ComputedRef, Ref } from 'vue';

/** 页面权限位含义：与后端 currentPageAuth 数组一一对应 */
export const PAGE_AUTH_BITS = ['read', 'down', 'edit', 'del', 'create', 'owner', 'log'] as const;
type PageAuthBit = (typeof PAGE_AUTH_BITS)[number];

/** 文件级权限对象里 owner 的取值视为「拥有者，一切放行」 */
const OWNER_MARK = '1';

/**
 * 文件级权限 key → 页面级兜底权限位。
 * 刻意保留 index.vue 原有回退语义：下载/编辑/删除/分享都回落到页面「owner」位，
 * 即「我是页面拥有者即可对文件做这些操作」；只有日志落到页面「log」位。
 * （改动兜底位会悄悄放宽/收紧权限，这里不改变既有行为，仅消除魔法下标。）
 */
const FALLBACK: Record<string, PageAuthBit> = {
  down: 'owner',
  edit: 'owner',
  del: 'owner',
  logger: 'log',
  owner: 'owner'
};

export interface FilePermissionSource {
  /** 页面权限数组，下标含义见 PAGE_AUTH_BITS */
  pageAuth: Ref<number[]>;
  /** 文件 id -> 该文件的权限对象（owner / down / edit / del / logger 等为 '1'/'0' 字符串） */
  fileAuths: Ref<Record<number, any>>;
}

export function usePermission({ pageAuth, fileAuths }: FilePermissionSource) {
  /** 文件级权限是否放行，否则回落到页面级权限位 */
  const checkFilePermission = (file: any, permissionKey: keyof typeof FALLBACK) => {
    if (!file) return false;
    const auth = fileAuths.value[file.id];
    if (auth && auth.owner === OWNER_MARK) return true;
    if (auth && auth[permissionKey] === OWNER_MARK) return true;
    const pageBit = FALLBACK[permissionKey];
    const idx = pageBit ? PAGE_AUTH_BITS.indexOf(pageBit) : -1;
    return idx >= 0 && pageAuth.value[idx] === 1;
  };

  /**
   * 页面级是否允许新建：create 位或 owner 位命中即放行。
   * 用 computed 以便在模板里以 v-if="hasCreatePermission" 直接使用（自动解包）。
   */
  const hasCreatePermission: ComputedRef<boolean> = computed(() => {
    const createIdx = PAGE_AUTH_BITS.indexOf('create');
    const ownerIdx = PAGE_AUTH_BITS.indexOf('owner');
    return pageAuth.value[createIdx] === 1 || pageAuth.value[ownerIdx] === 1;
  });

  const hasDownloadPermission = (file: any) => checkFilePermission(file, 'down');
  const hasEditPermission = (file: any) => checkFilePermission(file, 'edit');
  const hasDeletePermission = (file: any) => checkFilePermission(file, 'del');
  const hasLogPermission = (file: any) => checkFilePermission(file, 'logger');
  const hasOwnerPermission = (file: any) => checkFilePermission(file, 'owner');

  return {
    checkFilePermission,
    hasCreatePermission,
    hasDownloadPermission,
    hasEditPermission,
    hasDeletePermission,
    hasLogPermission,
    hasOwnerPermission,
    hasSharePermission: hasOwnerPermission
  };
}
