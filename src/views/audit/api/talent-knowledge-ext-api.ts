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
      )
  }
};

export default talentKnowledgeApi;
