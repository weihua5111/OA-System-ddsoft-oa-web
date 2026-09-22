<script setup lang="ts">
/**
 * 事件调试浮层（文档 34 §10.7 / E7-T14）。
 *
 * 意图：检查器（选中节点/页面事件摘要）+ 日志（单调序号）+ 命中可视化开关。
 * 断点/单步二期不做。20260923-chenweihua
 */

import { computed, onMounted, onUnmounted, ref } from 'vue';
import { clearEventLog, listEventLog, subscribeEventLog, type EventLogEntry } from '../core/event/debugLog';
import { summarizeEvents } from '../core/event/summarize';
import { capabilityOf } from '../core/event/triggers';
import { useDocumentStore, useSelectionStore, useUiStore } from '../stores';

defineOptions({ name: 'StudioEventDebugPanel' });

const emit = defineEmits<{
  (e: 'close'): void;
}>();

const document = useDocumentStore();
const selection = useSelectionStore();
const ui = useUiStore();

const logTick = ref(0);
let unsub: (() => void) | null = null;

onMounted(() => {
  unsub = subscribeEventLog(() => {
    logTick.value += 1;
  });
});
onUnmounted(() => {
  unsub?.();
});

const logs = computed(() => {
  void logTick.value;
  return [...listEventLog()].reverse();
});

const inspector = computed(() => {
  const ids = [...selection.selectedIds];
  if (ids.length === 1) {
    const node = document.orderedComponents.find(n => n.id === ids[0]);
    if (node && capabilityOf(node)) {
      return {
        title: `节点 · ${node.name || node.id}`,
        rows: summarizeEvents(node.events)
      };
    }
    if (node && !capabilityOf(node)) {
      return { title: '节点无事件面', rows: [] };
    }
  }
  if (ids.length > 1) {
    return { title: '多选不支持检查器', rows: [] };
  }
  const page = document.currentPage;
  return {
    title: page ? `页面 · ${page.name}` : '页面事件',
    rows: summarizeEvents(page?.events)
  };
});

function formatVars(entry: EventLogEntry): string {
  const keys = Object.keys(entry.variables);
  if (!keys.length) return '—';
  return keys
    .slice(0, 6)
    .map(k => `${k}=${String(entry.variables[k])}`)
    .join(' · ');
}

function onClear() {
  clearEventLog();
}
</script>

<template>
  <aside class="studio-event-debug" role="complementary" aria-label="事件调试">
    <header class="studio-event-debug__head">
      <span class="i-lucide-bug studio-event-debug__icon" aria-hidden="true" />
      <span class="studio-event-debug__title">事件调试</span>
      <button
        type="button"
        class="studio-event-debug__chip"
        :class="{ 'is-on': ui.eventHitViz }"
        title="高亮可交互节点"
        @click="ui.toggleEventHitViz()"
      >
        命中区
      </button>
      <button type="button" class="studio-event-debug__close" title="关闭" @click="emit('close')">
        <span class="i-lucide-x" />
      </button>
    </header>

    <section class="studio-event-debug__sec">
      <h5 class="studio-event-debug__h">检查器</h5>
      <p class="studio-event-debug__sub">{{ inspector.title }}</p>
      <p v-if="!inspector.rows.length" class="studio-event-debug__empty">无事件</p>
      <ul v-else class="studio-event-debug__list">
        <li v-for="row in inspector.rows" :key="row.id">
          <span :class="{ 'is-off': !row.enabled }">{{ row.triggerLabel }}</span>
          <span class="studio-event-debug__acts">{{ row.actionLabels.join(' → ') || '（无动作）' }}</span>
        </li>
      </ul>
    </section>

    <section class="studio-event-debug__sec">
      <div class="studio-event-debug__log-head">
        <h5 class="studio-event-debug__h">日志</h5>
        <button type="button" class="studio-text-btn" @click="onClear">清空</button>
      </div>
      <p v-if="!logs.length" class="studio-event-debug__empty">预览触发后在此显示（序号单调递增）</p>
      <ul v-else class="studio-event-debug__log">
        <li v-for="e in logs" :key="e.seq">
          <span class="studio-event-debug__seq">#{{ e.seq }}</span>
          <span>{{ e.kind }}/{{ e.trigger }}</span>
          <span v-if="e.nodeId" class="studio-event-debug__nid">{{ e.nodeId }}</span>
          <span class="studio-event-debug__acts">{{ e.actionTypes.join(',') || '—' }}</span>
          <span class="studio-event-debug__vars">{{ formatVars(e) }}</span>
        </li>
      </ul>
    </section>
  </aside>
</template>

<style scoped>
.studio-event-debug {
  position: fixed;
  right: 16px;
  bottom: 56px;
  z-index: 80;
  width: min(360px, calc(100vw - 32px));
  max-height: min(420px, 50vh);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--studio-border, #e5e7eb);
  border-radius: 8px;
  background: var(--studio-surface, #fff);
  box-shadow: 0 8px 24px rgb(0 0 0 / 12%);
  font-size: 12px;
}
.studio-event-debug__head {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 10px;
  border-bottom: 1px solid var(--studio-border, #e5e7eb);
}
.studio-event-debug__title {
  font-weight: 600;
  flex: 1;
}
.studio-event-debug__chip {
  border: 1px solid var(--studio-border, #e5e7eb);
  border-radius: 4px;
  padding: 2px 6px;
  background: transparent;
  cursor: pointer;
  font-size: 11px;
}
.studio-event-debug__chip.is-on {
  border-color: #2563eb;
  color: #2563eb;
}
.studio-event-debug__close {
  border: none;
  background: transparent;
  cursor: pointer;
  padding: 2px;
}
.studio-event-debug__sec {
  padding: 8px 10px;
  overflow: auto;
  flex: 1;
  min-height: 0;
}
.studio-event-debug__sec + .studio-event-debug__sec {
  border-top: 1px solid var(--studio-border, #e5e7eb);
}
.studio-event-debug__h {
  margin: 0 0 4px;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--studio-fg-muted, #6b7280);
}
.studio-event-debug__sub {
  margin: 0 0 6px;
  font-weight: 500;
}
.studio-event-debug__empty {
  margin: 0;
  color: var(--studio-fg-muted, #6b7280);
}
.studio-event-debug__list,
.studio-event-debug__log {
  margin: 0;
  padding: 0;
  list-style: none;
}
.studio-event-debug__list li,
.studio-event-debug__log li {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 8px;
  padding: 4px 0;
  border-bottom: 1px solid var(--studio-border-subtle, #f3f4f6);
}
.studio-event-debug__acts {
  color: var(--studio-fg-muted, #6b7280);
}
.studio-event-debug__seq {
  font-variant-numeric: tabular-nums;
  color: #2563eb;
  min-width: 2.5em;
}
.studio-event-debug__nid {
  font-family: ui-monospace, monospace;
  font-size: 11px;
}
.studio-event-debug__vars {
  flex-basis: 100%;
  color: var(--studio-fg-muted, #6b7280);
  font-size: 11px;
}
.is-off {
  opacity: 0.45;
  text-decoration: line-through;
}
.studio-event-debug__log-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
</style>
