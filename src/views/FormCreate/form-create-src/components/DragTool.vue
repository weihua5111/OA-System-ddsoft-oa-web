<script>
import { defineComponent } from 'vue';

export default defineComponent({
  name: 'DragTool',
  inject: {
    fcx: {
      default: null
    },
    designer: {
      default: null
    },
    dragTool: {
      default: null
    }
  },
  provide() {
    return {
      dragTool: this
    };
  },
  props: {
    dragBtn: Boolean,
    children: String,
    mask: Boolean,
    hidden: Boolean,
    handleBtn: [Boolean, Array],
    formCreateInject: Object,
    unique: String,
    only: Boolean
  },
  emits: ['create', 'copy', 'addChild', 'delete', 'active', 'fc.el'],
  computed: {
    isCreate() {
      return this.dragTool ? Boolean(this.dragTool.children) : false;
    },
    btns() {
      if (Array.isArray(this.handleBtn)) {
        return this.handleBtn.length ? this.handleBtn : false;
      }
      return this.handleBtn !== false;
    },
    id() {
      return this.unique || this.formCreateInject.id;
    },
    hiddenMenu() {
      return this.designer.ctx.hiddenDragMenu;
    },
    hiddenBtn() {
      return this.designer.ctx.hiddenDragBtn;
    },
    rule() {
      return this.formCreateInject?.rule?._config._get();
    },
    t() {
      return this.designer.setupState.t;
    },
    permission() {
      if (!this.rule) {
        return {};
      }
      return this.designer.setupState.getPermission(this.rule);
    }
  },
  mounted() {
    this.$emit('fc.el', this);
  },
  methods: {
    active() {
      if (this.fcx.active === this.id) return;
      this.fcx.active = this.id;
      this.$emit('active');
    }
  }
});
</script>

<template>
  <div
    class="_fd-drag-tool"
    :class="{ active: fcx.active === id }"
    role="button"
    tabindex="0"
    @click.stop="active"
    @keydown.enter.prevent="($event.currentTarget).click()"
    @keydown.space.prevent="($event.currentTarget).click()"
  >
    <div v-if="mask" class="_fd-drag-mask"></div>
    <div v-if="hidden" class="_fd-drag-hidden">
      <i class="fc-icon icon-eye-close"></i>
      {{ t('props.hide') }}
    </div>
    <div v-if="!hiddenBtn && permission.move !== false" class="_fd-drag-l" @click.stop>
      <div v-if="dragBtn !== false" v-show="fcx.active === id" class="_fd-drag-btn" style="cursor: move">
        <i class="fc-icon icon-move"></i>
      </div>
    </div>
    <div v-if="btns !== false && !hiddenMenu && permission.dragMenu !== false" class="_fd-drag-r">
      <slot name="handle">
        <div
          v-if="permission.create !== false && isCreate && (btns === true || btns.includes('create'))"
          class="_fd-drag-btn"
          @click.stop="$emit('create')"
        >
          <i class="fc-icon icon-add"></i>
        </div>
        <div
          v-if="permission.copy !== false && !only && (btns === true || btns.includes('copy'))"
          class="_fd-drag-btn"
          @click.stop="$emit('copy')"
        >
          <i class="fc-icon icon-copy"></i>
        </div>
        <div
          v-if="permission.addChild !== false && children && (btns === true || btns.includes('addChild'))"
          class="_fd-drag-btn"
          @click.stop="$emit('addChild')"
        >
          <i class="fc-icon icon-add-child"></i>
        </div>
        <div
          v-if="permission.delete !== false && (btns === true || btns.includes('delete'))"
          class="_fd-drag-btn _fd-drag-danger"
          @click.stop="$emit('delete')"
        >
          <i class="fc-icon icon-delete"></i>
        </div>
      </slot>
    </div>
    <slot name="default"></slot>
  </div>
</template>

<style>
._fd-drag-tool {
  position: relative;
  display: block;
  min-height: 20px;
  box-sizing: border-box;
  padding: 2px;
  outline: 1px dashed var(--fc-tool-border-color);
  overflow: hidden;
  word-wrap: break-word;
  word-break: break-all;
  z-index: 0;
}

._fd-drag-tool ._fd-drag-tool {
  height: calc(100% - 6px);
  margin: 3px;
}

._fd-drag-tool + ._fd-drag-tool {
  margin-top: 5px;
}

._fd-drag-tool.active {
  outline: 1px solid #2e73ff;
}

._fd-drag-tool.active > div > ._fd-drag-btn {
  display: flex;
}

._fd-drag-tool:not(.active):hover > div > ._fd-drag-btn {
  display: flex !important;
  opacity: 0.7;
}

._fd-drag-tool._fd-drop-hover ._fd-drag-box {
  padding-top: 15px !important;
  padding-bottom: 15px !important;
}

._fd-drag-tool ._fd-drag-btn {
  display: none;
}

._fd-drag-r {
  position: absolute;
  right: 2px;
  top: calc(100% - 20px);
  z-index: 1904;
}

._fd-drag-l {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 1904;
}

._fd-drag-btn {
  height: 18px;
  width: 18px;
  color: #fff;
  background-color: #2e73ff;
  text-align: center;
  line-height: 20px;
  padding-bottom: 1px;
  float: left;
  cursor: pointer;
  justify-content: center;
}

._fd-drag-btn + ._fd-drag-btn {
  margin-left: 2px;
}

._fd-drag-danger {
  background-color: #ff2e2e;
}

._fd-drag-btn i {
  font-size: 14px;
}

._fd-drag-mask,
._fd-drag-hidden {
  z-index: 1900;
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
}

._fd-drag-hidden {
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(51, 51, 51, 0.7);
  color: #ffffff;
  font-size: 14px;
}

._fd-drag-tool:hover ._fd-drag-hidden,
._fd-drag-tool.active ._fd-drag-hidden,
._fd-drag-tool:has(._fd-drag-tool.active) ._fd-drag-hidden {
  display: none;
}

._fd-drag-hidden .fc-icon {
  margin-right: 5px;
}

._fd-drag-tool:hover {
  outline-color: rgba(46, 115, 255, 0.5);
  outline-style: solid;
  z-index: 1;
}

._fd-drag-tool:has(._fd-drag-tool:not(.active):hover, ._fd-drag-tool.active:hover) > div > ._fd-drag-btn {
  display: none !important;
}
</style>
