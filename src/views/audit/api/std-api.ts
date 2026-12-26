/**
 * 20261225-chenweihua：W26 标准库数据出口（业务领域树 / 内控手册条目库 / 四级风险地图）。
 * 演示态走 ../demo/std 内存库（同步、无网络）；后台态走 /audit/v1/std/** 接口；
 * 解包与数值归一化在 ../http-client，两态返回形状一致（types/std.ts）。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/std';
import type {
  BatchSyncResult,
  BizDomainCmd,
  BizDomainNode,
  BizDomainTreeQuery,
  PublishResult,
  RiskMapCmd,
  RiskMapNode,
  RiskMapStatus,
  RiskMapTreeQuery,
  StdHandbook,
  StdHandbookItem,
  StdHandbookItemCmd,
  StdHandbookItemDetail,
  StdHandbookStatus,
  SyncRiskResult
} from '../types/std';
import type { PageData } from '../types';

// 20261225-chenweihua：本域数值字段归一化（后端 Jackson 把 Integer/Long 序列化成字符串）
registerNumericKeys([
  'level',
  'sort',
  'itemCount',
  'handbookCount',
  'versionNo',
  'year',
  'keyControlFlag',
  'totalItems',
  'missingCount',
  'total',
  'success',
  'skipped'
]);

export const stdApi = {
  bizDomain: {
    tree: (query?: BizDomainTreeQuery) =>
      via(
        () => demo.bizDomainTree(query),
        () => http<BizDomainNode[]>({ url: `${BASE}/std/biz-domain/tree`, method: 'get', params: query })
      ),
    item: (id: string) =>
      via(
        () => demo.bizDomainItem(id),
        () => http<BizDomainNode>({ url: `${BASE}/std/biz-domain/item/${id}`, method: 'get' })
      ),
    create: (cmd: BizDomainCmd) =>
      via(
        () => demo.bizDomainCreate(cmd),
        () => http<string>({ url: `${BASE}/std/biz-domain/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: BizDomainCmd) =>
      via(
        () => demo.bizDomainUpdate(id, cmd),
        () => http({ url: `${BASE}/std/biz-domain/${id}/update`, method: 'post', data: cmd })
      ),
    move: (id: string, parentId: string) =>
      via(
        () => demo.bizDomainMove(id, parentId),
        () => http({ url: `${BASE}/std/biz-domain/${id}/move`, method: 'post', data: { parentId } })
      ),
    status: (id: string, status: string) =>
      via(
        () => demo.bizDomainStatus(id, status),
        () => http({ url: `${BASE}/std/biz-domain/${id}/status`, method: 'post', data: { status } })
      ),
    remove: (id: string) =>
      via(
        () => demo.bizDomainRemove(id),
        () => http({ url: `${BASE}/std/biz-domain/${id}`, method: 'delete' })
      )
  },

  handbook: {
    versions: () =>
      via(
        () => demo.handbookVersions(),
        () => http<StdHandbook[]>({ url: `${BASE}/std/handbook/versions`, method: 'get' })
      ),
    page: (params: { year?: number; versionNo?: number; status?: string; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.handbookPage(params),
        () => http<PageData<StdHandbook>>({ url: `${BASE}/std/handbook/page`, method: 'get', params })
      ),
    itemPage: (params: {
      handbookId?: string;
      bizNodeId?: string;
      includeChildren?: boolean;
      keyword?: string;
      status?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.handbookItemPage(params),
        () => http<PageData<StdHandbookItem>>({ url: `${BASE}/std/handbook/item/page`, method: 'get', params })
      ),
    itemDetail: (id: string) =>
      via(
        () => demo.handbookItemDetail(id),
        () => http<StdHandbookItemDetail>({ url: `${BASE}/std/handbook/item/${id}`, method: 'get' })
      ),
    create: (cmd: { year: number; versionNo?: number; title: string; remark?: string }) =>
      via(
        () => demo.handbookCreate(cmd),
        () => http<string>({ url: `${BASE}/std/handbook/create`, method: 'post', data: cmd })
      ),
    itemCreate: (cmd: StdHandbookItemCmd) =>
      via(
        () => demo.handbookItemCreate(cmd),
        () => http<string>({ url: `${BASE}/std/handbook/item/create`, method: 'post', data: cmd })
      ),
    itemUpdate: (id: string, cmd: StdHandbookItemCmd) =>
      via(
        () => demo.handbookItemUpdate(id, cmd),
        () => http({ url: `${BASE}/std/handbook/item/${id}/update`, method: 'post', data: cmd })
      ),
    itemStatus: (id: string, status: StdHandbookStatus) =>
      via(
        () => demo.handbookItemStatus(id, status),
        () => http({ url: `${BASE}/std/handbook/item/${id}/status`, method: 'post', data: { status } })
      ),
    itemRemove: (id: string) =>
      via(
        () => demo.handbookItemRemove(id),
        () => http({ url: `${BASE}/std/handbook/item/${id}`, method: 'delete' })
      ),
    publish: (handbookId: string) =>
      via(
        () => demo.handbookPublish(handbookId),
        () => http<PublishResult>({ url: `${BASE}/std/handbook/publish/${handbookId}`, method: 'post' })
      )
  },

  riskMap: {
    tree: (query?: RiskMapTreeQuery) =>
      via(
        () => demo.riskMapTree(query),
        () => http<RiskMapNode[]>({ url: `${BASE}/std/risk-map/tree`, method: 'get', params: query })
      ),
    node: (id: string) =>
      via(
        () => demo.riskMapNode(id),
        () => http<RiskMapNode>({ url: `${BASE}/std/risk-map/node/${id}`, method: 'get' })
      ),
    create: (cmd: RiskMapCmd) =>
      via(
        () => demo.riskMapCreate(cmd),
        () => http<string>({ url: `${BASE}/std/risk-map/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: RiskMapCmd) =>
      via(
        () => demo.riskMapUpdate(id, cmd),
        () => http({ url: `${BASE}/std/risk-map/${id}/update`, method: 'post', data: cmd })
      ),
    move: (id: string, parentId: string) =>
      via(
        () => demo.riskMapMove(id, parentId),
        () => http({ url: `${BASE}/std/risk-map/${id}/move`, method: 'post', data: { parentId } })
      ),
    status: (id: string, status: RiskMapStatus) =>
      via(
        () => demo.riskMapStatus(id, status),
        () => http({ url: `${BASE}/std/risk-map/${id}/status`, method: 'post', data: { status } })
      ),
    remove: (id: string) =>
      via(
        () => demo.riskMapRemove(id),
        () => http({ url: `${BASE}/std/risk-map/${id}`, method: 'delete' })
      ),
    syncToRisk: (id: string) =>
      via(
        () => demo.riskMapSyncToRisk(id),
        () => http<SyncRiskResult>({ url: `${BASE}/std/risk-map/${id}/sync-to-risk`, method: 'post' })
      ),
    batchSync: () =>
      via(
        () => demo.riskMapBatchSync(),
        () => http<BatchSyncResult>({ url: `${BASE}/std/risk-map/batch-sync`, method: 'post' })
      )
  }
};

export default stdApi;
