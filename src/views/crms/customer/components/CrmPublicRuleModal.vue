<script setup lang="ts">
/**
 * 公海规则说明弹窗
 *
 * 20261027-chenweihua：原型在公海 / 垃圾客户页都有一个「公海规则说明」按钮，
 * 点开是一张「客户类型 / 未成交天数 / 未跟进天数」的表 + 一段规则说明。
 * 两页的表内容不一样（公海按 普通客户 / 重点客户，垃圾按 企业客户 / 个人客户），
 * 这里按页面形态给不同的表。
 */
import { computed } from 'vue';
import { NModal, NTable } from 'naive-ui';

interface Props {
  /** 是否显示 */
  show: boolean;
  /** 页面形态：public 公海 / trash 垃圾 */
  mode: 'public' | 'trash';
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:show': [boolean];
}>();

/** 规则表：客户类型 / 未成交天数 / 未跟进天数 */
const rules = computed(() =>
  props.mode === 'public'
    ? [
        { type: '普通客户', noDealDays: 60, noFollowupDays: 30 },
        { type: '重点客户', noDealDays: 90, noFollowupDays: 30 }
      ]
    : [
        { type: '企业客户', noDealDays: 60, noFollowupDays: 30 },
        { type: '个人客户', noDealDays: 90, noFollowupDays: 30 }
      ]
);
</script>

<template>
  <NModal
    :show="props.show"
    preset="card"
    style="width: 520px; max-height: 85vh"
    title="公海规则说明"
    :bordered="false"
    @update:show="(v: boolean) => emit('update:show', v)"
  >
    <NTable size="small" :single-line="false" :bordered="true">
      <thead>
        <tr>
          <th>客户类型</th>
          <th>未成交天数</th>
          <th>未跟进天数</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="rule in rules" :key="rule.type">
          <td>{{ rule.type }}</td>
          <td>{{ rule.noDealDays }}</td>
          <td>{{ rule.noFollowupDays }}</td>
        </tr>
      </tbody>
    </NTable>
    <p class="crm-public-rule__desc">
      超过N天“未成交”和“未跟进”的客户，由系统定时划入公海。
      从开启公海或获得客户（新增、转移、从公海抢到客户）开始来计算客户多久未达到“成交”和“跟进”状态。
    </p>
  </NModal>
</template>

<style scoped>
.crm-public-rule__desc {
  margin: 12px 0 0;
  font-size: 13px;
  line-height: 1.7;
}
</style>
