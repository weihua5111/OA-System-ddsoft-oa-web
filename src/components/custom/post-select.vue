<script setup lang="ts">
import { ref, useAttrs, watch } from 'vue';
import type { SelectProps } from 'naive-ui';
import { useLoading } from '@sa/hooks';
import { fetchGetPostSelect } from '@/service/api/system';

const props = defineProps<Props>();

defineOptions({
  name: 'PostSelect'
});

interface Props {
  deptId?: CommonType.IdType | null;
  [key: string]: any;
}

const value = defineModel<CommonType.IdType[] | null>('value', { required: false });

const attrs = useAttrs() as SelectProps;

const { loading: postLoading, startLoading: startPostLoading, endLoading: endPostLoading } = useLoading();

/** the enabled post options */
const postOptions = ref<CommonType.Option<CommonType.IdType>[]>([]);

watch(
  () => props.deptId,
  () => {
    if (!props.deptId) {
      postOptions.value = [];
      return;
    }
    getPostOptions();
  },
  { immediate: true }
);

async function getPostOptions() {
  startPostLoading();
  const { error, data } = await fetchGetPostSelect(props.deptId!);

  if (!error) {
    // 后端 postName/postId 历史上可能为空，运行时原样透传；在赋值边界做精确断言
    postOptions.value = data.map(item => ({
      label: item.postName,
      value: item.postId
    })) as CommonType.Option<CommonType.IdType>[];
  }
  endPostLoading();
}
</script>

<template>
  <NSelect
    v-model:value="value"
    :loading="postLoading"
    :options="postOptions"
    v-bind="attrs"
    placeholder="请选择岗位"
  />
</template>

<style scoped></style>
