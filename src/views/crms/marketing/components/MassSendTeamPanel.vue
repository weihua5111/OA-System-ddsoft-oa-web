<script setup lang="ts">
/**
 * 「团队成员群发」面板（原型《新建群发》下拉第五档）
 *
 * 20261030-chenweihua：原型这一档是「添加团队成员」按钮 + 已选成员列表，
 * 团队成员指的是团队里的同事（不是客户联系人），后端群发任务没有这一口径，
 * 面板上如实说明（进度总表 BP-07）。
 */
import { computed, ref, watch } from 'vue';
import { fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';

interface Props {
  /** 是否启用（切到这一档才取人员，避免每次都发请求） */
  active?: boolean;
}

const props = withDefaults(defineProps<Props>(), { active: true });

const emit = defineEmits<{
  /** 已选成员数变化 */
  change: [count: number];
}>();

/** 选择弹窗开关 */
const show = ref(false);

/** 人员候选 */
const options = ref<CrmPickerOption[]>([]);

/** 已选成员 id */
const selectedIds = ref<string[]>([]);

/** 已选成员（按 id 索引） */
const selectedOptions = computed(() => options.value.filter(option => selectedIds.value.includes(option.value)));

/** 后端缺口说明 */
const TEAM_TIP = '注：团队成员群发指的是团队里的同事，后端暂时没有这一口径（进度总表 BP-07）。';

/** 切到这一档时再取人员选项 */
watch(
  () => props.active,
  active => {
    if (!active || options.value.length) return;
    fetchCrmUserOptions()
      .then(res => {
        options.value = res;
      })
      .catch(() => {
        // 20261030-chenweihua：人员选项取不到已由请求层冒泡，这里留空不假装有人。
        options.value = [];
      });
  },
  { immediate: true }
);

watch(selectedIds, value => emit('change', value.length));
</script>

<template>
  <div class="mass-send-team">
    <NButton type="primary" block @click="show = true">添加团队成员</NButton>

    <div class="mass-send-team__list">
      <NTag
        v-for="item in selectedOptions"
        :key="item.value"
        size="small"
        closable
        class="mass-send-team__tag"
        @close="selectedIds = selectedIds.filter(id => id !== item.value)"
      >
        {{ item.label }}
      </NTag>
    </div>

    <NAlert type="warning" :bordered="false" size="small">
      {{ TEAM_TIP }}
    </NAlert>

    <NModal
      :show="show"
      preset="card"
      style="width: 520px; max-height: 85vh"
      title="添加团队成员"
      @update:show="v => (show = v)"
    >
      <NSelect
        :value="selectedIds"
        :options="options"
        multiple
        filterable
        max-tag-count="responsive"
        placeholder="选择团队成员"
        @update:value="v => (selectedIds = v)"
      />
      <template #footer>
        <NSpace justify="end">
          <NButton @click="show = false">取消</NButton>
          <NButton type="primary" @click="show = false">确定</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.mass-send-team {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.mass-send-team__list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  min-height: 120px;
  padding: 8px;
  border: 1px dashed var(--n-border-color, #e5e7eb);
  border-radius: 4px;
}

.mass-send-team__tag {
  max-width: 100%;
}
</style>
