/**
 * OKR · 全局消息提示（脱离 provider 依赖）
 *
 * 20261010-chenweihua:用 naive-ui 的 createDiscreteApi 而不是 useMessage()。
 * 原因是 useMessage() 必须在组件树里有<NMessageProvider> 祖先才能工作，
 * 而本模块的 13 个页面是由路由直接挂载的（既有 pages.spec.ts 就是裸 mount），
 * 用useMessage() 会让整个 setup 抛「找不到 message provider」。
 * createDiscreteApi 自带容器、不依赖祖先 Provider，
 * 在真实应用与测试环境下行为一致 —— 写入口的成败提示是本轮交付的核心，
 * 不能因为挂载方式不同就时灵时不灵。
 */
import { createDiscreteApi } from 'naive-ui';

const { message } = createDiscreteApi(['message']);

/** 写操作成功提示 */
export function notifySuccess(text: string): void {
  message.success(text);
}

/** 写操作失败提示：reason 为Error 时取其 message，避免用户只看到「未知错误」 */
export function notifyError(reason: unknown): void {
  const text = reason instanceof Error ? reason.message : '操作失败，请重试';
  message.error(text);
}

/** 前端校验未通过（区别于接口失败，措辞不混用） */
export function notifyWarn(text: string): void {
  message.warning(text);
}
