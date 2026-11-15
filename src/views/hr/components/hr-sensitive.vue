<script setup lang="ts">
// 20261115-chenweihua：敏感字段掩码。明文查看需授权且留痕（emit view 由页面写 changeLog）。
import { computed, ref } from 'vue';
import { maskBankCard, maskIdCard, maskPhone } from '../demo/logic';

const props = defineProps<{ value: string; kind: 'idCard' | 'phone' | 'bank'; canView: boolean }>();
const emit = defineEmits<{ (e: 'view'): void }>();
const revealed = ref(false);
const masked = computed(() => {
  if (props.kind === 'idCard') return maskIdCard(props.value);
  if (props.kind === 'phone') return maskPhone(props.value);
  return maskBankCard(props.value);
});
function reveal() {
  revealed.value = true;
  emit('view');
}
</script>

<template>
  <span v-if="!value" class="hr-sensitive__empty">—</span>
  <span v-else>
    {{ revealed && canView ? value : masked }}
    <NButton v-if="canView && !revealed" text size="tiny" type="primary" @click="reveal">查看</NButton>
  </span>
</template>
