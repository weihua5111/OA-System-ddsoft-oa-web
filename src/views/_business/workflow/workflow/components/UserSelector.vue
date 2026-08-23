<script setup lang="ts">
/**
 * 工作流模块用户选择器（兼容适配层）
 *
 * 背景：
 *   本文件原为旧版 Naive UI 实现，在 20260802 的选择器统一改造中被移除，
 *   但 workflow 模块内仍有 3 处引用（components/index.ts 亦对外导出），导致构建失败。
 *   现重建为薄适配层，内部复用统一后的设计器版 UserSelector
 *   （@/views/design/components/UserSelector/index.vue），对外保持旧版调用契约不变。
 *
 * 对外契约（与旧版一致，调用方无需改动）：
 *   - show()                      无参打开        —— EntrustSelector.vue
 *   - show(users: UserItem[])     带预选用户打开   —— CreateGroup.vue
 *   - show(cb: (users) => void)   回调式打开      —— monitor/index.vue
 *   - @ok(users)                  确认事件
 *   - @cancel                     取消事件
 *   - props: visible / multiple / limit / autoLoad
 *
 * 说明：
 *   1. visible 仅作声明以避免 attr 透传警告，显示时机完全由 show() 控制。
 *      （EntrustSelector 中的 v-model:visible 绑的是其自身弹窗状态，不应驱动本选择器打开）
 *   2. multiple / autoLoad 为旧版遗留 props，设计器版通过 limit 表达单/多选，故接收后忽略。
 *   3. 回调与 @ok 同时生效：回调用于 monitor 的命令式流程，@ok 用于声明式流程。
 */
import { ref } from 'vue';
import DesignUserSelector from '@/views/design/components/UserSelector/index.vue';

/** 设计器版返回的用户结构（仅取本层需要的字段） */
interface RawUser {
  id: string | number;
  key?: string | number;
  name: string;
  photo?: string;
  loginame?: string;
  loginName?: string;
  dept?: string;
  deptName?: string;
  position?: string;
}

/** 归一化后向调用方暴露的用户结构，同时满足 monitor / CreateGroup / EntrustSelector 三方字段期望 */
interface NormalizedUser extends RawUser {
  key: string;
  userId: string;
  loginName: string;
  deptName?: string;
}

type SelectCallback = (users: NormalizedUser[]) => void;

withDefaults(
  defineProps<{
    /** 旧版遗留：外层弹窗显隐状态，不驱动本组件打开 */
    visible?: boolean;
    /** 旧版遗留：设计器版以 limit 表达单/多选 */
    multiple?: boolean;
    /** 选择上限，0 表示不限 */
    limit?: number;
    /** 旧版遗留：设计器版打开即加载 */
    autoLoad?: boolean;
  }>(),
  { visible: false, multiple: false, limit: 0, autoLoad: false }
);

const emit = defineEmits<{
  (e: 'ok', users: NormalizedUser[]): void;
  (e: 'cancel'): void;
  (e: 'update:visible', value: boolean): void;
}>();

const innerRef = ref<InstanceType<typeof DesignUserSelector> | null>(null);

/** show(callback) 形态下暂存的回调，确认后消费一次 */
const pendingCallback = ref<SelectCallback | null>(null);

/**
 * 字段归一化：设计器版以 id/loginame 为准，
 * 旧版调用方按 key/userId/loginName/deptName 读取，此处补齐别名。
 */
function normalize(users: RawUser[]): NormalizedUser[] {
  return (users || []).map(item => {
    const id = String(item.id ?? item.key ?? '');
    return {
      ...item,
      key: id,
      userId: id,
      loginName: item.loginName ?? item.loginame ?? '',
      deptName: item.deptName ?? item.dept
    };
  });
}

/**
 * 打开选择器。
 * @param arg 省略 = 空选打开；数组 = 带预选用户打开；函数 = 回调式打开
 */
function show(arg?: SelectCallback | RawUser[]) {
  if (typeof arg === 'function') {
    pendingCallback.value = arg;
    innerRef.value?.show([]);
    return;
  }

  pendingCallback.value = null;
  innerRef.value?.show(Array.isArray(arg) ? (arg as any[]) : []);
}

function handleConfirm(users: RawUser[]) {
  const normalized = normalize(users);

  // 回调式优先消费，用完即清，避免影响后续声明式调用
  if (pendingCallback.value) {
    const cb = pendingCallback.value;
    pendingCallback.value = null;
    cb(normalized);
  }

  emit('ok', normalized);
}

function handleCancel() {
  pendingCallback.value = null;
  emit('cancel');
}

defineExpose({ show });
</script>

<template>
  <DesignUserSelector ref="innerRef" :limit="limit" @confirm="handleConfirm" @cancel="handleCancel" />
</template>
