<template>
  <!--
    v3.0 子组件示范 —— emit('patch') 模式

    关键变化（对比 v2.0）：
    - 不再用 v-model
    - 直接读 props.basicOptions.valueXxx（来自 store）
    - 用户改了字段 → emit('patch', [{op, path, value}])
    - 父组件（ProcessDefSet）收到后调用 store.patchLocal 累加 dirtyPatch
  -->
  <NCard title="基础选项（v3.0 emit patch 示范）" size="small">
    <NForm label-placement="left" label-width="120">
      <NFormItem label="显示快捷意见">
        <NSwitch
          :value="basicOptions.showQuick"
          @update:value="onToggle('showQuick', $event)"
        />
      </NFormItem>
      <NFormItem label="显示同意按钮">
        <NSwitch
          :value="basicOptions.showAgree"
          @update:value="onToggle('showAgree', $event)"
        />
      </NFormItem>
      <NFormItem label="显示反对按钮">
        <NSwitch
          :value="basicOptions.showDisagree"
          @update:value="onToggle('showDisagree', $event)"
        />
      </NFormItem>
      <NFormItem label="意见必填">
        <NSwitch
          :value="basicOptions.requiredOpinion"
          @update:value="onToggle('requiredOpinion', $event)"
        />
      </NFormItem>
      <NFormItem label="显示反馈时间">
        <NSwitch
          :value="basicOptions.showFeedbackTime"
          @update:value="onToggle('showFeedbackTime', $event)"
        />
      </NFormItem>
    </NForm>

    <NDivider />

    <NText :depth="3" style="display: block; margin-bottom: 8px">
      当前 dirtyPatch 长度：{{ localDirtyCount }}
    </NText>
  </NCard>
</template>

<script setup lang="ts">
/**
 * v3.0 子组件 —— emit('patch') 模式示范
 *
 * 使用方法：
 * ```vue
 * <BasicOptionsPanelV3
 *   :basic-options="storeDoc.basic || {}"
 *   @patch="(ops) => onPatch(currentStepId, ops)"
 * />
 * ```
 *
 * @author weihua (v3.0 重构)
 * @since 2026-08-05
 */
import { NCard, NForm, NFormItem, NSwitch, NDivider, NText } from 'naive-ui';


const props = withDefaults(
  defineProps<{
    /** 当前 step 的 basic 子对象（来自 store.perStep[stepId].doc.basic） */
    basicOptions: Record<string, any>;
    /** 用于 UI 提示：本地 dirtyPatch 长度（可选） */
    localDirtyCount?: number;
  }>(),
  { localDirtyCount: 0 }
);

const emit = defineEmits<{
  /**
   * 提交 JSON Patch ops 数组。
   * 每个 op 形如：{ op: 'replace' | 'add' | 'remove', path: '/basic/options/showQuick', value: false }
   */
  (e: 'patch', ops: Array<{ op: string; path: string; value?: any }>): void;
}>();

/**
 * 处理开关切换 → 生成一个 replace op。
 * 注意：path 用 /basic/options/xxx，与后端 PG 函数 fe_wf_jsonb_apply_patch 兼容。
 */
function onToggle(key: string, val: boolean) {
  emit('patch', [
    {
      op: 'replace',
      path: `/basic/options/${key}`,
      value: val
    }
  ]);
}
</script>

<style scoped>
.config-tabs {
  margin-bottom: 12px;
}
</style>