/**
 * 20261225-chenweihua：W13 审计场景包中心数据出口。
 * 演示态走 ../demo/ext/special-scene 内存库；后台态走 /audit/v1/special/scene/** 接口；两态返回形状一致。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/special-scene';
import type { SceneCategory, ScenePackage } from '../demo/ext/special-scene';

registerNumericKeys(['programCount']);

export const specialSceneApi = {
  list: (params: { category?: SceneCategory | null; keyword?: string }) =>
    via(
      () => demo.sceneList(params),
      () => http<ScenePackage[]>({ url: `${BASE}/special/scene/list`, method: 'get', params })
    ),
  detail: (id: string) =>
    via(
      () => demo.sceneDetail(id),
      () => http<ScenePackage>({ url: `${BASE}/special/scene/${id}`, method: 'get' })
    ),
  instantiate: (id: string, projectCode: string) =>
    via(
      () => demo.instantiateScene(id, projectCode),
      () =>
        http<{ id: string; sceneId: string; projectCode: string; createdAt: string }>({
          url: `${BASE}/special/scene/${id}/instantiate`,
          method: 'post',
          data: { projectCode }
        })
    )
};
