<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { NCard, NSpin, useMessage } from 'naive-ui';

import { fetchGetLoginPageConfig } from '@/service/api/app-admin';
import AppSystemLogin from './Login.vue';

defineOptions({
  name: 'LoginPreview'
});

const route = useRoute();
const message = useMessage();

const loading = ref(true);
const config = ref<any>(null);

async function loadConfig() {
  const id = route.query.id as string;
  if (!id) {
    message.error('Missing system ID');
    loading.value = false;
    return;
  }

  try {
    const res = await fetchGetLoginPageConfig(id);
    if (res.data) {
      config.value = res.data;
    }
  } catch {
    message.error('Failed to load login page config');
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  loadConfig();
});
</script>

<template>
  <div class="preview-container">
    <NSpin :show="loading">
      <NCard v-if="config" class="preview-card">
        <template #header>
          <div class="preview-header">
            <span>{{ $t('page.appAdmin.preview') }} - {{ config.title || $t('page.appAdmin.loginPage') }}</span>
          </div>
        </template>
        <div class="preview-content">
          <AppSystemLogin v-if="config" :config="config" />
        </div>
      </NCard>
    </NSpin>
  </div>
</template>

<style scoped lang="scss">
.preview-container {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  padding: 20px;
}

.preview-card {
  max-width: 500px;
  width: 100%;
}

.preview-header {
  font-size: 16px;
  font-weight: 500;
}

.preview-content {
  min-height: 400px;
}
</style>
