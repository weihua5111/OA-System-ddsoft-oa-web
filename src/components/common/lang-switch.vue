<script setup lang="ts">
import { computed } from 'vue';
import { $t } from '@/locales';

const props = withDefaults(defineProps<Props>(), {
  showTooltip: true
});

const emit = defineEmits<Emits>();

defineOptions({
  name: 'LangSwitch'
});

interface Props {
  /** Current language */
  lang: App.I18n.LangType;
  /** Language options */
  langOptions: App.I18n.LangOption[];
  /** Show tooltip */
  showTooltip?: boolean;
}

type Emits = {
  (e: 'changeLang', lang: App.I18n.LangType): void;
};

const tooltipContent = computed(() => {
  if (!props.showTooltip) return '';

  return $t('icon.lang');
});

/** Add bottom margin to all options except the last one for proper visual separation */
const dropdownOptions = computed(() => {
  const lastIndex = props.langOptions.length - 1;

  return props.langOptions.map((option, index) => ({
    ...option,
    props: {
      class: index < lastIndex ? 'mb-1' : undefined
    }
  }));
});

function changeLang(key: string | number) {
  emit('changeLang', key as App.I18n.LangType);
}
</script>

<template>
  <NDropdown :value="lang" :options="dropdownOptions" trigger="click" @select="changeLang">
    <div>
      <ButtonIcon :tooltip-content="tooltipContent" tooltip-placement="left">
        <SvgIcon icon="heroicons:language" />
      </ButtonIcon>
    </div>
  </NDropdown>
</template>

<style scoped></style>
