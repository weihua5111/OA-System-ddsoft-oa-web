/**
 * 右键菜单配置 - 存储模块
 *
 * 20260821-重构：数据通过后端 API 持久化，不再使用 localStorage。
 * 保留与之前相同的 API 签名（saveConfig / removeConfig / toggleConfigEnabled 等），
 * 内部实现改为异步调用后端 API，调用方无需改动。
 */
import { computed, ref } from 'vue';
import { ConfigType, fetchUserConfig, saveUserConfig } from '@/service/api/system/user-config';
import {
  type ContextMenuConfig,
  cloneConfig,
  createDefaultMenuItems,
  createEmptyContextMenuConfig,
  ensureDefaultMenu
} from './context-menu-types';

/** 全局响应式存储 */
const configList = ref<ContextMenuConfig[]>([]);

/** 是否已从后端加载 */
let loaded = false;

/** 默认示例数据 */
function createDemoConfigs(): ContextMenuConfig[] {
  const now = Date.now();
  return [
    {
      id: `cm_demo_1_${now}`,
      name: '常用入口',
      enabled: true,
      movable: true,
      defaultMenu: {
        enabled: true,
        items: createDefaultMenuItems()
      },
      pageScope: {
        mode: 'all',
        urls: [],
        menuTier: '',
        menuNodeIds: []
      },
      dataSource: {
        type: 'custom',
        items: [
          { id: 'cm_demo_1_item_1', icon: '', text: '首页', url: '/home', sourceType: 'custom' },
          { id: 'cm_demo_1_item_2', icon: '', text: '工作台', url: '/wecom/workbench', sourceType: 'custom' }
        ]
      },
      createdAt: now,
      updatedAt: now
    }
  ];
}

/** 从后端加载配置列表 */
async function loadFromServer(): Promise<ContextMenuConfig[]> {
  try {
    const json = await fetchUserConfig(ConfigType.CONTEXTMENU);
    if (json) {
      const parsed = JSON.parse(json);
      if (Array.isArray(parsed)) {
        return (parsed as ContextMenuConfig[]).map(cfg => ensureDefaultMenu(cfg));
      }
    }
  } catch (err) {
    console.warn('[ContextMenuStorage] 从后端加载失败，使用默认数据', err);
  }
  return createDemoConfigs();
}

/** 持久化到后端 */
async function persistToServer() {
  try {
    await saveUserConfig(ConfigType.CONTEXTMENU, JSON.stringify(configList.value));
  } catch (err) {
    console.error('[ContextMenuStorage] 保存到后端失败', err);
  }
}

/** 初始化加载（需在组件挂载后调用） */
export async function initContextMenuConfig() {
  if (loaded) return;
  loaded = true;
  configList.value = await loadFromServer();
}

/** 获取所有配置（响应式） */
export function useContextMenuConfigList() {
  return configList;
}

/** 计算：当前启用的配置（响应式） */
export const activeConfigList = computed(() => configList.value.filter(c => c.enabled));

/** 新建一条空配置 */
export function createBlankConfig(): ContextMenuConfig {
  return createEmptyContextMenuConfig();
}

/** 保存（新增 / 更新） */
export async function saveConfig(config: ContextMenuConfig): Promise<void> {
  const idx = configList.value.findIndex(c => c.id === config.id);
  config.updatedAt = Date.now();
  if (idx === -1) {
    configList.value.push(cloneConfig(config));
  } else {
    configList.value[idx] = cloneConfig(config);
  }
  await persistToServer();
}

/** 删除一条 */
export async function removeConfig(id: string): Promise<void> {
  const idx = configList.value.findIndex(c => c.id === id);
  if (idx !== -1) {
    configList.value.splice(idx, 1);
    await persistToServer();
  }
}

/** 批量删除 */
export async function batchRemoveConfigs(ids: string[]): Promise<void> {
  configList.value = configList.value.filter(c => !ids.includes(c.id));
  await persistToServer();
}

/** 切换启用状态 */
export async function toggleConfigEnabled(id: string, enabled: boolean): Promise<void> {
  const cfg = configList.value.find(c => c.id === id);
  if (cfg) {
    cfg.enabled = enabled;
    cfg.updatedAt = Date.now();
    await persistToServer();
  }
}

/** 复制一条配置 */
export async function duplicateConfig(id: string): Promise<ContextMenuConfig | null> {
  const cfg = configList.value.find(c => c.id === id);
  if (!cfg) return null;
  const cloned = cloneConfig(cfg);
  cloned.id = `cm_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
  cloned.name = `${cfg.name || '未命名'}-副本`;
  cloned.createdAt = Date.now();
  cloned.updatedAt = Date.now();
  configList.value.push(cloned);
  await persistToServer();
  return cloned;
}

/** 清空全部 */
export async function clearAllConfigs(): Promise<void> {
  configList.value = [];
  await persistToServer();
}

/** 还原 demo */
export async function resetToDemo(): Promise<void> {
  configList.value = createDemoConfigs();
  await persistToServer();
}
