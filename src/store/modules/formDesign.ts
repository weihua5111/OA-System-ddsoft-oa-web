/**
 * formDesign Pinia Store
 * 从j前端Vuex store迁移而来
 * @迁移日期 2026-05-28
 */
import { defineStore } from 'pinia';
import { ref } from 'vue';

export const useFormDesignStore = defineStore('formDesign', () => {
  // State
  const formConfig = ref<any>(null);

  // Actions
  function setFormConfig(config: any) {
    if (config && config.content) {
      formConfig.value = JSON.parse(config.content);
    } else {
      formConfig.value = config;
    }
  }

  return {
    formConfig,
    setFormConfig,
  };
});
