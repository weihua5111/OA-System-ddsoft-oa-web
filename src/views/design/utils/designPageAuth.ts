/**
 * 设计页删除权限（创建人 / 以后角色）
 *
 * 2026-09-16 chenweihua：当前规则——仅新建人本人可删除；其他人暂不可删。
 * 以后若按角色/权限码放行（如 design:page:delete），在本文件扩展 canCurrentUserDeleteDesignPage，
 * 前后端约定保持一致，勿只改一端。
 */

export type DesignPageOwnerFields = {
  createBy?: string | number | null;
  userId?: string | number | null;
};

/** 页面创建人：优先 createBy，旧数据兜底 userId */
export function getDesignPageCreatorId(page: DesignPageOwnerFields | null | undefined): string | null {
  if (!page) return null;
  const raw = page.createBy ?? page.userId;
  if (raw == null || raw === '') return null;
  return String(raw);
}

/**
 * 当前登录用户是否可删除该页。
 * 无创建人字段的旧页暂允许删（避免历史数据全员删不掉）；有创建人则必须本人。
 */
export function canCurrentUserDeleteDesignPage(
  page: DesignPageOwnerFields | null | undefined,
  currentUserId: string | number | null | undefined
): boolean {
  if (currentUserId == null || currentUserId === '') return false;
  const creator = getDesignPageCreatorId(page);
  if (creator == null) return true;
  return creator === String(currentUserId);
}
