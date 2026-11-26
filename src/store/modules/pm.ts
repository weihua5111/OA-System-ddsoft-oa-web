import { ref } from 'vue';
import { defineStore } from 'pinia';
import { pmProjectApi } from '@/service/api/pm';
import type { PmConfig, PmProject } from '@/types/api/pm';

/**
 * PM 模块共享状态（20261127-chenweihua）
 * 当前项目/配置缓存 + 个人视图配置本地持久化（契约未定义 view-config 端点，缺口已报告）。
 */
export const usePmStore = defineStore('pm', () => {
  const projectCache = ref<Record<string, PmProject>>({});
  const configCache = ref<Record<string, PmConfig>>({});

  async function loadProject(id: string, force = false): Promise<PmProject | null> {
    if (!force && projectCache.value[id]) return projectCache.value[id];
    const p = await pmProjectApi.detail(id);
    if (p) projectCache.value[id] = p;
    return p;
  }

  async function loadConfig(id: string, force = false): Promise<PmConfig | null> {
    if (!force && configCache.value[id]) return configCache.value[id];
    const c = await pmProjectApi.config(id);
    if (c) configCache.value[id] = c;
    return c;
  }

  function invalidate(id: string) {
    Reflect.deleteProperty(projectCache.value, id);
    Reflect.deleteProperty(configCache.value, id);
  }

  function viewKey(projectId: string, viewType: string) {
    return `pm:view:${projectId}:${viewType}`;
  }

  function saveViewConfig(projectId: string, viewType: string, config: unknown) {
    localStorage.setItem(viewKey(projectId, viewType), JSON.stringify(config));
  }

  function loadViewConfig<T>(projectId: string, viewType: string): T | null {
    const raw = localStorage.getItem(viewKey(projectId, viewType));
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  return { projectCache, configCache, loadProject, loadConfig, invalidate, saveViewConfig, loadViewConfig };
});
