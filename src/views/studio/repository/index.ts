/**
 * Studio 数据层对外入口
 *
 * 业务代码只从 `@/views/studio/repository` 引入，不要直接引用 `remote/` / `local/` 实现文件。
 *
 * 20260920-chenweihua:
 * 默认 **HTTP**（文档 32 协作上线：没有服务器就没有房间）。
 * 20260923-chenweihua（P1-T27-08）：
 * `studioRepository` 为按模式转发的代理——进入本地草稿后读写落到 localStorage。
 */

import { getStudioStorageMode } from '../core/localDraftMode';
import type { StudioRepository } from './types';
import { studioRepository as httpStudioRepository } from './remote/httpStudioRepository';
import { localStudioRepository } from './local/localStudioRepository';

export * from './types';
export { studioRepository as httpStudioRepository } from './remote/httpStudioRepository';
export { clearLocalDraftDb, localStudioRepository, readLocalDraftDb } from './local/localStudioRepository';
export type { LocalDb } from './local/localStudioRepository';
export { studioComponentHttp, studioTokenHttp } from './remote/studioLibraryHttp';
export { studioAssetHttp, studioCommentHttp } from './remote/studioCollabHttp';
export type {
  StudioComponentRecord,
  StudioComponentSetRecord,
  StudioTokenCollectionRecord
} from './remote/studioLibraryHttp';
export type { StudioAssetRecord } from './remote/studioCollabHttp';
export { studioEventHttp, studioVariableHttp } from './remote/studioEventHttp';
export type {
  StudioEventRecord,
  StudioEventUpsertPayload,
  StudioVariableRecord,
  StudioVariableUpsertPayload
} from './remote/studioEventHttp';

/** 当前生效仓储（测试可直接取） */
export function getStudioRepository(): StudioRepository {
  return getStudioStorageMode() === 'local' ? localStudioRepository : httpStudioRepository;
}

/**
 * 对外默认仓储：方法转发到 getStudioRepository()。
 * 进入本地草稿后无需改各调用方 import。
 */
export const studioRepository: StudioRepository = new Proxy({} as StudioRepository, {
  get(_target, prop, _receiver) {
    const repo = getStudioRepository();
    const value = Reflect.get(repo, prop, repo);
    return typeof value === 'function' ? (value as (...args: unknown[]) => unknown).bind(repo) : value;
  }
});
