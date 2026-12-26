/**
 * 社区模块 API
 * FlowEngine 社区 OA 模块
 */
import { request } from '@/service/request';
import {
  type ContractCreateDTO,
  fetchContractCreate as fetchOaContractCreate,
  fetchContractDelete as fetchOaContractDelete,
  fetchContractDetail as fetchOaContractDetail,
  fetchContractList as fetchOaContractList,
  fetchContractUpdate as fetchOaContractUpdate
} from '@/service/api/oa';
import {
  deleteNote,
  deleteTag,
  fetchNoteSearch as fetchNoteSearchBase,
  fetchNoteList as fetchNotesBaseList,
  fetchTagList,
  saveNote,
  saveTag
} from '@/service/api/notes';
import { fetchInfoArticlePage } from '@/service/api/info/article';
import type {
  CommunityArticleListResp,
  CommunityArticleQuery,
  CommunityCategory,
  CommunityCategoryQuery,
  CommunityCollectedWork,
  CommunityCollectedWorkFavoriteResp,
  CommunityCollectedWorkListResp,
  CommunityCollectedWorkQuery,
  CommunityComment,
  CommunityCommentCreateDTO,
  CommunityCommentQuery,
  CommunityNotice,
  CommunityNoticeQuery,
  CommunityPost,
  CommunityPostCreateDTO,
  CommunityPostQuery,
  CommunityVote,
  CommunityVoteListResp,
  CommunityVoteQuery
} from '@/service/api/community/types';

/** 社区文章列表（兼容旧社区页面，底层复用信息平台文章分页） */
export async function fetchArticleList(params?: CommunityArticleQuery): Promise<CommunityArticleListResp> {
  const res = await fetchInfoArticlePage({
    keyword: params?.keyword,
    pageNo: params?.pageNo ?? 1,
    pageSize: params?.pageSize ?? 20,
    queryType: 'manage'
  });
  // request 为 flat 信封，分页载荷在 res.data（InfoPageResult）上
  const page = res.data;
  return {
    list: (page?.list || []) as unknown as CommunityArticleListResp['list'],
    total: page?.total || 0,
    pageNo: page?.pageNo ?? params?.pageNo ?? 1,
    pageSize: page?.pageSize ?? params?.pageSize ?? 20
  };
}

/** 社区帖子 API */
export function fetchCommunityPostPage(params?: CommunityPostQuery) {
  return request<{ data: CommunityPost[]; totalCount: number }>({
    url: '/community/post/page',
    method: 'post',
    data: params
  });
}

export function fetchCommunityPostDetail(id: string) {
  return request<CommunityPost>({
    url: `/community/post/${id}`,
    method: 'get'
  });
}

export function fetchCommunityPostCreate(data: CommunityPostCreateDTO) {
  return request<string>({
    url: '/community/post',
    method: 'post',
    data
  });
}

export function fetchCommunityPostUpdate(id: string, data: Partial<CommunityPostCreateDTO>) {
  return request<void>({
    url: `/community/post/${id}`,
    method: 'put',
    data
  });
}

export function fetchCommunityPostDelete(id: string) {
  return request<void>({
    url: `/community/post/${id}`,
    method: 'delete'
  });
}

export function fetchCommunityPostLike(id: string) {
  return request<void>({
    url: `/community/post/${id}/like`,
    method: 'post'
  });
}

export function fetchCommunityPostTop(id: string, isTop: boolean) {
  return request<void>({
    url: `/community/post/${id}/top`,
    method: 'put',
    params: { isTop }
  });
}

export function fetchCommunityPostEssence(id: string, isEssence: boolean) {
  return request<void>({
    url: `/community/post/${id}/essence`,
    method: 'put',
    params: { isEssence }
  });
}

/** 社区评论 API */
export function fetchCommunityCommentPage(params?: CommunityCommentQuery) {
  return request<{ data: CommunityComment[]; totalCount: number }>({
    url: '/community/comment/page',
    method: 'post',
    data: params
  });
}

export function fetchCommunityCommentCreate(data: CommunityCommentCreateDTO) {
  return request<string>({
    url: '/community/comment',
    method: 'post',
    data
  });
}

export function fetchCommunityCommentDelete(id: string) {
  return request<void>({
    url: `/community/comment/${id}`,
    method: 'delete'
  });
}

export function fetchCommunityCommentLike(id: string) {
  return request<void>({
    url: `/community/comment/${id}/like`,
    method: 'post'
  });
}

/** 社区分类 API */
export function fetchCommunityCategoryList(params?: CommunityCategoryQuery) {
  return request<{ data: CommunityCategory[]; totalCount: number }>({
    url: '/community/category/list',
    method: 'get',
    params
  });
}

/** 社区公告 API */
export function fetchCommunityNoticeList(params?: CommunityNoticeQuery) {
  return request<{ data: CommunityNotice[]; totalCount: number }>({
    url: '/community/notice/list',
    method: 'get',
    params
  });
}

export function fetchCommunityNoticeDetail(id: string) {
  return request<CommunityNotice>({
    url: `/community/notice/${id}`,
    method: 'get'
  });
}

/** 社区合同 API（兼容社区页面现有调用，底层复用 OA 合同接口） */
export type CommunityContractCreateDTO = ContractCreateDTO;

export function fetchContractList(params?: Record<string, any>) {
  return fetchOaContractList(params as any);
}

export function fetchContractCreate(data: CommunityContractCreateDTO) {
  return fetchOaContractCreate(data);
}

export function fetchContractUpdate(data: CommunityContractCreateDTO & { id?: string | number }) {
  return fetchOaContractUpdate(String(data.id ?? ''), data);
}

export function fetchContractDetail(id: string | number) {
  return fetchOaContractDetail(String(id));
}

export function fetchContractDelete(id: string | number) {
  return fetchOaContractDelete(String(id));
}

/** 社区笔记 API（兼容社区页面现有调用，底层复用 notes 模块接口） */
export interface CommunityNote {
  id: string | number;
  title: string;
  content: string;
  labelId?: string | number;
  labelName?: string;
  isPublic?: boolean;
  viewCount?: number;
  commentCount?: number;
  shareCount?: number;
  updateTime?: string;
}

export interface CommunityNoteLabel {
  id: string | number;
  name: string;
  color?: string;
}

export function fetchNotesMyList(params?: Record<string, any>) {
  return fetchNotesBaseList(params as any).then((list: any[]) => ({
    list: list || [],
    total: list?.length || 0
  }));
}

export function fetchNotesList(params?: Record<string, any>) {
  return fetchNotesBaseList(params as any).then((list: any[]) => ({
    list: list || [],
    total: list?.length || 0
  }));
}

export function fetchNoteCreate(data: Record<string, any>) {
  return saveNote(data as any);
}

export function fetchNoteUpdate(data: Record<string, any>) {
  return saveNote(data as any);
}

export function fetchNoteDelete(id: string | number) {
  return deleteNote(String(id));
}

export function fetchNoteLabelList() {
  return fetchTagList();
}

export function fetchNoteLabelCreate(data: { name: string; color?: string }) {
  return saveTag(data);
}

export function fetchNoteLabelDelete(id: string | number) {
  return deleteTag(String(id));
}

export function fetchNoteSearch(keyword: string, params?: Record<string, any>) {
  return fetchNoteSearchBase(keyword, params as any).then((list: any[]) => ({
    list: list || [],
    total: list?.length || 0
  }));
}

/** 文集/作品集 API */
export function fetchWorkList(params?: CommunityCollectedWorkQuery) {
  return request<CommunityCollectedWorkListResp>({
    url: '/community/work/list',
    method: 'get',
    params
  });
}

export function fetchWorkMyList(params?: CommunityCollectedWorkQuery) {
  return request<CommunityCollectedWorkListResp>({
    url: '/community/work/my',
    method: 'get',
    params
  });
}

export function fetchWorkDetail(id: string | number) {
  return request<CommunityCollectedWork>({
    url: `/community/work/${id}`,
    method: 'get'
  });
}

export function fetchWorkCreate(data: Record<string, any>) {
  return request<string>({
    url: '/community/work',
    method: 'post',
    data
  });
}

export function fetchWorkUpdate(id: string | number, data: Record<string, any>) {
  return request<void>({
    url: `/community/work/${id}`,
    method: 'put',
    data
  });
}

export function fetchWorkDelete(id: string | number) {
  return request<void>({
    url: `/community/work/${id}`,
    method: 'delete'
  });
}

export function fetchWorkFavorite(id: string | number) {
  return request<CommunityCollectedWorkFavoriteResp>({
    url: `/community/work/${id}/favorite`,
    method: 'post'
  });
}

export function fetchWorkChapterList(workId: string | number) {
  return request<{ list: any[] }>({
    url: `/community/work/${workId}/chapters`,
    method: 'get'
  });
}

export function fetchWorkChapterDetail(workId: string | number, chapterId: string | number) {
  return request<any>({
    url: `/community/work/${workId}/chapter/${chapterId}`,
    method: 'get'
  });
}

export function fetchWorkChapterCreate(workId: string | number, data: Record<string, any>) {
  return request<string>({
    url: `/community/work/${workId}/chapter`,
    method: 'post',
    data
  });
}

export function fetchWorkChapterUpdate(workId: string | number, chapterId: string | number, data: Record<string, any>) {
  return request<void>({
    url: `/community/work/${workId}/chapter/${chapterId}`,
    method: 'put',
    data
  });
}

export function fetchWorkChapterDelete(workId: string | number, chapterId: string | number) {
  return request<void>({
    url: `/community/work/${workId}/chapter/${chapterId}`,
    method: 'delete'
  });
}

/**
 * 投票系统 API
 *
 * 备注：当前阶段尚未与后端联调，因此这里的请求实际会返回空数据，
 * 仅保证视图层（vote/index.vue、VoteList.vue）能够正常挂载并显示空列表。
 * 后端就绪后只需把 mock 分支替换为真实 request 调用即可。
 */

const VOTE_BACKEND_READY = false;

function mockVoteListResp(params?: CommunityVoteQuery): Promise<CommunityVoteListResp> {
  return Promise.resolve({
    list: [],
    total: 0,
    pageNo: params?.pageNo ?? 1,
    pageSize: params?.pageSize ?? 20
  });
}

export function fetchVoteList(params?: CommunityVoteQuery) {
  if (VOTE_BACKEND_READY) {
    return request<CommunityVoteListResp>({
      url: '/community/vote/page',
      method: 'post',
      data: params
    });
  }
  return mockVoteListResp(params);
}

export function fetchVoteDetail(id: string | number) {
  if (VOTE_BACKEND_READY) {
    return request<CommunityVote>({
      url: `/community/vote/${id}`,
      method: 'get'
    });
  }
  // mock：返回最简占位数据
  return Promise.resolve<CommunityVote>({
    id,
    title: '',
    state: 1 as CommunityVote['state'],
    voteCount: 0,
    createUser: '',
    items: []
  });
}

export function fetchVotePublish(id: string | number) {
  if (VOTE_BACKEND_READY) {
    return request<void>({
      url: `/community/vote/${id}/publish`,
      method: 'post'
    });
  }
  return Promise.resolve();
}

export function fetchVoteEnd(id: string | number) {
  if (VOTE_BACKEND_READY) {
    return request<void>({
      url: `/community/vote/${id}/end`,
      method: 'post'
    });
  }
  return Promise.resolve();
}

export function fetchVoteDelete(id: string | number) {
  if (VOTE_BACKEND_READY) {
    return request<void>({
      url: `/community/vote/${id}`,
      method: 'delete'
    });
  }
  return Promise.resolve();
}

export function fetchVoteCreate(data: Record<string, any>) {
  if (VOTE_BACKEND_READY) {
    return request<string>({
      url: '/community/vote',
      method: 'post',
      data
    });
  }
  return Promise.resolve('');
}

export function fetchVoteUpdate(id: string | number, data: Record<string, any>) {
  if (VOTE_BACKEND_READY) {
    return request<void>({
      url: `/community/vote/${id}`,
      method: 'put',
      data
    });
  }
  return Promise.resolve();
}
