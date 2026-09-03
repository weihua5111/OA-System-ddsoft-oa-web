<template>
  <NDropdown
    trigger="click"
    :options="dropdownOptions"
    :render-label="renderLabel"
    @select="handleSelect"
  >
    <NButton size="tiny" quaternary style="margin-left: 4px">
      <template #icon>
        <NIcon aria-hidden="true"><FilterOutlined /></NIcon>
      </template>
    </NButton>
  </NDropdown>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import {
  NDropdown,
  NButton,
  NIcon,
  NCheckbox
} from 'naive-ui';
;
import { h } from 'vue';

interface ColumnItem {
  key: string;
  title?: string;
  show?: boolean;
}

const props = withDefaults(defineProps<{
  columns: ColumnItem[];
  hasActionColumn?: boolean;
}>(), {
  hasActionColumn: true
});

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

function renderLabel(option: { key: string; label: string }) {
  const col = props.columns.find(c => c.key === option.key);
  const isChecked = col?.show !== false;
  return h('div', {
    style: { display: 'flex', alignItems: 'center', gap: '8px', padding: '4px 0', minWidth: '100px' }
  }, [
    h(NCheckbox, {
      checked: isChecked,
      onUpdateChecked: (checked: boolean) => {
        toggleColumn(option.key, checked);
      }
    }),
    h('span', {}, option.label)
  ]);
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

<style scoped>
</style>
