/**
 * 预览端原型运行时装配：导航 + 点击/悬停/长按/键盘 + 页面生命周期 + 调试日志。
 *
 * 意图：零写文档；变量灌入；切页生命周期；hover/longPress/keyDown；lowcode 门控跟 ui。
 * 20260922-chenweihua（P1-T27-04）；20260923 E5/E7/E8；T12 余 longPress/key
 * 20260923 二期：submit/move/resize/rotate/scrollIntoView/visibilityChange
 */

import { computed, nextTick, onScopeDispose, ref, watch } from 'vue';
import type { Ref } from 'vue';
import { resolveSafeUrl } from '@/utils/safeUrl';
import { type ActionHooks, type NodeRuntimeOverride, applyNodeOverridesBatch, runActions } from '../core/event/actions';
import { createEventBus } from '../core/event/bus';
import { actionTypeList, pushEventLog, snapshotVariables } from '../core/event/debugLog';
import { type EventIndex, buildEventIndex } from '../core/event/eventIndex';
import type { PrototypeOverrideBridge } from '../core/event/prototypeContext';
import {
  type EventRuntimeState,
  createEventRuntime,
  dispatchNodeTrigger,
  eventsForTrigger,
  pageEventsForTrigger,
  runtimeBack,
  runtimeNavigate
} from '../core/event/runtime';
import {
  type SmartSnap,
  cssEasing,
  defaultTransition,
  pageTransitionStyles,
  runSmartAnimate,
  runTween
} from '../core/event/transition';
import type { EventAction, EventTransition, EventTrigger, VariableDef } from '../types/event';
import { useDocumentStore } from '../stores/document';
import { useUiStore } from '../stores/ui';
import { buildDataRoots } from '../core/data/buildContext';
import { resolvePageDataOverrides } from '../core/data/resolveBinding';
import { fetchDataSource } from '../core/data/fetchSource';
import { validateFormTree } from '../core/data/validateField';

const HOVER_DEFAULT_MS = 200;

function collectVariableDefs(): VariableDef[] {
  const document = useDocumentStore();
  const global = document.doc?.variables ?? [];
  const page = document.currentPage?.variables ?? [];
  return [...global, ...page];
}

function closestNodeId(el: EventTarget | null): string | null {
  if (!(el instanceof Element)) return null;
  const host = el.closest('[data-node-id]');
  return host?.getAttribute('data-node-id') ?? null;
}

export function usePrototypeRuntime(enabled: Ref<boolean>) {
  const document = useDocumentStore();
  const ui = useUiStore();
  const state = ref<EventRuntimeState>(createEventRuntime(''));
  const bus = createEventBus();
  const eventIndex = ref<EventIndex>(new Map());
  const busy = ref(false);
  let hoverNodeId: string | null = null;
  let hoverTimer: number | null = null;
  /** 几何/可见触发去抖：同链合并后微任务派发。20260923-chenweihua */
  const pendingGeometry = new Map<string, Set<'move' | 'resize' | 'rotate'>>();
  const pendingVisibility = new Map<string, boolean>();
  let geometryFlushScheduled = false;
  let scrollIo: IntersectionObserver | null = null;
  const scrollSeen = new Set<string>();
  /** 预览数据源运行态缓存（fetchData 写入）。20260923-chenweihua */
  const dataRuntime = new Map<string, unknown>();
  /** 页切换视觉过渡（dissolve/slide/scale）。20260923-chenweihua */
  const pageFx = ref<{
    transition: EventTransition;
    progress: number;
  } | null>(null);

  function captureSmartSnap(): SmartSnap {
    const snap: SmartSnap = {};
    for (const n of document.orderedComponents) {
      const ov = state.value.nodeOverrides.get(n.id);
      snap[n.id] = {
        x: ov?.x ?? n.left,
        y: ov?.y ?? n.top,
        width: ov?.width ?? n.width,
        height: ov?.height ?? n.height,
        rotate: ov?.rotate ?? (typeof n.rotate === 'number' ? n.rotate : 0),
        opacity: ov?.opacity ?? 1,
        hidden: ov?.hidden
      };
    }
    return snap;
  }

  async function navigateWithTransition(pageId: string, transition?: EventTransition): Promise<void> {
    const tr = defaultTransition(transition);
    if (!pageId || pageId === state.value.currentPageId) return;

    if (tr.type === 'smartAnimate') {
      const before = captureSmartSnap();
      runtimeNavigate(state.value, pageId);
      document.setCurrentPage(pageId);
      await nextTick();
      const after = captureSmartSnap();
      const shared: SmartSnap = {};
      const afterShared: SmartSnap = {};
      for (const id of Object.keys(before)) {
        if (!(id in after)) continue;
        shared[id] = before[id]!;
        afterShared[id] = after[id]!;
      }
      if (Object.keys(shared).length) {
        await runSmartAnimate(shared, afterShared, tr, frame => {
          applyNodeOverridesBatch(state.value, frame);
        });
      }
      return;
    }

    if (tr.type !== 'instant' && tr.durationMs > 0) {
      // progress=0 先挂层，等预览克隆 from 快照后再 tween。20260923-chenweihua
      pageFx.value = { transition: tr, progress: 0 };
      await nextTick();
      let switched = false;
      await runTween({
        transition: tr,
        onFrame(t) {
          if (pageFx.value) pageFx.value = { transition: tr, progress: t };
          if (!switched && t >= 0.35) {
            switched = true;
            runtimeNavigate(state.value, pageId);
            document.setCurrentPage(pageId);
          }
        }
      });
      if (!switched) {
        runtimeNavigate(state.value, pageId);
        document.setCurrentPage(pageId);
      }
      pageFx.value = null;
      return;
    }

    runtimeNavigate(state.value, pageId);
    document.setCurrentPage(pageId);
  }

  async function backWithTransition(transition?: EventTransition): Promise<void> {
    if (!state.value.history.length) return;
    const tr = defaultTransition(transition);

    if (tr.type === 'smartAnimate') {
      const before = captureSmartSnap();
      if (!runtimeBack(state.value)) return;
      document.setCurrentPage(state.value.currentPageId);
      await nextTick();
      const after = captureSmartSnap();
      const shared: SmartSnap = {};
      const afterShared: SmartSnap = {};
      for (const id of Object.keys(before)) {
        if (!(id in after)) continue;
        shared[id] = before[id]!;
        afterShared[id] = after[id]!;
      }
      if (Object.keys(shared).length) {
        await runSmartAnimate(shared, afterShared, tr, frame => {
          applyNodeOverridesBatch(state.value, frame);
        });
      }
      return;
    }

    if (tr.type !== 'instant' && tr.durationMs > 0) {
      pageFx.value = { transition: tr, progress: 0 };
      await nextTick();
      let switched = false;
      await runTween({
        transition: tr,
        onFrame(t) {
          if (pageFx.value) pageFx.value = { transition: tr, progress: t };
          if (!switched && t >= 0.35) {
            switched = true;
            if (runtimeBack(state.value)) document.setCurrentPage(state.value.currentPageId);
          }
        }
      });
      if (!switched && runtimeBack(state.value)) {
        document.setCurrentPage(state.value.currentPageId);
      }
      pageFx.value = null;
      return;
    }

    if (!runtimeBack(state.value)) return;
    document.setCurrentPage(state.value.currentPageId);
  }

  const hooks: ActionHooks = {
    navigate(pageId, transition) {
      return navigateWithTransition(pageId, transition);
    },
    back(transition) {
      return backWithTransition(transition);
    },
    openUrl(url, newWindow) {
      // 20261112-chenweihua：事件 url 来自页面 JSON（作者可控），javascript: 打开即同源执行（审计 C2）
      const safe = resolveSafeUrl(url);
      if (!safe) {
        console.warn('[studio] openUrl 被协议白名单拦截:', url);
        return;
      }
      window.open(safe, newWindow === false ? '_self' : '_blank', 'noopener,noreferrer');
    },
    toast() {
      // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
    },
    async fetchData(action) {
      await runFetchData(action);
    },
    async validateForm(action) {
      runValidateForm(action);
    },
    openDrawer(targetId) {
      const id = targetId.trim();
      if (!id) return;
      const rt = state.value;
      if (rt.overlays.some(o => o.nodeId === id)) return;
      if (rt.overlays.length >= 5) {
        console.warn('[studio] 浮层已达上限，openDrawer 已跳过');
        return;
      }
      rt.overlays.push({ nodeId: id });
      rt.overrideTick = (rt.overrideTick ?? 0) + 1;
    },
    refreshComponent() {
      applyDataBindings();
    },
    setTokenMode(modeId) {
      document.setTokenMode(modeId);
    }
  };

  /** 把变量 Map + 数据源合成 roots，写绑定/条件覆写。20260923-chenweihua */
  function applyDataBindings(): void {
    if (!ui.lowcodeEnabled) return;
    const sources = document.doc?.dataSources ?? [];
    const rootsRecord: Record<string, unknown> = {
      ...buildDataRoots({
        dataSources: sources,
        variables: collectVariableDefs(),
        runtimeSnapshot: dataRuntime,
        editor: false
      })
    };
    for (const [name, value] of state.value.variables) {
      if (!(name in rootsRecord)) rootsRecord[name] = value;
    }
    const map = resolvePageDataOverrides(document.orderedComponents, rootsRecord);
    if (map.size === 0) return;
    const frame: Record<string, Partial<NodeRuntimeOverride>> = {};
    for (const [id, ov] of map) frame[id] = ov;
    applyNodeOverridesBatch(state.value, frame);
  }

  async function runFetchData(action: EventAction): Promise<void> {
    const key = (action.targetId || String(action.params?.sourceId ?? '')).trim();
    if (!key) {
      console.warn('[studio] fetchData 缺少数据源 id');
      return;
    }
    const sources = document.doc?.dataSources ?? [];
    const source = sources.find(s => s.id === key || s.name === key);
    if (!source) {
      console.warn('[studio] fetchData 找不到数据源', key);
      return;
    }
    try {
      const payload = await fetchDataSource(source);
      dataRuntime.set(source.id, payload);
      applyDataBindings();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn('[studio] fetchData 失败', msg);
      hooks.toast?.(`请求失败：${msg}`);
    }
  }

  function runValidateForm(action: EventAction): void {
    const rootId = (action.targetId || '').trim();
    if (!rootId) {
      console.warn('[studio] validateForm 缺少表单容器 id');
      return;
    }
    const nodes = document.orderedComponents.map(n => ({
      id: n.id,
      parentId: n.parentId,
      props: n.props,
      type: n.type
    }));
    const result = validateFormTree(nodes, rootId, id => state.value.nodeOverrides.get(id)?.text);
    if (result.ok) {
      hooks.toast?.('校验通过');
      return;
    }
    const first = result.failures[0];
    hooks.toast?.(first ? first.message : '校验失败');
    if (first) {
      const prev = state.value.nodeOverrides.get(first.nodeId) ?? {};
      state.value.nodeOverrides.set(first.nodeId, { ...prev, focused: true });
      state.value.overrideTick = (state.value.overrideTick ?? 0) + 1;
    }
  }

  async function autoFetchSources(): Promise<void> {
    const sources = document.doc?.dataSources ?? [];
    for (const source of sources) {
      if (!source.auto) continue;
      try {
        // eslint-disable-next-line no-await-in-loop -- 原型运行时按声明顺序串行：数据源/动作链/触发器都有先后依赖
        const payload = await fetchDataSource(source);
        dataRuntime.set(source.id, payload);
      } catch (err) {
        console.warn('[studio] auto fetch 失败', source.id, err);
      }
    }
  }

  function scheduleGeometryFlush() {
    if (geometryFlushScheduled) return;
    geometryFlushScheduled = true;
    queueMicrotask(() => {
      geometryFlushScheduled = false;
      const geo = [...pendingGeometry.entries()];
      pendingGeometry.clear();
      const vis = [...pendingVisibility.entries()];
      pendingVisibility.clear();
      for (const [nodeId, kinds] of geo) {
        for (const kind of kinds) {
          void fireTrigger(nodeId, kind);
        }
      }
      for (const [nodeId] of vis) {
        void fireTrigger(nodeId, 'visibilityChange');
      }
    });
  }

  function runOpts() {
    return {
      runtime: state.value,
      evalContext: { variables: state.value.variables, builtins: state.value.builtins },
      bus,
      lowcode: ui.lowcodeEnabled,
      onGeometryChange(nodeId: string, kind: 'move' | 'resize' | 'rotate') {
        const set = pendingGeometry.get(nodeId) ?? new Set();
        set.add(kind);
        pendingGeometry.set(nodeId, set);
        scheduleGeometryFlush();
      },
      onVisibilityChange(nodeId: string, hidden: boolean) {
        pendingVisibility.set(nodeId, hidden);
        scheduleGeometryFlush();
      }
    };
  }

  function logDispatch(
    kind: 'page' | 'node',
    trigger: EventTrigger | string,
    actions: readonly EventAction[],
    nodeId?: string
  ) {
    pushEventLog({
      kind,
      trigger,
      nodeId,
      actionTypes: actionTypeList(actions),
      variables: snapshotVariables(state.value.variables)
    });
  }

  function clearHoverTimer() {
    if (hoverTimer != null) {
      window.clearTimeout(hoverTimer);
      hoverTimer = null;
    }
  }

  function teardownScrollObserver() {
    scrollIo?.disconnect();
    scrollIo = null;
    scrollSeen.clear();
  }

  /** IntersectionObserver：进入视口触发 scrollIntoView。20260923-chenweihua */
  function setupScrollObserver() {
    teardownScrollObserver();
    if (!enabled.value || typeof IntersectionObserver === 'undefined') return;
    const targets: Element[] = [];
    for (const [nodeId, events] of eventIndex.value) {
      if (!events.some(e => e.trigger === 'scrollIntoView' && e.enabled !== false)) continue;
      const el = globalThis.document.querySelector(`[data-node-id="${CSS.escape(nodeId)}"]`);
      if (el) targets.push(el);
    }
    if (!targets.length) return;
    scrollIo = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          const id = entry.target.getAttribute('data-node-id');
          if (!id) continue;
          if (entry.isIntersecting && entry.intersectionRatio >= 0.4) {
            if (scrollSeen.has(id)) continue;
            scrollSeen.add(id);
            void fireTrigger(id, 'scrollIntoView');
          } else if (!entry.isIntersecting) {
            scrollSeen.delete(id);
          }
        }
      },
      { threshold: [0, 0.4, 1] }
    );
    for (const el of targets) scrollIo.observe(el);
  }

  /**
   * 把各节点 custom 触发器挂到总线：raiseEvent(name) → 同步跑监听方动作。
   * triggerParam 即事件名；派发时读直播节点事件，避免闭包过期。20260923-chenweihua
   */
  function registerCustomListeners(): void {
    for (const node of document.orderedComponents) {
      const customs = (node.events ?? []).filter(
        e => e.trigger === 'custom' && e.enabled !== false && e.triggerParam != null && String(e.triggerParam).trim()
      );
      if (!customs.length) continue;
      const names = new Set(customs.map(e => String(e.triggerParam).trim()));
      for (const name of names) {
        const nodeId = node.id;
        bus.on(name, () => {
          void (async () => {
            const live = document.getComponentsByIds([nodeId])[0];
            if (!live) return;
            const liveEvs = (live.events ?? []).filter(
              e => e.trigger === 'custom' && e.enabled !== false && String(e.triggerParam ?? '').trim() === name
            );
            if (!liveEvs.length) return;
            state.value.seq += 1;
            const actions = liveEvs.flatMap(e => e.actions);
            await runActions(actions, hooks, runOpts());
            logDispatch('node', 'custom', actions, nodeId);
          })();
        });
      }
    }
  }

  /**
   * 挂页：文档切换强制新 runtime；运行时 navigate/back 已改 currentPageId 时保留 history/变量。
   * 20260923-chenweihua
   */
  async function bootPage(pageId: string, opts?: { forceNew?: boolean }): Promise<void> {
    bus.clear();
    clearHoverTimer();
    hoverNodeId = null;
    teardownScrollObserver();
    const prev = state.value;
    const keepRuntime = !opts?.forceNew && prev.currentPageId === pageId;
    if (!keepRuntime) {
      state.value = createEventRuntime(pageId, collectVariableDefs());
      dataRuntime.clear();
    }
    eventIndex.value = buildEventIndex(document.orderedComponents);
    registerCustomListeners();
    if (ui.lowcodeEnabled) {
      await autoFetchSources();
      applyDataBindings();
    }
    const page = document.currentPage;
    const phases: EventTrigger[] = ['pageLoad', 'pageReady', 'pageShow'];
    for (const phase of phases) {
      const evs = pageEventsForTrigger(page?.events, phase);
      if (!evs.length) continue;
      state.value.seq += 1;
      const actions = evs.flatMap(e => e.actions);
      // eslint-disable-next-line no-await-in-loop -- 原型运行时按声明顺序串行：数据源/动作链/触发器都有先后依赖
      await runActions(actions, hooks, runOpts());
      logDispatch('page', phase, actions);
    }
    await nextTick();
    setupScrollObserver();
  }

  watch(
    () => [enabled.value, document.doc?.id, document.doc?.currentPageId, document.version] as const,
    ([on, , pageId], prev) => {
      if (!on || !pageId) {
        teardownScrollObserver();
        return;
      }
      const prevPage = prev?.[2];
      const prevOn = prev?.[0];
      const prevDoc = prev?.[1];
      // 启停或换文档：必须新 runtime，避免串项目历史
      if (on !== prevOn || document.doc?.id !== prevDoc) {
        void bootPage(pageId, { forceNew: true });
        return;
      }
      if (pageId !== prevPage) {
        void bootPage(pageId);
        return;
      }
      eventIndex.value = buildEventIndex(document.orderedComponents);
      bus.clear();
      registerCustomListeners();
      void nextTick().then(() => setupScrollObserver());
    },
    { immediate: true }
  );

  async function fireTrigger(nodeId: string, trigger: EventTrigger, triggerParam?: number | string): Promise<boolean> {
    const node = document.getComponentsByIds([nodeId])[0];
    if (!node) return false;
    const evs = eventsForTrigger(node, trigger, triggerParam);
    if (!evs.length) return false;
    const opts = runOpts();
    const ok = await dispatchNodeTrigger(node, trigger, hooks, state.value, {
      lowcode: ui.lowcodeEnabled,
      triggerParam,
      bus,
      onGeometryChange: opts.onGeometryChange,
      onVisibilityChange: opts.onVisibilityChange
    });
    if (ok)
      logDispatch(
        'node',
        trigger,
        evs.flatMap(e => e.actions),
        node.id
      );
    return ok;
  }

  async function onNodeClick(nodeId: string | null): Promise<void> {
    if (!enabled.value || busy.value || !nodeId) return;
    if (!eventsForTrigger(document.getComponentsByIds([nodeId])[0], 'click').length) return;
    busy.value = true;
    try {
      await fireTrigger(nodeId, 'click');
    } finally {
      busy.value = false;
    }
  }

  async function onNodeLongPress(nodeId: string | null): Promise<void> {
    if (!enabled.value || busy.value || !nodeId) return;
    if (!eventsForTrigger(document.getComponentsByIds([nodeId])[0], 'longPress').length) return;
    busy.value = true;
    try {
      await fireTrigger(nodeId, 'longPress');
    } finally {
      busy.value = false;
    }
  }

  async function onNodeTrigger(nodeId: string | null, trigger: EventTrigger): Promise<void> {
    if (!enabled.value || busy.value || !nodeId) return;
    if (!eventsForTrigger(document.getComponentsByIds([nodeId])[0], trigger).length) return;
    busy.value = true;
    try {
      await fireTrigger(nodeId, trigger);
    } finally {
      busy.value = false;
    }
  }

  function closeTopOverlay(): void {
    if (!state.value.overlays.length) return;
    state.value.overlays.pop();
    state.value.overrideTick += 1;
  }

  async function onNodeHover(nodeId: string | null): Promise<void> {
    if (!enabled.value) return;
    if (nodeId === hoverNodeId) return;
    clearHoverTimer();
    const prevId = hoverNodeId;
    hoverNodeId = nodeId;
    if (prevId) await fireTrigger(prevId, 'hoverLeave');
    if (!nodeId) return;
    await fireTrigger(nodeId, 'hoverEnter');
    const node = document.getComponentsByIds([nodeId])[0];
    const hoverEvs = eventsForTrigger(node, 'hover');
    if (!hoverEvs.length) return;
    const delayRaw = hoverEvs[0]?.triggerParam;
    const delay = typeof delayRaw === 'number' && Number.isFinite(delayRaw) ? Math.max(0, delayRaw) : HOVER_DEFAULT_MS;
    const scheduledId = nodeId;
    hoverTimer = window.setTimeout(() => {
      hoverTimer = null;
      if (hoverNodeId !== scheduledId) return;
      void fireTrigger(scheduledId, 'hover');
    }, delay);
  }

  function isEditableTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
  }

  async function dispatchKey(trigger: 'keyDown' | 'keyUp', code: string): Promise<void> {
    if (!enabled.value || busy.value || !code) return;
    busy.value = true;
    try {
      const page = document.currentPage;
      const pageEvs = pageEventsForTrigger(page?.events, trigger, code);
      if (pageEvs.length) {
        state.value.seq += 1;
        const actions = pageEvs.flatMap(e => e.actions);
        await runActions(actions, hooks, runOpts());
        logDispatch('page', trigger, actions);
      }
      for (const [nodeId, events] of eventIndex.value) {
        const matched = events.filter(
          e =>
            e.trigger === trigger && e.enabled !== false && (e.triggerParam === code || String(e.triggerParam) === code)
        );
        if (!matched.length) continue;
        // eslint-disable-next-line no-await-in-loop -- 原型运行时按声明顺序串行：数据源/动作链/触发器都有先后依赖
        await fireTrigger(nodeId, trigger, code);
      }
    } finally {
      busy.value = false;
    }
  }

  function onWindowKeyDown(event: KeyboardEvent) {
    if (!enabled.value) return;
    if (event.repeat) return;
    // 表单提交：可编辑区内 Enter → 宿主节点 submit。20260923-chenweihua
    if (event.code === 'Enter' && isEditableTarget(event.target) && !event.shiftKey) {
      const nodeId = closestNodeId(event.target);
      if (nodeId && eventsForTrigger(document.getComponentsByIds([nodeId])[0], 'submit').length) {
        event.preventDefault();
        void onNodeTrigger(nodeId, 'submit');
        return;
      }
    }
    if (isEditableTarget(event.target)) return;
    void dispatchKey('keyDown', event.code);
  }

  function onWindowKeyUp(event: KeyboardEvent) {
    if (!enabled.value) return;
    if (isEditableTarget(event.target)) return;
    void dispatchKey('keyUp', event.code);
  }

  watch(
    enabled,
    on => {
      if (on) {
        window.addEventListener('keydown', onWindowKeyDown);
        window.addEventListener('keyup', onWindowKeyUp);
        window.addEventListener('pointermove', onPointerMove, { passive: true });
      } else {
        window.removeEventListener('keydown', onWindowKeyDown);
        window.removeEventListener('keyup', onWindowKeyUp);
        window.removeEventListener('pointermove', onPointerMove);
        teardownScrollObserver();
      }
    },
    { immediate: true }
  );

  function onPointerMove(event: PointerEvent) {
    if (!enabled.value) return;
    state.value.builtins.mouseX = event.clientX;
    state.value.builtins.mouseY = event.clientY;
  }

  onScopeDispose(() => {
    clearHoverTimer();
    teardownScrollObserver();
    window.removeEventListener('keydown', onWindowKeyDown);
    window.removeEventListener('keyup', onWindowKeyUp);
    window.removeEventListener('pointermove', onPointerMove);
  });

  const canBack = computed(() => state.value.history.length > 0);

  const overrideBridge = computed<PrototypeOverrideBridge | null>(() => {
    if (!enabled.value) return null;
    const rt = state.value;
    return {
      tick: rt.overrideTick,
      overlayDepth: rt.overlays.length,
      get: (id: string) => {
        const base = rt.nodeOverrides.get(id);
        const layer = rt.overlays.findIndex(o => o.nodeId === id);
        if (layer < 0) return base;
        return {
          ...base,
          hidden: false,
          overlayLayer: layer + 1
        };
      },
      /**
       * 预览态真控件回写运行时值。20261013-chenweihua
       * 合并写入而非整体替换 —— 否则会把showHide/opacity 等动作已写入的字段冲掉。
       */
      set: (id: string, patch: Partial<NodeRuntimeOverride>) => {
        const prev = rt.nodeOverrides.get(id);
        rt.nodeOverrides.set(id, { ...prev, ...patch });
        rt.overrideTick += 1;
      }
    };
  });

  const pageFxFromStyle = computed(() => {
    const fx = pageFx.value;
    if (!fx) return null;
    return pageTransitionStyles(fx.transition, 'from', fx.progress);
  });

  const pageFxToStyle = computed(() => {
    const fx = pageFx.value;
    if (!fx) return null;
    return {
      ...pageTransitionStyles(fx.transition, 'to', fx.progress),
      transitionTimingFunction: cssEasing(fx.transition.easing)
    };
  });

  /** 是否处于页过渡（供预览克隆 from 层）。20260923-chenweihua */
  const pageFxActive = computed(() => pageFx.value != null);

  return {
    activePageId: computed(() => state.value.currentPageId),
    canBack,
    onNodeClick,
    onNodeHover,
    onNodeLongPress,
    onNodeTrigger,
    closeTopOverlay,
    hooks,
    bus,
    eventIndex: computed(() => eventIndex.value),
    runtime: computed(() => state.value),
    overrideBridge,
    runOpts,
    pageFxActive,
    pageFxFromStyle,
    pageFxToStyle
  };
}
