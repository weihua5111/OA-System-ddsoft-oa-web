<script setup lang="ts">
import { useRouter } from 'vue-router';
import WecomServicesEditor from './components/wecom-services-editor.vue';

defineOptions({
  name: 'WecomEdit'
});

const router = useRouter();
</script>

<template>
  <WecomServicesEditor @exit="router.push('/wecom')" />
</template>
