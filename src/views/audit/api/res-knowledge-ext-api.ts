/**
 * 20261225-chenweihua：W08 知识库 / 法规智能问答 / 成果建议库数据出口。
 * 演示态走 ../demo/ext/res-knowledge 内存库；后台态走 /audit/v1/knowledge/** 接口；解包与数值归一化在 ../http-client。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/res-knowledge';
import type { Achievement, DocLevel, KnowledgeDoc, RagAnswer, RagSession } from '../demo/ext/res-knowledge';
import type { PageData } from '../types';

registerNumericKeys(['views', 'confidence', 'adoptionRate', 'year']);

export const resKnowledgeApi = {
  categories: () =>
    via(
      () => demo.categoryTree(),
      () => http<unknown[]>({ url: `${BASE}/knowledge/categories`, method: 'get' })
    ),
  docPage: (query: {
    keyword?: string;
    categoryId?: string | null;
    level?: DocLevel | null;
    pageNum?: number;
    pageSize?: number;
  }) =>
    via(
      () => demo.docPage(query),
      () => http<PageData<KnowledgeDoc>>({ url: `${BASE}/knowledge/doc/page`, method: 'get', params: query })
    ),
  docGet: (id: string) =>
    via(
      () => demo.docGet(id),
      () => http<KnowledgeDoc>({ url: `${BASE}/knowledge/doc/${id}`, method: 'get' })
    ),
  docCreate: (cmd: {
    title: string;
    categoryId: string;
    level: DocLevel;
    author: string;
    summary: string;
    tags: string;
  }) =>
    via(
      () => demo.docCreate(cmd),
      () => http<string>({ url: `${BASE}/knowledge/doc/create`, method: 'post', data: cmd })
    ),
  docUpdate: (id: string, cmd: Parameters<typeof demo.docUpdate>[1]) =>
    via(
      () => demo.docUpdate(id, cmd),
      () => http({ url: `${BASE}/knowledge/doc/${id}/update`, method: 'post', data: cmd })
    ),
  docRemove: (id: string) =>
    via(
      () => demo.docRemove(id),
      () => http({ url: `${BASE}/knowledge/doc/${id}`, method: 'delete' })
    ),
  docVersionAdd: (id: string, note: string) =>
    via(
      () => demo.docVersionAdd(id, note),
      () => http<string>({ url: `${BASE}/knowledge/doc/${id}/version`, method: 'post', data: { note } })
    ),
  categorySave: (cmd: { id?: string; parentId?: string; name: string }) =>
    via(
      () => demo.categorySave(cmd),
      () => http<string>({ url: `${BASE}/knowledge/category/save`, method: 'post', data: cmd })
    ),
  categoryRemove: (id: string) =>
    via(
      () => demo.categoryRemove(id),
      () => http({ url: `${BASE}/knowledge/category/${id}`, method: 'delete' })
    ),

  ragSessions: () =>
    via(
      () => demo.ragSessions(),
      () => http<RagSession[]>({ url: `${BASE}/knowledge/rag/sessions`, method: 'get' })
    ),
  ragSessionGet: (id: string) =>
    via(
      () => demo.ragSessionGet(id),
      () => http<RagSession>({ url: `${BASE}/knowledge/rag/session/${id}`, method: 'get' })
    ),
  ragAsk: (sessionId: string | null, question: string) =>
    via(
      () => demo.ragAskToSession(sessionId, question),
      () => http<RagSession>({ url: `${BASE}/knowledge/rag/ask`, method: 'post', data: { sessionId, question } })
    ),
  ragAnswer: (question: string) =>
    via(
      () => demo.ragAsk(question),
      () => http<RagAnswer>({ url: `${BASE}/knowledge/rag/answer`, method: 'post', data: { question } })
    ),
  ragFeedback: (sessionId: string, messageIndex: number, feedback: 'like' | 'dislike') =>
    via(
      () => demo.ragFeedback(sessionId, messageIndex, feedback),
      () => http({ url: `${BASE}/knowledge/rag/feedback`, method: 'post', data: { sessionId, messageIndex, feedback } })
    ),
  ragRemoveSession: (id: string) =>
    via(
      () => demo.ragRemoveSession(id),
      () => http({ url: `${BASE}/knowledge/rag/session/${id}`, method: 'delete' })
    ),
  ragRenameSession: (id: string, title: string) =>
    via(
      () => demo.ragRenameSession(id, title),
      () => http({ url: `${BASE}/knowledge/rag/session/${id}/rename`, method: 'post', data: { title } })
    ),

  achStats: () =>
    via(
      () => demo.achievementStats(),
      () =>
        http<{ total: number; adopted: number; promoted: number; inProgress: number; adoptionRate: number }>({
          url: `${BASE}/knowledge/achievement/stats`,
          method: 'get'
        })
    ),
  achPage: (query: {
    keyword?: string;
    type?: string | null;
    year?: number | null;
    status?: string | null;
    pageNum?: number;
    pageSize?: number;
  }) =>
    via(
      () => demo.achievementPage(query),
      () => http<PageData<Achievement>>({ url: `${BASE}/knowledge/achievement/page`, method: 'get', params: query })
    ),
  achGet: (id: string) =>
    via(
      () => demo.achievementGet(id),
      () => http<Achievement>({ url: `${BASE}/knowledge/achievement/${id}`, method: 'get' })
    ),
  achCreate: (cmd: {
    type: Achievement['type'];
    title: string;
    year: number;
    owner: string;
    dept: string;
    valueText: string;
    summary: string;
  }) =>
    via(
      () => demo.achievementCreate(cmd),
      () => http<string>({ url: `${BASE}/knowledge/achievement/create`, method: 'post', data: cmd })
    ),
  achAdopt: (id: string, adoptionRate: number) =>
    via(
      () => demo.achievementAdopt(id, adoptionRate),
      () => http({ url: `${BASE}/knowledge/achievement/${id}/adopt`, method: 'post', data: { adoptionRate } })
    ),
  achPromote: (id: string) =>
    via(
      () => demo.achievementPromote(id),
      () => http({ url: `${BASE}/knowledge/achievement/${id}/promote`, method: 'post' })
    ),
  achReject: (id: string) =>
    via(
      () => demo.achievementReject(id),
      () => http({ url: `${BASE}/knowledge/achievement/${id}/reject`, method: 'post' })
    ),
  achUpdate: (id: string, cmd: Parameters<typeof demo.achievementUpdate>[1]) =>
    via(
      () => demo.achievementUpdate(id, cmd),
      () => http({ url: `${BASE}/knowledge/achievement/${id}/update`, method: 'post', data: cmd })
    ),
  achRemove: (id: string) =>
    via(
      () => demo.achievementRemove(id),
      () => http({ url: `${BASE}/knowledge/achievement/${id}`, method: 'delete' })
    )
};

export default resKnowledgeApi;
