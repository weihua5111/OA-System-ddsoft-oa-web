<script setup lang="ts">
// 20261127-chenweihua：④视图预设——默认可用勾选；默认视图必须落在可用集合内
import { computed, inject, watchEffect } from 'vue';
import { VIEW_OPTIONS, configModelKey } from './model';

const model = inject(configModelKey)!;

const defaultOptions = computed(() => VIEW_OPTIONS.filter(v => model.views.available.includes(v.value)));

// 20261127-chenweihua：取消勾选默认视图时自动回落到第一个可用视图，避免序列化出悬空默认值
watchEffect(() => {
  if (model.views.available.length && !model.views.available.includes(model.views.defaultView)) {
    model.views.defaultView = model.views.available[0];
  }
});
</script>

<template>
  <div class="tab">
    <p class="tab-hint">勾选该项目类型可用的任务视图；新建项目时按此预设初始化，成员仍可在项目内调整个人视图。</p>
    <div class="field">
      <span class="field-label">可用视图</span>
      <NCheckboxGroup v-model:value="model.views.available">
        <NSpace :size="16">
          <NCheckbox v-for="v in VIEW_OPTIONS" :key="v.value" :value="v.value" :label="v.label" />
        </NSpace>
      </NCheckboxGroup>
    </div>
    <div class="field">
      <span class="field-label">默认视图</span>
      <NSelect
        v-model:value="model.views.defaultView"
        size="small"
        :options="defaultOptions"
        :disabled="!defaultOptions.length"
        class="default-select"
      />
    </div>
    <NAlert v-if="!model.views.available.length" type="warning" :bordered="false" size="small">
      至少勾选一个可用视图，否则项目内无视图可切换。
    </NAlert>
  </div>
</template>

<style scoped>
.tab {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.tab-hint {
  margin: 0;
  font-size: 12px;
  color: var(--text-3);
}
.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.field-label {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
}
.default-select {
  max-width: 260px;
}
</style>
