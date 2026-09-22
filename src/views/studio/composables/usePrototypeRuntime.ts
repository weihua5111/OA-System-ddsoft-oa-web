/**
 * 预览端原型运行时装配：导航 + 点击/悬停/长按/键盘 + 页面生命周期 + 调试日志。
 *
 * 意图：零写文档；变量灌入；切页生命周期；hover/longPress/keyDown；lowcode 门控跟 ui。
 * 20260922-chenweihua（P1-T27-04）；20260923 E5/E7/E8；T12 余 longPress/key
 */

import { computed, onScopeDispose, ref, watch } from 'vue';
import type { Ref } from 'vue';
import { type ActionHooks, runActions } from '../core/event/actions';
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
import type { EventAction, EventTrigger, VariableDef } from '../types/event';
import { useDocumentStore } from '../stores/document';
import { useUiStore } from '../stores/ui';

const HOVER_DEFAULT_MS = 200;

function collectVariableDefs(): VariableDef[] {
  const document = useDocumentStore();
  const global = document.doc?.variables ?? [];
  const page = document.currentPage?.variables ?? [];
  return [...global, ...page];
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

  const hooks: ActionHooks = {
    navigate(pageId) {
      runtimeNavigate(state.value, pageId);
      document.setCurrentPage(pageId);
    },
    back() {
      if (!runtimeBack(state.value)) return;
      document.setCurrentPage(state.value.currentPageId);
    },
    openUrl(url, newWindow) {
      window.open(url, newWindow === false ? '_self' : '_blank', 'noopener,noreferrer');
    },
    toast(message) {
      // 预览无独立 toast 层时退回 console；低代码门控开才走到这里
      console.info('[studio-toast]', message);
    }
  };

  function runOpts() {
    return {
      runtime: state.value,
      evalContext: { variables: state.value.variables, builtins: state.value.builtins },
      bus,
      lowcode: ui.lowcodeEnabled
    };
  }

  function logDispatch(
    kind: 'page' | 'node',
    trigger: EventTrigger | string,
    actions: readonly EventAction[],
    nodeId?: string
  ) {
    const seq = pushEventLog({
      kind,
      trigger,
      nodeId,
      actionTypes: actionTypeList(actions),
      variables: snapshotVariables(state.value.variables)
    });
    if (ui.eventDebugOpen) {
      console.info(`[studio-event #${seq}]`, kind, trigger, nodeId ?? '', actionTypeList(actions));
    }
  }

  function clearHoverTimer() {
    if (hoverTimer != null) {
      window.clearTimeout(hoverTimer);
      hoverTimer = null;
    }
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

  async function bootPage(pageId: string): Promise<void> {
    bus.clear();
    clearHoverTimer();
    hoverNodeId = null;
    state.value = createEventRuntime(pageId, collectVariableDefs());
    eventIndex.value = buildEventIndex(document.orderedComponents);
    registerCustomListeners();
    const page = document.currentPage;
    const phases: EventTrigger[] = ['pageLoad', 'pageReady', 'pageShow'];
    for (const phase of phases) {
      const evs = pageEventsForTrigger(page?.events, phase);
      if (!evs.length) continue;
      state.value.seq += 1;
      const actions = evs.flatMap(e => e.actions);
      await runActions(actions, hooks, runOpts());
      logDispatch('page', phase, actions);
    }
  }

  watch(
    () => [enabled.value, document.doc?.id, document.doc?.currentPageId, document.version] as const,
    ([on, , pageId], prev) => {
      if (!on || !pageId) return;
      const prevPage = prev?.[2];
      const prevOn = prev?.[0];
      if (on !== prevOn || pageId !== prevPage || document.doc?.id !== prev?.[1]) {
        void bootPage(pageId);
        return;
      }
      // 同页文档变更：重建索引 + custom 总线监听（勿重跑 pageLoad）。20260923-chenweihua
      eventIndex.value = buildEventIndex(document.orderedComponents);
      bus.clear();
      registerCustomListeners();
    },
    { immediate: true }
  );

  async function fireTrigger(nodeId: string, trigger: EventTrigger, triggerParam?: number | string): Promise<boolean> {
    const node = document.getComponentsByIds([nodeId])[0];
    if (!node) return false;
    const evs = eventsForTrigger(node, trigger, triggerParam);
    if (!evs.length) return false;
    const ok = await dispatchNodeTrigger(node, trigger, hooks, state.value, {
      lowcode: ui.lowcodeEnabled,
      triggerParam,
      bus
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

  /** 长按：由 CanvasDom 计时后派发，已与 click 互斥。20260923-chenweihua */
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

  /** 双击 / 右键 / 表单触发。20260923-chenweihua（审计 B3） */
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

  /** 点击浮层遮罩：关闭栈顶浮层。20260923-chenweihua */
  function closeTopOverlay(): void {
    if (!state.value.overlays.length) return;
    state.value.overlays.pop();
    state.value.overrideTick += 1;
  }

  /**
   * 悬停进出：leave 旧节点 → enter 新节点 → 延迟触发 hover。
   * 与 click 共用单监听器命中，不在节点上挂监听。20260923-chenweihua
   */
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

  /**
   * 键盘触发：用 event.code（项目铁律）；页级优先，再扫索引中的节点。
   * 20260923-chenweihua（T12 余）
   */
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
        await fireTrigger(nodeId, trigger, code);
      }
    } finally {
      busy.value = false;
    }
  }

  function onWindowKeyDown(event: KeyboardEvent) {
    if (!enabled.value) return;
    if (event.repeat) return;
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
      }
    },
    { immediate: true }
  );

  /** 灌入 $mouseX/$mouseY（屏幕坐标，表达式可读）。20260923-chenweihua */
  function onPointerMove(event: PointerEvent) {
    if (!enabled.value) return;
    state.value.builtins.mouseX = event.clientX;
    state.value.builtins.mouseY = event.clientY;
  }

  onScopeDispose(() => {
    clearHoverTimer();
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
        // 浮层节点强制可见并抬升层级
        return {
          ...base,
          hidden: false,
          overlayLayer: layer + 1
        };
      }
    };
  });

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
    overrideBridge
  };
}
