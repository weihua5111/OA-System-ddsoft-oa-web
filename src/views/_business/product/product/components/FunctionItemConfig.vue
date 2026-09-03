<template>
  <div class="function-item-config">
    <n-collapse-transition :show="expanded">
      <n-card :bordered="false" size="small" class="function-card">
        <template #header>
          <n-space justify="space-between" align="center">
            <span>{{ functionItem.name || '功能项' }}</span>
            <n-space>
              <n-button size="tiny" quaternary @click.stop="handleSelectAll">全选</n-button>
              <n-button size="tiny" quaternary @click.stop="handleExpand(false)">收起</n-button>
            </n-space>
          </n-space>
        </template>

        <n-space vertical>
          <n-text depth="3" style="font-size: 12px">{{ functionItem.tip || '提示信息' }}</n-text>

          <n-checkbox-group v-model:value="selectedVersions" @update:value="handleVersionChange">
            <n-grid :cols="versionColumns" :x-gap="12" :y-gap="8">
              <n-gi v-for="version in versions" :key="version.id">
                <n-checkbox :value="version.id" :label="version.name" />
              </n-gi>
            </n-grid>
          </n-checkbox-group>
        </n-space>
      </n-card>
    </n-collapse-transition>

    <n-button
      v-if="!expanded"
      block
      dashed
      size="small"
      @click="handleExpand(true)"
      style="margin-top: 8px"
    >
      <template #icon>
        <n-icon aria-hidden="true"><expand-icon /></n-icon>
      </template>
      {{ functionItem.name || '展开功能项' }}
    </n-button>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import {
  NCollapseTransition, NCard, NSpace, NText, NCheckboxGroup, NCheckbox,
  NGrid, NGi, NButton, NIcon
} from 'naive-ui';
;

defineOptions({
  name: 'FunctionItemConfig'
});

interface Version {
  id: string;
  name: string;
  recommend?: boolean;
}

interface FunctionItem {
  name?: string;
  tip?: string;
  sort?: number;
  selectedVersions?: string[];
  [key: string]: any;
}

interface Props {
  functionItem: FunctionItem;
  versions: Version[];
  versionIndex?: number;
  itemIndex?: number;
  allVersionsSelected?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  functionItem: () => ({}),
  versions: () => [],
  versionIndex: 0,
  itemIndex: 0,
  allVersionsSelected: false
});

const emit = defineEmits<{
  update: [data: { versionIndex: number; itemIndex: number; field: string; value: any }];
  expand: [expanded: boolean];
  selectAll: [versionIndex: number];
}>();

const expanded = ref(false);
const selectedVersions = ref<string[]>([]);

const versionColumns = computed(() => {
  const count = props.versions.length;
  if (count <= 3) return count;
  if (count <= 6) return 3;
  return 4;
});

function handleExpand(isExpanded: boolean) {
  expanded.value = isExpanded;
  emit('expand', isExpanded);
}

function handleSelectAll() {
  emit('selectAll', props.versionIndex);
}

function handleVersionChange(values: string[]) {
  selectedVersions.value = values;
  emit('update', {
    versionIndex: props.versionIndex,
    itemIndex: props.itemIndex,
    field: `check${props.itemIndex}${props.versionIndex}`,
    value: values
  });
}
</script>

<style scoped>
.function-item-config {
  margin-bottom: 12px;
}

.function-card {
  border-radius: 8px;
  background: #f9fafb;
}

.function-card :deep(.n-card-header) {
  padding: 8px 12px;
  background: #e8f4ff;
  border-radius: 6px;
}
</style>
