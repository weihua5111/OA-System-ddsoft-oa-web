<script setup lang="ts">
/**
 * 食堂配置视图
 * j前端参考: mealConfigure.vue
 *
 * 功能说明：
 * 1. 食堂配置管理
 * 2. 菜单管理
 */
import { onMounted, ref } from 'vue';
import { NButton, NCard, NForm, NFormItem, NIcon, NInput, NSwitch, useMessage } from 'naive-ui';
import { SaveOutline } from '@vicons/ionicons5';

const message = useMessage();

const config = ref({
  mealStartTime: '11:30',
  mealEndTime: '13:00',
  dinnerStartTime: '17:30',
  dinnerEndTime: '19:00',
  maxOrdersPerDay: 200,
  enableReservation: true,
  enableNotification: true
});

function handleSave() {
  message.success('保存成功');
}

function handleReset() {
  message.info('重置成功');
}

onMounted(() => {
  // 加载配置
});
</script>

<template>
  <div class="meal-configure-view">
    <NCard title="食堂配置" :bordered="false" style="border-radius: 8px; max-width: 600px">
      <NForm label-placement="left" label-width="120">
        <NFormItem label="午餐开始时间">
          <NInput v-model:value="config.mealStartTime" />
        </NFormItem>
        <NFormItem label="午餐结束时间">
          <NInput v-model:value="config.mealEndTime" />
        </NFormItem>
        <NFormItem label="晚餐开始时间">
          <NInput v-model:value="config.dinnerStartTime" />
        </NFormItem>
        <NFormItem label="晚餐结束时间">
          <NInput v-model:value="config.dinnerEndTime" />
        </NFormItem>
        <NFormItem label="每日最大预约数">
          <NInput v-model:value="config.maxOrdersPerDay" type="number" />
        </NFormItem>
        <NFormItem label="启用预约">
          <NSwitch v-model:value="config.enableReservation" />
        </NFormItem>
        <NFormItem label="启用通知">
          <NSwitch v-model:value="config.enableNotification" />
        </NFormItem>
      </NForm>

      <div class="form-actions">
        <NButton @click="handleReset">重置</NButton>
        <NButton type="primary" @click="handleSave">
          <template #icon>
            <NIcon :component="SaveOutline" aria-hidden="true" />
          </template>
          保存
        </NButton>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.meal-configure-view {
  padding: 16px;
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--line-color);
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>
