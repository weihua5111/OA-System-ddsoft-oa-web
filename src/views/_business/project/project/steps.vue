<script setup lang="ts">
/**
 * 步骤条视图
 * j前端参考: steps.vue
 * 
 * 功能说明：
 * 1. 分步骤引导
 * 2. 步骤状态展示
 */
import { ref } from 'vue';
import { NCard, NSteps, NStep, NButton, NIcon, useMessage } from 'naive-ui';
;

const message = useMessage();

const currentStep = ref(0);

const steps = [
  { title: '填写信息', description: '基本信息' },
  { title: '资料上传', description: '证明材料' },
  { title: '身份验证', description: '实名认证' },
  { title: '审核完成', description: '等待审核' }
];

function next() {
  if (currentStep.value < steps.length - 1) {
    currentStep.value++;
  } else {
    message.success('已是最后一步');
  }
}

function prev() {
  if (currentStep.value > 0) {
    currentStep.value--;
  } else {
    message.info('已是第一步');
  }
}

function handleSubmit() {
  message.success('提交成功');
}
</script>

<template>
  <div class="steps-view">
    <NCard title="步骤条示例" :bordered="false" style="border-radius: 8px;">
      <NSteps :current="currentStep" size="small">
        <NStep 
          v-for="(step, index) in steps" 
          :key="index"
          :title="step.title"
          :description="step.description"
        />
      </NSteps>

      <div class="step-content">
        <div class="step-panel">
          <h3>{{ steps[currentStep].title }}</h3>
          <p>{{ steps[currentStep].description }} - 这是第 {{ currentStep + 1 }} 步的内容</p>
        </div>
      </div>

      <div class="step-footer">
        <NButton 
          v-if="currentStep > 0" 
          @click="prev"
        >
          <template #icon>
            <NIcon :component="ChevronBackOutline" aria-hidden="true" />
          </template>
          上一步
        </NButton>
        
        <NButton 
          v-if="currentStep < steps.length - 1"
          type="primary" 
          @click="next"
        >
          下一步
          <template #icon>
            <NIcon :component="ChevronForwardOutline" aria-hidden="true" />
          </template>
        </NButton>
        
        <NButton 
          v-if="currentStep === steps.length - 1"
          type="success" 
          @click="handleSubmit"
        >
          <template #icon>
            <NIcon :component="CheckmarkOutline" aria-hidden="true" />
          </template>
          完成
        </NButton>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.steps-view {
  padding: 16px;
  max-width: 800px;
}

.step-content {
  margin: 40px 0;
  padding: 24px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  min-height: 150px;
}

.step-panel h3 {
  margin: 0 0 12px 0;
  color: #333;
}

.step-panel p {
  margin: 0;
  color: #666;
}

.step-footer {
  display: flex;
  justify-content: center;
  gap: 16px;
}
</style>
