<script setup lang="ts">
import { $t } from '@/locales';

defineOptions({
  name: 'TableHeaderOperation'
});

interface Props {
  itemAlign?: NaiveUI.Align;
  disabledDelete?: boolean;
  disableAdd?: boolean;
  loading?: boolean;
  showAdd?: boolean;
  showDelete?: boolean;
  showExport?: boolean;
  showImport?: boolean;
}

withDefaults(defineProps<Props>(), {
  itemAlign: undefined,
  showAdd: true,
  showDelete: true,
  showExport: false,
  showImport: false
});

interface Emits {
  (e: 'add'): void;
  (e: 'delete'): void;
  (e: 'refresh'): void;
  (e: 'export'): void;
  (e: 'import'): void;
}

const emit = defineEmits<Emits>();

const columns = defineModel<NaiveUI.TableColumnCheck[]>('columns', {
  default: () => []
});

function add() {
  emit('add');
}

function batchDelete() {
  emit('delete');
}

function refresh() {
  emit('refresh');
}

function handleExport() {
  emit('export');
}

function handleImport() {
  emit('import');
}
</script>

<template>
  <NSpace :align="itemAlign" wrap justify="end" class="lt-sm:w-200px">
    <slot name="prefix"></slot>
    <slot name="default">
      <NButton v-if="showAdd" :disabled="disableAdd" size="small" ghost type="primary" @click="add">
        <template #icon>
          <n-icon aria-hidden="true"><i class="i-lucide-plus" /></n-icon>
        </template>
        {{ $t('common.add') }}
      </NButton>
      <NPopconfirm v-if="showDelete" @positive-click="batchDelete">
        <template #trigger>
          <NButton size="small" ghost type="error" :disabled="disabledDelete">
            <template #icon>
              <n-icon aria-hidden="true"><i class="i-lucide-trash-2" /></n-icon>
            </template>
            {{ $t('common.batchDelete') }}
          </NButton>
        </template>
        {{ $t('common.confirmDelete') }}
      </NPopconfirm>
      <NButton v-if="showExport" size="small" ghost @click="handleExport">
        <template #icon>
          <n-icon aria-hidden="true"><i class="i-lucide-download" /></n-icon>
        </template>
        {{ $t('common.export') }}
      </NButton>
      <NButton v-if="showImport" size="small" ghost @click="handleImport">
        <template #icon>
          <n-icon aria-hidden="true"><i class="i-lucide-upload" /></n-icon>
        </template>
        {{ $t('common.import') }}
      </NButton>
    </slot>
    <slot name="after"></slot>
    <NButton size="small" @click="refresh">
      <template #icon>
        <n-icon aria-hidden="true"><i class="i-lucide-refresh-cw" :class="{ 'animate-spin': loading }" /></n-icon>
      </template>
      {{ $t('common.refresh') }}
    </NButton>
    <TableColumnSetting v-model:columns="columns" />
    <slot name="suffix"></slot>
  </NSpace>
</template>

<style scoped></style>
