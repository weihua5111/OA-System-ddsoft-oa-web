<script>
import { defineComponent } from 'vue';
import { deepCopy } from '@form-create/utils/lib/deepextend';
import { localeOptions } from '../utils';
import FnInput from './FnInput.vue';
import LanguageInput from './language/LanguageInput.vue';

export default defineComponent({
  name: 'Validate',
  components: {
    LanguageInput,
    FnInput
  },
  inject: ['designer'],
  props: {
    modelValue: Array
  },
  emits: ['update:modelValue'],
  data() {
    return {
      validate: this.parseValue(this.modelValue || [])
    };
  },
  computed: {
    t() {
      return this.designer.setupState.t;
    },
    modes() {
      const activeRule = this.designer.setupState.activeRule;
      if (activeRule && activeRule._menu.subForm === 'object') {
        return {
          validator: this.t('validate.modes.validator')
        };
      }
      return {
        len: this.t('validate.modes.len'),
        maxLen: this.t('validate.modes.maxLen'),
        minLen: this.t('validate.modes.minLen'),
        pattern: this.t('validate.modes.pattern'),
        uppercase: this.t('validate.modes.uppercase'),
        lowercase: this.t('validate.modes.lowercase'),
        email: this.t('validate.modes.email'),
        url: this.t('validate.modes.url'),
        ip: this.t('validate.modes.ip'),
        phone: this.t('validate.modes.phone'),
        min: this.t('validate.modes.min'),
        max: this.t('validate.modes.max'),
        positive: this.t('validate.modes.positive'),
        negative: this.t('validate.modes.negative'),
        integer: this.t('validate.modes.integer'),
        number: this.t('validate.modes.number'),
        validator: this.t('validate.modes.validator')
      };
    },
    triggers() {
      return localeOptions(this.t, [
        { label: 'blur', value: 'blur' },
        { label: 'change', value: 'change' },
        { label: 'submit', value: 'submit' }
      ]);
    }
  },
  watch: {
    modelValue(n) {
      this.validate = this.parseValue(n || []);
    }
  },
  methods: {
    handleCommand(mode) {
      const newItem = {
        mode,
        trigger: 'blur',
        adapter: true
      };

      // 为不同类型的验证规则设置默认值
      if (
        ['uppercase', 'lowercase', 'email', 'url', 'ip', 'phone', 'positive', 'negative', 'integer', 'number'].includes(
          mode
        )
      ) {
        newItem[mode] = true;
      } else if (['min', 'max', 'len', 'minLen', 'maxLen'].includes(mode)) {
        newItem[mode] = 0;
      } else if (mode === 'pattern') {
        newItem[mode] = '';
      }
      this.validate.push(newItem);
      this.onInput();
    },
    autoMessage(item) {
      const title = this.designer.setupState.activeRule.title;
      if (this.designer.setupState.activeRule) {
        item.message = this.t('validate.autoRequired', { title });
        this.onInput();
      }
    },
    getSpan(item) {
      return [
        'pattern',
        'validator',
        'required',
        'uppercase',
        'lowercase',
        'email',
        'url',
        'ip',
        'phone',
        'positive',
        'negative',
        'integer',
        'number'
      ].includes(item.mode)
        ? 24
        : 12;
    },
    onInput() {
      this.$emit(
        'update:modelValue',
        this.validate.map(item => {
          item = { ...item };
          if (!item.message) {
            delete item.message;
          }
          return item;
        })
      );
    },
    remove(idx) {
      this.validate.splice(idx, 1);
      this.onInput();
    },
    parseValue(val) {
      return deepCopy(
        val.map(v => {
          if (v.validator) {
            v.mode = 'validator';
          }
          if (!v.mode) {
            Object.keys(v).forEach(k => {
              if (!['message', 'type', 'trigger', 'mode'].includes(k)) {
                v.mode = k;
              }
            });
          }
          return v;
        })
      );
    }
  }
});
</script>

<template>
  <div class="_fd-validate">
    <template v-for="(item, idx) in validate">
      <div class="_fd-validate-item">
        <div class="_fd-validate-title">
          <div>
            <span>{{ idx + 1 }}</span>
            {{ modes[item.mode] }}
          </div>
          <i class="fc-icon icon-delete-circle" @click="remove(idx)"></i>
        </div>
        <ElRow>
          <ElCol :span="getSpan(item)">
            <ElFormItem :label="t('validate.mode')">
              <ElSelect v-model="item.trigger" @change="onInput">
                <ElOption v-for="item in triggers" :key="item.value" :label="item.label" :value="item.value" />
              </ElSelect>
            </ElFormItem>
          </ElCol>
          <ElCol
            v-if="
              ![
                'required',
                'uppercase',
                'lowercase',
                'email',
                'url',
                'ip',
                'phone',
                'positive',
                'negative',
                'integer',
                'number'
              ].includes(item.mode)
            "
            :span="getSpan(item)"
          >
            <ElFormItem :label="modes[item.mode]">
              <template v-if="item.mode === 'pattern'">
                <ElInput v-model="item[item.mode]" @change="onInput"></ElInput>
              </template>
              <template v-else-if="item.mode === 'validator'">
                <FnInput
                  v-model="item[item.mode]"
                  name="validator"
                  :args="item.adapter ? ['value', 'callback'] : ['rule', 'value', 'callback']"
                  @change="onInput"
                >
                  {{ t('validate.modes.validator') }}
                </FnInput>
              </template>
              <template v-else>
                <ElInputNumber v-model="item[item.mode]" @change="onInput"></ElInputNumber>
              </template>
            </ElFormItem>
          </ElCol>
          <ElCol :span="24">
            <ElFormItem :label="t('validate.message')">
              <LanguageInput
                v-model="item.message"
                :placeholder="t('validate.requiredPlaceholder')"
                @change="onInput"
              ></LanguageInput>
            </ElFormItem>
          </ElCol>
        </ElRow>
      </div>
    </template>

    <ElDropdown trigger="click" size="default" popper-class="_fd-validate-pop" @command="handleCommand">
      <ElButton class="_fd-validate-btn" plain size="small">{{ t('validate.rule') }} +</ElButton>
      <template #dropdown>
        <ElDropdownMenu>
          <ElDropdownItem v-for="(label, value) in modes" :key="value" :command="value">
            <div>{{ label }}</div>
          </ElDropdownItem>
        </ElDropdownMenu>
      </template>
    </ElDropdown>
  </div>
</template>

<style>
._fd-validate {
  display: flex;
  flex-direction: column;
  width: 100%;
}

._fd-validate-btn {
  font-weight: 400;
  width: 100%;
  border-color: #2e73ff;
  color: #2e73ff;
}

._fd-validate-pop .el-dropdown-menu__item {
  width: 248px;
}

._fd-validate-item {
  border-bottom: 1px dashed #ececec;
  margin-bottom: 10px;
}

._fd-validate-item .el-col-12:first-child {
  padding-right: 5px;
}

._fd-validate-item .el-col-12 + .el-col-12 {
  padding-left: 5px;
}

._fd-validate-item .el-input-number {
  width: 100%;
}

._fd-validate-title {
  display: flex;
  flex-direction: row;
  justify-content: space-between;
  margin-bottom: 10px;
}

._fd-validate-title > div {
  display: flex;
  align-items: center;
}

._fd-validate-title > div > span {
  width: 16px;
  height: 16px;
  background: #ececec;
  text-align: center;
  font-size: 12px;
  line-height: 16px;
  border-radius: 15px;
  margin-right: 5px;
}

._fd-validate-title i {
  cursor: pointer;
}

._fd-validate-title i:hover {
  color: #ff2e2e;
}

._fd-validate .append-msg {
  cursor: pointer;
}

._fd-validate .el-input-group__append {
  padding: 0 10px;
}
</style>
