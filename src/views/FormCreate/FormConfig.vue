<template>
  <div class="form-config-container">
    <el-form label-position="left" label-suffix="：" label-width="130px">
      <el-form-item label="表单类型" placeholder="请选择表单类型">
        <el-select v-model="formType" @change="selectFormType">
          <el-option label="普通" value></el-option>
          <el-option label="选项卡" value="tabs"></el-option>
          <el-option label="表格" value="table"></el-option>
        </el-select>
      </el-form-item>
      <el-form-item label="多分组转标签" v-if="data.formType == ''">
        <el-switch v-model="data.tabs" active-color="#409EFF"></el-switch>
      </el-form-item>
      <el-form-item label="标签对齐方式" placeholder="请选择按钮位置">
        <el-select v-model="data.labelPosition">
          <el-option label="左对齐" value="left"></el-option>
          <el-option label="右对齐" value="right"></el-option>
          <el-option label="顶部对齐" value="top"></el-option>
        </el-select>
      </el-form-item>
      <el-form-item label="表单字段宽度">
        <el-input-number
          v-model="data.labelWidth"
          :min="80"
          :max="200"
          :step="10"
          controls-position="right"
          style="width: 100%"
        ></el-input-number>
      </el-form-item>
       <el-form-item label="项间距无边框">
        <el-input-number
          v-model="data.noTermNum"
          :min="0"
          :max="60"
          :step="5"
          controls-position="right"
          style="width: 100%"
        ></el-input-number>
      </el-form-item>
       <el-form-item label="项间距有边框">
        <el-input-number
          v-model="data.termNum"
          :min="0"
          :max="60"
          :step="5"
          controls-position="right"
          style="width: 100%"
        ></el-input-number>
      </el-form-item>
      <el-form-item label="项之间的间隔">
        <el-input-number
          v-model="data.gutter"
          :min="0"
          :max="60"
          :step="5"
          controls-position="right"
          style="width: 100%"
        ></el-input-number>
      </el-form-item>
      <el-form-item label="项之间上下间距">
        <el-input-number
          v-model="data.rowGutter"
          :min="-20"
          :max="60"
          :step="5"
          controls-position="right"
          style="width: 100%"
        ></el-input-number>
      </el-form-item>
      
      <el-form-item label="卡片效果" v-if="data.formType !== 'tabs'">
        <el-switch v-model="data.card" active-color="#409EFF"></el-switch>
      </el-form-item>
      <el-form-item label="选项卡类型" placeholder="请选择选项卡类型" v-if="data.formType === 'tabs'">
        <el-select v-model="data.type">
          <el-option label="简洁" value></el-option>
          <el-option label="卡片" value="border-card"></el-option>
          <el-option label="标签" value="card"></el-option>
        </el-select>
      </el-form-item>
      <el-form-item label="选项卡标签位置" placeholder="请选择标签位置" v-if="data.formType === 'tabs'">
        <el-select v-model="data.position">
          <el-option label="顶部" value="top"></el-option>
          <el-option label="底部" value="bottom"></el-option>
          <el-option label="左侧" value="left"></el-option>
          <el-option label="右侧" value="right"></el-option>
        </el-select>
      </el-form-item>
      <el-form-item label="显示按钮">
        <el-switch v-model="data.menuBtn" active-color="#409EFF"></el-switch>
      </el-form-item>
      <el-form-item label="按钮位置" v-if="data.menuBtn">
        <el-select v-model="data.menuPostion" placeholder="请选择按钮位置">
          <el-option label="居左" value="left"></el-option>
          <el-option label="居中" value="center"></el-option>
          <el-option label="居右" value="right"></el-option>
        </el-select>
      </el-form-item>
      <el-form-item label="显示提交按钮" v-if="data.menuBtn">
        <el-switch v-model="data.submitBtn" active-color="#409EFF"></el-switch>
      </el-form-item>
      <el-form-item label="提交按钮的大小" v-if="data.menuBtn && data.submitBtn">
        <el-select v-model="data.submitSize" placeholder="请选择提交按钮的大小">
          <el-option label="正常" value="medium"></el-option>
          <el-option label="小" value="small"></el-option>
          <el-option label="超小" value="mini"></el-option>
        </el-select>
      </el-form-item>
      <el-form-item label="提交按钮的文字" v-if="data.menuBtn && data.submitBtn">
        <el-input v-model="data.submitText" placeholder="请输入提交按钮的文字"></el-input>
      </el-form-item>
      <el-form-item label="显示清空按钮" v-if="data.menuBtn">
        <el-switch v-model="data.emptyBtn" active-color="#409EFF"></el-switch>
      </el-form-item>
      <el-form-item label="清空按钮的大小" v-if="data.menuBtn && data.emptyBtn">
        <el-select v-model="data.emptySize" placeholder="请选择提交按钮的大小">
          <el-option label="正常" value="medium"></el-option>
          <el-option label="小" value="small"></el-option>
          <el-option label="超小" value="mini"></el-option>
        </el-select>
      </el-form-item>
      <el-form-item label="清空按钮的文字" v-if="data.menuBtn && data.emptyBtn">
        <el-input v-model="data.emptyText" placeholder="请输入提交按钮的文字"></el-input>
      </el-form-item>
    </el-form>
  </div>
</template>

<script>
import * as formCommon from '@/views/FormCreate/common/formCommon';

export default {
  name: 'form-config',
  props: ['data'],
  data() {
    return {
      formType: this.data.formType
    };
  },
  methods: {
    //切换表单类型
    selectFormType(type) {
      let columnArr = formCommon.getFormColumnList(this.data).filter(c => {
        return !['title', 'font'].includes(c.type);
      });

      const oldType = this.data.formType;
      const oldColumn = this.data.column;
      const oldGroup = this.data.group;

      this.data.formType = type;
      this.data.column = [];
      this.data.group = [];
      this.data.table = [];
      this.data.tableAttributes = {};

      if (type == 'tabs') {
        let tabsColumn = [];
        //拥有普通字段
        if (oldColumn && oldColumn.length > 0) {
          const data = { type: 'tabs', label: '选项卡', option: { formType: '', column: oldColumn } };
          if (!data.prop) data.prop = Date.now() + '_' + Math.ceil(Math.random() * 99999);
          tabsColumn.push(data);
        }
        //拥有分组字段
        if (oldGroup && oldGroup.length > 0) {
          const data = { type: 'tabs', label: '选项卡', option: { formType: 'group', group: oldGroup } };
          if (!data.prop) data.prop = Date.now() + '_' + Math.ceil(Math.random() * 99999);
          tabsColumn.push(data);
        }

        //没有选项卡，新建选项卡
        if (tabsColumn.length == 0) {
          const data = { type: 'tabs', label: '选项卡', option: { formType: '', column: columnArr } };
          if (!data.prop) data.prop = Date.now() + '_' + Math.ceil(Math.random() * 99999);
          tabsColumn.push(data);
        }

        this.data.column = tabsColumn;
      } else if (type == 'table') {
        let table = [];
        let row = 0;

        columnArr.forEach(c => {
          let label = { colspan: 1, rowspan: 1, column: [] };
          if (c.label) {
            const data = { type: 'title', label: '正文内容', value: c.label + this.data.labelSuffix || '', style: {} };
            if (!data.prop) data.prop = Date.now() + '_' + Math.ceil(Math.random() * 99999);
            label.column[0] = data;
          }
          table[row] = [];
          table[row][0] = label;
          table[row][1] = { colspan: 1, rowspan: 1, column: [c] };
          row++;
        });

        this.data.table = table;
        if (row > 0) this.data.tableAttributes = { cols: 2, rows: row, thWidth: [this.data.labelWidth + 'px', 'auto'] };
      } else {
        if (oldType == 'tabs') {
          columnArr = [];
          let groupArr = [];
          oldColumn.forEach(tab => {
            //提取选项卡-分组中的的普通字段
            if (tab.option.group && tab.option.group.length > 0) {
              groupArr = groupArr.concat(tab.option.group);
            }
            //提取选项卡中的普通字段
            if (tab.option.column && tab.option.column.length > 0) {
              columnArr = columnArr.concat(tab.option.column);
            }
          });
          this.data.group = groupArr;
        }
        this.data.column = columnArr;
      }
    }
  }
};
</script>
