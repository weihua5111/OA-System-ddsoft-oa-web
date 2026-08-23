<script setup lang="ts">
import { defineOptions } from 'vue';
import { useRouter } from 'vue-router';
import { $t } from '@/locales';

defineOptions({ name: 'WorkflowIndex' });

const router = useRouter();

router.replace('/workflow/task');
</script>

<template>
  <div />
</template>
