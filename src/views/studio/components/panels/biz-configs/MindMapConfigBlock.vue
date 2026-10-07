<!--
  2026-10-07 chenweihua
  MindMapConfigBlock — 思维导图设置块
  对齐 design MindMapViewer 外部 props：problem 中心问题 + leftCauses/rightCauses 左右原因
  （原因含 name 与 subs 子原因列表，逐条可增删改名）。
  契约键 config.problem / leftCauses / rightCauses；viewer 已支持读取，保存即时生效。
-->
<script setup lang="ts">
import { ref, watch } from 'vue';
import type { BusinessComponentConfig } from '../../../types/business';

const props = defineProps<{
  config: BusinessComponentConfig;
}>();

const emit = defineEmits<{
  (e: 'commit', patch: Record<string, unknown>): void;
}>();

type Cause = { name: string; subs?: string[] };

type MindMapCfg = {
  problem?: string;
  leftCauses?: Cause[];
  rightCauses?: Cause[];
};

const cfg = () => props.config as unknown as MindMapCfg;

const problem = ref(cfg().problem ?? '');
const left = ref<Cause[]>(structuredClone(cfg().leftCauses ?? []));
const right = ref<Cause[]>(structuredClone(cfg().rightCauses ?? []));

watch(
  () => props.config,
  val => {
    const c = val as unknown as MindMapCfg;
    problem.value = c.problem ?? '';
    left.value = structuredClone(c.leftCauses ?? []);
    right.value = structuredClone(c.rightCauses ?? []);
  }
);

function commit(patch: Record<string, unknown>) {
  emit('commit', patch);
}

function onProblem(val: string) {
  problem.value = val;
  commit({ problem: val });
}

function addCause(side: 'leftCauses' | 'rightCauses') {
  const list = side === 'leftCauses' ? left : right;
  list.value.push({ name: '', subs: [] });
  emitList(side);
}

function removeCause(side: 'leftCauses' | 'rightCauses', i: number) {
  const list = side === 'leftCauses' ? left : right;
  list.value.splice(i, 1);
  emitList(side);
}

function causeName(side: 'leftCauses' | 'rightCauses', i: number, val: string) {
  const list = side === 'leftCauses' ? left : right;
  const item = list.value[i];
  if (!item) return;
  item.name = val;
  emitList(side);
}

function addSub(side: 'leftCauses' | 'rightCauses', i: number) {
  const list = side === 'leftCauses' ? left : right;
  const item = list.value[i];
  if (!item) return;
  item.subs = [...(item.subs ?? []), ''];
  emitList(side);
}

function removeSub(side: 'leftCauses' | 'rightCauses', i: number, si: number) {
  const list = side === 'leftCauses' ? left : right;
  const item = list.value[i];
  if (!item) return;
  item.subs = (item.subs ?? []).filter((_, k) => k !== si);
  emitList(side);
}

function subName(side: 'leftCauses' | 'rightCauses', i: number, si: number) {
  return (ev: Event) => {
    const item = (side === 'leftCauses' ? left : right).value[i];
    if (!item) return;
    const next = [...(item.subs ?? [])];
    next[si] = (ev.target as HTMLInputElement).value;
    item.subs = next;
    emitList(side);
  };
}

function emitList(side: 'leftCauses' | 'rightCauses') {
  commit({
    [side]: structuredClone(side === 'leftCauses' ? left.value : right.value)
  });
}
</script>

<template>
  <div>
    <!-- 中心问题 -->
    <div class="bcfg-field">
      <label class="bcfg-label">中心问题</label>
      <input
        type="text"
        class="bcfg-input"
        :value="problem"
        placeholder="请输入中心问题"
        @input="onProblem(($event.target as HTMLInputElement).value)"
      />
    </div>

    <!-- 左侧原因 -->
    <div class="bcfg-field">
      <div class="bcfg-row mindmap-config__row-between">
        <label class="bcfg-label mindmap-config__label-flat">左侧原因</label>
        <button type="button" class="bcfg-list-add" @click="addCause('leftCauses')">+ 添加</button>
      </div>
      <div v-for="(c, i) in left" :key="'L' + i" class="mindmap-config__cause">
        <div class="bcfg-row">
          <input
            type="text"
            class="bcfg-input"
            :value="c.name"
            placeholder="原因名称"
            @input="causeName('leftCauses', i, ($event.target as HTMLInputElement).value)"
          />
          <button type="button" class="bcfg-list-action" @click="removeCause('leftCauses', i)">删除</button>
        </div>
        <div class="mindmap-config__subs">
          <div v-for="(sub, si) in c.subs ?? []" :key="si" class="bcfg-row">
            <input
              type="text"
              class="bcfg-input"
              :value="sub"
              placeholder="子原因"
              @input="subName('leftCauses', i, si)"
            />
            <button type="button" class="bcfg-list-action" @click="removeSub('leftCauses', i, si)">×</button>
          </div>
          <button type="button" class="bcfg-list-add" @click="addSub('leftCauses', i)">+ 子原因</button>
        </div>
      </div>
    </div>

    <!-- 右侧原因 -->
    <div class="bcfg-field">
      <div class="bcfg-row mindmap-config__row-between">
        <label class="bcfg-label mindmap-config__label-flat">右侧原因</label>
        <button type="button" class="bcfg-list-add" @click="addCause('rightCauses')">+ 添加</button>
      </div>
      <div v-for="(c, i) in right" :key="'R' + i" class="mindmap-config__cause">
        <div class="bcfg-row">
          <input
            type="text"
            class="bcfg-input"
            :value="c.name"
            placeholder="原因名称"
            @input="causeName('rightCauses', i, ($event.target as HTMLInputElement).value)"
          />
          <button type="button" class="bcfg-list-action" @click="removeCause('rightCauses', i)">删除</button>
        </div>
        <div class="mindmap-config__subs">
          <div v-for="(sub, si) in c.subs ?? []" :key="si" class="bcfg-row">
            <input
              type="text"
              class="bcfg-input"
              :value="sub"
              placeholder="子原因"
              @input="subName('rightCauses', i, si)"
            />
            <button type="button" class="bcfg-list-action" @click="removeSub('rightCauses', i, si)">×</button>
          </div>
          <button type="button" class="bcfg-list-add" @click="addSub('rightCauses', i)">+ 子原因</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.mindmap-config__row-between {
  justify-content: space-between;
}
.mindmap-config__label-flat {
  margin: 0;
}
.mindmap-config__cause {
  margin-top: 8px;
  padding: 8px;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
}
.mindmap-config__subs {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 8px;
}
.mindmap-config__subs .bcfg-list-add {
  align-self: flex-start;
}
</style>
