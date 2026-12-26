<script setup lang="ts">
/**
 * InitiateProcess - 发起流程页面
 * @description 工作流发起流程页面，获取流程信息后跳转到表单填写页面
 */
import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NResult, NSpace, NSpin } from 'naive-ui';
import { fetchDefinitionDetail, fetchStartProcess } from '@/service/api/workflow';
import type { FlowDefinition } from '@/service/api/workflow/types';
// FlowEngine 流程模块样式 - 与j前端 100% 对齐
import '../styles/flow-module.scss';

defineOptions({ name: 'InitiateProcess' });

const router = useRouter();
const route = useRoute();

// 加载状态
const loading = ref(true);

// 错误信息
const errorInfo = ref<{ status: 'success' | 'error' | 'warning'; title: string; message: string } | null>(null);

/**
 * 发起流程
 */
async function startProcess() {
  const procId = route.query.procId as string;

  if (!procId) {
    errorInfo.value = {
      status: 'warning',
      title: '参数缺失',
      message: '缺少流程定义ID，请返回重新选择要启动的流程'
    };
    loading.value = false;
    return;
  }

  try {
    loading.value = true;

    // 1. 启动流程
    const startRes = await fetchStartProcess({ procId });

    if (!startRes.error && startRes.data) {
      // 2. 获取流程定义详情（包含步骤信息）
      const detailRes = await fetchDefinitionDetail(procId);

      if (!detailRes.error && detailRes.data) {
        // 详情接口实际可能附带首步/表单字段，服务类型未声明，视图侧局部扩展
        const detail = detailRes.data as FlowDefinition & {
          stepId?: string;
          formId?: string;
          frmVer?: string;
        };
        const startData = startRes.data;

        // 跳转到表单页面
        router.push({
          name: 'StepForm',
          query: {
            flowId: procId,
            stepId: detail.stepId || '',
            stepName: detail.name || '',
            formId: detail.formId || '',
            frmVer: detail.frmVer || '',
            taskId: startData.instId || '',
            instId: startData.instId || '',
            start: 'true',
            readOnly: 'false'
          }
        });
      } else {
        errorInfo.value = {
          status: 'error',
          title: '获取流程详情失败',
          message: detailRes.error?.message || '无法获取流程步骤信息'
        };
      }
    } else {
      errorInfo.value = {
        status: 'error',
        title: '发起失败',
        message: startRes.error?.message || '流程启动失败，请关闭后重新进入'
      };
    }
  } catch (error) {
    console.error('发起流程失败:', error);
    errorInfo.value = {
      status: 'error',
      title: '请求失败',
      message: '流程启动请求失败，请关闭后重新进入'
    };
  } finally {
    loading.value = false;
  }
}

/**
 * 返回列表
 */
function goBack() {
  router.push({ name: 'WorkflowStart' });
}

onMounted(() => {
  startProcess();
});
</script>

<template>
  <div class="initiate-process">
    <!-- 加载状态 -->
    <NSpin :show="loading" description="正在启动流程...">
      <div class="spin-content"></div>
    </NSpin>

    <!-- 错误状态 -->
    <NResult
      v-if="errorInfo"
      :status="errorInfo.status"
      :title="errorInfo.title"
      :description="errorInfo.message"
      class="error-result"
    >
      <template #footer>
        <NSpace justify="center">
          <NButton @click="goBack">返回列表</NButton>
          <NButton type="primary" @click="startProcess">重新发起</NButton>
        </NSpace>
      </template>
    </NResult>
  </div>
</template>

<style scoped>
.initiate-process {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 400px;
  padding: 40px;
}

.spin-content {
  min-height: 200px;
}

.error-result {
  max-width: 400px;
}
</style>
