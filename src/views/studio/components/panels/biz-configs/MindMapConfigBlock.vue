<!--
  2026-10-08 chenweihua
  MindMapConfigBlock — 思维导图设置块
  对齐 design MindMapViewer 外部 props：problem 中心问题 + leftCauses/rightCauses 左右原因
  （原因含 name 与 subs 子原因列表，逐条可增删改名）。
  契约键 config.problem / leftCauses / rightCauses；viewer 已支持读取，保存即时生效。
  布局：config-row 行式（label 左 70px 右对齐），控件全部替换为 naive-ui（NInput/NButton）。
-->
<script setup lang="ts">
import { ref, watch } from 'vue';
import { NButton, NInput } from 'naive-ui';
import type { BusinessComponentConfig } from '../../../types/business';
import { deepToRaw } from '../../../utils/biz/safeClone';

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
const left = ref<Cause[]>(deepToRaw(cfg().leftCauses ?? []));
const right = ref<Cause[]>(deepToRaw(cfg().rightCauses ?? []));

watch(
  () => props.config,
  val => {
    const c = val as unknown as MindMapCfg;
    problem.value = c.problem ?? '';
    left.value = deepToRaw(c.leftCauses ?? []);
    right.value = deepToRaw(c.rightCauses ?? []);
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
    [side]: deepToRaw(side === 'leftCauses' ? left.value : right.value)
  });
}
</script>

<template>
  <div class="title-config title-config--single">
    <!-- 中心问题 -->
    <div class="config-row">
      <span class="config-label">中心问题：</span>
      <NInput :value="problem" size="small" placeholder="请输入中心问题" class="flex-1" @update:value="onProblem" />
    </div>

    <!-- 左侧原因 -->
    <div class="config-row">
      <span class="config-label">左侧原因：</span>
      <NButton size="small" @click="addCause('leftCauses')">+ 添加</NButton>
    </div>
    <template v-for="(c, i) in left" :key="'L' + i">
      <div class="config-row indent">
        <span class="config-label"></span>
        <NInput
          :value="c.name"
          size="small"
          placeholder="原因名称"
          class="flex-1"
          @update:value="val => causeName('leftCauses', i, val)"
        />
        <NButton size="small" text type="error" @click="removeCause('leftCauses', i)">删除</NButton>
      </div>
      <div v-for="(sub, si) in c.subs ?? []" :key="'s' + si" class="config-row indent-2">
        <span class="config-label"></span>
        <NInput
          :value="sub"
          size="small"
          placeholder="子原因"
          class="flex-1"
          @update:value="val => subName('leftCauses', i, si)({ target: { value: val } } as any)"
        />
        <NButton size="small" text type="error" @click="removeSub('leftCauses', i, si)">×</NButton>
      </div>
      <div class="config-row indent-2">
        <span class="config-label"></span>
        <NButton size="small" @click="addSub('leftCauses', i)">+ 子原因</NButton>
      </div>
    </template>

    <!-- 右侧原因 -->
    <div class="config-row">
      <span class="config-label">右侧原因：</span>
      <NButton size="small" @click="addCause('rightCauses')">+ 添加</NButton>
    </div>
    <template v-for="(c, i) in right" :key="'R' + i">
      <div class="config-row indent">
        <span class="config-label"></span>
        <NInput
          :value="c.name"
          size="small"
          placeholder="原因名称"
          class="flex-1"
          @update:value="val => causeName('rightCauses', i, val)"
        />
        <NButton size="small" text type="error" @click="removeCause('rightCauses', i)">删除</NButton>
      </div>
      <div v-for="(sub, si) in c.subs ?? []" :key="'s' + si" class="config-row indent-2">
        <span class="config-label"></span>
        <NInput
          :value="sub"
          size="small"
          placeholder="子原因"
          class="flex-1"
          @update:value="val => subName('rightCauses', i, si)({ target: { value: val } } as any)"
        />
        <NButton size="small" text type="error" @click="removeSub('rightCauses', i, si)">×</NButton>
      </div>
      <div class="config-row indent-2">
        <span class="config-label"></span>
        <NButton size="small" @click="addSub('rightCauses', i)">+ 子原因</NButton>
      </div>
    </template>
  </div>
</template>
