/**
 * 信息平台 - 「新建文章可选栏目」加载
 *
 * 唯一口径：后端 InfoColumnService#listColumns（/fe/info-c/home/columns），它取信息系统配置
 * 里的【新建文章栏目配置】(publish_config)。配置存的是应用分类（业务类型=信息）的节点 id，
 * 形如 [{ columnId, columnName, subIds }]，栏目/子栏目的名称由后端按应用分类实时值回查。
 *
 * 前端不再自己解析配置，也不回退遗留 info_column：口径只有一个，配置没勾就是没得选，
 * 由调用方给出「请先在信息系统配置里勾选栏目」的空态，而不是悄悄换成另一套数据。
 */
import { settleRequest } from '@/utils/info';
import { fetchInfoColumns } from './home';
import type { InfoClass, InfoColumn } from './types';

/** 发布可选栏目树：一级=配置的栏目，classList=该栏目勾选的子栏目（名称为空的节点不进树） */
export async function loadPublishableColumns(): Promise<Array<InfoColumn & { name: string }>> {
  // 本仓的 createFlatRequest 对业务失败是 re-throw、对传输失败才返回 error，两条都得走 settleRequest。
  // 失败回空数组是刻意的 fail-soft：请求层已经弹过错误提示，这里再抛会打断调用方的 onMounted
  // （审核页连文章列表都刷不出来）。筛选项为空、列表照常，是更好的那一个坏结果。
  const result = await settleRequest(() => fetchInfoColumns());
  if (!result.ok) return [];
  return (result.data || []).filter((column): column is InfoColumn & { name: string } => Boolean(column.name));
}

/** 栏目树拍平成分类列表（每项带 columnId，供「新闻类型/分类」按栏目联动过滤） */
export function flattenColumnClasses(columns: InfoColumn[]): InfoClass[] {
  return columns.flatMap(column => (column.classList || []).map(cl => ({ ...cl, columnId: cl.columnId || column.id })));
}
