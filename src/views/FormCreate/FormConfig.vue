<script>
import * as formCommon from '@/views/FormCreate/common/formCommon';

export default {
  name: 'FormConfig',
  props: ['data'],
  data() {
    return {
      formType: this.data.formType
    };
  },
  methods: {
    // 切换表单类型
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
        const tabsColumn = [];
        // 拥有普通字段
        if (oldColumn && oldColumn.length > 0) {
          const data = { type: 'tabs', label: '选项卡', option: { formType: '', column: oldColumn } };
          if (!data.prop) data.prop = `${Date.now()}_${Math.ceil(Math.random() * 99999)}`;
          tabsColumn.push(data);
        }
        // 拥有分组字段
        if (oldGroup && oldGroup.length > 0) {
          const data = { type: 'tabs', label: '选项卡', option: { formType: 'group', group: oldGroup } };
          if (!data.prop) data.prop = `${Date.now()}_${Math.ceil(Math.random() * 99999)}`;
          tabsColumn.push(data);
        }

        // 没有选项卡，新建选项卡
        if (tabsColumn.length == 0) {
          const data = { type: 'tabs', label: '选项卡', option: { formType: '', column: columnArr } };
          if (!data.prop) data.prop = `${Date.now()}_${Math.ceil(Math.random() * 99999)}`;
          tabsColumn.push(data);
        }

        this.data.column = tabsColumn;
      } else if (type == 'table') {
        const table = [];
        let row = 0;

        columnArr.forEach(c => {
          const label = { colspan: 1, rowspan: 1, column: [] };
          if (c.label) {
            const data = { type: 'title', label: '正文内容', value: c.label + this.data.labelSuffix || '', style: {} };
            if (!data.prop) data.prop = `${Date.now()}_${Math.ceil(Math.random() * 99999)}`;
            label.column[0] = data;
          }
          table[row] = [];
          table[row][0] = label;
          table[row][1] = { colspan: 1, rowspan: 1, column: [c] };
          row++;
        });

        this.data.table = table;
        if (row > 0) this.data.tableAttributes = { cols: 2, rows: row, thWidth: [`${this.data.labelWidth}px`, 'auto'] };
      } else {
        if (oldType == 'tabs') {
          columnArr = [];
          let groupArr = [];
          oldColumn.forEach(tab => {
            // 提取选项卡-分组中的的普通字段
            if (tab.option.group && tab.option.group.length > 0) {
              groupArr = groupArr.concat(tab.option.group);
            }
            // 提取选项卡中的普通字段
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

<template>
  <div class="form-config-container">
    <ElForm label-position="left" label-suffix="：" label-width="130px">
      <ElFormItem label="表单类型" placeholder="请选择表单类型">
        <ElSelect v-model="formType" @change="selectFormType">
          <ElOption label="普通" value></ElOption>
          <ElOption label="选项卡" value="tabs"></ElOption>
          <ElOption label="表格" value="table"></ElOption>
        </ElSelect>
      </ElFormItem>
      <ElFormItem v-if="data.formType == ''" label="多分组转标签">
        <ElSwitch v-model="data.tabs" active-color="#409EFF"></ElSwitch>
      </ElFormItem>
      <ElFormItem label="标签对齐方式" placeholder="请选择按钮位置">
        <ElSelect v-model="data.labelPosition">
          <ElOption label="左对齐" value="left"></ElOption>
          <ElOption label="右对齐" value="right"></ElOption>
          <ElOption label="顶部对齐" value="top"></ElOption>
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="表单字段宽度">
        <ElInputNumber
          v-model="data.labelWidth"
          :min="80"
          :max="200"
          :step="10"
          controls-position="right"
          style="width: 100%"
        ></ElInputNumber>
      </ElFormItem>
      <ElFormItem label="项间距无边框">
        <ElInputNumber
          v-model="data.noTermNum"
          :min="0"
          :max="60"
          :step="5"
          controls-position="right"
          style="width: 100%"
        ></ElInputNumber>
      </ElFormItem>
      <ElFormItem label="项间距有边框">
        <ElInputNumber
          v-model="data.termNum"
          :min="0"
          :max="60"
          :step="5"
          controls-position="right"
          style="width: 100%"
        ></ElInputNumber>
      </ElFormItem>
      <ElFormItem label="项之间的间隔">
        <ElInputNumber
          v-model="data.gutter"
          :min="0"
          :max="60"
          :step="5"
          controls-position="right"
          style="width: 100%"
        ></ElInputNumber>
      </ElFormItem>
      <ElFormItem label="项之间上下间距">
        <ElInputNumber
          v-model="data.rowGutter"
          :min="-20"
          :max="60"
          :step="5"
          controls-position="right"
          style="width: 100%"
        ></ElInputNumber>
      </ElFormItem>

      <ElFormItem v-if="data.formType !== 'tabs'" label="卡片效果">
        <ElSwitch v-model="data.card" active-color="#409EFF"></ElSwitch>
      </ElFormItem>
      <ElFormItem v-if="data.formType === 'tabs'" label="选项卡类型" placeholder="请选择选项卡类型">
        <ElSelect v-model="data.type">
          <ElOption label="简洁" value></ElOption>
          <ElOption label="卡片" value="border-card"></ElOption>
          <ElOption label="标签" value="card"></ElOption>
        </ElSelect>
      </ElFormItem>
      <ElFormItem v-if="data.formType === 'tabs'" label="选项卡标签位置" placeholder="请选择标签位置">
        <ElSelect v-model="data.position">
          <ElOption label="顶部" value="top"></ElOption>
          <ElOption label="底部" value="bottom"></ElOption>
          <ElOption label="左侧" value="left"></ElOption>
          <ElOption label="右侧" value="right"></ElOption>
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="显示按钮">
        <ElSwitch v-model="data.menuBtn" active-color="#409EFF"></ElSwitch>
      </ElFormItem>
      <ElFormItem v-if="data.menuBtn" label="按钮位置">
        <ElSelect v-model="data.menuPostion" placeholder="请选择按钮位置">
          <ElOption label="居左" value="left"></ElOption>
          <ElOption label="居中" value="center"></ElOption>
          <ElOption label="居右" value="right"></ElOption>
        </ElSelect>
      </ElFormItem>
      <ElFormItem v-if="data.menuBtn" label="显示提交按钮">
        <ElSwitch v-model="data.submitBtn" active-color="#409EFF"></ElSwitch>
      </ElFormItem>
      <ElFormItem v-if="data.menuBtn && data.submitBtn" label="提交按钮的大小">
        <ElSelect v-model="data.submitSize" placeholder="请选择提交按钮的大小">
          <ElOption label="正常" value="medium"></ElOption>
          <ElOption label="小" value="small"></ElOption>
          <ElOption label="超小" value="mini"></ElOption>
        </ElSelect>
      </ElFormItem>
      <ElFormItem v-if="data.menuBtn && data.submitBtn" label="提交按钮的文字">
        <ElInput v-model="data.submitText" placeholder="请输入提交按钮的文字"></ElInput>
      </ElFormItem>
      <ElFormItem v-if="data.menuBtn" label="显示清空按钮">
        <ElSwitch v-model="data.emptyBtn" active-color="#409EFF"></ElSwitch>
      </ElFormItem>
      <ElFormItem v-if="data.menuBtn && data.emptyBtn" label="清空按钮的大小">
        <ElSelect v-model="data.emptySize" placeholder="请选择提交按钮的大小">
          <ElOption label="正常" value="medium"></ElOption>
          <ElOption label="小" value="small"></ElOption>
          <ElOption label="超小" value="mini"></ElOption>
        </ElSelect>
      </ElFormItem>
      <ElFormItem v-if="data.menuBtn && data.emptyBtn" label="清空按钮的文字">
        <ElInput v-model="data.emptyText" placeholder="请输入提交按钮的文字"></ElInput>
      </ElFormItem>
    </ElForm>
  </div>
</template>
