/**
 * Studio 数据层对外入口
 *
 * 业务代码只从 `@/views/studio/repository` 引入，不要直接引用 `remote/` 实现文件。
 *
 * 20260920-chenweihua:
 * 默认 **HTTP**（文档 32 协作上线：没有服务器就没有房间）。
 * 20261002-chenweihua:
 * 移除按模式转发的 Proxy 与本地实现 —— 后端不可达时前端不再改写 localStorage，
 * 而是让请求失败并把错误抛给调用方（编辑器提示、列表页报错）。
 * 原因见 PROGRESS「本地草稿模式下线」：本地库会为查不到的 id 造一个空壳项目，
 * 草稿上推时又把它当新项目写到服务器，凭空多出一条重名项目。
 */

import { studioRepository } from './remote/httpStudioRepository';

export * from './types';
/** 数据层唯一实现：HTTP */
export { studioRepository };
/**
 * 组件库 / Token 的独立表客户端：**当前零调用点**，实际数据只走 libraryJson。
 * 20261006-chenweihua：保留导出但勿贸然接入 —— 详见 remote/studioLibraryHttp.ts 顶部说明
 * （同时写 libraryJson 与独立表会产生两个真相源）。
 */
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
