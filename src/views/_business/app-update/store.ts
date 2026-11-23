// 20261122-chenweihua：APP 版本配置的进程内单一数据源。
// 依赖：vue、./data。被依赖：app-update 配置页（列表/表单）、app-download 下载页（只读）。
// 约束：后端多端多版本接口尚未落地，这里先保证「配置页改完 → 下载页可见」成立；
// 刷新页面回到种子数据，不落库、不写 localStorage，接入接口时只替换本文件的读写实现。
import { reactive } from 'vue';
import { versionSeed } from './data';
import type { AppPlatform, AppVersionConfig } from './data';

export const db = reactive<{ versions: AppVersionConfig[] }>({
  versions: versionSeed.map(item => ({ ...item }))
});

/** 下载页只认已发布版本；isLatest 优先，其次按版本号倒序，保证首条就是该端最新版 */
export function publishedVersions(platform: AppPlatform): AppVersionConfig[] {
  return db.versions
    .filter(item => item.platform === platform && item.status === 'published')
    .sort((a, b) => Number(b.isLatest) - Number(a.isLatest) || b.versionCode - a.versionCode);
}

/** 同一端只允许一个最新版：写入最新版时清掉同端其它记录的最新标记（草稿不参与） */
export function upsertVersion(record: AppVersionConfig) {
  if (record.isLatest && record.status === 'published') {
    db.versions.forEach(item => {
      if (item.platform === record.platform && item.id !== record.id) item.isLatest = false;
    });
  }
  const index = db.versions.findIndex(item => item.id === record.id);
  if (index >= 0) db.versions.splice(index, 1, record);
  else db.versions.unshift(record);
}

export function removeVersion(id: string) {
  const index = db.versions.findIndex(item => item.id === id);
  if (index >= 0) db.versions.splice(index, 1);
}
