<script>
import { markRaw, reactive } from 'vue';

export default {
  name: 'TableForm',
  props: {
    formCreateInject: Object,
    modelValue: {
      type: Array,
      default: () => []
    },
    columns: {
      type: Array,
      required: true,
      default: () => []
    },
    filterEmptyColumn: {
      type: Boolean,
      default: true
    },
    deletable: {
      type: Boolean,
      default: true
    },
    addable: {
      type: Boolean,
      default: true
    },
    options: {
      type: Object,
      default: () =>
        reactive({
          submitBtn: false,
          resetBtn: false
        })
    },
    max: Number,
    min: Number,
    disabled: Boolean,
    showIndex: {
      type: Boolean,
      default: true
    },
    beforeRemove: Function
  },
  emits: ['change', 'add', 'delete', 'update:modelValue'],
  data() {
    return {
      rule: [],
      trs: [],
      fapi: {},
      Form: markRaw(this.formCreateInject.form.$form()),
      copyTrs: '',
      oldValue: '',
      emptyRule: {
        type: 'tr',
        _isEmpty: true,
        native: true,
        subRule: true,
        children: [
          {
            type: 'td',
            style: {
              textAlign: 'center'
            },
            native: true,
            subRule: true,
            props: {
              colspan: 0
            },
            children: [this.formCreateInject.t('dataEmpty') || '暂无数据']
          }
        ]
      }
    };
  },
  watch: {
    modelValue: {
      handler() {
        this.updateTable();
      },
      deep: true
    },
    'formCreateInject.preview': function () {
      this.updateEmptyColspan();
    },
    deletable() {
      this.updateEmptyColspan();
    },
    showIndex() {
      this.rebuildTable();
    }
  },
  created() {
    this.loadRule();
    this.updateEmptyColspan();
  },
  mounted() {
    this.updateTable();
  },
  methods: {
    getColspan() {
      const visibleCols = this.columns.filter(column => column.hidden !== true).length;
      let extra = this.formCreateInject.preview || !this.deletable ? 1 : 2;
      if (this.showIndex === false) {
        extra -= 1;
      }
      return visibleCols + extra;
    },
    updateEmptyColspan() {
      this.emptyRule.children[0].props.colspan = this.getColspan();
    },
    rebuildTable() {
      const oldValue = this.oldValue;
      this.loadRule();
      this.updateEmptyColspan();
      this.trs.splice(0, this.trs.length);
      this.oldValue = '';
      this.updateTable();
      this.oldValue = oldValue;
    },
    formChange() {
      this.updateValue();
    },
    updateValue() {
      const value = this.trs
        .map((tr, idx) => {
          return {
            ...(this.modelValue[idx] || {}),
            ...this.fapi.getChildrenFormData(tr)
          };
        })
        .filter(v => {
          if (!this.filterEmptyColumn) {
            return true;
          }
          if (v === undefined || v === null) {
            return false;
          }
          let flag = false;
          Object.keys(v).forEach(k => {
            flag ||= v[k] !== undefined && v[k] !== '' && v[k] !== null;
          });
          return flag;
        });
      const str = JSON.stringify(value);
      if (str !== this.oldValue) {
        this.oldValue = str;
        this.$emit('update:modelValue', value);
        this.$emit('change', value);
      }
    },
    setRawData(idx, formData) {
      const raw = this.trs[idx];
      this.fapi.setChildrenFormData(raw, formData, true);
    },
    updateTable() {
      const str = JSON.stringify(this.modelValue);
      if (this.oldValue === str) {
        return;
      }
      this.oldValue = str;
      this.trs = this.trs.splice(0, this.modelValue.length);
      if (!this.modelValue.length) {
        this.addEmpty();
      } else {
        this.clearEmpty();
      }
      this.modelValue.forEach((data, idx) => {
        if (!this.trs[idx]) {
          this.addRaw();
        }
        this.setRawData(idx, data || {});
      });
      this.rule[0].children[1].children = this.trs;
    },
    addEmpty() {
      if (this.trs.length) {
        this.trs.splice(0, this.trs.length);
      }
      this.trs.push(this.emptyRule);
    },
    clearEmpty() {
      if (this.trs[0] && this.trs[0]._isEmpty) {
        this.trs.splice(0, 1);
      }
    },
    async delRaw(idx) {
      if (this.disabled || !this.deletable || (this.min > 0 && this.trs.length <= this.min)) {
        return;
      }
      // 检查是否有删除前置回调
      if (this.beforeRemove) {
        const result = await this.beforeRemove({ index: idx, row: this.modelValue[idx] || {} });
        // 如果回调返回 false，则停止删除
        if (result === false) {
          return;
        }
      }
      this.trs.splice(idx, 1);
      this.updateValue();
      if (this.trs.length) {
        this.trs.forEach(tr => this.updateRaw(tr));
      } else {
        this.addEmpty();
      }
      this.$emit('delete', idx);
    },
    addRaw(flag) {
      if (flag && this.disabled) {
        return;
      }
      const tr = this.formCreateInject.form.parseJson(this.copyTrs)[0];
      if (this.trs.length === 1 && this.trs[0]._isEmpty) {
        this.trs.splice(0, 1);
      }
      this.trs.push(tr);
      this.updateRaw(tr);
      if (flag) {
        this.$emit('add', this.trs.length);
        this.updateValue();
      }
    },
    updateRaw(tr) {
      const idx = this.trs.indexOf(tr);
      if (this.showIndex !== false) {
        tr.children[0].props.innerText = idx + 1;
      }
      tr.children[tr.children.length - 1].children[0].props.onClick = () => {
        this.delRaw(idx);
      };
    },
    loadRule() {
      const header = [];
      const body = [];
      if (this.showIndex !== false) {
        header.push({
          type: 'th',
          native: true,
          class: '_fc-tf-head-idx'
        });
        body.push({
          type: 'td',
          class: '_fc-tf-idx',
          native: true,
          props: {
            innerText: '0'
          }
        });
      }
      this.columns.forEach(column => {
        if (column.hidden !== true) {
          header.push({
            type: 'th',
            native: true,
            style: { ...(column.style || {}), textAlign: column.align || 'center' },
            class: column.required ? '_fc-tf-head-required' : '',
            props: {
              innerText: column.label || ''
            }
          });
          body.push({
            type: 'td',
            native: true,
            children: [...(column.rule || [])]
          });
        }
      });
      header.push({
        type: 'th',
        native: true,
        class: '_fc-tf-edit fc-clock',
        props: {
          innerText: this.formCreateInject.t('operation') || '操作'
        }
      });
      body.push({
        type: 'td',
        native: true,
        class: '_fc-tf-btn fc-clock',
        children: [
          {
            type: 'i',
            native: true,
            class: 'fc-icon icon-delete',
            props: {}
          }
        ]
      });
      this.copyTrs = this.formCreateInject.form.toJson([
        {
          type: 'tr',
          native: true,
          subRule: true,
          children: body
        }
      ]);
      this.rule = [
        {
          type: 'table',
          native: true,
          class: '_fc-tf-table',
          props: {
            border: '1',
            cellspacing: '0',
            cellpadding: '0'
          },
          children: [
            {
              type: 'thead',
              native: true,
              children: [
                {
                  type: 'tr',
                  native: true,
                  children: header
                }
              ]
            },
            {
              type: 'tbody',
              native: true,
              children: this.trs
            }
          ]
        }
      ];
    }
  }
};
</script>

<template>
  <div class="_fc-table-form" :class="{ '_fc-disabled': disabled, '_fc-undeletable': !deletable }">
    <component
      :is="Form"
      v-model:api="fapi"
      :option="options"
      :rule="rule"
      :extend-option="true"
      :disabled="disabled"
      @change="formChange"
      @emit-event="$emit"
    ></component>
    <ElButton v-if="addable && (!max || max > trs.length)" link type="primary" class="fc-clock" @click="addRaw(true)">
      <i class="fc-icon icon-add-circle" style="font-weight: 700"></i>
      {{ formCreateInject.t('add') || '添加' }}
    </ElButton>
  </div>
</template>

<style>
._fc-table-form {
  width: 100%;
  color: #666666;
}
._fc-table-form .form-create,
._fc-table-form .form-create-m {
  overflow: auto;
}

._fc-table-form .form-create td .el-form-item {
  margin-bottom: 1px;
}

._fc-table-form .form-create td .el-form-item.is-error {
  margin-bottom: 22px;
}

._fc-table-form .el-form-item__label,
._fc-table-form .van-field__label {
  display: none !important;
}

._fc-table-form .el-form-item__content {
  display: flex;
  margin-left: 0px !important;
  width: 100% !important;
}

._fc-tf-head-idx,
._fc-tf-idx {
  width: 40px;
  min-width: 40px;
  font-weight: 500;
  text-align: center;
}

._fc-tf-edit,
._fc-tf-btn {
  width: 70px;
  min-width: 70px;
  text-align: center;
}

._fc-tf-btn .fc-icon {
  cursor: pointer;
}

._fc-table-form._fc-disabled ._fc-tf-btn .fc-icon,
._fc-table-form._fc-disabled > .el-button {
  cursor: not-allowed;
}

._fc-tf-table {
  width: 100%;
  height: 100%;
  overflow: hidden;
  table-layout: fixed;
  border: 1px solid #ebeef5;
  border-bottom: 0 none;
}

._fc-table-form ._fc-tf-table > thead > tr > th {
  border: 0 none;
  border-bottom: 1px solid #ebeef5;
  height: 40px;
  font-weight: 500;
  padding: 0 5px;
  box-sizing: border-box;
}

._fc-table-form ._fc-tf-table > thead > tr > th + th {
  border-left: 1px solid #ebeef5;
}

._fc-table-form tr {
  min-height: 50px;
}

._fc-table-form ._fc-read-view {
  text-align: center;
  width: 100%;
}

._fc-table-form td {
  padding: 5px;
  min-height: 50px;
  min-width: 80px;
  position: relative;
  box-sizing: border-box;
  overflow-wrap: break-word;
  /*white-space: nowrap;*/
  overflow: hidden;
  border: 0 none;
  border-bottom: 1px solid #ebeef5;
  /* 20261202-chenweihua：td 内元素垂直居中的第一道防线——
     td 本身 vertical-align: middle；第二道见下面 .fc-form-col flex 规则。
     之前只在 dataForm.vue（设计器专属）里写了，运行时 TableForm 根本不加载它，
     导致流程详情页里按钮/输入框贴顶部。 */
  vertical-align: middle;
}

/* 20261202-chenweihua：td 内 fc-form-col（el-col）flex 居中
   form-create 渲染 td 内控件时会套一层 <div class="el-col el-col-24 fc-form-col">，
   display: flex + align-items: center 让里面的 ElInput / ElUpload / ElDatePicker 等
   在 td 内垂直居中。这条规则放 TableForm.vue 的非 scoped style 里，
   设计器预览 / 运行时详情页两条路径一起命中。 */
._fc-table-form ._fc-tf-table td .fc-form-col {
  display: flex;
  align-items: center;
}

/* 20261202-chenweihua：表格表单单元格里的控件按单元格宽度铺满
   根因：fc-form-col 是 flex 容器，el-form-item 作为 inline-flex 子项默认按内容收缩；
   content 虽写了 width:100%，但父级已经是内容宽，百分比没有可参照的宽度。
   先让 form-item 吃掉整列，再让输入类控件自身占满 content。 */
._fc-table-form ._fc-tf-table td .fc-form-col .el-form-item {
  flex: 1 1 auto;
  width: 100%;
  min-width: 0;
  max-width: 100%;
}

._fc-table-form ._fc-tf-table td .el-form-item__content {
  min-width: 0;
  max-width: 100%;
}

._fc-table-form ._fc-tf-table td .el-form-item__content > .el-input,
._fc-table-form ._fc-tf-table td .el-form-item__content > .el-textarea,
._fc-table-form ._fc-tf-table td .el-form-item__content > .el-select,
._fc-table-form ._fc-tf-table td .el-form-item__content > .el-input-number,
._fc-table-form ._fc-tf-table td .el-form-item__content > .el-slider,
._fc-table-form ._fc-tf-table td .el-form-item__content > .el-cascader,
._fc-table-form ._fc-tf-table td .el-form-item__content > .el-date-editor {
  width: 100%;
  max-width: 100%;
}

/* 20261202-chenweihua：空的上传文件列表干掉 margin-top
   根因：Element Plus 的 .el-upload--text .el-upload-list 默认有 margin-top: 10px，
   即使 ul 里没有任何文件（没有 li），这个 margin 还会占位，
   导致 ._fc-upload 容器高度被撑高 10px，button 在 td 里的居中位置偏上。 */
._fc-table-form ._fc-upload .el-upload-list:not(:has(li)) {
  margin-top: 0;
}

._fc-table-form td + td {
  border-left: 1px solid #ebeef5;
}

._fc-tf-table .el-input-number,
._fc-tf-table .el-select,
._fc-tf-table .el-slider,
._fc-tf-table .el-cascader,
._fc-tf-table .el-date-editor {
  width: 100%;
}

._fc-tf-head-required:before {
  content: '*';
  color: #f56c6c;
  margin-right: 4px;
}

._fc-undeletable ._fc-tf-edit,
._fc-undeletable ._fc-tf-btn {
  display: none !important;
}
</style>
