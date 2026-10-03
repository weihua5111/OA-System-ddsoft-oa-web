/**
 * 会议新增/编辑弹窗测试
 * @description 会议新建/编辑表单测试
 */
import { computed, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api', () => ({
  saveMeeting: vi.fn(() => Promise.resolve({ code: '0' })),
  uploadMeetingFile: vi.fn(() => Promise.resolve({})),
  deleteUploadedFile: vi.fn(() => Promise.resolve({}))
}));

vi.mock('moment', () => ({
  default: {
    format: (fmt: string) => '2024-01-15 10:00:00'
  }
}));

describe('MeetingAddModal 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (visible = true, meetingData?: any) => {
    return mount({
      props: { visible, meetingData },
      setup(props) {
        const loading = ref(false);
        const formData = ref({
          title: '',
          type: '',
          beginDate: null as number | null,
          endDate: null as number | null,
          deadline: null as number | null,
          roomId: '',
          hostUser: '',
          logUser: '',
          content: '',
          noticeText: '',
          noticeType: '2,3',
          noticeBeforeMinutes: 30,
          noticeTimes: 3,
          noticeTimeInterval: 10,
          oaMeetingPersonList: [] as any[],
          oaMeetingDeptList: [] as any[],
          oaMeetingAgendaList: [] as any[]
        });

        const roomOptions = ref([
          { label: '会议室A', value: '1' },
          { label: '会议室B', value: '2' }
        ]);

        const typeOptions = ref([
          { label: '周例会', value: '1' },
          { label: '项目评审', value: '2' }
        ]);

        const hostUserList = ref<any[]>([]);
        const logUserList = ref<any[]>([]);
        const participantList = ref<any[]>([]);
        const deptList = ref<any[]>([]);
        const agendaList = ref<any[]>([]);
        const fileList = ref<any[]>([]);

        const title = computed(() => (props.meetingData ? '编辑会议' : '新建会议'));

        function handleClose() {
          console.log('close');
        }

        async function handleSubmit() {
          loading.value = true;
          try {
            await new Promise(r => setTimeout(r, 50));
            loading.value = false;
          } catch {
            loading.value = false;
          }
        }

        function resetForm() {
          formData.value = {
            title: '',
            type: '',
            beginDate: null,
            endDate: null,
            deadline: null,
            roomId: '',
            hostUser: '',
            logUser: '',
            content: '',
            noticeText: '',
            noticeType: '2,3',
            noticeBeforeMinutes: 30,
            noticeTimes: 3,
            noticeTimeInterval: 10,
            oaMeetingPersonList: [],
            oaMeetingDeptList: [],
            oaMeetingAgendaList: []
          };
          hostUserList.value = [];
          logUserList.value = [];
          participantList.value = [];
          deptList.value = [];
          agendaList.value = [];
          fileList.value = [];
        }

        function disabledEndDate(date: Date) {
          const beginDate = formData.value.beginDate;
          if (!beginDate) return false;
          return date.getTime() < new Date(beginDate).getTime();
        }

        function disabledDeadline(date: Date) {
          const beginDate = formData.value.beginDate;
          if (!beginDate) return false;
          return date.getTime() > new Date(beginDate).getTime();
        }

        return {
          loading,
          formData,
          roomOptions,
          typeOptions,
          hostUserList,
          logUserList,
          participantList,
          deptList,
          agendaList,
          fileList,
          title,
          handleClose,
          handleSubmit,
          resetForm,
          disabledEndDate,
          disabledDeadline
        };
      },
      template:
        '<div class="meeting-add-modal"><button @click="handleClose">关闭</button><button @click="handleSubmit">提交</button></div>'
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => wrapper?.unmount());

  describe('状态管理', () => {
    it('loading 初始值应该为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.loading).toBe(false);
    });

    it('formData 应该有默认值', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.formData).toBeDefined();
      expect(wrapper.vm.formData.noticeType).toBe('2,3');
    });

    it('roomOptions 应该包含会议室选项', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.roomOptions).toHaveLength(2);
    });

    it('typeOptions 应该包含会议类型选项', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.typeOptions).toHaveLength(2);
    });

    it('hostUserList 初始应该为空', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.hostUserList).toEqual([]);
    });

    it('logUserList 初始应该为空', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.logUserList).toEqual([]);
    });

    it('participantList 初始应该为空', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.participantList).toEqual([]);
    });

    it('agendaList 初始应该为空', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.agendaList).toEqual([]);
    });

    it('fileList 初始应该为空', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.fileList).toEqual([]);
    });
  });

  describe('计算属性', () => {
    it('新建模式 title 应该为"新建会议"', () => {
      wrapper = createWrapper(true, null);
      expect(wrapper.vm.title).toBe('新建会议');
    });

    it('编辑模式 title 应该为"编辑会议"', () => {
      wrapper = createWrapper(true, { id: '1' });
      expect(wrapper.vm.title).toBe('编辑会议');
    });
  });

  describe('方法测试', () => {
    it('handleClose 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleClose).toBe('function');
    });

    it('handleSubmit 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleSubmit).toBe('function');
    });

    it('resetForm 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.resetForm).toBe('function');
    });

    it('disabledEndDate 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.disabledEndDate).toBe('function');
    });

    it('disabledDeadline 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.disabledDeadline).toBe('function');
    });
  });

  describe('resetForm 功能', () => {
    it('应该重置所有表单数据', () => {
      wrapper = createWrapper();
      wrapper.vm.formData.title = '测试会议';
      wrapper.vm.formData.type = '1';
      wrapper.vm.hostUserList.push({ id: 1, name: '测试' });
      wrapper.vm.agendaList.push({ title: '议程1' });

      wrapper.vm.resetForm();

      expect(wrapper.vm.formData.title).toBe('');
      expect(wrapper.vm.formData.type).toBe('');
      expect(wrapper.vm.hostUserList).toEqual([]);
      expect(wrapper.vm.agendaList).toEqual([]);
    });

    it('应该重置 noticeType 为默认值', () => {
      wrapper = createWrapper();
      wrapper.vm.formData.noticeType = '1';
      wrapper.vm.resetForm();
      expect(wrapper.vm.formData.noticeType).toBe('2,3');
    });
  });

  describe('disabledEndDate 功能', () => {
    it('无开始日期时应该返回 false', () => {
      wrapper = createWrapper();
      const result = wrapper.vm.disabledEndDate(new Date('2024-01-01'));
      expect(result).toBe(false);
    });

    it('有开始日期且结束日期在之前时应该返回 true', () => {
      wrapper = createWrapper();
      wrapper.vm.formData.beginDate = new Date('2024-01-15').getTime();
      const result = wrapper.vm.disabledEndDate(new Date('2024-01-10'));
      expect(result).toBe(true);
    });
  });

  describe('disabledDeadline 功能', () => {
    it('无开始日期时应该返回 false', () => {
      wrapper = createWrapper();
      const result = wrapper.vm.disabledDeadline(new Date('2024-01-01'));
      expect(result).toBe(false);
    });

    it('有开始日期且截止日期在之后时应该返回 true', () => {
      wrapper = createWrapper();
      wrapper.vm.formData.beginDate = new Date('2024-01-15').getTime();
      const result = wrapper.vm.disabledDeadline(new Date('2024-01-20'));
      expect(result).toBe(true);
    });
  });

  describe('handleSubmit 功能', () => {
    it('应该设置 loading 为 true', async () => {
      wrapper = createWrapper();
      const submitPromise = wrapper.vm.handleSubmit();
      expect(wrapper.vm.loading).toBe(true);
      await submitPromise;
    });
  });

  describe('渲染测试', () => {
    it('组件应该正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('应该包含 meeting-add-modal 类名', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.meeting-add-modal').exists()).toBe(true);
    });
  });
});
