<template>
  <div class="splicing-item">
    <NCard size="small">
      <template #header>
        <NSpace justify="space-between" align="center">
          <NText strong>会签规则 {{ index + 1 }}</NText>
          <NButton size="small" type="error" ghost @click="emit('delete')">
            删除
          </NButton>
        </NSpace>
      </template>
      
      <NSpace vertical :size="12">
        <!-- 会签类型 -->
        <NFormItem label="会签类型" label-placement="top">
          <NRadioGroup v-model:value="config.type">
            <NRadio value="normal">普通会签</NRadio>
            <NRadio value="counter">计数器签</NRadio>
            <NRadio value="sequential">顺序会签</NRadio>
          </NRadioGroup>
        </NFormItem>
        
        <!-- 普通会签配置 -->
        <template v-if="config.type === 'normal'">
          <NAlert type="info">
            普通会签：多人并行办理，全部通过后才能进入下一步
          </NAlert>
          
          <NFormItem label="通过条件">
            <NSelect
              v-model:value="config.passCondition"
              :options="[
                { label: '全部通过', value: 'all' },
                { label: '指定数量通过', value: 'count' },
                { label: '指定比例通过', value: 'percent' },
              ]"
            />
          </NFormItem>
          
          <NFormItem v-if="config.passCondition === 'count'" label="通过数量">
            <NInputNumber v-model:value="config.passCount" :min="1" />
          </NFormItem>
          
          <NFormItem v-if="config.passCondition === 'percent'" label="通过比例">
            <NInputNumber v-model:value="config.passPercent" :min="1" :max="100" />
            <NText depth="3" style="margin-left: 8px">%</NText>
          </NFormItem>
        </template>
        
        <!-- 计数器签配置 -->
        <template v-if="config.type === 'counter'">
          <NAlert type="info">
            计数器签：统计同意/不同意的数量，达到条件后自动流转
          </NAlert>
          
          <NFormItem label="同意阈值">
            <NSpace vertical>
              <NInputNumber v-model:value="config.agreeCount" :min="1" placeholder="同意数量" />
              <NInputNumber v-model:value="config.agreePercent" :min="1" :max="100" placeholder="同意比例%" />
            </NSpace>
          </NFormItem>
          
          <NFormItem label="拒绝后动作">
            <NSelect
              v-model:value="config.rejectAction"
              :options="[
                { label: '流程结束', value: 'end' },
                { label: '退回上一步', value: 'back' },
                { label: '转交主管', value: 'transfer' },
              ]"
            />
          </NFormItem>
        </template>
        
        <!-- 顺序会签配置 -->
        <template v-if="config.type === 'sequential'">
          <NAlert type="info">
            顺序会签：按照设置顺序依次办理，前一人完成后自动传递
          </NAlert>
          
          <NFormItem label="办理顺序">
            <NInput
              v-model:value="config.sequentialOrder"
              type="textarea"
              :rows="3"
              placeholder="输入办理人顺序，每行一个"
            />
          </NFormItem>
          
          <NFormItem label="完成后自动传递">
            <NSwitch v-model="config.autoTransfer" />
          </NFormItem>
        </template>
        
        <!-- 会签人员 -->
        <NFormItem label="会签人员">
          <UserSelector v-model="config.userIds" multiple />
        </NFormItem>
        
        <!-- 意见要求 -->
        <NFormItem label="意见要求">
          <NRadioGroup v-model:value="config.opinionRequired">
            <NRadio :value="true">必填</NRadio>
            <NRadio :value="false">选填</NRadio>
          </NRadioGroup>
        </NFormItem>
      </NSpace>
    </NCard>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import {
  NCard,
  NSpace,
  NText,
  NButton,
  NFormItem,
  NRadioGroup,
  NRadio,
  NAlert,
  NSelect,
  NInputNumber,
  NInput,
  NSwitch,
} from 'naive-ui';
import UserSelector from '@/views/_business/form-designer/form-designer/components/fields/UserSelector.vue';

interface SplicingConfig {
  type?: 'normal' | 'counter' | 'sequential';
  passCondition?: string;
  passCount?: number;
  passPercent?: number;
  agreeCount?: number;
  agreePercent?: number;
  rejectAction?: string;
  sequentialOrder?: string;
  autoTransfer?: boolean;
  userIds?: number[];
  opinionRequired?: boolean;
}

const props = defineProps<{
  modelValue?: SplicingConfig;
  index?: number;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: SplicingConfig): void;
  (e: 'delete'): void;
}>();

const config = ref<SplicingConfig>({
  type: 'normal',
  passCondition: 'all',
  opinionRequired: false,
});

watch(() => props.modelValue, (val) => {
  if (val) {
    config.value = { ...config.value, ...val };
  }
}, { immediate: true, deep: true });

watch(config, (val) => {
  emit('update:modelValue', val);
}, { deep: true });
</script>

<style scoped>
.splicing-item {
  margin-bottom: 12px;
}
</style>
