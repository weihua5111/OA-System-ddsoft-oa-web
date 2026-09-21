/**
 * Studio 数据层对外入口
 *
 * 业务代码只从 `@/views/studio/repository` 引入，不要直接引用 `remote/` / `local/` 实现文件。
 *
 * 20260920-chenweihua:
 * 默认 **HTTP**（文档 32 协作上线：没有服务器就没有房间）。
 * 本地实现仍导出 `localStudioRepository`，仅作对照或临时回退。
 */

export * from './types';
export { studioRepository } from './remote/httpStudioRepository';
export { studioRepository as httpStudioRepository } from './remote/httpStudioRepository';
export { localStudioRepository } from './local/localStudioRepository';
export { studioComponentHttp, studioTokenHttp } from './remote/studioLibraryHttp';
export { studioAssetHttp, studioCommentHttp } from './remote/studioCollabHttp';
export type {
  StudioComponentRecord,
  StudioComponentSetRecord,
  StudioTokenCollectionRecord
} from './remote/studioLibraryHttp';
export type { StudioAssetRecord } from './remote/studioCollabHttp';
