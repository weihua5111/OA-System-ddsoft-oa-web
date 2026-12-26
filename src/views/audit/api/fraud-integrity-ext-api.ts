/**
 * 20261225-chenweihua：W07 廉洁与利益冲突域数据出口（冲突申报 / 礼品 / 承诺 / 图谱）。
 * 演示态走 ../demo/ext/fraud-integrity 内存库（同步、无网络）；后台态走 /audit/v1/fraud/** 接口；
 * 解包与数值归一化在 ../http-client，两态返回形状一致。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/fraud-integrity';
import type {
  CommitmentSign,
  CommitmentVersion,
  ConflictApproveAction,
  ConflictCreateCmd,
  ConflictDecl,
  ConflictQuery,
  GiftCreateCmd,
  GiftItem,
  GiftQuery,
  GiftStatus,
  GraphEdge,
  GraphNode,
  SignCommitmentCmd
} from '../demo/ext/fraud-integrity';
import type { PageData } from '../types';

registerNumericKeys(['amount', 'value', 'year', 'total']);

const base = `${BASE}/fraud`;

export const fraudIntegrityApi = {
  conflict: {
    page: (query: ConflictQuery) =>
      via(
        () => demo.conflictPage(query),
        () => http<PageData<ConflictDecl>>({ url: `${base}/conflict/page`, method: 'get', params: query })
      ),
    detail: (id: string) =>
      via(
        () => demo.conflictDetail(id),
        () => http<ConflictDecl>({ url: `${base}/conflict/${id}`, method: 'get' })
      ),
    create: (cmd: ConflictCreateCmd) =>
      via(
        () => demo.conflictCreate(cmd),
        () => http<string>({ url: `${base}/conflict/create`, method: 'post', data: cmd })
      ),
    approve: (id: string, action: ConflictApproveAction, note: string) =>
      via(
        () => demo.conflictApprove(id, action, note),
        () => http({ url: `${base}/conflict/${id}/approve`, method: 'post', data: { action, note } })
      )
  },

  gift: {
    page: (query: GiftQuery) =>
      via(
        () => demo.giftPage(query),
        () => http<PageData<GiftItem>>({ url: `${base}/gift/page`, method: 'get', params: query })
      ),
    stats: () =>
      via(
        () => demo.giftStats(),
        () => http<Record<string, number>>({ url: `${base}/gift/stats`, method: 'get' })
      ),
    create: (cmd: GiftCreateCmd) =>
      via(
        () => demo.giftCreate(cmd),
        () => http<string>({ url: `${base}/gift/create`, method: 'post', data: cmd })
      ),
    hand: (id: string) =>
      via(
        () => demo.giftHand(id),
        () => http({ url: `${base}/gift/${id}/hand`, method: 'post' })
      ),
    report: (id: string) =>
      via(
        () => demo.giftReport(id),
        () => http({ url: `${base}/gift/${id}/report`, method: 'post' })
      ),
    return: (id: string) =>
      via(
        () => demo.giftReturn(id),
        () => http({ url: `${base}/gift/${id}/return`, method: 'post' })
      )
  },

  commitment: {
    versions: () =>
      via(
        () => demo.commitmentVersions(),
        () => http<CommitmentVersion[]>({ url: `${base}/commitment/versions`, method: 'get' })
      ),
    mySigns: () =>
      via(
        () => demo.mySigns(),
        () => http<CommitmentSign[]>({ url: `${base}/commitment/my-signs`, method: 'get' })
      ),
    pending: () =>
      via(
        () => demo.pendingSigns(),
        () => http<CommitmentSign[]>({ url: `${base}/commitment/pending`, method: 'get' })
      ),
    sign: (cmd: SignCommitmentCmd) =>
      via(
        () => demo.signCommitment(cmd),
        () => http({ url: `${base}/commitment/sign`, method: 'post', data: cmd })
      )
  },

  graph: {
    entities: () =>
      via(
        () => demo.graphEntities(),
        () => http<{ nodes: GraphNode[]; edges: GraphEdge[] }>({ url: `${base}/graph/entities`, method: 'get' })
      ),
    detail: (id: string) =>
      via(
        () => demo.graphDetail(id),
        () => http<GraphNode>({ url: `${base}/graph/node/${id}`, method: 'get' })
      ),
    locate: (keyword: string) =>
      via(
        () => demo.graphLocate(keyword),
        () => http<string | null>({ url: `${base}/graph/locate`, method: 'get', params: { keyword } })
      )
  }
};

export type { GiftStatus };

export default fraudIntegrityApi;
