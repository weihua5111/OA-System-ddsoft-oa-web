/**
 * 流程「使用帮助 / 办事指南」配置 API
 * 20261104-chenweihua
 *
 * 后端前缀：/workflow/definition/hall/config —— 一个流程定义一行配置，整份读、整份写。
 *
 * 依赖：@/service/request（全站 flatRequest）、@/types/api/workflow-hall-config
 * 被依赖：hall-config/config.ts（唯一调用方，页面通过它间接读写）
 */
import { request } from '@/service/request';
import type { HallConfigDTO } from '@/types/api/workflow-hall-config';

/**
 * 拆 R 统一响应。
 *
 * 必须显式处理：@/service/request 的 transform 约定「内层 data 为 null 时原样返回整个
 * R 对象（保留 code/msg）」，所以后端 R.ok(null)（该流程还没配过）到这里拿到的是
 * { code, msg, data: null } 这样一个真值对象；直接当配置用会得到一屏空值、
 * 却被判定成「已配置」。DTO 自身永远没有 code 字段，用它区分两种形状。
 */
function unwrapHallConfig(raw: unknown): HallConfigDTO | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const inner = 'code' in obj ? obj.data : obj;
  return inner && typeof inner === 'object' ? (inner as HallConfigDTO) : null;
}

/**
 * 读取指定流程的使用帮助配置。
 *
 * 「后端没有这一行」和「请求失败」都返回 null：两者的页面行为完全一致
 * （回落默认数据、允许预览页从 BPMN 解析步骤），失败原因已由 flatRequest 全局弹提示，
 * 再往上多带一个成功标志就是没人读的字段。
 */
export async function fetchHallConfig(definitionId: string): Promise<HallConfigDTO | null> {
  const { data, error } = await request<HallConfigDTO | App.Service.Response<HallConfigDTO | null>>({
    url: `/workflow/definition/hall/config/${definitionId}`,
    method: 'get'
  });
  return error ? null : unwrapHallConfig(data);
}

/**
 * 保存（整份覆盖）使用帮助配置。
 *
 * 后端按 definitionId 判断：无行则插入，有行则覆盖，重复提交幂等。
 * 返回是否成功 —— 业务失败时 flatRequest 不抛异常、只在全局弹一次提示，
 * 调用方必须靠返回值决定要不要报「已保存」，否则失败也会被说成成功。
 */
export async function saveHallConfig(data: HallConfigDTO): Promise<boolean> {
  // 泛型取响应的真实形状：这类无返回体接口经 transform 后拿到的是整个 R 对象
  const { error } = await request<App.Service.Response<null>>({
    url: '/workflow/definition/hall/config',
    method: 'post',
    data
  });
  return !error;
}

/** 删除使用帮助配置，页面回到默认数据 */
export async function deleteHallConfig(definitionId: string): Promise<boolean> {
  const { error } = await request<App.Service.Response<null>>({
    url: `/workflow/definition/hall/config/${definitionId}`,
    method: 'delete'
  });
  return !error;
}
