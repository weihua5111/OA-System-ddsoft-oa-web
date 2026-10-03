// vitest-setup.ts
import { beforeAll, vi } from 'vitest';

vi.mock('pptxgenjs', () => ({
  __esModule: true,
  default: {}
}));

vi.mock('mammoth', () => ({
  default: {
    convertToHtml: vi.fn(() =>
      Promise.resolve({
        value: '<p>Converted HTML content</p>',
        messages: []
      })
    )
  }
}));
