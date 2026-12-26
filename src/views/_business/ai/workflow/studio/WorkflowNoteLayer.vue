<script setup lang="ts">
/**
 * 画布便签层：便签随画布缩放平移，可拖动位置、编辑文本与删除。20261223-chenweihua
 */
import { onBeforeUnmount, ref } from 'vue';
import { NIcon } from 'naive-ui';
import { CloseOutline } from '@vicons/ionicons5';
import type { EditorNote } from '../types';

const props = defineProps<{
  notes: EditorNote[];
  viewport: { x: number; y: number; zoom: number };
  canEdit: boolean;
  selectedId?: string;
}>();

const emit = defineEmits<{
  'update-note': [id: string, patch: Partial<EditorNote>];
  'delete-note': [id: string];
  select: [id: string];
}>();

const dragging = ref<{ id: string; startX: number; startY: number; noteX: number; noteY: number } | null>(null);

function startDrag(event: MouseEvent, note: EditorNote): void {
  if (!props.canEdit) return;
  event.preventDefault();
  event.stopPropagation();
  emit('select', note.id);
  dragging.value = { id: note.id, startX: event.clientX, startY: event.clientY, noteX: note.x, noteY: note.y };
  window.addEventListener('mousemove', onDrag);
  window.addEventListener('mouseup', stopDrag);
}

function onDrag(event: MouseEvent): void {
  const drag = dragging.value;
  if (!drag) return;
  const zoom = props.viewport.zoom || 1;
  emit('update-note', drag.id, {
    x: Math.round(drag.noteX + (event.clientX - drag.startX) / zoom),
    y: Math.round(drag.noteY + (event.clientY - drag.startY) / zoom)
  });
}

function stopDrag(): void {
  dragging.value = null;
  window.removeEventListener('mousemove', onDrag);
  window.removeEventListener('mouseup', stopDrag);
}

onBeforeUnmount(stopDrag);
</script>

<template>
  <div
    class="wf-note-layer"
    :style="{ transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})` }"
  >
    <div
      v-for="note in notes"
      :key="note.id"
      class="wf-note"
      :class="{ 'is-active': selectedId === note.id }"
      :style="{ left: `${note.x}px`, top: `${note.y}px`, width: `${note.width}px`, height: `${note.height}px` }"
      @mousedown.stop="emit('select', note.id)"
    >
      <div class="wf-note-head" @mousedown="startDrag($event, note)">
        <span>便签</span>
        <button v-if="canEdit" type="button" title="删除便签" @mousedown.stop @click.stop="emit('delete-note', note.id)">
          <NIcon :size="12"><CloseOutline /></NIcon>
        </button>
      </div>
      <textarea
        class="wf-note-text"
        :value="note.text"
        :readonly="!canEdit"
        placeholder="记录设计说明、待办或备注…"
        @mousedown.stop
        @input="emit('update-note', note.id, { text: ($event.target as HTMLTextAreaElement).value })"
      />
    </div>
  </div>
</template>

<style scoped>
.wf-note-layer {
  position: absolute;
  left: 0;
  top: 0;
  transform-origin: 0 0;
  pointer-events: none;
  z-index: 4;
}
.wf-note {
  position: absolute;
  display: flex;
  flex-direction: column;
  pointer-events: auto;
  border-radius: 10px;
  border: 1px solid rgb(var(--warning-color) / 42%);
  background: rgb(var(--warning-color) / 10%);
  box-shadow: 0 4px 14px rgb(var(--base-text-color) / 10%);
  overflow: hidden;
}
.wf-note.is-active { border-color: rgb(var(--warning-color)); box-shadow: 0 0 0 2px rgb(var(--warning-color) / 18%); }
.wf-note-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 8px;
  font-size: 10px;
  font-weight: 600;
  color: rgb(var(--warning-color));
  cursor: move;
  user-select: none;
}
.wf-note-head button {
  width: 18px;
  height: 18px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: inherit;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.wf-note-head button:hover { background: rgb(var(--warning-color) / 15%); }
.wf-note-text {
  flex: 1;
  width: 100%;
  border: 0;
  outline: none;
  resize: none;
  padding: 0 8px 8px;
  background: transparent;
  color: rgb(var(--base-text-color) / 82%);
  font-size: 11px;
  line-height: 17px;
  font-family: inherit;
}
</style>