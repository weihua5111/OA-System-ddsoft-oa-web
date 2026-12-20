/**
 * 依赖：vue 的 InjectionKey / Ref 类型。被依赖：AsPanel（提供）、AsTable / AsAssetCards（消费）。
 * 约束：只做「面板标题行检索条挂载点」的注入契约，不含任何渲染逻辑；
 *   表格/卡片组件通过 Teleport 把工具栏放进该容器，所有资产页即可统一「检索条与标题同一行」，
 *   无需逐页搬模板（见 docs/20261108-可折叠搜索筛选条实现指南.md）。
 */
import type { InjectionKey, Ref } from 'vue';

export const AS_PANEL_HEAD_KEY: InjectionKey<Ref<HTMLElement | null>> = Symbol('as-panel-head');
