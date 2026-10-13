<script setup lang="ts">
/**
 * 20261013-chenweihua: 版本切换器（清单 B8 / FE8.3）
 *
 * 契约：查跨版本时默认只查当前版本；「全部版本」这一项会把所有版本号
 * 显式列进 `versions` 数组传给 F7.1 —— 后端**不会**因为不传就查全部
 * （方案 RK2：版本多时 UNION 性能劣化，且要占线程池）。
 *
 * ⚠️ 这里刻意不用 NTabs：本组件是页面内的一个下拉，不涉及 bar/card 型
 *    NTabs 的字符串 :tab 渲染坑（见踩坑点 5）。
 */
import { computed } from 'vue';
import { NSelect } from 'naive-ui';

const props = defineProps<{
  /** 全部可用版本号（升序） */
  versions: number[];
  /** 当前选中的版本号 */
  modelValue: number | null;
  /** 是否正在加载 */
  loading?: boolean;
  /** 是否禁用 */
  disabled?: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: number | null): void;
  /** 选中「全部版本」时为 true */
  (e: 'allVersions'): void;
}>();

/** 「全部版本」的哨兵值：不可能与真实版本号冲突（版本号从 1 起） */
const ALL_VERSIONS = 0;

/**
 * 可选项
 *
 * 🔴 只有一个版本时不显示「全部版本」：单版本下这个选项没有任何意义，
 *    点了也只是让用户多点一次。
 */
const options = computed(() => {
  const list = props.versions.map(v => ({ label: `V${v}`, value: v }));
  if (props.versions.length > 1) {
    list.unshift({ label: '全部版本', value: ALL_VERSIONS });
  }
  return list;
});

const selected = computed<number | null>({
  get: () => props.modelValue ?? ALL_VERSIONS,
  set: val => {
    if (val === null || val === undefined) return;
    if (val === ALL_VERSIONS) {
      // 「全部版本」不是真实版本，modelValue 置 null 表示「不限定版本」
      emit('update:modelValue', null);
      emit('allVersions');
      return;
    }
    emit('update:modelValue', val);
  }
});
</script>

<template>
  <!--
    ⚠️ 用 `:value` + `@update:value` 而不是 `v-model:value`：
       语义等价，但 v-model 的参数形式在本项目是 error 级规则
       （vue/no-v-model-argument）。
  -->
  <NSelect
    :value="selected"
    :options="options"
    :loading="loading === true"
    :disabled="disabled === true"
    size="small"
    class="version-switch"
    aria-label="数据版本"
    @update:value="selected = $event"
  />
</template>

<style scoped>
.version-switch {
  min-width: 120px;
}
</style>
