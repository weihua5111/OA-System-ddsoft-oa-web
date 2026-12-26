<script setup lang="ts">
import { computed, h } from 'vue';
import { NButton, NCheckbox, NDropdown, NIcon } from 'naive-ui';
import type { DropdownOption } from 'naive-ui';

interface ColumnItem {
  key: string;
  title?: string;
  show?: boolean;
}

const props = withDefaults(
  defineProps<{
    columns: ColumnItem[];
    hasActionColumn?: boolean;
  }>(),
  {
    hasActionColumn: true
  }
);

const emit = defineEmits<{
  (e: 'change', columns: ColumnItem[]): void;
}>();

const configurableColumns = computed(() => {
  return props.columns.filter(col => {
    if (props.hasActionColumn && col.key === 'action') return false;
    return true;
  });
});

const dropdownOptions = computed(() => {
  return configurableColumns.value.map(col => ({
    key: col.key,
    label: col.title || col.key
  }));
});

function renderLabel(option: DropdownOption) {
  const optionKey = String(option.key);
  const col = props.columns.find(c => c.key === optionKey);
  const isChecked = col?.show !== false;
  return h(
    'div',
    {
      style: { display: 'flex', alignItems: 'center', gap: '8px', padding: '4px 0', minWidth: '100px' }
    },
    [
      h(NCheckbox, {
        checked: isChecked,
        onUpdateChecked: (checked: boolean) => {
          toggleColumn(optionKey, checked);
        }
      }),
      h('span', {}, option.label as string)
    ]
  );
}

function toggleColumn(key: string, visible: boolean) {
  const newColumns = props.columns.map(col => {
    if (col.key === key) {
      return { ...col, show: visible };
    }
    return col;
  });
  emit('change', newColumns);
}

function handleSelect(_key: string) {
  return false;
}
</script>

<template>
  <NDropdown trigger="click" :options="dropdownOptions" :render-label="renderLabel" @select="handleSelect">
    <NButton size="tiny" quaternary style="margin-left: 4px">
      <template #icon>
        <NIcon aria-hidden="true"><FilterOutlined /></NIcon>
      </template>
    </NButton>
  </NDropdown>
</template>

<style scoped></style>
