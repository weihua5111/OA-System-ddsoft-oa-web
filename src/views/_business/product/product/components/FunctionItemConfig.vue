<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  NButton,
  NCard,
  NCheckbox,
  NCheckboxGroup,
  NCollapseTransition,
  NGi,
  NGrid,
  NIcon,
  NSpace,
  NText
} from 'naive-ui';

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

function handleVersionChange(values: Array<string | number>) {
  // NCheckboxGroup 回调值为 string|number 联合；复选框 value 实际为字符串 id，边界断言保持同一数组引用
  const stringValues = values as string[];
  selectedVersions.value = stringValues;
  emit('update', {
    versionIndex: props.versionIndex,
    itemIndex: props.itemIndex,
    field: `check${props.itemIndex}${props.versionIndex}`,
    value: stringValues
  });
}
</script>

<template>
  <div class="function-item-config">
    <NCollapseTransition :show="expanded">
      <NCard :bordered="false" size="small" class="function-card">
        <template #header>
          <NSpace justify="space-between" align="center">
            <span>{{ functionItem.name || '功能项' }}</span>
            <NSpace>
              <NButton size="tiny" quaternary @click.stop="handleSelectAll">全选</NButton>
              <NButton size="tiny" quaternary @click.stop="handleExpand(false)">收起</NButton>
            </NSpace>
          </NSpace>
        </template>

        <NSpace vertical>
          <NText depth="3" style="font-size: 12px">{{ functionItem.tip || '提示信息' }}</NText>

          <NCheckboxGroup v-model:value="selectedVersions" @update:value="handleVersionChange">
            <NGrid :cols="versionColumns" :x-gap="12" :y-gap="8">
              <NGi v-for="version in versions" :key="version.id">
                <NCheckbox :value="version.id" :label="version.name" />
              </NGi>
            </NGrid>
          </NCheckboxGroup>
        </NSpace>
      </NCard>
    </NCollapseTransition>

    <NButton v-if="!expanded" block dashed size="small" style="margin-top: 8px" @click="handleExpand(true)">
      <template #icon>
        <NIcon aria-hidden="true"><ExpandIcon /></NIcon>
      </template>
      {{ functionItem.name || '展开功能项' }}
    </NButton>
  </div>
</template>

<style scoped>
.function-item-config {
  margin-bottom: 12px;
}

.function-card {
  border-radius: 8px;
  background: var(--fill-2);
}

.function-card :deep(.n-card-header) {
  padding: 8px 12px;
  background: #e8f4ff;
  border-radius: 6px;
}
</style>
