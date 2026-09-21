/**
 * 协作角色能不能写。未认出的角色按可编辑，避免把画布锁死。
 * 20260920-chenweihua
 */

export function collabAllows(role: string, kind: 'content' | 'comment'): boolean {
  if (role === 'viewer') return false;
  if (role === 'commenter') return kind === 'comment';
  return true;
}
