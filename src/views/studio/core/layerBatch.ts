/**
 * 图层多选批量目标 id（文档 11 P1-T26-11 / §7.5 7.28）。
 * 被点行若已在多选集内 → 整批；否则仅本行。20260922-chenweihua
 */

export function resolveLayerToggleIds(
  clickedId: string,
  selectedIds: readonly string[],
  selectedHas: (id: string) => boolean
): string[] {
  if (selectedHas(clickedId) && selectedIds.length > 1) return [...selectedIds];
  return [clickedId];
}
