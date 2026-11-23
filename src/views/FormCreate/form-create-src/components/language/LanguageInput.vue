<script>
import { defineComponent } from 'vue';

export default defineComponent({
  name: 'LanguageInput',
  inject: ['designer'],
  props: {
    size: String,
    placeholder: String,
    modelValue: String,
    disabled: Boolean
  },
  emits: ['update:modelValue', 'blur', 'change'],
  computed: {
    isVar() {
      return Boolean((this.modelValue || '').match(/^\{\{\s*\$t\.(.+)\s*\}\}$/));
    },
    t() {
      return this.designer.setupState.t;
    },
    localeList() {
      const localeOptions = this.designer.setupState.getConfig('localeOptions', [
        { value: 'zh-cn', label: '简体中文' },
        { value: 'en', label: 'English' }
      ]);
      const localeList = [];
      const locale = this.designer.props?.locale?.name || 'zh-cn';
      localeOptions.forEach(item => {
        if (item.value === locale) {
          localeList.unshift(item);
        } else if (localeList.length < 2) {
          localeList.push(item);
        }
      });
      if (localeList.length > 2) {
        localeList.pop();
      }
      return localeList;
    },
    showLanguage() {
      return this.designer.setupState.getConfig('showLanguage');
    },
    language() {
      const language = this.designer.setupState.formOptions.language || {};
      const column = {};
      Object.keys(language).forEach(lang => {
        Object.keys(language[lang]).forEach(key => {
          if (!column[key]) {
            column[key] = {
              key
            };
          }
          column[key][lang] = language[lang][key];
        });
      });
      return Object.values(column);
    }
  },
  mounted() {},
  methods: {
    openConfig() {
      this.designer.setupState.activeModule = 'language';
    },
    clickLang(key) {
      this.onInput(`{{$t.${key}}}`);
      this.$refs.pop.hide();
    },
    onInput(val) {
      this.$emit('update:modelValue', val);
      this.$emit('change', val);
    }
  }
});
</script>

<template>
  <ElInput
    class="_fd-language-input"
    :class="{ 'is-variable': isVar }"
    :placeholder="placeholder"
    :disabled="disabled"
    :model-value="modelValue"
    :size="size || 'small'"
    @update:modelValue="onInput"
    @blur="$emit('blur')"
  >
    <template v-if="showLanguage !== false" #append>
      <ElPopover
        ref="pop"
        placement="bottom-end"
        :width="300"
        :hide-after="0"
        trigger="click"
        popper-class="_fd-language-popover"
      >
        <template #reference>
          <i class="fc-icon icon-language"></i>
        </template>
        <div class="_fd-language-list">
          <div class="_fd-language-header">
            <div class="_fd-language-title">
              {{ t('language.select') }}
              <i class="fc-icon icon-setting" @click="openConfig"></i>
            </div>
            <div class="_fd-language-name">
              <template v-for="item in localeList" :key="item.value">
                <div>{{ item.label }}</div>
              </template>
            </div>
          </div>
          <template v-for="lang in language" :key="lang.key">
            <div
              class="_fd-language-item"
              role="button"
              tabindex="0"
              @click="clickLang(lang.key)"
              @keydown.enter.prevent="($event.currentTarget).click()"
              @keydown.space.prevent="($event.currentTarget).click()"
            >
              <template v-for="item in localeList" :key="item.value">
                <div>{{ lang[item.value] || '-' }}</div>
              </template>
            </div>
          </template>
        </div>
      </ElPopover>
    </template>
  </ElInput>
</template>

<style>
._fd-language-list {
  max-height: 320px;
  padding-top: 70px;
  overflow: auto;
}

._fd-language-input .el-input-group__append {
  width: 25px;
  padding: 0;
  margin: 0;
  color: #aaaaaa;
  cursor: pointer;
}

._fd-language-input.is-variable input {
  color: #2e73ff;
}

._fd-language-header,
._fd-language-item {
  display: flex;
  border-bottom: 1px solid #ececec;
  padding: 0 12px;
}

._fd-language-header {
  font-weight: 500;
  padding-top: 10px;
  overflow: auto;
  color: #262626;
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  background-color: #ffffff;
  flex-direction: column;
}

._fd-language-name > div,
._fd-language-item > div {
  flex: 1;
  font-size: 12px;
  padding: 5px;
  min-width: 70px;
}

._fd-language-title {
  margin: 6px 0;
}

._fd-language-title .fc-icon {
  color: #2e73ff;
  cursor: pointer;
  font-size: 14px;
}

._fd-language-name {
  display: flex;
}

._fd-language-name > div {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

._fd-language-item {
  cursor: pointer;
}

._fd-language-item:hover {
  color: #2e73ff;
  background-color: #ccdfff;
}

._fd-language-popover {
  padding: 0 !important;
}
</style>
