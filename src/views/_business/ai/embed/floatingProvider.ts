/**
 * 全局 AI 悬浮入口的页面级接管注册表。
 *
 * 系统只在 App.vue 挂载一个 AiFloatingAssistant 悬浮入口，保证全站（含 /audit 等独立外壳）
 * 右下角只有一个 AI 悬浮按钮；某个子系统需要用自己的领域 Copilot 面板承接时（例如 /audit
 * 的审计 Copilot 演示闭环），通过本注册表声明匹配路径与打开动作，避免每个子系统再造一个
 * 悬浮按钮或顶栏入口，造成「同一页面两个 AI 助手」的视觉与入口重复。
 * 组件卸载时调用返回的 disposer 注销；抽屉打开时 isOpen 返回 true，全局悬浮按钮自动隐藏。
 */
import { ref } from 'vue';

export interface AiFloatingProvider {
  /** 匹配当前路由路径，命中时全局悬浮入口交给该 provider 处理 */
  match: (path: string) => boolean;
  /** 点击全局悬浮按钮时调用（打开子系统领域 Copilot） */
  open: () => void;
  /** 返回 true 时隐藏全局悬浮按钮（例如子系统抽屉已展开） */
  isOpen?: () => boolean;
  /** 未登录也可展示悬浮入口（如 DEV 免登录评审的纯本地演示子系统，不调用后端） */
  allowAnonymous?: boolean;
}

const providers = ref<AiFloatingProvider[]>([]);

export function registerAiFloatingProvider(provider: AiFloatingProvider): () => void {
  providers.value.push(provider);
  return () => {
    const idx = providers.value.indexOf(provider);
    if (idx >= 0) providers.value.splice(idx, 1);
  };
}

export function resolveAiFloatingProvider(path: string): AiFloatingProvider | undefined {
  return providers.value.find(provider => provider.match(path));
}
