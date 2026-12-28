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
      ),
    create: (cmd: demo.LoopCmd) =>
      via(
        () => demo.loopCreate(cmd),
        () => http<string>({ url: `${BASE}/penetration/loop/create`, method: 'post', data: cmd })
      ),
    update: (id: string, patch: Partial<demo.LoopCmd>) =>
      via(
        () => demo.loopUpdate(id, patch),
        () => http({ url: `${BASE}/penetration/loop/${id}/update`, method: 'post', data: patch })
      ),
    remove: (id: string) =>
      via(
        () => demo.loopRemove(id),
        () => http({ url: `${BASE}/penetration/loop/${id}/delete`, method: 'post' })
      ),
    timelineAdd: (id: string, entry: { stage: LoopStage; note: string; operator: string }) =>
      via(
        () => demo.loopTimelineAdd(id, entry),
        () => http({ url: `${BASE}/penetration/loop/${id}/timeline`, method: 'post', data: entry })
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
      ),
    update: (id: string, patch: Partial<SynergyCmd> & { status?: SynergyStatus }) =>
      via(
        () => demo.synergyUpdate(id, patch),
        () => http({ url: `${BASE}/penetration/synergy/${id}/update`, method: 'post', data: patch })
      ),
    remove: (id: string) =>
      via(
        () => demo.synergyRemove(id),
        () => http({ url: `${BASE}/penetration/synergy/${id}/delete`, method: 'post' })
      ),
    recordAdd: (id: string, rec: { type: '会议' | '联合核查' | '督办'; summary: string; operator: string }) =>
      via(
        () => demo.synergyRecordAdd(id, rec),
        () => http({ url: `${BASE}/penetration/synergy/${id}/record`, method: 'post', data: rec })
      ),
    recordRemove: (id: string, index: number) =>
      via(
        () => demo.synergyRecordRemove(id, index),
        () => http({ url: `${BASE}/penetration/synergy/${id}/record/${index}/delete`, method: 'post' })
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
      ),
    update: (id: string, patch: Partial<TransferCmd> & { status?: TransferStatus }) =>
      via(
        () => demo.transferUpdate(id, patch),
        () => http({ url: `${BASE}/penetration/transfer/${id}/update`, method: 'post', data: patch })
      ),
    remove: (id: string) =>
      via(
        () => demo.transferRemove(id),
        () => http({ url: `${BASE}/penetration/transfer/${id}/delete`, method: 'post' })
      )
  }
};

export default penOpsApi;
