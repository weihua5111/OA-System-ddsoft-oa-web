/**
 * 20261216-chenweihua
 * 运行态「在业务容器里打开页面」的导航通道。
 *
 * 要解决的问题：
 *   【菜单】组件可以在设置里绑定一个「显示容器」（页面上的业务容器节点），点菜单时把目标
 *   页面渲染进那个容器，而不是弹新的浏览器标签页。菜单与容器是两个互不相识的节点，
 *   中间必须有一条共享的运行时通道。
 *
 * 为什么走 store 而不是 document.setNodeProps：
 *   写 props 会 ①把文档标脏（用户只是点了个菜单，却触发自动保存）②进撤销栈（Ctrl+Z 会撤掉
 *   一次点击，语义荒谬）③广播协同给他人 ④预览/分享只读态直接静默 no-op —— 导航根本走不通。
 *   导航是「运行态」，不是「设计态数据」，因此不进文档、不落库、刷新即回到配置的初始页面。
 *
 * 键为什么是容器节点 id：
 *   菜单只管「我要往哪个容器里放」，容器只管「我该显示什么」。以容器 id 为键，多个菜单绑同一
 *   容器时后点覆盖前点，符合直觉；容器被删掉则这条记录自然成为无人读取的残键，无害。
 */

import { ref } from 'vue';
import { defineStore } from 'pinia';

export const useContainerNavStore = defineStore('studio-container-nav', () => {
  /** 容器节点 id → 运行时要展示的页面地址（写入方负责先过 iframe 协议白名单） */
  const urls = ref<Record<string, string>>({});

  /** 记一次导航；空 id 直接忽略（无上下文时调用方拿不到节点 id） */
  function setUrl(nodeId: string, url: string) {
    if (!nodeId || !url) return;
    urls.value[nodeId] = url;
  }

  /**
   * 读某个容器当前的导航地址；没导航过返回空串。
   * 用函数而非 computed：容器 id 是运行时才确定的，且按 key 读取只会订阅那一个属性，
   * 比整表 computed 的失效范围更窄。
   */
  function urlOf(nodeId: string): string {
    return nodeId ? (urls.value[nodeId] ?? '') : '';
  }

  return { setUrl, urlOf };
});
