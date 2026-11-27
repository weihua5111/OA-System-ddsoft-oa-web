<script setup lang="ts">
// 20261127-chenweihua：人员选择器触发器——统一走 UserSelector 弹窗选人（最近/组织/群组/收藏），
// 不再用人员下拉（20260515 UserSelector 使用指南）。单选绑定 modelValue（string|null），
// 多选绑定 modelValues（string[]）+ multiple，两个 model 分开是为了让父级 v-model 类型精确。
// 触发区回显姓名：按需拉一次全量用户做 id→姓名映射，取不到时退化显示 id。
import { computed, ref, watch } from 'vue';
import { pmMetaApi } from '@/service/api/pm';
import type { PmUserOption } from '@/types/api/pm';
import UserSelector from '@/views/design/components/UserSelector/index.vue';

const props = withDefaults(
  defineProps<{
    /** 单选值（multiple 为 false 时使用） */
    modelValue?: string | null;
    /** 多选值（multiple 为 true 时使用） */
    modelValues?: string[];
    multiple?: boolean;
    disabled?: boolean;
    placeholder?: string;
    size?: 'small' | 'medium' | 'large';
  }>(),
  { modelValue: null, modelValues: () => [], multiple: false, disabled: false, placeholder: '选择人员', size: 'medium' }
);

const emit = defineEmits<{
  (e: 'update:modelValue', v: string | null): void;
  (e: 'update:modelValues', v: string[]): void;
}>();

/** 全量用户 id→姓名缓存：单个选择器实例只拉一次，回显姓名不重复请求 */
const nameCache = ref<Record<string, string>>({});
let nameTask: Promise<void> | null = null;

function ensureNames(): Promise<void> {
  if (nameTask) return nameTask;
  nameTask = (async () => {
    try {
      const list: PmUserOption[] = (await pmMetaApi.users()) || [];
      const map: Record<string, string> = {};
      list.forEach(u => {
        map[String(u.userId)] = u.nickName;
      });
      nameCache.value = map;
    } catch {
      nameTask = null; // 失败允许下次重试；取不到姓名时回显 id，不影响选择
    }
  })();
  return nameTask;
}

/** 单选/多选都归一成字符串 id 数组，回显与清除逻辑只维护一份 */
const ids = computed<string[]>(() => {
  if (props.multiple) return (props.modelValues || []).map(String);
  const v = props.modelValue;
  return v === null || v === undefined || v === '' ? [] : [String(v)];
});

const displayText = computed(() =>
  ids.value.length ? ids.value.map(id => nameCache.value[id] || id).join('、') : props.placeholder
);

watch(
  ids,
  v => {
    if (v.length) ensureNames();
  },
  { immediate: true }
);

const selectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

function open(): void {
  if (props.disabled) return;
  ensureNames();
  // 带入已选人员，UserSelector 内部按 id 去重
  selectorRef.value?.show(ids.value.map(id => ({ id, name: nameCache.value[id] || id })));
}

function onConfirm(users: { id: string | number; name: string }[]): void {
  if (props.multiple) {
    emit(
      'update:modelValues',
      users.map(u => String(u.id))
    );
    return;
  }
  emit('update:modelValue', users.length ? String(users[0].id) : null);
}

function clear(): void {
  if (props.multiple) {
    emit('update:modelValues', []);
    return;
  }
  emit('update:modelValue', null);
}
</script>

<template>
  <div class="pm-user-picker" :class="[`pm-user-picker--${size}`, { 'pm-user-picker--disabled': disabled }]">
    <button type="button" class="pm-user-picker__trigger" :disabled="disabled" :title="displayText" @click="open">
      <span class="pm-user-picker__text" :class="{ 'pm-user-picker__text--placeholder': !ids.length }">
        {{ displayText }}
      </span>
      <svg class="pm-user-picker__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
        <circle cx="12" cy="8" r="3.4" />
        <path d="M4.6 20c.9-3.7 3.9-5.7 7.4-5.7s6.5 2 7.4 5.7" />
      </svg>
    </button>
    <button v-if="ids.length && !disabled" type="button" class="pm-user-picker__clear" title="清空" @click.stop="clear">
      ×
    </button>
    <!-- 弹层嵌在下拉/弹窗里时层级需高于外层 naive 弹层，故给定 zIndex -->
    <UserSelector ref="selectorRef" :limit="multiple ? 0 : 1" :z-index="3000" @confirm="onConfirm" />
  </div>
</template>

<style scoped>
.pm-user-picker {
  position: relative;
  display: flex;
  align-items: center;
  width: 100%;
  min-width: 0;
  border: 1px solid var(--line-color);
  border-radius: 6px;
  background: var(--surface-bg-color);
  transition:
    border-color 0.15s,
    box-shadow 0.15s;
}

.pm-user-picker:hover {
  border-color: rgb(var(--primary-color));
}

.pm-user-picker--small {
  height: 28px;
}

.pm-user-picker--medium {
  height: 30px;
}

.pm-user-picker--large {
  height: 34px;
}

.pm-user-picker--disabled {
  background: var(--fill-2);
  opacity: 0.6;
  cursor: not-allowed;
}

.pm-user-picker__trigger {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  gap: 6px;
  min-width: 0;
  height: 100%;
  padding: 0 8px 0 12px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--text-1);
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}

.pm-user-picker--small .pm-user-picker__trigger {
  font-size: 12px;
}

.pm-user-picker--large .pm-user-picker__trigger {
  font-size: 14px;
}

.pm-user-picker__trigger:disabled {
  cursor: not-allowed;
}

.pm-user-picker__text {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.pm-user-picker__text--placeholder {
  color: var(--text-3);
}

.pm-user-picker__icon {
  flex: 0 0 auto;
  width: 14px;
  height: 14px;
  color: var(--text-3);
}

.pm-user-picker__clear {
  flex: 0 0 auto;
  width: 18px;
  height: 18px;
  margin-right: 6px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--fill-2);
  color: var(--text-2);
  font-size: 12px;
  line-height: 18px;
  cursor: pointer;
}

.pm-user-picker__clear:hover {
  background: var(--hover-bg-color);
  color: var(--text-1);
}
</style>
