<template>
  <n-form label-placement="left" label-width="100">
    <n-form-item label="启用业务">
      <n-space align="center">
        <n-input
          v-model:value="localConfig.processName"
          placeholder="选择启用业务"
          style="width: 270px"
          readonly
          @click="emit('showFlowModal')"
        >
          <template #suffix>
            <n-icon style="cursor: pointer" @click.stop="emit('showFlowModal')" aria-hidden="true">
              <Icon icon="ion:-add-circle" aria-hidden="true" />
            </n-icon>
          </template>
        </n-input>
      </n-space>
    </n-form-item>

    <n-divider>设置组件关系</n-divider>

    <n-form-item label="传值组件配置">
      <n-popover trigger="hover" placement="bottom-start">
        <template #trigger>
          <n-icon :style="{ fontSize: '15px', color: '#18a058' }" aria-hidden="true">
            <Icon icon="ion:-help-circle" aria-hidden="true" />
          </n-icon>
        </template>
        <n-space vertical>
          <n-text>传值组件：指当前步骤的表单字段，传递的值两种类型：组件值和组件名称</n-text>
          <n-text>接收值组件：指启动业务第一个步骤的表单字段，用于接收传值组件传递过来的值</n-text>
        </n-space>
      </n-popover>
    </n-form-item>

    <n-form-item
      v-for="(item, index) in localConfig.valFilters"
      :key="index"
      :label="`传值关系${index + 1}`"
    >
      <n-space align="center">
        <n-text>传值组件：</n-text>
        <n-select
          v-model:value="item.sourceFieldId"
          placeholder="选择传值组件"
          style="width: 290px"
          :options="formFields"
          filterable
        />
        <n-select
          v-model:value="item.valType"
          placeholder="选择值类型"
          style="width: 100px"
          :options="processValTypeOptions"
        />

        <n-text>接收值组件：</n-text>
        <n-select
          v-model:value="item.targetFieldId"
          placeholder="选择接收值组件"
          style="width: 290px"
          :options="localConfig.processFormFields"
          filterable
          clearable
        />

        <n-icon
          style="font-size: 18px; cursor: pointer; color: #18a058"
          @click="copyFilter"
         aria-hidden="true">
          <Icon icon="ion:-add-circle" aria-hidden="true" />
        </n-icon>
        <n-icon
          v-if="localConfig.valFilters.length  aria-hidden="true"> 1"
          style="font-size: 18px; cursor: pointer; color: #d03050"
          @click="removeFilter(index)"
        >
          <Icon icon="ion:-remove-circle" aria-hidden="true" />
        </n-icon>
      </n-space>
    </n-form-item>
  </n-form>
</template>

<script setup lang="ts">
import { ref, reactive, watch } from 'vue'
import {
  NForm,
  NFormItem,
  NInput,
  NSpace,
  NSelect,
  NText,
  NIcon,
  NDivider,
  NPopover
} from 'naive-ui'
import { Icon } from '@iconify/vue';

interface ProcessConfig {
  processId: string
  processName: string
  processFormId: string
  processFormVersion: string
  processFormFields: Array<{ label: string; value: string }>
  valFilters: Array<{
    valType: string
    sourceFieldId: string | undefined
    targetFieldId: string | undefined
  }>
}

interface Props {
  processConfig: ProcessConfig
  formFields: Array<{ label: string; value: string }>
}

const props = defineProps<Props>()

const emit = defineEmits<{
  (e: 'showFlowModal'): void
}>()

const localConfig = reactive<ProcessConfig>({
  ...props.processConfig,
  valFilters: [...props.processConfig.valFilters],
  processFormFields: [...props.processConfig.processFormFields]
})

watch(
  () => props.processConfig,
  val => {
    localConfig.processId = val.processId
    localConfig.processName = val.processName
    localConfig.processFormId = val.processFormId
    localConfig.processFormVersion = val.processFormVersion
    localConfig.processFormFields = [...val.processFormFields]
    localConfig.valFilters = [...val.valFilters]
  },
  { deep: true }
)

const processValTypeOptions = [
  { label: '值', value: 'value' },
  { label: '名称', value: 'name' }
]

function copyFilter() {
  localConfig.valFilters.push({
    valType: 'value',
    sourceFieldId: undefined,
    targetFieldId: undefined
  })
}

function removeFilter(index: number) {
  localConfig.valFilters.splice(index, 1)
}
</script>
