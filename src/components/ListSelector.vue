<script setup lang="ts">
/**
 * ListSelector - 清单选择器占位组件
 *
 * 用于任务发起表单中选择清单
 */
import { defineOptions } from 'vue';
import { ref } from 'vue';
import { NButton, NCard, NEmpty, NInput, NModal, NScrollbar, NSpace } from 'naive-ui';
import { $t } from '@/locales';

const emit = defineEmits<{
  ok: [data: ListItem];
}>();

defineOptions({ name: 'ListSelector' });

interface ListItem {
  id: string;
  name: string;
}

const visible = defineModel<boolean>('visible', { default: false });

const keyword = ref('');
const selected = ref<ListItem | null>(null);

const mockList: ListItem[] = [
  { id: '1', name: '开发任务清单' },
  { id: '2', name: '测试任务清单' },
  { id: '3', name: '设计任务清单' }
];

function handleSelect(item: ListItem) {
  selected.value = item;
}

function handleOk() {
  if (!selected.value) return;
  emit('ok', selected.value);
  visible.value = false;
  selected.value = null;
}
</script>

<template>
  <NModal
    v-model:show="visible"
    preset="card"
    :title="$t('common.select') + ' - ' + $t('page.spotCheck.list')"
    style="width: 500px"
  >
    <NSpace vertical>
      <NInput v-model:value="keyword" :placeholder="$t('common.keyword')" clearable />
      <NScrollbar style="max-height: 300px">
        <NSpace v-if="mockList.length" vertical>
          <NCard
            v-for="item in mockList"
            :key="item.id"
            size="small"
            hoverable
            :class="{ selected: selected?.id === item.id }"
            @click="handleSelect(item)"
          >
            {{ item.name }}
          </NCard>
        </NSpace>
        <NEmpty v-else :description="$t('common.noData')" />
      </NScrollbar>
    </NSpace>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="visible = false">{{ $t('common.cancel') }}</NButton>
        <NButton type="primary" :disabled="!selected" @click="handleOk">{{ $t('common.confirm') }}</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.selected {
  border-color: var(--primary-color, #18a058);
}
</style>
