<script setup lang="ts">
// 20261226-chenweihua：联合商机子页——线索池（从原单页拆出，挂侧栏「联合商机」子菜单）。
// 口径说明与检索条由 PvLeadPanel 自带（标题行疑问号 + 同排检索），本页只提供页头。
import PvLeadPanel from './components/PvLeadPanel.vue';
import PvPage from './components/PvPage.vue';
</script>

<template>
  <PvPage title="线索池">
    <PvLeadPanel />
  </PvPage>
</template>
