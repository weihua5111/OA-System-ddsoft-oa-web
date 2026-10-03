<script setup lang="ts">
import { $t } from '@/locales';

withDefaults(defineProps<Props>(), {
  itemAlign: undefined,
  showAdd: true,
  showDelete: true,
  showExport: false,
  showImport: false
});

const emit = defineEmits<Emits>();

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

interface Emits {
  (e: 'add'): void;
  (e: 'delete'): void;
  (e: 'refresh'): void;
  (e: 'export'): void;
  (e: 'import'): void;
}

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
          <NIcon aria-hidden="true"><i class="i-lucide-plus" /></NIcon>
        </template>
        {{ $t('common.add') }}
      </NButton>
      <NPopconfirm v-if="showDelete" @positive-click="batchDelete">
        <template #trigger>
          <NButton size="small" ghost type="error" :disabled="disabledDelete">
            <template #icon>
              <NIcon aria-hidden="true"><i class="i-lucide-trash-2" /></NIcon>
            </template>
            {{ $t('common.batchDelete') }}
          </NButton>
        </template>
        {{ $t('common.confirmDelete') }}
      </NPopconfirm>
      <NButton v-if="showExport" size="small" ghost @click="handleExport">
        <template #icon>
          <NIcon aria-hidden="true"><i class="i-lucide-download" /></NIcon>
        </template>
        {{ $t('common.export') }}
      </NButton>
      <NButton v-if="showImport" size="small" ghost @click="handleImport">
        <template #icon>
          <NIcon aria-hidden="true"><i class="i-lucide-upload" /></NIcon>
        </template>
        {{ $t('common.import') }}
      </NButton>
    </slot>
    <slot name="after"></slot>
    <NButton size="small" @click="refresh">
      <template #icon>
        <NIcon aria-hidden="true"><i class="i-lucide-refresh-cw" :class="{ 'animate-spin': loading }" /></NIcon>
      </template>
      {{ $t('common.refresh') }}
    </NButton>
    <TableColumnSetting v-model:columns="columns" />
    <slot name="suffix"></slot>
  </NSpace>
</template>

<style scoped></style>
