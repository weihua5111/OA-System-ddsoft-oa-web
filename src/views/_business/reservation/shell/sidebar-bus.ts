/**
 * 20261228-chenweihua
 * 预约子系统侧栏收起态：外壳顶栏的收起按钮与侧栏共享同一份状态（模块级单例）。
 */
import { ref } from 'vue';

export const rsvSideCollapsed = ref(false);

export function toggleRsvSidebar(): void {
  rsvSideCollapsed.value = !rsvSideCollapsed.value;
}
