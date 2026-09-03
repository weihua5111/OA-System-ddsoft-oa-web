<script setup lang="ts">
/**
 * 步骤表单视图
 * j前端参考: stepForm.vue, steps.vue
 * 
 * 功能说明：
 * 1. 分步骤表单
 * 2. 步骤导航
 */
import { ref, computed } from 'vue';
import { 
  NCard, NSteps, NStep, NButton, NIcon, useMessage 
} from 'naive-ui';
;

const message = useMessage();

const currentStep = ref(0);
const steps = [
  { title: '基本信息', description: '填写基本信息' },
  { title: '详细设置', description: '配置详细参数' },
  { title: '确认提交', description: '确认并提交' }
];

/**
 * 上一步
 */
function prev() {
  if (currentStep.value > 0) {
    currentStep.value--;
  }
}

/**
 * 下一步
 */
function next() {
  if (currentStep.value < steps.length - 1) {
    currentStep.value++;
  }
}

/**
 * 提交
 */
function handleSubmit() {
  message.success('提交成功');
}
</script>

<template>
  <div class="step-form-view">
    <NCard title="分步表单" :bordered="false" style="border-radius: 8px;">
      <NSteps :current="currentStep" size="small">
        <NStep 
          v-for="(step, index) in steps" 
          :key="index"
          :title="step.title"
          :description="step.description"
        />
      </NSteps>

      <div class="step-content">
        <!-- 步骤1：基本信息 -->
        <div v-if="currentStep === 0" class="step-panel">
          <div class="form-item">
            <span class="form-label">项目名称</span>
            <NInput placeholder="请输入项目名称" style="width: 300px;" />
          </div>
          <div class="form-item">
            <span class="form-label">项目描述</span>
            <NInput type="textarea" placeholder="请输入项目描述" :rows="3" style="width: 300px;" />
          </div>
        </div>

        <!-- 步骤2：详细设置 -->
        <div v-if="currentStep === 1" class="step-panel">
          <div class="form-item">
            <span class="form-label">负责人</span>
            <NInput placeholder="请输入负责人" style="width: 300px;" />
          </div>
          <div class="form-item">
            <span class="form-label">开始日期</span>
            <NDatePicker type="date" style="width: 300px;" />
          </div>
          <div class="form-item">
            <span class="form-label">结束日期</span>
            <NDatePicker type="date" style="width: 300px;" />
          </div>
        </div>

        <!-- 步骤3：确认提交 -->
        <div v-if="currentStep === 2" class="step-panel">
          <div class="confirm-info">
            <p>请确认以上信息是否正确</p>
            <p>确认无误后点击提交按钮完成操作</p>
          </div>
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
          type="primary" 
          @click="handleSubmit"
        >
          <template #icon>
            <NIcon :component="CheckmarkOutline" aria-hidden="true" />
          </template>
          提交
        </NButton>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.step-form-view {
  padding: 16px;
}

.step-content {
  margin: 24px 0;
  min-height: 200px;
}

.step-panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.form-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.form-label {
  width: 80px;
  line-height: 32px;
  font-size: 14px;
  color: #666;
}

.confirm-info {
  text-align: center;
  padding: 40px;
  color: #666;
  font-size: 14px;
}

.confirm-info p {
  margin: 8px 0;
}

.step-footer {
  display: flex;
  justify-content: center;
  gap: 12px;
  padding-top: 16px;
  border-top: 1px solid #f0f0f0;
}
</style>
