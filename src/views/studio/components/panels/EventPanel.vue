<script setup lang="ts">
/**
 * 右栏事件组（文档 34 §9 / E4）。
 *
 * 意图：统一「事件」Tab 内按选中切换——点组件编组件事件，未选中编页面事件。
 * 一改一条撤销（走 document.setNodeEvents / setPageEvents）。
 * 20260923-chenweihua
 */

import { computed } from 'vue';
import { nextId } from '../../core/id';
import { ACTION_GROUPS, actionLabel, isActionIncomplete, isLowcodeStub } from '../../core/event/actionCatalog';
import { cloneBranches, defaultConditionalBranches } from '../../core/event/conditionBranches';
import { defaultTransition } from '../../core/event/transition';
import { TRIGGER_GROUPS, allowedTriggers, capabilityOf, triggerIcon, triggerLabel } from '../../core/event/triggers';
import { useDocumentStore, useSelectionStore, useUiStore } from '../../stores';
import type {
  EventAction,
  EventActionType,
  EventConditionBranch,
  EventEasing,
  EventTransitionType,
  EventTrigger,
  StudioEvent
} from '../../types/event';
import ConditionBuilder from './ConditionBuilder.vue';

defineOptions({ name: 'StudioEventPanel' });

const document = useDocumentStore();
const selection = useSelectionStore();
const ui = useUiStore();

const actionGroups = computed(() =>
  ui.lowcodeEnabled ? ACTION_GROUPS : ACTION_GROUPS.filter(g => g.id !== 'lowcode')
);

/**
 * ConditionBuilder 的 actionGroups 契约为 { id; label; types: EventActionType[] }[]，
 * 而动作目录 ACTION_GROUPS 源字段是只读 actions 元组；这里在绑定处做一次结构适配，
 * 同时把只读数组展开为可变数组，避免 readonly 不可赋值。
 */
const conditionActionGroups = computed(() =>
  actionGroups.value.map(g => ({ id: g.id, label: g.label, types: [...g.actions] }))
);

type PanelMode = 'empty' | 'page' | 'node' | 'multi' | 'unsupported';

const view = computed(() => {
  // 直接啃 doc + version，避免 currentPage 同引用导致页面事件列表不刷新。20260923-chenweihua
  void document.version;
  const value = document.doc;
  const page = value ? (value.pages.find(item => item.id === value.currentPageId) ?? null) : null;
  if (!page) {
    return {
      mode: 'empty' as PanelMode,
      title: '事件',
      hint: '当前没有打开的页面',
      events: [] as StudioEvent[],
      triggers: [] as EventTrigger[],
      nodeId: null as string | null
    };
  }

  const ids = [...selection.selectedIds];
  // 未选中 → 页面事件（点页面/空白即此态）
  if (ids.length === 0) {
    return {
      mode: 'page' as PanelMode,
      title: '页面事件',
      hint: '',
      events: page.events ?? [],
      triggers: allowedTriggers('page'),
      nodeId: null as string | null
    };
  }
  if (ids.length > 1) {
    return {
      mode: 'multi' as PanelMode,
      title: '事件',
      hint: '事件仅支持单个对象编辑',
      events: [] as StudioEvent[],
      triggers: [] as EventTrigger[],
      nodeId: null as string | null
    };
  }

  const node = document.orderedComponents.find(n => n.id === ids[0]);
  if (!node || !capabilityOf(node)) {
    return {
      mode: 'unsupported' as PanelMode,
      title: '组件事件',
      hint: '该对象不支持创建和设置交互',
      events: [] as StudioEvent[],
      triggers: [] as EventTrigger[],
      nodeId: null as string | null
    };
  }
  return {
    mode: 'node' as PanelMode,
    title: '组件事件',
    hint: '',
    events: node.events ?? [],
    triggers: allowedTriggers('node', node),
    nodeId: node.id
  };
});

const pages = computed(() => document.doc?.pages ?? []);

const triggerOptions = computed(() => {
  const allowed = new Set(view.value.mode === 'page' || view.value.mode === 'node' ? view.value.triggers : []);
  return TRIGGER_GROUPS.map(g => ({
    ...g,
    triggers: g.triggers.filter(t => allowed.has(t))
  })).filter(g => g.triggers.length > 0);
});

function commit(events: StudioEvent[], label: string) {
  const v = view.value;
  if (v.mode === 'page') {
    document.setPageEvents(events, label);
    return;
  }
  if (v.mode === 'node' && v.nodeId) {
    document.setNodeEvents(v.nodeId, events, label);
  }
}

function cloneEvents(): StudioEvent[] {
  const v = view.value;
  if (v.mode !== 'page' && v.mode !== 'node') return [];
  // conditions 必须深拷贝，否则改条件会污染当前文档引用。20260923-chenweihua
  return v.events.map(e => ({
    ...e,
    actions: e.actions.map(a => ({
      ...a,
      params: a.params ? { ...a.params } : undefined,
      variable: a.variable ? { ...a.variable } : undefined,
      conditions: a.conditions ? cloneBranches(a.conditions) : undefined
    }))
  }));
}

function addEvent() {
  const v = view.value;
  if (v.mode !== 'page' && v.mode !== 'node') return;
  const trigger: EventTrigger = v.mode === 'page' ? 'pageLoad' : 'click';
  const next = cloneEvents();
  next.push({
    id: nextId('ev'),
    trigger,
    enabled: true,
    actions: [{ id: nextId('act'), type: 'navigate' }]
  });
  commit(next, '添加事件');
}

function removeEvent(index: number) {
  const next = cloneEvents();
  next.splice(index, 1);
  commit(next, '删除事件');
}

function setTrigger(index: number, trigger: EventTrigger) {
  const next = cloneEvents();
  const ev = next[index];
  if (!ev) return;
  ev.trigger = trigger;
  commit(next, '改触发器');
}

function onTriggerChange(index: number, event: Event) {
  setTrigger(index, (event.target as HTMLSelectElement).value as EventTrigger);
}

function setActionType(eventIndex: number, actionIndex: number, type: EventActionType) {
  const next = cloneEvents();
  const act = next[eventIndex]?.actions[actionIndex];
  if (!act) return;
  act.type = type;
  // 换类型清掉无关字段，避免脏参残留
  delete act.targetId;
  delete act.url;
  delete act.newWindow;
  delete act.mode;
  delete act.params;
  delete act.variable;
  delete act.conditions;
  delete act.eventName;
  delete act.eventParams;
  delete act.transition;
  delete act.delayMs;
  if (type === 'wait') act.delayMs = 300;
  if (type === 'showHide') act.mode = 'toggle';
  if (type === 'focus') act.mode = 'focus';
  if (type === 'conditional') {
    act.conditions = defaultConditionalBranches();
  }
  commit(next, '改动作');
}

function onActionTypeChange(eventIndex: number, actionIndex: number, event: Event) {
  setActionType(eventIndex, actionIndex, (event.target as HTMLSelectElement).value as EventActionType);
}

function patchAction(eventIndex: number, actionIndex: number, patch: Partial<EventAction>, label: string) {
  const next = cloneEvents();
  const act = next[eventIndex]?.actions[actionIndex];
  if (!act) return;
  Object.assign(act, patch);
  commit(next, label);
}

function addAction(eventIndex: number) {
  const next = cloneEvents();
  const ev = next[eventIndex];
  if (!ev) return;
  ev.actions.push({ id: nextId('act'), type: 'navigate' });
  commit(next, '添加动作');
}

function removeAction(eventIndex: number, actionIndex: number) {
  const next = cloneEvents();
  const ev = next[eventIndex];
  if (!ev || ev.actions.length <= 1) {
    // 至少留一条空动作位；若只剩一条则整条事件删掉更干净
    if (ev && ev.actions.length <= 1) {
      next.splice(eventIndex, 1);
      commit(next, '删除事件');
    }
    return;
  }
  ev.actions.splice(actionIndex, 1);
  commit(next, '删除动作');
}

function onSelectStr(
  eventIndex: number,
  actionIndex: number,
  field: 'targetId' | 'url' | 'eventName',
  event: Event,
  label: string
) {
  const value = (event.target as HTMLSelectElement | HTMLInputElement).value;
  patchAction(eventIndex, actionIndex, { [field]: value }, label);
}

function onDelay(eventIndex: number, actionIndex: number, event: Event) {
  const n = Number((event.target as HTMLInputElement).value);
  patchAction(eventIndex, actionIndex, { delayMs: Number.isFinite(n) ? n : 0 }, '等待时长');
}

function onMode(eventIndex: number, actionIndex: number, event: Event) {
  patchAction(
    eventIndex,
    actionIndex,
    { mode: (event.target as HTMLSelectElement).value as EventAction['mode'] },
    '动作模式'
  );
}

function onVarName(eventIndex: number, actionIndex: number, event: Event) {
  const name = (event.target as HTMLInputElement).value.trim();
  const act =
    view.value.mode === 'page' || view.value.mode === 'node'
      ? view.value.events[eventIndex]?.actions[actionIndex]
      : undefined;
  const prev = act?.variable?.value ?? '';
  patchAction(eventIndex, actionIndex, { variable: { id: name, value: prev } }, '变量名');
}

function onVarValue(eventIndex: number, actionIndex: number, event: Event) {
  const raw = (event.target as HTMLInputElement).value;
  const act =
    view.value.mode === 'page' || view.value.mode === 'node'
      ? view.value.events[eventIndex]?.actions[actionIndex]
      : undefined;
  const id = act?.variable?.id ?? '';
  let value: string | number | boolean = raw;
  if (raw === 'true') value = true;
  else if (raw === 'false') value = false;
  else if (raw !== '' && Number.isFinite(Number(raw)) && /^-?\d+(\.\d+)?$/.test(raw)) value = Number(raw);
  patchAction(eventIndex, actionIndex, { variable: { id, value } }, '变量值');
}

function onConditionsChange(eventIndex: number, actionIndex: number, branches: EventConditionBranch[], label: string) {
  const next = cloneEvents();
  const act = next[eventIndex]?.actions[actionIndex];
  if (!act) return;
  act.conditions = branches;
  commit(next, label);
}

function onToastMsg(eventIndex: number, actionIndex: number, event: Event) {
  const message = (event.target as HTMLInputElement).value;
  const next = cloneEvents();
  const act = next[eventIndex]?.actions[actionIndex];
  if (!act) return;
  act.params = { ...(act.params ?? {}), message };
  commit(next, '提示文案');
}

/** params 字符串字段（如 setVariableMode.modeId）。20260923-chenweihua */
function onParamStr(eventIndex: number, actionIndex: number, key: string, event: Event, label: string) {
  const value = (event.target as HTMLInputElement).value.trim();
  const next = cloneEvents();
  const act = next[eventIndex]?.actions[actionIndex];
  if (!act) return;
  act.params = { ...(act.params ?? {}), [key]: value };
  commit(next, label);
}

/** 导航/浮层过渡参数。20260923-chenweihua */
function onTransitionField(
  eventIndex: number,
  actionIndex: number,
  field: 'type' | 'durationMs' | 'easing' | 'direction',
  event: Event
) {
  const next = cloneEvents();
  const act = next[eventIndex]?.actions[actionIndex];
  if (!act) return;
  const cur = defaultTransition(act.transition);
  if (field === 'type') cur.type = (event.target as HTMLSelectElement).value as EventTransitionType;
  else if (field === 'easing') cur.easing = (event.target as HTMLSelectElement).value as EventEasing;
  else if (field === 'direction') {
    cur.direction = (event.target as HTMLSelectElement).value as 'left' | 'right' | 'top' | 'bottom';
  } else {
    const n = Number((event.target as HTMLInputElement).value);
    cur.durationMs = Number.isFinite(n) ? n : 300;
  }
  act.transition = cur;
  commit(next, '过渡动画');
}

function transitionOf(act: EventAction) {
  return defaultTransition(act.transition);
}

function onTriggerParam(eventIndex: number, event: Event) {
  const n = Number((event.target as HTMLInputElement).value);
  const next = cloneEvents();
  const ev = next[eventIndex];
  if (!ev) return;
  ev.triggerParam = Number.isFinite(n) ? n : 200;
  commit(next, '触发参数');
}
</script>

<template>
  <!-- 空态 / 多选 / 不支持：对齐参考图「添加交互」区空提示。20260923-chenweihua -->
  <div v-if="view.mode === 'empty' || view.mode === 'multi' || view.mode === 'unsupported'" class="studio-event-panel">
    <div class="studio-event-panel__head">
      <h4 class="studio-group__title">{{ view.title }}</h4>
    </div>
    <button type="button" class="studio-event-add-gate" disabled title="当前不可添加">
      添加交互
      <span class="i-lucide-chevron-down" />
    </button>
    <div class="studio-event-empty">
      <span class="studio-event-empty__icon i-lucide-mouse-pointer-click" aria-hidden="true" />
      <p class="studio-event-empty__text">{{ view.hint }}</p>
    </div>
  </div>

  <div v-else-if="view.mode === 'page' || view.mode === 'node'" class="studio-event-panel">
    <div class="studio-event-panel__head">
      <h4 class="studio-group__title">{{ view.title }}</h4>
      <button
        type="button"
        class="studio-event-panel__lowcode"
        :class="{ 'is-on': ui.lowcodeEnabled }"
        title="低代码追加动作（文档 34 E8）"
        @click="ui.toggleLowcode()"
      >
        低代码
      </button>
      <button type="button" class="studio-icon-btn" title="添加交互" @click="addEvent">
        <span class="i-lucide-plus" />
      </button>
    </div>

    <button v-if="!view.events.length" type="button" class="studio-event-add-gate" title="添加交互" @click="addEvent">
      添加交互
      <span class="i-lucide-chevron-down" />
    </button>
    <p v-if="!view.events.length" class="studio-panel__hint">尚未添加交互，点上方开始</p>

    <div v-for="(ev, ei) in view.events" :key="ev.id" class="studio-event-row">
      <div class="studio-event-row__main">
        <select
          class="studio-select studio-event-row__trigger"
          :value="ev.trigger"
          :title="triggerLabel(ev.trigger)"
          @change="onTriggerChange(ei, $event)"
        >
          <optgroup v-for="g in triggerOptions" :key="g.id" :label="g.label">
            <option v-for="t in g.triggers" :key="t" :value="t">
              {{ triggerLabel(t) }}
            </option>
          </optgroup>
        </select>
        <span class="studio-event-row__icon" :class="triggerIcon(ev.trigger)" aria-hidden="true" />
        <button type="button" class="studio-icon-btn studio-event-row__del" title="删除事件" @click="removeEvent(ei)">
          <span class="i-lucide-trash-2" />
        </button>
      </div>
      <div
        v-if="ev.trigger === 'hover' || ev.trigger === 'delay' || ev.trigger === 'longPress'"
        class="studio-event-action__params"
      >
        <span class="studio-prop__label">时长</span>
        <input
          class="studio-input studio-input--num"
          type="number"
          min="0"
          :value="typeof ev.triggerParam === 'number' ? ev.triggerParam : 200"
          @change="onTriggerParam(ei, $event)"
        />
        <span class="studio-prop__label">ms</span>
      </div>

      <div v-for="(act, ai) in ev.actions" :key="act.id ?? ai" class="studio-event-action">
        <div class="studio-event-action__head">
          <select class="studio-select" :value="act.type" @change="onActionTypeChange(ei, ai, $event)">
            <optgroup v-for="g in actionGroups" :key="g.id" :label="g.label">
              <option
                v-for="t in g.actions"
                :key="t"
                :value="t"
                :disabled="isLowcodeStub(t)"
                :title="isLowcodeStub(t) ? '预览壳尚未接入该动作' : undefined"
              >
                {{ actionLabel(t) }}
              </option>
            </optgroup>
          </select>
          <span v-if="isLowcodeStub(act.type)" class="studio-event-unset" title="预览壳尚未接入">未实现</span>
          <span v-else-if="isActionIncomplete(act)" class="studio-event-unset" title="参数未设置完整">
            未设置
            <span class="i-lucide-info" />
          </span>
          <button type="button" class="studio-icon-btn" title="删除动作" @click="removeAction(ei, ai)">
            <span class="i-lucide-trash-2" />
          </button>
        </div>

        <!-- 参数行：按动作类型展开 -->
        <div v-if="act.type === 'navigate'" class="studio-event-action__params">
          <select
            class="studio-select"
            :value="act.targetId ?? ''"
            @change="onSelectStr(ei, ai, 'targetId', $event, '目标页面')"
          >
            <option value="">选择页面</option>
            <option v-for="p in pages" :key="p.id" :value="p.id">{{ p.name }}</option>
          </select>
          <select
            class="studio-select"
            :value="transitionOf(act).type"
            title="过渡类型"
            @change="onTransitionField(ei, ai, 'type', $event)"
          >
            <option value="instant">即时</option>
            <option value="dissolve">溶解</option>
            <option value="slide">滑动</option>
            <option value="scale">缩放</option>
            <option value="smartAnimate">智能动画</option>
          </select>
          <input
            v-if="transitionOf(act).type !== 'instant'"
            class="studio-input studio-input--num"
            type="number"
            min="0"
            max="5000"
            :value="transitionOf(act).durationMs"
            title="时长 ms"
            @change="onTransitionField(ei, ai, 'durationMs', $event)"
          />
          <select
            v-if="transitionOf(act).type !== 'instant'"
            class="studio-select"
            :value="transitionOf(act).easing"
            title="缓动"
            @change="onTransitionField(ei, ai, 'easing', $event)"
          >
            <option value="linear">linear</option>
            <option value="ease-in">ease-in</option>
            <option value="ease-out">ease-out</option>
            <option value="ease-in-out">ease-in-out</option>
            <option value="spring">spring</option>
          </select>
          <select
            v-if="transitionOf(act).type === 'slide'"
            class="studio-select"
            :value="transitionOf(act).direction ?? 'left'"
            title="滑动方向"
            @change="onTransitionField(ei, ai, 'direction', $event)"
          >
            <option value="left">左</option>
            <option value="right">右</option>
            <option value="top">上</option>
            <option value="bottom">下</option>
          </select>
        </div>
        <div v-else-if="act.type === 'back'" class="studio-event-action__params">
          <select
            class="studio-select"
            :value="transitionOf(act).type"
            @change="onTransitionField(ei, ai, 'type', $event)"
          >
            <option value="instant">即时</option>
            <option value="dissolve">溶解</option>
            <option value="slide">滑动</option>
            <option value="scale">缩放</option>
            <option value="smartAnimate">智能动画</option>
          </select>
          <input
            v-if="transitionOf(act).type !== 'instant'"
            class="studio-input studio-input--num"
            type="number"
            min="0"
            max="5000"
            :value="transitionOf(act).durationMs"
            title="时长 ms"
            @change="onTransitionField(ei, ai, 'durationMs', $event)"
          />
          <select
            v-if="transitionOf(act).type !== 'instant'"
            class="studio-select"
            :value="transitionOf(act).easing"
            @change="onTransitionField(ei, ai, 'easing', $event)"
          >
            <option value="linear">linear</option>
            <option value="ease-in">ease-in</option>
            <option value="ease-out">ease-out</option>
            <option value="ease-in-out">ease-in-out</option>
            <option value="spring">spring</option>
          </select>
          <select
            v-if="transitionOf(act).type === 'slide'"
            class="studio-select"
            :value="transitionOf(act).direction ?? 'left'"
            title="滑动方向"
            @change="onTransitionField(ei, ai, 'direction', $event)"
          >
            <option value="left">左</option>
            <option value="right">右</option>
            <option value="top">上</option>
            <option value="bottom">下</option>
          </select>
        </div>
        <div v-else-if="act.type === 'openUrl'" class="studio-event-action__params">
          <input
            class="studio-input"
            type="url"
            placeholder="https://"
            :value="act.url ?? ''"
            @change="onSelectStr(ei, ai, 'url', $event, '链接')"
          />
        </div>
        <div v-else-if="act.type === 'wait'" class="studio-event-action__params">
          <input
            class="studio-input studio-input--num"
            type="number"
            min="0"
            :value="act.delayMs ?? 0"
            @change="onDelay(ei, ai, $event)"
          />
          <span class="studio-prop__label">ms</span>
        </div>
        <div
          v-else-if="
            act.type === 'showHide' ||
            act.type === 'scrollTo' ||
            act.type === 'openOverlay' ||
            act.type === 'swapOverlay' ||
            act.type === 'focus' ||
            act.type === 'setText' ||
            act.type === 'setImage' ||
            act.type === 'mediaPlay' ||
            act.type === 'enableDisable' ||
            act.type === 'setSelected' ||
            act.type === 'setOpacity' ||
            act.type === 'changeVariant' ||
            act.type === 'resize' ||
            act.type === 'move' ||
            act.type === 'rotate' ||
            act.type === 'zOrder'
          "
          class="studio-event-action__params"
        >
          <input
            class="studio-input"
            type="text"
            placeholder="目标节点 id"
            :value="act.targetId ?? ''"
            @change="onSelectStr(ei, ai, 'targetId', $event, '目标节点')"
          />
          <template v-if="act.type === 'openOverlay' || act.type === 'swapOverlay'">
            <select
              class="studio-select"
              :value="transitionOf(act).type"
              title="浮层过渡"
              @change="onTransitionField(ei, ai, 'type', $event)"
            >
              <option value="instant">即时</option>
              <option value="dissolve">淡入</option>
              <option value="scale">缩放</option>
            </select>
            <input
              v-if="transitionOf(act).type !== 'instant'"
              class="studio-input studio-input--num"
              type="number"
              min="0"
              max="5000"
              :value="transitionOf(act).durationMs"
              title="时长 ms"
              @change="onTransitionField(ei, ai, 'durationMs', $event)"
            />
          </template>
          <select
            v-if="act.type === 'showHide'"
            class="studio-select"
            :value="act.mode ?? 'toggle'"
            @change="onMode(ei, ai, $event)"
          >
            <option value="show">显示</option>
            <option value="hide">隐藏</option>
            <option value="toggle">切换</option>
          </select>
          <select
            v-else-if="act.type === 'focus'"
            class="studio-select"
            :value="act.mode ?? 'focus'"
            @change="onMode(ei, ai, $event)"
          >
            <option value="focus">聚焦</option>
            <option value="blur">失焦</option>
          </select>
        </div>
        <div v-else-if="act.type === 'setVariable'" class="studio-event-action__params">
          <input
            class="studio-input"
            type="text"
            placeholder="变量名"
            :value="act.variable?.id ?? ''"
            @change="onVarName(ei, ai, $event)"
          />
          <input
            class="studio-input"
            type="text"
            placeholder="值"
            :value="act.variable?.value ?? ''"
            @change="onVarValue(ei, ai, $event)"
          />
        </div>
        <div v-else-if="act.type === 'setVariableMode'" class="studio-event-action__params">
          <input
            class="studio-input"
            type="text"
            placeholder="模式 id（如 light / dark）"
            :value="typeof act.params?.modeId === 'string' ? act.params.modeId : ''"
            @change="onParamStr(ei, ai, 'modeId', $event, '变量模式')"
          />
        </div>
        <div
          v-else-if="act.type === 'conditional'"
          class="studio-event-action__params studio-event-action__params--cond"
        >
          <ConditionBuilder
            :branches="act.conditions?.length ? act.conditions : defaultConditionalBranches()"
            :action-groups="conditionActionGroups"
            :pages="pages"
            @change="(branches, label) => onConditionsChange(ei, ai, branches, label)"
          />
        </div>
        <div v-else-if="act.type === 'raiseEvent'" class="studio-event-action__params">
          <input
            class="studio-input"
            type="text"
            placeholder="事件名"
            :value="act.eventName ?? ''"
            @change="onSelectStr(ei, ai, 'eventName', $event, '事件名')"
          />
        </div>
        <div v-else-if="act.type === 'toast'" class="studio-event-action__params">
          <input
            class="studio-input"
            type="text"
            placeholder="提示文案"
            :value="typeof act.params?.message === 'string' ? act.params.message : ''"
            @change="onToastMsg(ei, ai, $event)"
          />
        </div>
        <div
          v-else-if="act.type === 'openDrawer' || act.type === 'refreshComponent' || act.type === 'submitForm'"
          class="studio-event-action__params"
        >
          <input
            class="studio-input"
            type="text"
            placeholder="目标节点 id"
            :value="act.targetId ?? ''"
            @change="onSelectStr(ei, ai, 'targetId', $event, '目标节点')"
          />
        </div>
      </div>

      <button type="button" class="studio-event-add-action" @click="addAction(ei)">＋ 添加动作</button>
    </div>

    <button v-if="view.events.length" type="button" class="studio-event-add" @click="addEvent">＋ 添加交互</button>
  </div>
</template>

<style scoped>
.studio-event-panel__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.studio-event-panel__head .studio-group__title {
  margin: 0;
  flex: 1;
}
.studio-event-panel__lowcode {
  border: 1px solid var(--studio-border, #e5e7eb);
  border-radius: 4px;
  padding: 2px 6px;
  background: transparent;
  cursor: pointer;
  font-size: 11px;
}
.studio-event-panel__lowcode.is-on {
  border-color: #2563eb;
  color: #2563eb;
}
.studio-event-row {
  margin: 8px 0;
  padding: 8px;
  border: 1px solid var(--studio-border, #e5e7eb);
  border-radius: 6px;
  background: var(--studio-surface-2, transparent);
}
.studio-event-row__main {
  display: flex;
  align-items: center;
  gap: 6px;
}
.studio-event-row__trigger {
  flex: 1;
  min-width: 0;
}
.studio-event-row__icon {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
  opacity: 0.7;
}
.studio-event-row__del {
  opacity: 0;
}
.studio-event-row:hover .studio-event-row__del {
  opacity: 1;
}
.studio-event-action {
  margin-top: 8px;
  padding-left: 8px;
  border-left: 2px solid var(--studio-border, #e5e7eb);
}
.studio-event-action__head {
  display: flex;
  align-items: center;
  gap: 6px;
}
.studio-event-action__head .studio-select {
  flex: 1;
  min-width: 0;
}
.studio-event-action__params {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 6px;
  align-items: center;
}
.studio-event-action__params .studio-input,
.studio-event-action__params .studio-select {
  flex: 1;
  min-width: 80px;
}
.studio-event-action__params--cond {
  flex-direction: column;
  align-items: stretch;
}
.studio-event-unset {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 11px;
  color: #c2410c;
  white-space: nowrap;
}
.studio-event-add,
.studio-event-add-action {
  display: block;
  width: 100%;
  margin-top: 6px;
  padding: 4px 8px;
  border: none;
  background: transparent;
  color: var(--studio-fg-muted, #6b7280);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.studio-event-add:hover,
.studio-event-add-action:hover {
  color: var(--studio-fg, #111);
}
.studio-event-add-gate {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  margin: 8px 0;
  padding: 8px 10px;
  border: 1px solid var(--studio-border, #e5e7eb);
  border-radius: 6px;
  background: var(--studio-surface, #fff);
  color: var(--studio-fg-muted, #9ca3af);
  font-size: 13px;
  cursor: pointer;
}
.studio-event-add-gate:disabled {
  cursor: not-allowed;
  opacity: 0.85;
}
.studio-event-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 28px 16px 20px;
  text-align: center;
}
.studio-event-empty__icon {
  width: 40px;
  height: 40px;
  color: #60a5fa;
}
.studio-event-empty__text {
  margin: 0;
  max-width: 220px;
  color: var(--studio-fg-muted, #6b7280);
  font-size: 12px;
  line-height: 1.5;
}
</style>
