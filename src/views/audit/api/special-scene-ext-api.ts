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

// 20261227-C10：场景包 / 程序子表 / 实例记录维护（演示内存态，后端接口为预留约定）
export const c10SpecialSceneApi = {
  sceneCreate: (cmd: Parameters<typeof demo.sceneCreate>[0]) =>
    via(
      () => demo.sceneCreate(cmd),
      () => http<string>({ url: `${BASE}/special/scene/create`, method: 'post', data: cmd })
    ),
  sceneImportMany: (scenes: Parameters<typeof demo.sceneImportMany>[0]) =>
    via(
      () => demo.sceneImportMany(scenes),
      () =>
        http<ReturnType<typeof demo.sceneImportMany>>({
          url: `${BASE}/special/scene/import`,
          method: 'post',
          data: { scenes }
        })
    ),
  sceneUpdate: (id: string, patch: Parameters<typeof demo.sceneUpdate>[1]) =>
    via(
      () => demo.sceneUpdate(id, patch),
      () => http<unknown>({ url: `${BASE}/special/scene/${id}/update`, method: 'post', data: patch })
    ),
  sceneRemove: (id: string) =>
    via(
      () => demo.sceneRemove(id),
      () => http<unknown>({ url: `${BASE}/special/scene/${id}/remove`, method: 'post' })
    ),
  programAdd: (id: string, prog: Parameters<typeof demo.sceneProgramAdd>[1]) =>
    via(
      () => demo.sceneProgramAdd(id, prog),
      () => http<unknown>({ url: `${BASE}/special/scene/${id}/program`, method: 'post', data: prog })
    ),
  programUpdate: (id: string, index: number, patch: Parameters<typeof demo.sceneProgramUpdate>[2]) =>
    via(
      () => demo.sceneProgramUpdate(id, index, patch),
      () => http<unknown>({ url: `${BASE}/special/scene/${id}/program/${index}`, method: 'post', data: patch })
    ),
  programRemove: (id: string, index: number) =>
    via(
      () => demo.sceneProgramRemove(id, index),
      () => http<unknown>({ url: `${BASE}/special/scene/${id}/program/${index}/remove`, method: 'post' })
    ),
  instantiationList: () =>
    via(
      () => demo.instantiationList(),
      () =>
        http<ReturnType<typeof demo.instantiationList>>({ url: `${BASE}/special/scene/instantiations`, method: 'get' })
    ),
  instantiationRemove: (id: string) =>
    via(
      () => demo.instantiationRemove(id),
      () => http<unknown>({ url: `${BASE}/special/scene/instantiation/${id}/remove`, method: 'post' })
    )
};
