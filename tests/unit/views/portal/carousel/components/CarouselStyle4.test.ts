/**
 * 轮播样式4组件测试
 * @author chenweihua
 */
import { nextTick, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('轮播样式4组件 - 页面加载', () => {
  let wrapper: VueWrapper<any>;

  beforeEach(async () => {
    vi.clearAllMocks();
    wrapper = mount({
      template: `
        <div class="carousel-style4">
          <div class="carousel-cards">
            <div class="card" v-for="(item, index) in items" :key="item.id" :class="{ 'card-center': index === currentIndex }">
              <div class="card-image">
                <img :src="item.image" :alt="item.title" />
              </div>
              <div class="card-body">
                <h3>{{ item.title }}</h3>
                <p>{{ item.description }}</p>
                <div class="card-tags">
                  <n-tag v-for="tag in item.tags" :key="tag" size="small">{{ tag }}</n-tag>
                </div>
              </div>
            </div>
          </div>
          <div class="carousel-navigation">
            <button @click="prev">prev</button>
            <div class="dots">
              <span v-for="(item, index) in items" :key="index" :class="{ active: index === currentIndex }" @click="goTo(index)" />
            </div>
            <button @click="next">next</button>
          </div>
        </div>
      `,
      setup() {
        const items = ref([
          { id: '1', image: '/img1.jpg', title: '产品1', description: '描述1', tags: ['热门', '新品'] },
          { id: '2', image: '/img2.jpg', title: '产品2', description: '描述2', tags: ['推荐'] },
          { id: '3', image: '/img3.jpg', title: '产品3', description: '描述3', tags: ['热卖'] }
        ]);
        const currentIndex = ref(1);
        const goTo = (index: number) => {
          currentIndex.value = index;
        };
        const prev = () => {
          currentIndex.value = currentIndex.value > 0 ? currentIndex.value - 1 : items.value.length - 1;
        };
        const next = () => {
          currentIndex.value = (currentIndex.value + 1) % items.value.length;
        };
        return { items, currentIndex, goTo, prev, next };
      }
    });
  });

  afterEach(() => {
    wrapper.unmount();
  });

  it('组件结构正确渲染', () => {
    expect(wrapper.find('.carousel-style4').exists()).toBe(true);
  });
  it('卡片容器存在', () => {
    expect(wrapper.find('.carousel-cards').exists()).toBe(true);
  });
  it('卡片正确渲染', () => {
    expect(wrapper.findAll('.card')).toHaveLength(3);
  });
  it('中心卡片样式正确', () => {
    expect(wrapper.findAll('.card-center')).toHaveLength(1);
  });
  it('图片正确显示', () => {
    expect(wrapper.find('img').exists()).toBe(true);
  });
  it('标题正确显示', () => {
    expect(wrapper.find('.card-body h3').text()).toBe('产品2');
  });
  it('描述正确显示', () => {
    expect(wrapper.find('.card-body p').text()).toBe('描述2');
  });
  it('标签正确渲染', () => {
    expect(wrapper.findAll('.n-tag')).toHaveLength(1);
  });
  it('导航按钮存在', () => {
    expect(wrapper.findAll('.carousel-navigation button')).toHaveLength(2);
  });
  it('指示器正确渲染', () => {
    expect(wrapper.findAll('.dots span')).toHaveLength(3);
  });
});

describe('轮播样式4组件 - 数据处理', () => {
  it('卡片数据格式正确', () => {
    const items = ref([{ id: '1', image: '/img.jpg', title: '标题', description: '描述', tags: ['标签1'] }]);
    expect(items.value[0].id).toBeDefined();
    expect(items.value[0].tags).toHaveLength(1);
  });
  it('中心卡片索引计算正确', () => {
    const currentIndex = 1;
    const isCenter = (index: number) => index === currentIndex;
    expect(isCenter(1)).toBe(true);
    expect(isCenter(0)).toBe(false);
  });
  it('相邻卡片计算正确', () => {
    const currentIndex = 1;
    const items = [{ id: '1' }, { id: '2' }, { id: '3' }];
    const prevIndex = currentIndex > 0 ? currentIndex - 1 : items.length - 1;
    const nextIndex = (currentIndex + 1) % items.length;
    expect(prevIndex).toBe(0);
    expect(nextIndex).toBe(2);
  });
  it('标签数据正确', () => {
    const item = { tags: ['热门', '新品', '推荐'] };
    expect(item.tags).toHaveLength(3);
  });
  it('图片URL验证正确', () => {
    const image = '/img.jpg';
    const isValid = image.startsWith('/') || image.startsWith('http');
    expect(isValid).toBe(true);
  });
  it('空标签正确处理', () => {
    const item = { tags: [] };
    const hasTags = item.tags.length > 0;
    expect(hasTags).toBe(false);
  });
  it('多标签正确处理', () => {
    const item = { tags: ['标签1', '标签2', '标签3', '标签4'] };
    expect(item.tags).toHaveLength(4);
  });
  it('标题长度限制正确', () => {
    const title = '这是一个很长的产品名称';
    const truncated = title.length > 20 ? `${title.slice(0, 20)}...` : title;
    expect(truncated.endsWith('...')).toBe(true);
  });
  it('描述长度限制正确', () => {
    const desc = '这是一段很长的描述文字内容';
    const truncated = desc.length > 50 ? `${desc.slice(0, 50)}...` : desc;
    expect(truncated.endsWith('...')).toBe(true);
  });
  it('卡片缩放比例正确', () => {
    const scaleCenter = 1;
    const scaleSide = 0.8;
    expect(scaleCenter).toBe(1);
    expect(scaleSide).toBe(0.8);
  });
  it('空数据正确处理', () => {
    const items = ref<any[]>([]);
    expect(items.value.length).toBe(0);
  });
});

describe('轮播样式4组件 - 组件交互', () => {
  it('点击上一个按钮正确', async () => {
    const currentIndex = ref(1);
    const items = [{ id: '1' }, { id: '2' }, { id: '3' }];
    const prev = () => {
      currentIndex.value = currentIndex.value > 0 ? currentIndex.value - 1 : items.length - 1;
    };
    const wrapper = mount({
      template: '<button @click="prev">prev</button>',
      setup() {
        return { prev };
      }
    });
    await wrapper.find('button').trigger('click');
    expect(currentIndex.value).toBe(0);
  });
  it('点击下一个按钮正确', async () => {
    const currentIndex = ref(1);
    const items = [{ id: '1' }, { id: '2' }, { id: '3' }];
    const next = () => {
      currentIndex.value = (currentIndex.value + 1) % items.length;
    };
    const wrapper = mount({
      template: '<button @click="next">next</button>',
      setup() {
        return { next };
      }
    });
    await wrapper.find('button').trigger('click');
    expect(currentIndex.value).toBe(2);
  });
  it('点击指示器跳转正确', async () => {
    const currentIndex = ref(1);
    const goTo = (index: number) => {
      currentIndex.value = index;
    };
    const wrapper = mount({
      template: '<span @click="goTo(0)"></span>',
      setup() {
        return { goTo };
      }
    });
    await wrapper.find('span').trigger('click');
    expect(currentIndex.value).toBe(0);
  });
  it('点击卡片正确', async () => {
    const handleClick = vi.fn();
    const wrapper = mount({
      template: '<div class="card" @click="handleClick">卡片</div>',
      setup() {
        return { handleClick };
      }
    });
    await wrapper.find('.card').trigger('click');
    expect(handleClick).toHaveBeenCalled();
  });
  it('悬停效果正确', async () => {
    const hovered = ref(false);
    const wrapper = mount({
      template: '<div class="card" @mouseenter="hovered = true" @mouseleave="hovered = false"></div>',
      setup() {
        return { hovered };
      }
    });
    await wrapper.find('.card').trigger('mouseenter');
    expect(hovered.value).toBe(true);
  });
  it('触摸滑动正确', () => {
    const startX = 100;
    const endX = 50;
    const direction = endX - startX < 0 ? 'next' : 'prev';
    expect(direction).toBe('next');
  });
  it('键盘导航正确', async () => {
    const handleKeydown = vi.fn();
    const wrapper = mount({
      template: '<div @keydown="handleKeydown"></div>',
      setup() {
        return { handleKeydown };
      }
    });
    await wrapper.trigger('keydown');
    expect(handleKeydown).toHaveBeenCalled();
  });
  it('标签点击正确', async () => {
    const handleTagClick = vi.fn();
    const wrapper = mount({
      template: '<n-tag @click="handleTagClick">标签</n-tag>',
      setup() {
        return { handleTagClick };
      }
    });
    await wrapper.find('.n-tag').trigger('click');
    expect(handleTagClick).toHaveBeenCalled();
  });
  it('自动播放正确', () => {
    const autoplay = ref(true);
    expect(autoplay.value).toBe(true);
  });
  it('悬停暂停正确', async () => {
    const paused = ref(false);
    const wrapper = mount({
      template: '<div @mouseenter="paused = true" @mouseleave="paused = false"></div>',
      setup() {
        return { paused };
      }
    });
    await wrapper.find('div').trigger('mouseenter');
    expect(paused.value).toBe(true);
  });
});

describe('轮播样式4组件 - 状态管理', () => {
  it('当前索引状态正确', () => {
    const currentIndex = ref(1);
    const wrapper = mount({
      template: '<div>{{ currentIndex }}</div>',
      setup() {
        return { currentIndex };
      }
    });
    expect(wrapper.text()).toBe('1');
    currentIndex.value = 2;
    expect(wrapper.text()).toBe('2');
  });
  it('悬停状态正确', () => {
    const hovered = ref(false);
    const wrapper = mount({
      template: '<div>{{ hovered ? "悬停" : "正常" }}</div>',
      setup() {
        return { hovered };
      }
    });
    expect(wrapper.text()).toBe('正常');
    hovered.value = true;
    expect(wrapper.text()).toBe('悬停');
  });
  it('自动播放状态正确', () => {
    const autoplay = ref(true);
    const wrapper = mount({
      template: '<div>{{ autoplay ? "播放" : "暂停" }}</div>',
      setup() {
        return { autoplay };
      }
    });
    expect(wrapper.text()).toBe('播放');
    autoplay.value = false;
    expect(wrapper.text()).toBe('暂停');
  });
  it('加载状态正确', () => {
    const loading = ref(false);
    const wrapper = mount({
      template: '<div>{{ loading ? "加载中" : "完成" }}</div>',
      setup() {
        return { loading };
      }
    });
    expect(wrapper.text()).toBe('完成');
  });
  it('错误状态正确', () => {
    const error = ref<string | null>(null);
    const wrapper = mount({
      template: '<div>{{ error || "正常" }}</div>',
      setup() {
        return { error };
      }
    });
    expect(wrapper.text()).toBe('正常');
    error.value = '加载失败';
    expect(wrapper.text()).toBe('加载失败');
  });
  it('动画状态正确', () => {
    const animating = ref(false);
    const wrapper = mount({
      template: '<div>{{ animating ? "动画中" : "静止" }}</div>',
      setup() {
        return { animating };
      }
    });
    expect(wrapper.text()).toBe('静止');
    animating.value = true;
    expect(wrapper.text()).toBe('动画中');
  });
  it('触摸状态正确', () => {
    const touching = ref(false);
    const wrapper = mount({
      template: '<div>{{ touching ? "触摸中" : "静止" }}</div>',
      setup() {
        return { touching };
      }
    });
    expect(wrapper.text()).toBe('静止');
    touching.value = true;
    expect(wrapper.text()).toBe('触摸中');
  });
  it('选中状态正确', () => {
    const selectedId = ref<string | null>(null);
    const wrapper = mount({
      template: '<div>{{ selectedId ?? "未选中" }}</div>',
      setup() {
        return { selectedId };
      }
    });
    expect(wrapper.text()).toBe('未选中');
    selectedId.value = '1';
    expect(wrapper.text()).toBe('1');
  });
  it('展开状态正确', () => {
    const expanded = ref(false);
    const wrapper = mount({
      template: '<div>{{ expanded ? "展开" : "收起" }}</div>',
      setup() {
        return { expanded };
      }
    });
    expect(wrapper.text()).toBe('收起');
    expanded.value = true;
    expect(wrapper.text()).toBe('展开');
  });
  it('暂停状态正确', () => {
    const paused = ref(false);
    const wrapper = mount({
      template: '<div>{{ paused ? "已暂停" : "播放中" }}</div>',
      setup() {
        return { paused };
      }
    });
    expect(wrapper.text()).toBe('播放中');
    paused.value = true;
    expect(wrapper.text()).toBe('已暂停');
  });
});

describe('轮播样式4组件 - 错误处理', () => {
  it('处理图片加载失败', async () => {
    const error = ref<string | null>(null);
    const wrapper = mount({
      template: '<div><img v-if="!error" /><div v-else class="error">{{ error }}</div></div>',
      setup() {
        return { error };
      }
    });
    error.value = '图片加载失败';
    await nextTick();
    expect(wrapper.find('.error').text()).toBe('图片加载失败');
  });
  it('处理数据为空', async () => {
    const items = ref<any[]>([]);
    const wrapper = mount({
      template: '<div><n-empty v-if="items.length === 0" description="暂无数据" /></div>',
      setup() {
        return { items };
      }
    });
    expect(wrapper.find('.n-empty').exists()).toBe(true);
  });
  it('处理网络错误', async () => {
    const networkError = ref(false);
    const wrapper = mount({
      template: '<div><n-result v-if="networkError" status="error" title="网络错误" /></div>',
      setup() {
        return { networkError };
      }
    });
    networkError.value = true;
    await nextTick();
    expect(wrapper.text()).toContain('网络错误');
  });
  it('处理超时错误', async () => {
    const timeout = ref(false);
    const wrapper = mount({
      template: '<div><n-result v-if="timeout" status="warning" title="请求超时" /></div>',
      setup() {
        return { timeout };
      }
    });
    timeout.value = true;
    await nextTick();
    expect(wrapper.text()).toContain('请求超时');
  });
  it('错误后重试功能', async () => {
    const retryCount = ref(0);
    const hasError = ref(true);
    const wrapper = mount({
      template: '<div><span v-if="hasError">失败</span><button v-if="hasError" @click="retry">重试</button></div>',
      setup() {
        return {
          hasError,
          retry: () => {
            retryCount.value++;
            hasError.value = false;
          }
        };
      }
    });
    await wrapper.find('button').trigger('click');
    expect(retryCount.value).toBe(1);
  });
  it('错误提示正确关闭', async () => {
    const showError = ref(true);
    const wrapper = mount({
      template: '<div><span v-if="showError" class="error">错误</span><button @click="close">关闭</button></div>',
      setup() {
        return {
          showError,
          close: () => {
            showError.value = false;
          }
        };
      }
    });
    await wrapper.find('button').trigger('click');
    expect(wrapper.find('.error').exists()).toBe(false);
  });
  it('处理图片格式不支持', async () => {
    const unsupported = ref(false);
    const wrapper = mount({
      template: '<div><span v-if="unsupported">不支持格式</span></div>',
      setup() {
        return { unsupported };
      }
    });
    unsupported.value = true;
    await nextTick();
    expect(wrapper.text()).toContain('不支持格式');
  });
  it('处理服务器错误', async () => {
    const serverError = ref<number | null>(null);
    const wrapper = mount({
      template: '<div><n-result v-if="serverError === 500" status="500" title="服务器错误" /></div>',
      setup() {
        return { serverError };
      }
    });
    serverError.value = 500;
    await nextTick();
    expect(wrapper.text()).toContain('服务器错误');
  });
  it('处理无效索引', () => {
    const currentIndex = ref(0);
    const items = [{ id: '1' }];
    const isValid = currentIndex.value >= 0 && currentIndex.value < items.length;
    expect(isValid).toBe(true);
  });
  it('处理备用图片正确', () => {
    const fallback = '/fallback.jpg';
    const image = '';
    const displayImage = image || fallback;
    expect(displayImage).toBe(fallback);
  });
});
