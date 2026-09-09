/**
 * 视图偏好记忆（P2）：把视图/密度/排序/每页条数写入 localStorage。
 *
 * 网盘的「工作区归属感」很大程度来自设置不随刷新丢失——用户切到网格视图、
 * 调松密度后重进页面还保持原样，才是「我的文件管理器」而不是每次重置的冷页面。
 *
 * 只处理「纯 UI 侧、不依赖后端」的偏好，避免把服务端状态（当前目录、选中项）
 * 一并固化造成与后端数据错位。存储键带命名空间，避免与 /file、/file-library
 * 两套并行实现互相覆盖（P4 收敛前各自独立记忆是安全的）。
 */
import { ref, watch } from 'vue';

const DEFAULT_KEY = 'filemanager-view-prefs';

export type FileViewMode = 'list' | 'grid' | 'gallery';
export type FileDensity = 'compact' | 'standard' | 'spacious';
export type FileSortField = 'updateDate' | 'createDate' | 'fileShowName';
export type FileSortOrder = 'asc' | 'desc';

export interface FileViewPrefs {
  viewMode: FileViewMode;
  density: FileDensity;
  sortField: FileSortField;
  sortOrder: FileSortOrder;
  pageSize: number;
}

/** 出厂默认：标准密度 + 列表视图 + 按修改时间倒序，与 index.vue 现默认一致 */
export const DEFAULT_VIEW_PREFS: FileViewPrefs = {
  viewMode: 'list',
  density: 'standard',
  sortField: 'updateDate',
  sortOrder: 'desc',
  pageSize: 20
};

const PAGE_SIZE_OPTIONS = [20, 50, 100];

function isMode(v: unknown): v is FileViewMode {
  return v === 'list' || v === 'grid' || v === 'gallery';
}
function isDensity(v: unknown): v is FileDensity {
  return v === 'compact' || v === 'standard' || v === 'spacious';
}
function isSortField(v: unknown): v is FileSortField {
  return v === 'updateDate' || v === 'createDate' || v === 'fileShowName';
}
function isSortOrder(v: unknown): v is FileSortOrder {
  return v === 'asc' || v === 'desc';
}

// 逐字段校验，localStorage 可能被手改或被其它代码写入脏数据，一律回退默认，
// 绝不把非法值透传给模板（否则视图分支会落入未知态）
function normalize(raw: unknown): FileViewPrefs {
  const r = (raw ?? {}) as Record<string, unknown>;
  return {
    viewMode: isMode(r.viewMode) ? r.viewMode : DEFAULT_VIEW_PREFS.viewMode,
    density: isDensity(r.density) ? r.density : DEFAULT_VIEW_PREFS.density,
    sortField: isSortField(r.sortField) ? r.sortField : DEFAULT_VIEW_PREFS.sortField,
    sortOrder: isSortOrder(r.sortOrder) ? r.sortOrder : DEFAULT_VIEW_PREFS.sortOrder,
    pageSize: PAGE_SIZE_OPTIONS.includes(r.pageSize as number) ? (r.pageSize as number) : DEFAULT_VIEW_PREFS.pageSize
  };
}

function readRaw(key: string): FileViewPrefs {
  try {
    const raw = localStorage.getItem(key);
    return raw ? normalize(JSON.parse(raw)) : { ...DEFAULT_VIEW_PREFS };
  } catch {
    // 脏数据或隐私模式禁用 localStorage：按默认处理，不让页面崩
    return { ...DEFAULT_VIEW_PREFS };
  }
}

function writeStored(key: string, prefs: FileViewPrefs): void {
  try {
    localStorage.setItem(key, JSON.stringify(prefs));
  } catch {
    // 隐私模式 / 配额满时静默失败：偏好记忆是增强项，不阻塞主流程
  }
}

/**
 * 把一组响应式源（viewMode/density/sortField/sortOrder/pageSize）与 localStorage 双向同步。
 *
 * @param sources 各偏好对应的 ref（这里用结构化最小接口，兼容 vue 的 Ref<T> 与 shallowRef 等）
 * @param storageKey 可覆盖存储键（预留：P4 收敛三套实现时各自调用方传独立键互不污染）
 * @returns load 首次载入：先把存储值写回 ref，调用方应在发列表请求前调用
 */
export function useViewPrefs(
  sources: {
    viewMode: { value: FileViewMode };
    density: { value: FileDensity };
    sortField: { value: FileSortField };
    sortOrder: { value: FileSortOrder };
    pageSize: { value: number };
  },
  storageKey: string = DEFAULT_KEY
) {
  const memory = ref<FileViewPrefs>(readRaw(storageKey));

  function load(): void {
    const stored = readRaw(storageKey);
    sources.viewMode.value = stored.viewMode;
    sources.density.value = stored.density;
    sources.sortField.value = stored.sortField;
    sources.sortOrder.value = stored.sortOrder;
    sources.pageSize.value = stored.pageSize;
    memory.value = stored;
  }

  // 任一偏好变更即整体落盘；watch 收集器拆开写，保证单项变化不漏存
  watch(
    [sources.viewMode, sources.density, sources.sortField, sources.sortOrder, sources.pageSize],
    ([viewMode, density, sortField, sortOrder, pageSize]) => {
      const next = normalize({
        viewMode,
        density,
        sortField,
        sortOrder,
        pageSize
      });
      memory.value = next;
      writeStored(storageKey, next);
    }
  );

  return { load, memory };
}
