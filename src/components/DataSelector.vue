<script setup lang="ts">
/**
 * DataSelector - 相关数据选择器占位组件
 *
 * 用于任务发起表单中选择关联数据
 */
import { defineOptions } from 'vue';
import { ref } from 'vue';
import { NButton, NCard, NEmpty, NInput, NModal, NScrollbar, NSpace, NTag, useMessage } from 'naive-ui';
import { $t } from '@/locales';

const emit = defineEmits<{
  ok: [data: DataItem, obj: DataItem];
}>();

defineOptions({ name: 'DataSelector' });

interface DataItem {
  id: string;
  name: string;
  type?: string;
}

const visible = defineModel<boolean>('visible', { default: false });
const message = useMessage();

const keyword = ref('');
const selected = ref<DataItem | null>(null);

const mockData: DataItem[] = [
  { id: '1', name: '项目文档', type: '文档' },
  { id: '2', name: '会议记录', type: '文档' },
  { id: '3', name: '需求变更', type: '变更' }
];

function handleOk() {
  if (!selected.value) {
    message.warning('请选择数据');
    return;
  }
  emit('ok', selected.value, selected.value);
  visible.value = false;
}
</script>

<template>
  <NModal
    v-model:show="visible"
    preset="card"
    :title="$t('common.select') + ' - ' + $t('workflow.relatedData')"
    style="width: 600px"
  >
    <NSpace vertical>
      <NInput v-model:value="keyword" :placeholder="$t('common.keyword') + $t('common.search')" clearable />
      <NScrollbar style="max-height: 300px">
        <NSpace v-if="mockData.length" vertical>
          <template v-for="item in mockData" :key="item.id">
            <NCard
              v-if="item"
              size="small"
              hoverable
              :class="{ 'border-primary': selected?.id === item.id }"
              @click="selected = item"
            >
              <NSpace justify="space-between" align="center">
                <span>{{ item.name }}</span>
                <NTag v-if="item.type" size="small">{{ item.type }}</NTag>
              </NSpace>
            </NCard>
          </template>
        </NSpace>
        <NEmpty v-else :description="$t('common.noData')" />
      </NScrollbar>
    </NSpace>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="visible = false">{{ $t('common.cancel') }}</NButton>
        <NButton type="primary" @click="handleOk">{{ $t('common.confirm') }}</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.border-primary {
  border-color: var(--primary-color, #18a058);
}
</style>
