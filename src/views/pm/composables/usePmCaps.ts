import { type Ref, computed, ref, unref, watch } from 'vue';
import { pmProjectApi } from '@/service/api/pm';
import type { PmCapability } from '@/types/api/pm';

/**
 * 项目能力协商（20261128-chenweihua）
 *
 * 依赖：pmProjectApi.capabilities（GET /pm/project/{id}/capabilities）。
 * 被依赖：项目详情/任务/甘特等需要按「我在该项目能做什么」裁剪按钮的页面。
 * 约束：权限判定必须以后端为准——前端只做展示裁剪，不承担鉴权；
 *      拿不到能力时按「只读」渲染（fail-closed），避免先亮出按钮再 403。
 *
 * 缓存 60s：切 tab/弹窗重挂载不重复请求；写操作后调用 invalidate 立即失效。
 */
const TTL_MS = 60_000;
const cache = new Map<string, { at: number; value: PmCapability }>();

/** 成员/配置变更后调用，避免 60s 陈旧窗口内按钮状态与后端不一致 */
export function invalidatePmCaps(projectId?: string) {
  if (projectId) {
    cache.delete(projectId);
    return;
  }
  cache.clear();
}

export function usePmCaps(source: Ref<string> | (() => string)) {
  // 入参既可能是 ref 也可能是 getter：unref 只解 ref，getter 必须显式调用，
  // 否则 String(fn) 会把函数体当项目 ID 传给接口（能力永远加载不到，按钮全隐藏）
  const projectId = computed(() => {
    const raw = typeof source === 'function' ? source() : unref(source);
    return String(raw || '');
  });
  const caps = ref<PmCapability | null>(null);
  const loading = ref(false);
  const failed = ref(false);

  async function load(force = false) {
    const id = projectId.value;
    if (!id) {
      caps.value = null;
      return;
    }
    const hit = cache.get(id);
    if (!force && hit && Date.now() - hit.at < TTL_MS) {
      caps.value = hit.value;
      return;
    }
    loading.value = true;
    failed.value = false;
    try {
      const value = await pmProjectApi.capabilities(id);
      caps.value = value ?? null;
      if (value) cache.set(id, { at: Date.now(), value });
    } catch {
      // 全局错误提示已由请求层给出；这里降级为只读，不抛出打断页面
      failed.value = true;
      caps.value = null;
    } finally {
      loading.value = false;
    }
  }

  watch(projectId, () => load(), { immediate: true });

  /** 后端已展开通配符；caps 未就绪时返回 false（fail-closed） */
  function can(perm: string): boolean {
    const p = caps.value?.perms;
    if (!p || p.length === 0) return false;
    return p.includes('*') || p.includes(perm);
  }

  const writable = computed(() => Boolean(caps.value?.writable));
  const contentVisible = computed(() => caps.value?.contentVisible !== false);
  const role = computed(() => caps.value?.role ?? null);

  return { caps, loading, failed, can, writable, contentVisible, role, reload: () => load(true) };
}
