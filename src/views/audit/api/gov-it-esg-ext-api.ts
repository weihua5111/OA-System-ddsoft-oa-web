/**
 * 20261225-chenweihua：W18 治理审计（IT 治理 / ESG / 关联交易 / 境外经营）数据出口。
 * 演示态走 ../demo/ext/gov-it-esg 内存库（同步、无网络）；后台态走 /audit/v1/gov/** 接口；
 * 两态返回形状一致（types 见 demo/ext/gov-it-esg.ts）。
 */
import { AUDIT_BASE as BASE, http, via } from '../http-client';
import * as demo from '../demo/ext/gov-it-esg';
import type { PageData } from '../types';
import type {
  EsgDimension,
  EsgIndicator,
  ItGovernanceItem,
  ItIssue,
  ItProject,
  ItProjectStatus,
  OverseasAuditStatus,
  OverseasEntity,
  RelatedApproval,
  RelatedDealType,
  RelatedParty,
  RelatedTransaction
} from '../demo/ext/gov-it-esg';

export const govItEsgApi = {
  itGov: {
    list: () =>
      via(
        () => demo.itGovList(),
        () => http<ItGovernanceItem[]>({ url: `${BASE}/gov/it/governance/list`, method: 'get' })
      ),
    projectPage: (params: { status?: ItProjectStatus | null; keyword?: string; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.itProjectPage(params),
        () => http<PageData<ItProject>>({ url: `${BASE}/gov/it/project/page`, method: 'get', params })
      ),
    issues: () =>
      via(
        () => demo.itIssueList(),
        () => http<ItIssue[]>({ url: `${BASE}/gov/it/issue/list`, method: 'get' })
      )
  },
  esg: {
    page: (params: { dimension?: EsgDimension | null; keyword?: string; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.esgPage(params),
        () => http<PageData<EsgIndicator>>({ url: `${BASE}/gov/esg/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.esgDetail(id),
        () => http<EsgIndicator>({ url: `${BASE}/gov/esg/${id}`, method: 'get' })
      )
  },
  related: {
    parties: () =>
      via(
        () => demo.relatedPartyList(),
        () => http<RelatedParty[]>({ url: `${BASE}/gov/related/party/list`, method: 'get' })
      ),
    txPage: (params: {
      type?: RelatedDealType | null;
      approval?: RelatedApproval | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.relatedTxPage(params),
        () => http<PageData<RelatedTransaction>>({ url: `${BASE}/gov/related/tx/page`, method: 'get', params })
      ),
    txDetail: (id: string) =>
      via(
        () => demo.relatedTxDetail(id),
        () => http<RelatedTransaction>({ url: `${BASE}/gov/related/tx/${id}`, method: 'get' })
      )
  },
  overseas: {
    page: (params: {
      auditStatus?: OverseasAuditStatus | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.overseasPage(params),
        () => http<PageData<OverseasEntity>>({ url: `${BASE}/gov/overseas/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.overseasDetail(id),
        () => http<OverseasEntity>({ url: `${BASE}/gov/overseas/${id}`, method: 'get' })
      ),
    create: (cmd: { country: string; orgName: string; bizType: string; ownerName: string }) =>
      via(
        () => demo.overseasCreate(cmd),
        () => http<string>({ url: `${BASE}/gov/overseas/create`, method: 'post', data: cmd })
      )
  }
};

export default govItEsgApi;
