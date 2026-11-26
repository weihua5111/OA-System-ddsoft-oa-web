<script>
import { defineComponent } from 'vue';
import unique from '@form-create/utils/lib/unique';
import deepExtend from '@form-create/utils/lib/deepextend';
import errorMessage from '../utils/message';
import FnEditor from './FnEditor.vue';

const PREFIX = '[[FORM-CREATE-PREFIX-';
const SUFFIX = '-FORM-CREATE-SUFFIX]]';

export default defineComponent({
  name: 'FnConfig',
  components: {
    FnEditor
  },
  inject: ['designer'],
  props: {
    modelValue: [Object, undefined, null],
    eventConfig: {
      type: Array,
      default: () => []
    }
  },
  emits: ['update:modelValue'],
  data() {
    return {
      visible: false,
      activeData: null,
      defActive: 'no',
      event: {},
      cus: false,
      eventStr: ''
    };
  },
  computed: {
    eventInfo() {
      const info = {};
      this.eventConfig.forEach(v => {
        info[v.name] = v.info;
      });
      return info;
    },
    t() {
      return this.designer.setupState.t;
    },
    eventNum() {
      let num = 0;
      Object.keys(this.modelValue || {}).forEach(k => {
        if (this.modelValue[k]) {
          num++;
        }
      });
      return num;
    }
  },
  watch: {
    visible(v) {
      this.event = v ? this.loadFN(deepExtend({}, this.modelValue || {})) : {};
      if (!v) {
        this.destroy();
      }
    }
  },
  methods: {
    getArgs(item) {
      return item.args.join(', ');
    },
    loadFN(e) {
      const val = {};
      this.eventConfig.forEach(item => {
        const k = item.name;
        const fn = e[k] || '';
        val[k] = {
          item,
          fn
        };
      });
      return val;
    },
    parseFN(e) {
      const on = {};
      Object.keys(e).forEach(k => {
        if (e[k].fn) {
          on[k] = e[k].fn;
        }
      });
      return on;
    },
    edit(data) {
      data.key = unique();
      this.activeData = data;
      this.eventStr = data.fn || `${PREFIX}function ${data.item.name}(${this.getArgs(data.item)}){}${SUFFIX}`;
      this.defActive = data.item.name;
    },
    save() {
      if (this.$refs.fn.save()) {
        this.activeData.fn = this.eventStr;
        this.destroy();
        return true;
      }
      return false;
    },
    destroy() {
      this.activeData = null;
      this.defActive = 'no';
    },
    close() {
      this.destroy();
    },
    submit() {
      if (this.activeData && !this.save()) {
        return;
      }
      this.$emit('update:modelValue', this.parseFN(this.event));
      this.visible = false;
      this.destroy();
    }
  }
});
</script>

<template>
  <div class="_fd-fn-list">
    <ElBadge :value="eventNum" type="warning" :hidden="eventNum < 1">
      <ElButton size="small" @click="visible = true">{{ t('event.title') }}</ElButton>
    </ElBadge>
    <ElDialog
      v-model="visible"
      class="_fd-fn-list-dialog"
      :title="t('event.title')"
      destroy-on-close
      :close-on-click-modal="false"
      append-to-body
      width="1080px"
    >
      <ElContainer class="_fd-fn-list-con" style="height: 600px">
        <ElAside style="width: 300px">
          <ElContainer class="_fd-fn-list-l">
            <ElHeader class="_fd-fn-list-head" height="40px">
              <ElText type="primary" size="default">
                {{ t('event.list') }}
              </ElText>
            </ElHeader>
            <ElMain>
              <ElMenu v-model="activeData" :default-active="defActive">
                <template v-for="(item, name) in event">
                  <ElMenuItem :index="name">
                    <div
                      class="_fd-fn-list-method"
                      role="button"
                      @click.stop="edit(item)"
                      tabindex="0"
                      @keydown.enter.prevent="($event.currentTarget).click()"
                      @keydown.space.prevent="($event.currentTarget).click()"
                    >
                      <span>
                        function
                        <span>{{ name }}</span>
                      </span>
                      <span v-if="eventInfo[name]" class="_fd-label">{{ eventInfo[name] }}</span>
                      <span v-if="item.fn" class="_fd-dot"></span>
                    </div>
                  </ElMenuItem>
                </template>
              </ElMenu>
            </ElMain>
          </ElContainer>
        </ElAside>
        <ElMain>
          <ElContainer class="_fd-fn-list-r">
            <ElHeader v-if="activeData" class="_fd-fn-list-head" height="40px">
              <ElButton size="small" @click="close">{{ t('props.cancel') }}</ElButton>
              <ElButton size="small" type="primary" color="#2f73ff" @click="save">{{ t('props.save') }}</ElButton>
            </ElHeader>
            <ElMain v-if="activeData">
              <FnEditor ref="fn" v-model="eventStr" :name="activeData.item.name" :args="activeData.item.args" />
            </ElMain>
          </ElContainer>
        </ElMain>
      </ElContainer>
      <template #footer>
        <div>
          <ElButton size="default" @click="visible = false">{{ t('props.cancel') }}</ElButton>
          <ElButton type="primary" size="default" color="#2f73ff" @click="submit">{{ t('props.ok') }}</ElButton>
        </div>
      </template>
    </ElDialog>
  </div>
</template>

<style>
._fd-fn-list,
._fd-fn-list .el-badge {
  width: 100%;
}

._fd-fn-list .el-button {
  font-weight: 400;
  width: 100%;
  border-color: #2e73ff;
  color: #2e73ff;
}

._fd-fn-list-con .el-main {
  padding: 0;
}

._fd-fn-list-l,
._fd-fn-list-r {
  display: flex;
  flex-direction: column;
  flex: 1;
  height: 100%;
  border: 1px solid #ececec;
}

._fd-fn-list-head {
  display: flex;
  padding: 5px 15px;
  border-bottom: 1px solid #eee;
  background: #f8f9ff;
  align-items: center;
}

._fd-fn-list-head .el-button.is-link {
  color: #2f73ff;
}

._fd-fn-list-r {
  border-left: 0 none;
}

._fd-fn-list-r ._fd-fn-list-head {
  justify-content: flex-end;
}

._fd-fn-list-l > .el-main,
._fd-fn-list-r > .el-main {
  display: flex;
  flex-direction: row;
  flex: 1;
  flex-basis: auto;
  box-sizing: border-box;
  min-width: 0;
  width: 100%;
}

._fd-fn-list-r > .el-main {
  flex-direction: column;
}

._fd-fn-list-l .el-menu {
  padding: 0 10px 5px;
  border-right: 0 none;
  width: 100%;
  border-top: 0 none;
  overflow: auto;
}

._fd-fn-list-l .el-menu-item.is-active {
  background: #e4e7ed;
  color: #303133;
}

._fd-fn-list-l .el-menu-item {
  height: auto;
  line-height: 1em;
  border: 1px solid #ececec;
  border-radius: 5px;
  padding: 0;
  margin-top: 5px;
}

._fd-fn-list-method {
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 10px 20px 10px 0;
  font-size: 14px;
  line-height: 1em;
  font-family: var(--font-mono);
  width: 100%;
  overflow: hidden;
  white-space: pre-wrap;
  position: relative;
  box-sizing: border-box;
}

._fd-fn-list-method ._fd-label {
  margin-top: 4px;
  color: #aaaaaa;
  font-size: 12px;
}

._fd-fn-list-method ._fd-dot {
  position: absolute;
  top: 50%;
  margin-top: -3px;
  right: 16px;
  display: block;
  width: 6px;
  height: 6px;
  background: #00c050;
  border-radius: 15px;
}

._fd-fn-list-method-info > span:first-child,
._fd-fn-list-method > span:first-child {
  color: #9d238c;
}

._fd-fn-list-method-info > span:first-child > span,
._fd-fn-list-method > span:first-child > span {
  color: #000;
  margin-left: 10px;
}

._fd-fn-list-con .CodeMirror {
  height: 100%;
  width: 100%;
}

._fd-fn-list-con .CodeMirror-wrap pre.CodeMirror-line {
  padding-left: 20px;
}
</style>
