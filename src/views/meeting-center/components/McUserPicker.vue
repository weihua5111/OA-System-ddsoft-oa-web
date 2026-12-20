<script setup lang="ts">
// 20261218-chenweihua：会议中心统一人员选择器（替代各处选人 NSelect / 手填姓名）。
// 依赖：design 版 UserSelector（docs/20260515-UserSelector 用户选择器使用指南.md）、auth store、demo/data（演示人员库）。
// 被依赖：meeting.vue / detail.vue / execute.vue / task.vue / reservation.vue / McTaskDrawer.vue。
// 约束：已登录（系统真实环境）一律走 UserSelector（ref + show() + @confirm，limit=1 单选 / 0 不限多选）；
//       会议中心是 DEV 免登录演示态，无 token 时调真实接口会 401，故未登录时降级为同交互的本地演示人员选择弹层。
import { computed, ref } from 'vue';
import { NButton, NInput, NModal } from 'naive-ui';
import { useAuthStore } from '@/store/modules/auth';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import { people } from '../demo/data';

const props = withDefaults(
  defineProps<{
    /** 单选为姓名串，多选为姓名数组 */
    modelValue: string | string[];
    multiple?: boolean;
    placeholder?: string;
    size?: 'small' | 'medium' | 'large';
    disabled?: boolean;
    /** 嵌在弹层内打开时传更高层级，避免被外层 NModal 盖住 */
    zIndex?: number;
  }>(),
  { multiple: false, placeholder: '选择人员', size: 'small', disabled: false, zIndex: 4000 }
);

const emit = defineEmits<{
  (e: 'update:modelValue', v: string | string[]): void;
  /** 选择完成（含部门），供表单联动部门字段 */
  (e: 'pick', users: PickedUser[]): void;
}>();

defineOptions({ name: 'McUserPicker' });

interface PickedUser {
  id: string;
  name: string;
  dept?: string;
}

const authStore = useAuthStore();
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

const selectedNames = computed<string[]>(() => {
  if (props.multiple) return Array.isArray(props.modelValue) ? props.modelValue : [];
  return typeof props.modelValue === 'string' && props.modelValue ? [props.modelValue] : [];
});
const displayText = computed(() => selectedNames.value.join('、'));

/* ---------------- 真实环境：UserSelector ---------------- */
function open(): void {
  if (props.disabled) return;
  if (authStore.isLogin) {
    // 单选不预选：UserSelector 单选 limit=1 时预选会占用唯一名额，必须先移除才能改选；
    // 多选带入已选姓名便于在「已选人员」面板回看/移除（回传时按姓名去重）。
    userSelectorRef.value?.show(props.multiple ? selectedNames.value.map(name => ({ id: name, name })) : []);
  } else {
    localSelected.value = [...selectedNames.value];
    localKeyword.value = '';
    showLocal.value = true;
  }
}

function applyPicked(list: PickedUser[]): void {
  // 按姓名去重（多选时预选条目与真实勾选条目可能同名）
  const seen = new Set<string>();
  const unique = list.filter(u => (seen.has(u.name) ? false : (seen.add(u.name), true)));
  emit('update:modelValue', props.multiple ? unique.map(u => u.name) : unique[0]?.name || '');
  emit('pick', unique);
}

function onUserConfirm(users: { id: string | number; name: string; dept?: string }[]): void {
  applyPicked(users.map(u => ({ id: String(u.id), name: u.name, dept: u.dept })));
}

/* ---------------- 演示环境：本地人员选择弹层 ---------------- */
const showLocal = ref(false);
const localKeyword = ref('');
const localSelected = ref<string[]>([]);

const localFiltered = computed(() => {
  const kw = localKeyword.value.trim();
  return people.filter(p => !kw || `${p.name}${p.dept}`.includes(kw));
});

function localToggle(p: { name: string }): void {
  if (props.multiple) {
    const i = localSelected.value.indexOf(p.name);
    if (i >= 0) localSelected.value.splice(i, 1);
    else localSelected.value.push(p.name);
  } else {
    localSelected.value = [p.name];
  }
}

function localConfirm(): void {
  if (!localSelected.value.length) return;
  const list: PickedUser[] = localSelected.value
    .map(name => people.find(p => p.name === name))
    .filter((p): p is (typeof people)[number] => Boolean(p))
    .map(p => ({ id: p.id, name: p.name, dept: p.dept }));
  applyPicked(list);
  showLocal.value = false;
}

function clear(): void {
  emit('update:modelValue', props.multiple ? [] : '');
  emit('pick', []);
}
</script>

<template>
  <div class="up" @click="open">
    <NInput
      :value="displayText"
      :placeholder="placeholder"
      :size="size"
      :disabled="disabled"
      :title="displayText"
      readonly
      class="up-input"
    >
      <template #suffix>
        <span v-if="selectedNames.length && !disabled" class="up-clear" title="清空" @click.stop="clear">×</span>
      </template>
    </NInput>

    <!-- 已登录：全站统一人员选择器 -->
    <UserSelector
      v-if="authStore.isLogin"
      ref="userSelectorRef"
      :limit="multiple ? 0 : 1"
      :z-index="zIndex"
      @confirm="onUserConfirm"
    />

    <!-- 演示环境（未登录）：本地人员选择弹层，交互与 UserSelector 对齐 -->
    <NModal
      v-else
      v-model:show="showLocal"
      preset="card"
      :title="multiple ? '选择人员（可多选）' : '选择人员'"
      :style="{ width: '480px', maxWidth: '94vw' }"
      :z-index="zIndex"
    >
      <div class="up-modal">
        <NInput v-model:value="localKeyword" size="small" placeholder="搜索姓名 / 部门" clearable />
        <div class="up-list">
          <button
            v-for="p in localFiltered"
            :key="p.id"
            type="button"
            class="up-person"
            :class="{ on: localSelected.includes(p.name) }"
            @click="localToggle(p)"
          >
            <span class="up-avatar">{{ p.name.slice(0, 1) }}</span>
            <span class="up-main">
              <strong>{{ p.name }}</strong>
              <small>{{ p.dept }}</small>
            </span>
            <span class="up-check">{{ localSelected.includes(p.name) ? '✓' : '' }}</span>
          </button>
          <div v-if="!localFiltered.length" class="up-empty">无匹配人员</div>
        </div>
        <div class="up-tip">
          当前为演示环境（未登录），使用本地人员库；登录系统后将自动切换为全站统一人员选择器（组织架构 / 分组 / 收藏）。
        </div>
      </div>
      <template #footer>
        <div class="up-foot">
          <span class="up-count">已选 {{ localSelected.length }} 人</span>
          <NButton size="small" @click="showLocal = false">取消</NButton>
          <NButton size="small" type="primary" :disabled="!localSelected.length" @click="localConfirm">确定</NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.up {
  width: 100%;
  min-width: 0;
}
.up-input {
  width: 100%;
}
.up-input :deep(input) {
  cursor: pointer;
}
.up-clear {
  cursor: pointer;
  padding: 0 2px;
  font-size: 15px;
  line-height: 1;
  color: rgb(var(--base-text-color) / 0.45);
}
.up-clear:hover {
  color: rgb(var(--error-color));
}
.up-modal {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.up-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 300px;
  overflow-y: auto;
}
.up-person {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: rgb(var(--base-text-color));
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}
.up-person:hover {
  background: rgb(var(--primary-color) / 0.06);
}
.up-person.on {
  border-color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 0.1);
}
.up-avatar {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  flex: 0 0 28px;
  border-radius: 50%;
  background: rgb(var(--primary-color) / 0.14);
  color: rgb(var(--primary-color));
  font-size: 12px;
  font-weight: 600;
}
.up-main {
  display: flex;
  flex: 1;
  min-width: 0;
  align-items: baseline;
  gap: 8px;
}
.up-main strong {
  font-weight: 600;
}
.up-main small {
  color: rgb(var(--base-text-color) / 0.6);
  font-size: 12px;
}
.up-check {
  width: 18px;
  flex: 0 0 18px;
  color: rgb(var(--primary-color));
  font-weight: 700;
  text-align: center;
}
.up-empty {
  padding: 24px;
  color: rgb(var(--base-text-color) / 0.5);
  font-size: 12px;
  text-align: center;
}
.up-tip {
  padding: 8px 10px;
  border-radius: 8px;
  background: rgb(var(--primary-color) / 0.06);
  color: rgb(var(--base-text-color) / 0.62);
  font-size: 11px;
  line-height: 1.6;
}
.up-foot {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}
.up-count {
  margin-right: auto;
  color: rgb(var(--base-text-color) / 0.6);
  font-size: 12px;
}
</style>
