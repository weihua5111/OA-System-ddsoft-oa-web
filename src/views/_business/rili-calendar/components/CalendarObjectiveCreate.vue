<script setup lang="ts">
/**
 * 日历页「创建 → 新建OKR目标」的原地弹框
 *
 * 目标管理页右上角「+ 新建目标」用的是 ObjectiveWriteForm，字段、校验与提交接口都在它内部，
 * 这里不复制第二套表单，只补调用方该给的东西：周期 / 部门候选、上级目标候选、
 * 默认周期与部门，以及保存成功后的提示与刷新。
 *
 * 依赖：service/api/okr、store/modules/okr、views/okr/components/ObjectiveWriteForm.vue
 * 被依赖：./index.vue（异步加载，首次点开才下发这块代码）
 * 约束：日历是高频入口，选项一律在弹框打开后才取，不在页面挂载时打 OKR 接口。
 */
import { onMounted, ref } from 'vue';
import { fetchCycles, fetchObjectives, fetchTeams } from '@/service/api/okr';
import { useOkrStore } from '@/store/modules/okr';
import ObjectiveWriteForm from '@/views/okr/components/ObjectiveWriteForm.vue';
import { notifyError, notifySuccess } from '@/views/okr/utils/notify';
import type { OkrCycle, OkrTeam } from '@/types/api/okr';

defineProps<{
  /** 由页面层控制挂载；一次挂载对应一次新建 */
  show: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  /** 保存成功：页面层据此刷新列表视图的分类数据 */
  (e: 'saved'): void;
}>();

defineOptions({ name: 'RiliCalendarObjectiveCreate' });

const okrStore = useOkrStore();
const cycles = ref<OkrCycle[]>([]);
const teams = ref<OkrTeam[]>([]);
const parentOptions = ref<Array<{ label: string; value: string }>>([]);
/** 表单真正显示的时机：当前周期解析完之前不能显示，否则新建时默认周期会落空 */
const formVisible = ref(false);

/**
 * 候选数据异步填充，不阻塞弹框出现。
 * 目标候选只带 cycleId，不透传 store.query —— 那个 keyword / deptId 是其它 OKR 页面的筛选态，
 * 带进来会让「上级目标」少一批可选项。
 */
async function loadOptions() {
  try {
    const [cycleRes, teamRes, objectiveRes] = await Promise.all([
      fetchCycles(),
      fetchTeams(),
      fetchObjectives({ cycleId: okrStore.cycleId || undefined })
    ]);
    cycles.value = cycleRes.data ?? [];
    teams.value = teamRes.data ?? [];
    // 与目标管理页一致：按层级缩进，让「谁在谁下面」在下拉里也看得出来
    parentOptions.value = (objectiveRes.data ?? []).map(o => ({
      label: `${'　'.repeat(Math.max(0, o.level - 1))}${o.title}`,
      value: o.id
    }));
  } catch (err) {
    notifyError(err);
  }
}

onMounted(async () => {
  // ObjectiveWriteForm 只在 show: false→true 的那一刻 resetForm 一次，默认周期必须先就位
  await okrStore.ensureCycleLoaded();
  formVisible.value = true;
  loadOptions();
});

/** 关闭要同步回页面层：页面层随即卸载本组件，下次打开重新取一遍候选，不会用旧列表 */
function handleShowChange(value: boolean) {
  formVisible.value = value;
  if (!value) emit('update:show', false);
}

/**
 * 保存成功：提示 + 两处刷新。
 * 用 bump 而不是 notifyWritten：后者会写 lastWriteMessage，
 * 已挂载的 OKR 页面会顺着它再弹一次「目标已创建」，与这里的提示重复。
 */
function handleSaved(_objectiveId: string) {
  notifySuccess('目标已创建');
  okrStore.bump();
  emit('saved');
}
</script>

<template>
  <ObjectiveWriteForm
    :show="show && formVisible"
    :objective="null"
    :cycles="cycles"
    :teams="teams"
    :parent-options="parentOptions"
    :default-cycle-id="okrStore.cycleId"
    :default-dept-id="okrStore.deptId"
    @update:show="handleShowChange"
    @saved="handleSaved"
  />
</template>
