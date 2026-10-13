<script setup lang="ts">
/**
 * OKR · 复盘表单（新建 / 编辑草稿共用）
 *
 * 20261010-chenweihua:
 * - 抽成独立组件的首要原因是**行数门禁**：review/index.vue 原本已 504 行（超限），
 *   再把四象限表单内联进去只会更糟，故表单整体外置，页面只留一个挂载点；
 * - 四象限（Keep / Improve / Learn / 下季怎么改）是复盘的固定骨架，
 *   「复制上季」与「新建」两条路径的差别只在于内容是否预填，
 *   所以两者共用本组件，用 initial 传入预填值即可，不必写两套。
 */
import { reactive, watch } from 'vue';
import OkrWriteDrawer from '@/views/okr/components/OkrWriteDrawer.vue';
import type { OkrObjective, OkrReview } from '@/types/api/okr';

const props = defineProps<{
  show: boolean;
  submitting: boolean;
  /** 可选复盘的目标（已过滤出可复盘的那些） */
  objectives: OkrObjective[];
  /** 预填草稿；为空表示「新建」而非「编辑」 */
  draft?: OkrReview | null;
  /** 🔴 当前周期名，只读展示，避免用户把复盘挂到别的周期 */
  cycleName: string;
}>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (
    e: 'submit',
    payload: {
      objectiveId: string;
      keepContent: string;
      improveContent: string;
      learnContent: string;
    }
  ): void;
}>();

const form = reactive({
  objectiveId: '',
  keepContent: '',
  improveContent: '',
  learnContent: '',
  nextContent: ''
});

function seedFrom(input: OkrReview | null | undefined, fallbackObjectiveId: string): void {
  form.objectiveId = input?.objectiveId ?? fallbackObjectiveId;
  form.keepContent = input?.keepContent ?? '';
  form.improveContent = input?.improveContent ?? '';
  form.learnContent = input?.learnContent ?? '';
  form.nextContent = '';
}

/**
 * 20261010-chenweihua:用 watch 而不是只在 setup 里 seed 一次——
 * 「复制上季」是先点按钮生成 draft、再点「新建」打开抽屉，
 * 两次的 draft 值不同且组件不会重建，只seed 一次会让第二次打开时残留上一次的预填内容。
 */
watch(
  () => [props.draft, props.show],
  () => {
    if (props.show) seedFrom(props.draft, props.objectives[0]?.id ?? '');
  },
  { immediate: true }
);

function submit(): void {
  if (!form.objectiveId) return;
  emit('submit', {
    objectiveId: form.objectiveId,
    keepContent: form.keepContent.trim(),
    improveContent: form.improveContent.trim(),
    learnContent: form.learnContent.trim()
  });
}
</script>

<template>
  <OkrWriteDrawer
    :show="show"
    :title="draft ? '编辑复盘草稿' : '新建复盘'"
    :submitting="submitting"
    @update:show="emit('update:show', $event)"
    @submit="submit"
  >
    <NForm label-placement="top" :show-feedback="false">
      <NFormItem :label="`所属周期：${cycleName}（只读）`">
        <NInput :value="cycleName" disabled />
      </NFormItem>
      <NFormItem label="关联目标">
        <NSelect
          :value="form.objectiveId"
          :options="objectives.map(o => ({ label: o.title, value: o.id }))"
          placeholder="复盘须挂在一个具体目标上"
          @update:value="(v: string) => (form.objectiveId = v)"
        />
      </NFormItem>
      <NFormItem label="做成了什么（Keep）">
        <NInput
          :value="form.keepContent"
          type="textarea"
          :rows="3"
          placeholder="本期哪些目标达成了，为什么"
          @update:value="form.keepContent = $event"
        />
      </NFormItem>
      <NFormItem label="没做成什么（Improve）">
        <NInput
          :value="form.improveContent"
          type="textarea"
          :rows="3"
          placeholder="未达成项及根因"
          @update:value="form.improveContent = $event"
        />
      </NFormItem>
      <NFormItem label="学到了什么（Learn）">
        <NInput
          :value="form.learnContent"
          type="textarea"
          :rows="3"
          placeholder="可沉淀进跨周期经验库的内容"
          @update:value="form.learnContent = $event"
        />
      </NFormItem>
      <NFormItem label="下季怎么改（Next）">
        <NInput :value="form.nextContent" type="textarea" :rows="3" @update:value="form.nextContent = $event" />
      </NFormItem>
    </NForm>
  </OkrWriteDrawer>
</template>

<style scoped>
.okr-review-form {
  font-family: var(--okr-font-family);
}
</style>
