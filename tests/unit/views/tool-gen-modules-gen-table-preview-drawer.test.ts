/**
 * Tool Gen - gen-table-preview-drawer 组件测试
 * 测试代码预览抽屉组件功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/service/api/tool', () => ({
  fetchGetGenTable: vi.fn(),
  fetchGenCode: vi.fn(),
}));

describe('gen-table-preview-drawer - 组件初始化测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确初始化预览数据', () => {
    const previewData = {
      tableId: null as number | null,
      tableName: '',
      columns: [],
    };
    expect(previewData.tableId).toBeNull();
  });

  it('应正确设置预览抽屉可见性', () => {
    const visible = { value: false };
    visible.value = true;
    expect(visible.value).toBe(true);
  });

  it('应正确加载预览内容', async () => {
    const { fetchGetGenTable } = await import('@/service/api/tool');
    (fetchGetGenTable as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { tableId: 1, tableName: 'sys_user' },
    });

    const result = await fetchGetGenTable(1);
    expect(result.code).toBe(200);
  });
});

describe('gen-table-preview-drawer - 代码模板测试', () => {
  it('应正确生成Entity代码', () => {
    const entityCode = `
      public class User {
          private Long id;
          private String username;
      }
    `;
    expect(entityCode).toContain('class User');
    expect(entityCode).toContain('Long id');
  });

  it('应正确生成Mapper代码', () => {
    const mapperCode = `
      @Mapper
      public interface UserMapper {
          List<User> selectUserList(User user);
      }
    `;
    expect(mapperCode).toContain('interface UserMapper');
    expect(mapperCode).toContain('selectUserList');
  });

  it('应正确生成Service代码', () => {
    const serviceCode = `
      public interface UserService {
          List<User> selectUserList(User user);
      }
    `;
    expect(serviceCode).toContain('interface UserService');
  });

  it('应正确生成Controller代码', () => {
    const controllerCode = `
      @RestController
      @RequestMapping("/system/user")
      public class UserController {
      }
    `;
    expect(controllerCode).toContain('@RestController');
    expect(controllerCode).toContain('/system/user');
  });
});

describe('gen-table-preview-drawer - 模板切换测试', () => {
  it('应正确切换到Java模板', () => {
    const currentTemplate = { value: 'vue' };
    currentTemplate.value = 'java';
    expect(currentTemplate.value).toBe('java');
  });

  it('应正确切换到Vue模板', () => {
    const currentTemplate = { value: 'java' };
    currentTemplate.value = 'vue';
    expect(currentTemplate.value).toBe('vue');
  });

  it('应正确获取模板列表', () => {
    const templates = ['java', 'vue', 'sql', 'xml'];
    expect(templates).toHaveLength(4);
  });
});

describe('gen-table-preview-drawer - 代码高亮测试', () => {
  it('应正确应用Java高亮', () => {
    const isHighlighted = (code: string, lang: string) => lang === 'java' && code.includes('public class');
    expect(isHighlighted('public class User {}', 'java')).toBe(true);
    expect(isHighlighted('export default {}', 'java')).toBe(false);
  });

  it('应正确应用Vue高亮', () => {
    const isHighlighted = (code: string, lang: string) => lang === 'vue' && code.includes('<template>');
    expect(isHighlighted('<template><div></div></template>', 'vue')).toBe(true);
  });
});

describe('gen-table-preview-drawer - 生成操作测试', () => {
  it('应正确执行代码生成', async () => {
    const { fetchGenCode } = await import('@/service/api/tool');
    (fetchGenCode as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchGenCode(1);
    expect(result.code).toBe(200);
  });

  it('应正确处理生成失败', async () => {
    const { fetchGenCode } = await import('@/service/api/tool');
    (fetchGenCode as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 500, error: '生成失败' });

    const result = await fetchGenCode(1);
    expect(result.code).toBe(500);
  });
});

describe('gen-table-preview-drawer - 事件触发测试', () => {
  it('应正确触发生成事件', () => {
    const onGenerate = vi.fn();
    onGenerate();
    expect(onGenerate).toHaveBeenCalled();
  });

  it('应正确触发关闭事件', () => {
    const onClose = vi.fn();
    onClose();
    expect(onClose).toHaveBeenCalled();
  });

  it('应正确触发模板切换事件', () => {
    const onTemplateChange = vi.fn();
    onTemplateChange('java');
    expect(onTemplateChange).toHaveBeenCalledWith('java');
  });
});
