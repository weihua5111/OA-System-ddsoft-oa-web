/**
 * 20261225-chenweihua：W41 框架对标体检数据出口。
 * 演示态走 ../demo/ext/frm-core 内存库；后台态走 /audit/v1/frm/** 接口；两态返回形状一致。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/frm-core';
import type { EvidenceStatus, Framework, FwComponent, FwPrinciple } from '../demo/ext/frm-core';

registerNumericKeys([
  'score',
  'evidenceCount',
  'total',
  'filled',
  'avgScore',
  'readyCount',
  'partialCount',
  'missingCount',
  'count'
]);

export const frmApi = {
  frameworks: () =>
    via(
      () => demo.frameworks(),
      () => http<Framework[]>({ url: `${BASE}/frm/frameworks`, method: 'get' })
    ),
  components: (frameworkCode: string) =>
    via(
      () => demo.componentsOf(frameworkCode),
      () =>
        http<Array<FwComponent & { score: number; count: number }>>({
          url: `${BASE}/frm/components`,
          method: 'get',
          params: { frameworkCode }
        })
    ),
  principles: (frameworkCode: string) =>
    via(
      () => demo.principlesOf(frameworkCode),
      () => http<FwPrinciple[]>({ url: `${BASE}/frm/principles`, method: 'get', params: { frameworkCode } })
    ),
  detail: (id: string) =>
    via(
      () => demo.principleDetail(id),
      () => http<FwPrinciple>({ url: `${BASE}/frm/principle/${id}`, method: 'get' })
    ),
  update: (id: string, cmd: { score: number; evidenceStatus: EvidenceStatus; remark: string }) =>
    via(
      () => demo.updatePrinciple(id, cmd),
      () => http({ url: `${BASE}/frm/principle/${id}/update`, method: 'post', data: cmd })
    ),
  principleSave: (cmd: demo.PrincipleCmd) =>
    via(
      () => demo.principleSave(cmd),
      () => http<string>({ url: `${BASE}/frm/principle/save`, method: 'post', data: cmd })
    ),
  principleRemove: (id: string) =>
    via(
      () => demo.principleRemove(id),
      () => http({ url: `${BASE}/frm/principle/${id}`, method: 'delete' })
    ),
  componentSave: (cmd: demo.ComponentCmd) =>
    via(
      () => demo.componentSave(cmd),
      () => http<string>({ url: `${BASE}/frm/component/save`, method: 'post', data: cmd })
    ),
  componentRemove: (code: string) =>
    via(
      () => demo.componentRemove(code),
      () => http({ url: `${BASE}/frm/component/${code}`, method: 'delete' })
    ),
  summary: (frameworkCode: string) =>
    via(
      () => demo.summaryOf(frameworkCode),
      () =>
        http<{
          total: number;
          filled: number;
          avgScore: number;
          readyCount: number;
          partialCount: number;
          missingCount: number;
        }>({
          url: `${BASE}/frm/summary`,
          method: 'get',
          params: { frameworkCode }
        })
    )
};

export default frmApi;
