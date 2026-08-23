<script setup lang="ts">
import { ref } from 'vue';

defineOptions({
  name: 'CalendarIntegration'
});

interface Emits {
  (e: 'edit', data: any): void;
  (e: 'close'): void;
}

const emit = defineEmits<Emits>();

/** 弹窗显示状态 */
const showModal = ref(false);

/** 当前日程ID */
const currentCalendarId = ref<string | number>('');

/** 标签列表 */
const tagList = ref<any[]>([]);

/** 弹窗引用 */
const modalRef = ref<any>(null);

/** 显示日程详情
 * @param id 日程ID
 */
function show(id: string | number) {
  currentCalendarId.value = id;
  showModal.value = true;
}

/** 关闭弹窗 */
function handleClose() {
  showModal.value = false;
  currentCalendarId.value = '';
  emit('close');
}

/** 编辑日程/任务
 * @param data 日程/任务数据
 */
function handleEdit(data: any) {
  emit('edit', data);
}

/** 暴露方法给父组件 */
defineExpose({
  show
});
</script>

<template>
  <!--
    日程详情组件集成点
    实际项目中应替换为真实的日程详情组件
    例如：import CalendarDetails from '@/components/CalendarDetails.vue';
  -->
  <NModal
    v-model:show="showModal"
    preset="card"
    :title="'日程详情'"
    class="calendar-detail-modal"
    :style="{ width: '800px' }"
    :bordered="false"
    @close="handleClose"
  >
    <div class="calendar-detail-content">
      <!-- 占位内容 - 实际项目中替换为真实的日程详情组件 -->
      <NResult status="info" title="日程详情组件集成点">
        <template #footer>
          <p>日程ID: {{ currentCalendarId }}</p>
          <NButton type="primary" @click="handleClose">关闭</NButton>
        </template>
      </NResult>
    </div>
  </NModal>
</template>

<style scoped lang="scss">
.calendar-detail-modal {
  :deep(.n-card__content) {
    padding: 16px;
  }
}

.calendar-detail-content {
  min-height: 300px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
