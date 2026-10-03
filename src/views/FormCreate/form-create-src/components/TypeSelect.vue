<script>
import { defineComponent } from 'vue';

export default defineComponent({
  name: 'TypeSelect',
  inject: ['designer'],
  props: {
    disabled: Boolean
  },
  computed: {
    t() {
      return this.designer.setupState.t;
    },
    activeRule() {
      return this.designer.setupState.activeRule;
    },
    customForm() {
      return this.designer.setupState.customForm;
    },
    menus() {
      const menus = [];
      const designer = this.designer.setupState;
      if (this.activeRule) {
        const name = this.activeRule._menu.name;
        const switchConfig = designer.getConfig('switchType', []);
        if (switchConfig === false) {
          return menus;
        }
        let switchs = [];
        switchConfig.forEach(lst => {
          if (lst.includes(name)) {
            switchs.push(...lst);
          }
        });
        switchs = switchs.filter((key, idx) => {
          return key !== name && switchs.indexOf(key) === idx;
        });
        if (switchs.length) {
          designer.menuList.forEach(item => {
            item.list.forEach(menu => {
              if (switchs.includes(menu.name)) {
                menus.push(menu);
              }
            });
          });
        } else {
          designer.menuList.forEach(item => {
            if (item.name === this.activeRule._menu.menu) {
              item.list.forEach(menu => {
                if (menu.name !== name) {
                  menus.push(menu);
                }
              });
            }
          });
        }
      }
      return menus.filter(menu => !this.designer.setupState.hiddenItem.includes(menu.name));
    }
  },
  methods: {
    handleCommand(item) {
      const activeRule = this.activeRule;
      let rule = this.activeRule;
      if (!rule._menu.inside) {
        rule = rule.__fc__.parent.rule;
      }
      const children = rule.__fc__.parent.rule.children;
      const replaceRule = this.designer.setupState.makeRule(item);
      let newRule = replaceRule;
      if (replaceRule.type === 'DragTool') {
        newRule = replaceRule.children[0];
      }
      if (newRule.field && activeRule.field) {
        ['title', 'info', 'field', 'validate', 'control', '$required'].forEach(k => {
          newRule[k] = activeRule[k];
        });
      } else if (activeRule?.computed?.hidden) {
        newRule.computed = { hidden: activeRule.computed.hidden };
      }
      if (activeRule.name) {
        newRule.name = activeRule.name;
      }
      ['name', 'id', 'on'].forEach(k => {
        if (activeRule[k]) {
          newRule[k] = activeRule[k];
        }
      });
      children.splice(children.indexOf(rule), 1, replaceRule);
      this.$nextTick().then(() => {
        this.designer.setupState.updateTree();
        this.designer.setupState.triggerActive(newRule);
      });
    }
  }
});
</script>

<template>
  <ElDropdown
    class="_fd-type-select"
    trigger="click"
    size="default"
    popper-class="_fd-type-select-pop"
    :disabled="disabled || !menus.length"
    @command="handleCommand"
  >
    <ElTag type="success" effect="plain" disable-transitions>
      <template v-if="activeRule">
        {{ t('com.' + activeRule._menu.name + '.name') || activeRule._menu.label }}
        <i v-if="!disabled && menus.length" class="fc-icon icon-down"></i>
      </template>
      <template v-else>
        {{ t('com.' + customForm.config.name + '.name') || customForm.config.label || customForm.config.name }}
      </template>
    </ElTag>
    <template #dropdown>
      <ElDropdownMenu>
        <ElDropdownItem v-for="item in menus" :key="item.name" :command="item">
          <div>
            <i class="fc-icon" :class="item.icon || 'icon-input'"></i>
            {{ t('com.' + item.name + '.name') || item.label }}
          </div>
        </ElDropdownItem>
      </ElDropdownMenu>
    </template>
  </ElDropdown>
</template>

<style>
._fd-type-select {
  cursor: pointer;
}

._fd-type-select.is-disabled {
  cursor: default;
}

._fd-type-select .fc-icon {
  font-size: 14px;
}

._fd-type-select-pop {
  max-height: 500px;
  overflow: auto;
}

._fd-type-select-pop .fc-icon {
  font-size: 14px;
}
</style>
