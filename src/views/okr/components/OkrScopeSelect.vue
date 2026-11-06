<script setup lang="ts">
/**
 * OKR 范围选择器（团队 = 后端部门维度）
 *
 * 20261106-chenweihua：`store.setDeptId` 在本版之前于整个 `src/` 下**零调用方**——
 * 「按团队看数据」只存在于后端接口和 store 里，界面上压根切不动。
 * 既然后端认 deptId 的入口已经有三类（阻塞、评分、五个统计口径），
 * 每页各写一个下拉必然出现「某页漏绑 version / 漏传 deptId」的不一致，故抽成这一处。
 *
 * `''` 不是「选中了某个假团队」，是后端「不加部门过滤」的口径，因此选项文案用「全公司」；
 * 数据范围还会与登录用户自己的部门权限取交集（后端 `scopedKeyResults`），
 * 所以选「全公司」不等于真的看得见全公司。
 */
import { computed } from 'vue';
import { useOkrStore } from '@/store/modules/okr';
import type { OkrTeam } from '@/types/api/okr';

const props = defineProps<{
  /** 可选团队（`GET /okr/team/list`），由页面取数后传入 */
  teams: OkrTeam[];
}>();

const store = useOkrStore();

const options = computed(() => [
  { label: '全公司', value: '' },
  ...props.teams.map(team => ({ label: team.name, value: team.id }))
]);

/** NSelect 抛出的 value 比 string 宽，收回来再交给 store */
function setScope(value: string | number): void {
  store.setDeptId(String(value));
}
</script>

<template>
  <NSelect :value="store.deptId" :options="options" size="small" @update:value="setScope" />
</template>
