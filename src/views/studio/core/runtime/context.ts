/**
 * Studio 运行时上下文（Provide / Inject）。
 *
 * 20261013-chenweihua
 *
 * 要解决的问题（来自真实代码，不是推测）：
 *   biz/ 下 74 个 Viewer 目前是「配置靠 props 逐层透传、运行时能力完全拿不到」。
 *   BusinessContainerViewer 把 config 原样往下传（不加工），DomNode 只传
 *   width/height/interactive 三个 props，Viewer 内部既拿不到自己的 nodeId、
 *   也拿不到页级数据源、更拿不到「自己该不该响应原型事件」。
 *   结果是每个 Viewer 想做点什么都得改上游签名，改一个要动四个文件。
 *
 * 行业做法（Storybook / Figma Plugin API / Vue 组件库的标准答案）：
 *   组件保持纯渲染，所有环境相关的东西走 provide/inject 注入。
 *   编辑态与预览态注入不同的实现，组件本身无需 if (mode === 'preview')。
 *
 * 为什么要「可缺省」：编辑器里也渲染这些组件（不是只有预览页），
 * 而单测里往往直接 shallowMount 组件、没有祖先 provider。
 * 所以注入必须允许拿不到并回落到中性默认，否则每次单测都要手工包一层 provider，
 * 而那正是「难测」的根源。
 */

import type { InjectionKey } from 'vue';
import { inject } from 'vue';
import type { ComponentSchema } from '../../types/schema';

/** 当前运行模式 */
export type StudioRuntimeMode = 'editor' | 'preview';

export interface StudioRuntimeContext {
  mode: StudioRuntimeMode;
  /** 是否可交互（预览态为 true）。等价于旧 props.interactive，保留旧名以兼容。 */
  interactive: boolean;
  /** 当前页 id（数据源/切页/面包屑都要用） */
  pageId: string;
  /**
   * 当前节点 id。Viewer 常用它做两件事：
   * ①把用户交互写回运行时（nodeOverrides）；②查该节点自己挂的事件。
   * 拿不到时为 null —— 单测直接渲染组件时就是这种情况。
   */
  nodeId: string | null;
  /** 当前节点的 schema（只读快照，别直接改） */
  node: ComponentSchema | null;
}

/** 中性默认：单测/编辑器场景下注入不到时的兜底。
 *  刻意给 mode:'editor' + interactive:false —— 组件在拿不到上下文时
 *  应当表现为「不可交互」，这比默认为可交互安全得多。 */
const FALLBACK: StudioRuntimeContext = {
  mode: 'editor',
  interactive: false,
  pageId: '',
  nodeId: null,
  node: null
};

export const STUDIO_RUNTIME_KEY: InjectionKey<StudioRuntimeContext> = Symbol('studioRuntime');

/**
 * 取运行时上下文；没有 provider 时返回中性默认（不抛错）。
 * 用 composable 而不是裸 inject：inject 必须在 setup 同步期调用，
 * 封装后组件里的写法更短，也省掉每次都写 `?? FALLBACK` 的重复。
 */
export function useStudioRuntime(): StudioRuntimeContext {
  return inject(STUDIO_RUNTIME_KEY, FALLBACK);
}
