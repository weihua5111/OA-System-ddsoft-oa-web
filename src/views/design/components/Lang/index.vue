<!--
 * @Author: June 1601745371@qq.com
 * @Date: 2024-03-08 11:32:27
 * @LastEditors: June 1601745371@qq.com
 * @LastEditTime: 2024-04-28 04:20:00
 * @FilePath: \github\yft-design\src\components\Lang\index.vue
 * @Description: 这是默认设置,请设置`customMade`, 打开koroFileHeader查看配置 进行设置: https://github.com/OBKoro1/koro1FileHeader/wiki/%E9%85%8D%E7%BD%AE
-->
<script name="Lang" lang="ts" setup>
import { ref } from 'vue';
import { useAppStore } from '@/store/modules/app';

const appStore = useAppStore();

interface LangItem {
  langType: App.I18n.LangType;
  langName: string;
}

const LANGMAP: Record<string, string> = {
  'zh-CN': '中文',
  'en-US': 'English'
};

const langList = ref<LangItem[]>(
  Object.entries(LANGMAP).map(([langType, langName]) => ({ langType: langType as App.I18n.LangType, langName }))
);

const onDropdown = async (command: string) => {
  if (!command) return;
  console.log('[Lang] 切换语言:', command, '当前 appStore.locale:', appStore.locale);
  await appStore.changeLocale(command as App.I18n.LangType);
  console.log('[Lang] 切换后 appStore.locale:', appStore.locale, 'localStorage:', localStorage.getItem('lang'));
  window.location.reload();
};
</script>

<template>
  <ElDropdown trigger="click" @command="onDropdown">
    <span class="handler-dropdown">
      <ElButton text><IconTranslate class="handler-icon" /></ElButton>
    </span>
    <template #dropdown>
      <ElDropdownMenu>
        <ElDropdownItem v-for="lang in langList" :key="lang.langType" :command="lang.langType">
          {{ lang.langName }}
        </ElDropdownItem>
      </ElDropdownMenu>
    </template>
  </ElDropdown>
</template>

<style lang="scss" scoped>
.handler-icon {
  font-size: 16px;
  width: 18px;
}
</style>
