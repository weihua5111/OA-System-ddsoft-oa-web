/**
 * @file 流程API兼容性模块
 *
 * @deprecated 此模块为兼容性封装，建议使用 @/service/api/workflow 中的API
 * 计划在下个版本中移除
 *
 * 本模块提供旧版API的兼容性封装
 * 对接到新版 @/service/api/workflow 模块
 */

import { request } from '@/service/request';
import { fetchLoadProcs, fetchModelSteps } from '@/service/api/workflow';

/**
 * 加载流程列表（旧版兼容）
 * @description 获取所有可用的流程定义列表
 */
export function loadProcs(): Promise<any> {
  return new Promise(resolve => {
    fetchLoadProcs({ pageNum: 1, pageSize: 9999 })
      .then(res => {
        // API 泛型为 FlowDefinition[] | 分页外壳联合，历史兼容层统一按 .list 取，断言保持原表达式
        const listHolder = res.data as unknown as { list?: typeof res.data } | null | undefined;
        resolve({
          code: 0,
          data: listHolder?.list || [],
          success: true
        });
      })
      .catch(() => {
        resolve({
          code: 500,
          data: [],
          msg: '获取流程列表失败',
          success: false
        });
      });
  });
}

/**
 * 获取流程步骤（旧版兼容）
 * @description 获取指定流程模型的步骤列表
 */
export function getModelSteps(modelId: string): Promise<any> {
  return new Promise(resolve => {
    fetchModelSteps(modelId)
      .then(res => {
        resolve({
          code: 0,
          data: { steps: res.data || [] },
          success: true
        });
      })
      .catch(() => {
        resolve({
          code: 500,
          data: { steps: [] },
          msg: '获取流程步骤失败',
          success: false
        });
      });
  });
}

/**
 * 获取流程步骤和设置（旧版兼容）
 * @description 获取指定流程模型的步骤和设置信息
 */
export function getModelStepsTo(modelId: string): Promise<any> {
  return new Promise(resolve => {
    fetchModelSteps(modelId)
      .then(res => {
        resolve({
          code: 0,
          data: { steps: res.data || [], stepSets: [] },
          success: true
        });
      })
      .catch(() => {
        resolve({
          code: 500,
          data: { steps: [], stepSets: [] },
          msg: '获取流程步骤失败',
          success: false
        });
      });
  });
}

/**
 * 获取表单字段列表（旧版兼容）
 * @description 获取指定表单的字段列表
 */
export function getFormFields(formId: string | number): Promise<any> {
  return request({
    url: '/admin/formDesign/getFormFields',
    method: 'get',
    params: { formId }
  });
}

/**
 * 获取台账配置（旧版兼容 - 对齐trunk: /flowhost/model/ledger/config）
 * @param procId 流程定义ID
 * @param stepId 步骤ID
 * @param procVersion 流程版本号（必填 >= 1）
 *  2026-10-16：后端已把台账定位键改为 (flow_id, proc_version)，
 *  不传 procVersion 会直接抛业务异常，避免静默读到别的版本。
 */
export function getLedgerConfig(procId: string, stepId: string, procVersion: number): Promise<any> {
  return request({
    url: '/flowhost/model/ledger/config',
    method: 'get',
    params: { procId, stepId, procVersion }
  });
}

/**
 * 保存台账配置（旧版兼容 - 对齐trunk: /flowhost/model/ledger/config/save）
 * data 中需带 procVersion；后端按 (flowId, procVersion) 自行定位行，
 * 不再信任前端回传的 configId。
 */
export function saveLedgerConfig(data: any): Promise<any> {
  return request({
    url: '/flowhost/model/ledger/config/save',
    method: 'post',
    data
  });
}

/**
 * 刷新台账URL（旧版兼容 - 对齐trunk: /flowhost/model/ledger/config/refreshUrl）
 */
export function refreshLedgerUrl(procId: string, stepId: string, procVersion: number): Promise<any> {
  return request({
    url: '/flowhost/model/ledger/config/refreshUrl',
    method: 'post',
    data: { procId, stepId, procVersion }
  });
}
