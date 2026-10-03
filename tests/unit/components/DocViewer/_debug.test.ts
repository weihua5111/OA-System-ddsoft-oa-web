import { nextTick } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ExcelViewer from '@/components/DocViewer/ExcelViewer.vue';

vi.mock('naive-ui', () => ({
  NButton: {
    name: 'NButton',
    props: ['size', 'quaternary'],
    template: '<button class="n-button" @click="$emit(\'click\')"><slot name="icon" /><slot /></button>'
  },
  NSpin: {
    name: 'NSpin',
    props: ['show', 'description'],
    template:
      '<div class="n-spin" :class="{ loading: show }"><slot v-if="!show" /><span v-if="show && description">{{ description }}</span></div>'
  },
  NEmpty: {
    name: 'NEmpty',
    props: ['description'],
    template: '<div class="n-empty"><span>{{ description }}</span><slot name="extra" /></div>'
  },
  NScrollbar: {
    name: 'NScrollbar',
    props: ['class'],
    template: '<div class="n-scrollbar"><slot /></div>'
  },
  NTooltip: {
    name: 'NTooltip',
    props: ['delay'],
    template: '<div class="n-tooltip"><slot name="trigger" /><slot /></div>'
  },
  NSelect: {
    name: 'NSelect',
    props: ['options', 'value', 'size', 'style'],
    emits: ['update:value'],
    template: '<div class="n-select"><slot /></div>'
  },
  useMessage: vi.fn(() => ({
    warning: vi.fn(),
    error: vi.fn(),
    success: vi.fn()
  }))
}));

vi.mock('xlsx', () => ({
  utils: {
    sheet_to_json: vi.fn(() => [
      ['Header1', 'Header2'],
      ['Data1', 'Data2']
    ])
  },
  read: vi.fn(() => ({
    SheetNames: ['Sheet1', 'Sheet2'],
    Sheets: {
      Sheet1: { A1: 'Header1', B1: 'Header2', A2: 'Data1', B2: 'Data2' },
      Sheet2: { A1: 'ColA', B1: 'ColB', A2: 'ValA', B2: 'ValB' }
    }
  }))
}));

const createWrapper = (props = {}) => {
  return mount(ExcelViewer, {
    props: { url: '', fileName: 'document.xlsx', showDownload: true, ...props },
    global: {
      stubs: {
        Icon: { template: '<span class="icon-mock" />' }
      }
    }
  });
};

describe('ExcelViewer - DEBUG', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('DEBUG: check what HTML renders', async () => {
    wrapper = createWrapper();
    wrapper.vm.tableHeaders = ['Col1'];
    wrapper.vm.loading = false;
    wrapper.vm.errorMessage = '';
    await nextTick();
    await nextTick();
    await nextTick();
    console.log('HTML snippet:', wrapper.html().substring(0, 800));
    expect(true).toBe(true);
  });
});
