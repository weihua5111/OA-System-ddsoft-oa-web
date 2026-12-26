/**
 * 20261225-chenweihua：W20 穿透式监督 · 运营域数据出口（闭环 / 协同 / 线索移送）。
 * 演示态走 ../demo/ext/pen-ops 内存库；后台态走 /audit/v1/penetration/** 接口；两态返回形状一致。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/pen-ops';
import type {
  LoopStage,
  LoopStatus,
  PenLoop,
  PenSynergy,
  PenTransfer,
  SynergyCmd,
  SynergyStatus,
  TransferAction,
  TransferCmd,
  TransferStatus
} from '../demo/ext/pen-ops';
import type { PageData } from '../types';

registerNumericKeys(['amountWan']);

export const penOpsApi = {
  loop: {
    page: (params: {
      stage?: LoopStage | null;
      status?: LoopStatus | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.loopPage(params),
        () => http<PageData<PenLoop>>({ url: `${BASE}/penetration/loop/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.loopDetail(id),
        () => http<PenLoop>({ url: `${BASE}/penetration/loop/${id}`, method: 'get' })
      ),
    advance: (id: string) =>
      via(
        () => demo.loopAdvance(id),
        () => http<PenLoop>({ url: `${BASE}/penetration/loop/${id}/advance`, method: 'post' })
      )
  },

  synergy: {
    page: (params: { status?: SynergyStatus | null; keyword?: string; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.synergyPage(params),
        () => http<PageData<PenSynergy>>({ url: `${BASE}/penetration/synergy/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.synergyDetail(id),
        () => http<PenSynergy>({ url: `${BASE}/penetration/synergy/${id}`, method: 'get' })
      ),
    create: (cmd: SynergyCmd) =>
      via(
        () => demo.synergyCreate(cmd),
        () => http<string>({ url: `${BASE}/penetration/synergy/create`, method: 'post', data: cmd })
      )
  },

  transfer: {
    page: (params: {
      status?: TransferStatus | null;
      toParty?: string;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.transferPage(params),
        () => http<PageData<PenTransfer>>({ url: `${BASE}/penetration/transfer/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.transferDetail(id),
        () => http<PenTransfer>({ url: `${BASE}/penetration/transfer/${id}`, method: 'get' })
      ),
    create: (cmd: TransferCmd) =>
      via(
        () => demo.transferCreate(cmd),
        () => http<string>({ url: `${BASE}/penetration/transfer/create`, method: 'post', data: cmd })
      ),
    flow: (id: string, action: TransferAction) =>
      via(
        () => demo.transferFlow(id, action),
        () => http<PenTransfer>({ url: `${BASE}/penetration/transfer/${id}/flow`, method: 'post', data: { action } })
      )
  }
};

export default penOpsApi;
