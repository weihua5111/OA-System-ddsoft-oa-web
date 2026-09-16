/**
 * 文档与页面状态（Studio 编辑器唯一的数据源）
 *
 * 20260916-chenweihua
 * 依赖：types/、core/id.ts
 * 被依赖：index.vue、engine/、composables/
 * 约束：
 *   1. 文档整体放在 `shallowRef` 里，**深层不转响应式** —— pages 与其中的 components
 *      必须是普通数组与普通对象。拖拽期直接 `Object.assign` 改几何不会触发任何响应，
 *      这是 DOM 模式 300 组件仍能跑满 55fps 的前提（文档 01 §5.2-①）。
 *   2. 由约束 1 推出：改数据不会自动刷新界面。结构性变更（增删组件、换页、改层级）
 *      必须在动作末尾调用 `markStruct()` 让 version 自增一次，界面依赖它触发重渲染。
 *   3. 自动保存不在这里。调用方 `watch(version)` 后交给 useAutoSave ——
 *      store 不感知网络与防抖，才能被单测直接驱动。
 *   4. 后端乐观锁版本随文档一起维护：保存成功后必须用响应值覆盖，
 *      否则第二次保存仍带旧值，必然命中「已被其他会话修改」。
 */

import { computed, ref, shallowRef } from 'vue';
import { defineStore } from 'pinia';
import type { ComponentSchema, StudioDocument, StudioPage } from '../types';
import { nextId } from '../core/id';

/**
 * 几何提交字段
 *
 * 拖拽、缩放、旋转只动这五项，其它字段一律不参与提交 ——
 * 提交范围一旦放大，外观字段就会在拖拽结束时被一个可能过期的副本覆盖。
 */
export type ComponentGeometry = Pick<ComponentSchema, 'left' | 'top' | 'width' | 'height' | 'rotate'>;

/** 每页各自的后端乐观锁版本，键为页面 id */
export type PageRevisionMap = Record<string, number>;

/** 装配编辑器的入参 */
export interface DocumentLoadPayload {
  document: StudioDocument;
  /** 各页的乐观锁版本；未出现的页面按 0 处理（新建页尚未保存过） */
  pageRevisions?: PageRevisionMap;
  /** 项目的乐观锁版本，用于改名 / 改画布尺寸 */
  projectRevision?: number;
}

/** 新建页面。视图状态取原点 100%，背景为 null 表示继承文档背景 */
export function createPage(name: string): StudioPage {
  return {
    id: nextId('pg'),
    name,
    components: [],
    comments: [],
    view: { x: 0, y: 0, zoom: 1 },
    background: null
  };
}

export const useDocumentStore = defineStore('studio-document', () => {
  const doc = shallowRef<StudioDocument | null>(null);
  const version = ref(0);
  const pageRevisions = ref<PageRevisionMap>({});
  const projectRevision = ref(0);

  const currentPage = computed<StudioPage | null>(() => {
    const value = doc.value;
    if (!value) return null;
    return value.pages.find(page => page.id === value.currentPageId) ?? null;
  });

  /**
   * 当前页组件，按 zIndex 升序（数组顺序即渲染顺序）
   *
   * 单独抽一个 computed 而不是在渲染处排序：zIndex 只在结构性变更时改动，
   * 渲染期的排序应当只发生一次；同时返回新数组，避免调用方 sort 掉原数组顺序。
   */
  const orderedComponents = computed<ComponentSchema[]>(() => {
    const list = currentPage.value?.components ?? [];
    return [...list].sort((a, b) => a.zIndex - b.zIndex);
  });

  /** 显式通知一次结构性变更。所有改动了数据的动作，末尾都必须调用它 */
  function markStruct() {
    version.value += 1;
  }

  function findComponent(id: string): ComponentSchema | null {
    return currentPage.value?.components.find(node => node.id === id) ?? null;
  }

  /**
   * 装配文档
   *
   * 这里做两处兜底：没有页面时补一页、currentPageId 指向不存在的页面时回到第一页。
   * 编辑器所有操作都以「当前页」为前提，若不在这里收敛，每个取值处都要判空，
   * 漏掉一处就是白屏或空指针。
   */
  function load(payload: DocumentLoadPayload) {
    const incoming = payload.document;
    if (incoming.pages.length === 0) incoming.pages.push(createPage('页面 1'));
    if (!incoming.pages.some(page => page.id === incoming.currentPageId)) {
      incoming.currentPageId = incoming.pages[0].id;
    }
    doc.value = incoming;
    pageRevisions.value = { ...payload.pageRevisions };
    projectRevision.value = payload.projectRevision ?? 0;
    markStruct();
  }

  /** 离开编辑器时清空，避免下次进入看到上一个文档的残留数据 */
  function reset() {
    doc.value = null;
    pageRevisions.value = {};
    projectRevision.value = 0;
    markStruct();
  }

  /** 切换当前页。指向不存在的页面时保持原状，静默跳到第一页会让用户以为点错了 */
  function setCurrentPage(pageId: string) {
    const value = doc.value;
    if (!value || value.currentPageId === pageId) return;
    if (!value.pages.some(page => page.id === pageId)) return;
    value.currentPageId = pageId;
    markStruct();
  }

  /**
   * 追加组件到当前页
   *
   * zIndex 取同页最大值 +1，由 store 统一分配而不是交给调用方 ——
   * 素材工厂（materials/）不该知道当前页已有多少层，重复的 zIndex 会让层级顺序变得不确定。
   */
  function addComponent(node: ComponentSchema) {
    const page = currentPage.value;
    if (!page) return;
    const maxZ = page.components.reduce((acc, item) => (item.zIndex > acc ? item.zIndex : acc), 0);
    node.zIndex = maxZ + 1;
    page.components.push(node);
    markStruct();
  }

  function removeComponents(ids: string[]) {
    const page = currentPage.value;
    if (!page || ids.length === 0) return;
    const removing = new Set(ids);
    const kept = page.components.filter(node => !removing.has(node.id));
    if (kept.length === page.components.length) return;
    page.components = kept;
    markStruct();
  }

  /**
   * 提交拖拽 / 缩放 / 旋转后的几何
   *
   * 20260916-chenweihua: 这里是整个编辑器性能的关键点。
   * 拖拽进行中只由 es-drager 改被拖元素的 DOM style，一次都不写 store；
   * 只有 `*-end` 才调本方法，`Object.assign` 直接改普通对象（零响应式代价），
   * 最后 version 自增一次让界面刷新。若把节点做成 reactive，300 组件就会掉到 30fps。
   */
  function commitGeometry(id: string, geometry: ComponentGeometry) {
    const node = findComponent(id);
    if (!node) return;
    Object.assign(node, geometry);
    markStruct();
  }

  /**
   * 把组件提到同页最上层（需求第 7 条：重叠时选中项置顶）
   *
   * zIndex 取当前最大值 +1，而不是重排整页的 zIndex ——
   * 后者每次点选都要改写全部节点，在 2000 节点下等于一次全量重渲染。
   */
  function bringToFront(id: string) {
    const page = currentPage.value;
    const node = page?.components.find(item => item.id === id);
    if (!page || !node) return;
    const maxZ = page.components.reduce((acc, item) => (item.zIndex > acc ? item.zIndex : acc), node.zIndex);
    // 已在最上层时直接返回：否则每次点选都会制造一次「有改动」，触发无意义的自动保存
    if (node.zIndex >= maxZ) return;
    node.zIndex = maxZ + 1;
    markStruct();
  }

  function setPageRevision(pageId: string, revision: number) {
    pageRevisions.value[pageId] = revision;
  }

  function setProjectRevision(revision: number) {
    projectRevision.value = revision;
  }

  return {
    doc,
    version,
    pageRevisions,
    projectRevision,
    currentPage,
    orderedComponents,
    load,
    reset,
    setCurrentPage,
    addComponent,
    removeComponents,
    commitGeometry,
    bringToFront,
    setPageRevision,
    setProjectRevision
  };
});
