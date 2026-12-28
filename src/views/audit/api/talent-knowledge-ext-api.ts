/**
 * 20261225-chenweihua：W22 知识图谱 / 案例库 / 法规库 / 贡献激励数据出口。
 * 演示态走 ../demo/ext/talent-knowledge 内存库；后台态走 /audit/v1/knowledge/** 接口；解包与数值归一化在 ../http-client。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/talent-knowledge';
import type {
  AuditCase,
  ContribRecord,
  ContribStatus,
  ContribType,
  GraphEdge,
  GraphNode,
  GraphRecord,
  Law,
  LawArticle,
  LawLevel,
  LawStatus,
  LeaderboardRow
} from '../demo/ext/talent-knowledge';
import type { PageData } from '../types';

registerNumericKeys(['amountWan', 'year', 'citeCount', 'points', 'score', 'adopted']);

export const talentKnowledgeApi = {
  graph: {
    entities: () =>
      via(
        () => demo.graphEntities(),
        () =>
          http<{ nodes: GraphNode[]; edges: GraphEdge[] }>({ url: `${BASE}/knowledge/graph/entities`, method: 'get' })
      ),
    node: (id: string) =>
      via(
        () => demo.graphNode(id),
        () => http<GraphNode>({ url: `${BASE}/knowledge/graph/node/${id}`, method: 'get' })
      ),
    locate: (keyword: string) =>
      via(
        () => demo.graphLocate(keyword),
        () => http<string | null>({ url: `${BASE}/knowledge/graph/locate`, method: 'get', params: { keyword } })
      ),
    nodeSave: (cmd: demo.GraphNodeCmd) =>
      via(
        () => demo.graphNodeSave(cmd),
        () => http<string>({ url: `${BASE}/knowledge/graph/node/save`, method: 'post', data: cmd })
      ),
    nodeRemove: (id: string) =>
      via(
        () => demo.graphNodeRemove(id),
        () => http({ url: `${BASE}/knowledge/graph/node/${id}`, method: 'delete' })
      ),
    edgeSave: (cmd: { from: string; to: string; label: string }) =>
      via(
        () => demo.graphEdgeSave(cmd),
        () => http({ url: `${BASE}/knowledge/graph/edge/save`, method: 'post', data: cmd })
      ),
    edgeRemove: (from: string, to: string, label: string) =>
      via(
        () => demo.graphEdgeRemove(from, to, label),
        () => http({ url: `${BASE}/knowledge/graph/edge`, method: 'delete', params: { from, to, label } })
      ),
    recordSave: (nodeId: string, record: GraphRecord, index?: number) =>
      via(
        () => demo.graphRecordSave(nodeId, record, index),
        () => http({ url: `${BASE}/knowledge/graph/node/${nodeId}/records`, method: 'post', data: { record, index } })
      ),
    recordRemove: (nodeId: string, index: number) =>
      via(
        () => demo.graphRecordRemove(nodeId, index),
        () => http({ url: `${BASE}/knowledge/graph/node/${nodeId}/records/${index}`, method: 'delete' })
      )
  },

  case: {
    fields: () =>
      via(
        () => demo.caseFields(),
        () => http<string[]>({ url: `${BASE}/knowledge/case/fields`, method: 'get' })
      ),
    issueTypes: () =>
      via(
        () => demo.caseIssueTypes(),
        () => http<string[]>({ url: `${BASE}/knowledge/case/issue-types`, method: 'get' })
      ),
    years: () =>
      via(
        () => demo.caseYears(),
        () => http<number[]>({ url: `${BASE}/knowledge/case/years`, method: 'get' })
      ),
    page: (query: {
      field?: string | null;
      year?: number | null;
      issueType?: string | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.casePage(query),
        () => http<PageData<AuditCase>>({ url: `${BASE}/knowledge/case/page`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.caseGet(id),
        () => http<AuditCase>({ url: `${BASE}/knowledge/case/${id}`, method: 'get' })
      ),
    create: (cmd: {
      name: string;
      field: string;
      issueType: string;
      amountWan: number;
      background: string;
      approach: string;
      discovery: string;
      result: string;
      lesson: string;
    }) =>
      via(
        () => demo.caseCreate(cmd),
        () => http<string>({ url: `${BASE}/knowledge/case/create`, method: 'post', data: cmd })
      ),
    favorite: (id: string) =>
      via(
        () => demo.caseToggleFavorite(id),
        () => http<boolean>({ url: `${BASE}/knowledge/case/${id}/favorite`, method: 'post' })
      ),
    update: (id: string, cmd: Parameters<typeof demo.caseUpdate>[1]) =>
      via(
        () => demo.caseUpdate(id, cmd),
        () => http({ url: `${BASE}/knowledge/case/${id}`, method: 'put', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.caseRemove(id),
        () => http({ url: `${BASE}/knowledge/case/${id}`, method: 'delete' })
      )
  },

  law: {
    page: (query: {
      level?: LawLevel | null;
      status?: LawStatus | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.lawPage(query),
        () => http<PageData<Law>>({ url: `${BASE}/knowledge/law/page`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.lawGet(id),
        () => http<Law>({ url: `${BASE}/knowledge/law/${id}`, method: 'get' })
      ),
    create: (cmd: { name: string; agency: string; level: LawLevel; publishDate: string; articles: LawArticle[] }) =>
      via(
        () => demo.lawCreate(cmd),
        () => http<string>({ url: `${BASE}/knowledge/law/create`, method: 'post', data: cmd })
      ),
    cite: (id: string) =>
      via(
        () => demo.lawCite(id),
        () => http<number>({ url: `${BASE}/knowledge/law/${id}/cite`, method: 'post' })
      ),
    update: (id: string, cmd: Parameters<typeof demo.lawUpdate>[1]) =>
      via(
        () => demo.lawUpdate(id, cmd),
        () => http({ url: `${BASE}/knowledge/law/${id}`, method: 'put', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.lawRemove(id),
        () => http({ url: `${BASE}/knowledge/law/${id}`, method: 'delete' })
      ),
    statusSet: (id: string, status: LawStatus) =>
      via(
        () => demo.lawStatusSet(id, status),
        () => http({ url: `${BASE}/knowledge/law/${id}/status`, method: 'post', data: { status } })
      ),
    articleSave: (id: string, article: LawArticle, index?: number) =>
      via(
        () => demo.lawArticleSave(id, article, index),
        () => http({ url: `${BASE}/knowledge/law/${id}/articles`, method: 'post', data: { article, index } })
      ),
    articleRemove: (id: string, index: number) =>
      via(
        () => demo.lawArticleRemove(id, index),
        () => http({ url: `${BASE}/knowledge/law/${id}/articles/${index}`, method: 'delete' })
      ),
    auditItemSave: (id: string, item: string, index?: number) =>
      via(
        () => demo.lawAuditItemSave(id, item, index),
        () => http({ url: `${BASE}/knowledge/law/${id}/audit-items`, method: 'post', data: { item, index } })
      ),
    auditItemRemove: (id: string, index: number) =>
      via(
        () => demo.lawAuditItemRemove(id, index),
        () => http({ url: `${BASE}/knowledge/law/${id}/audit-items/${index}`, method: 'delete' })
      )
  },

  contrib: {
    leaderboard: () =>
      via(
        () => demo.contribLeaderboard(),
        () => http<LeaderboardRow[]>({ url: `${BASE}/knowledge/contrib/leaderboard`, method: 'get' })
      ),
    page: (query: {
      type?: ContribType | null;
      status?: ContribStatus | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.contribPage(query),
        () => http<PageData<ContribRecord>>({ url: `${BASE}/knowledge/contrib/page`, method: 'get', params: query })
      ),
    approve: (id: string) =>
      via(
        () => demo.contribApprove(id),
        () => http({ url: `${BASE}/knowledge/contrib/${id}/approve`, method: 'post' })
      ),
    reject: (id: string) =>
      via(
        () => demo.contribReject(id),
        () => http({ url: `${BASE}/knowledge/contrib/${id}/reject`, method: 'post' })
      ),
    register: (cmd: { contributor: string; dept: string; type: ContribType; title: string; points: number }) =>
      via(
        () => demo.contribRegister(cmd),
        () => http<string>({ url: `${BASE}/knowledge/contrib/register`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: Parameters<typeof demo.contribUpdate>[1]) =>
      via(
        () => demo.contribUpdate(id, cmd),
        () => http({ url: `${BASE}/knowledge/contrib/${id}`, method: 'put', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.contribRemove(id),
        () => http({ url: `${BASE}/knowledge/contrib/${id}`, method: 'delete' })
      ),
    revoke: (id: string) =>
      via(
        () => demo.contribRevoke(id),
        () => http({ url: `${BASE}/knowledge/contrib/${id}/revoke`, method: 'post' })
      ),
    resubmit: (id: string) =>
      via(
        () => demo.contribResubmit(id),
        () => http({ url: `${BASE}/knowledge/contrib/${id}/resubmit`, method: 'post' })
      )
  }
};

export default talentKnowledgeApi;
