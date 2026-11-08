import { describe, expect, it } from 'vitest';
import { expandSelfClosingTags } from './self-closing-tags';

/** 用真解析器判合法性：属性复制进闭标签这种错，纯标签名比对是发现不了的 */
function parseErrorOf(xml: string): string | null {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const err = doc.getElementsByTagName('parsererror')[0];
  return err ? (err.textContent || 'parsererror').slice(0, 80) : null;
}

describe('expandSelfClosingTags', () => {
  it('展开自闭合任务标签，且属性只留在开标签', () => {
    const out = expandSelfClosingTags('<bpmn:userTask id="Activity_1" name="申请" />');
    expect(out).toBe('<bpmn:userTask id="Activity_1" name="申请" ></bpmn:userTask>');
    expect(out).not.toMatch(/<\/[A-Za-z_][\w:.-]*\s+/);
  });

  it('展开后的结果是合法 XML（回归：属性曾被复制进闭标签导致 closing tag mismatch）', () => {
    const xml = [
      '<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL">',
      '  <bpmn:process id="Process_1">',
      '    <bpmn:userTask id="A" name="申请" />',
      '    <bpmn:serviceTask id="B" name="归档" />',
      '  </bpmn:process>',
      '</bpmn:definitions>'
    ].join('\n');
    const out = expandSelfClosingTags(xml);
    expect(parseErrorOf(out)).toBeNull();
    expect(out).toContain('<bpmn:userTask id="A" name="申请" ></bpmn:userTask>');
  });

  it('属性值里出现 > 或 / 时不被截断', () => {
    expect(expandSelfClosingTags('<bpmn:userTask id="A" name="a>b" />')).toBe(
      '<bpmn:userTask id="A" name="a>b" ></bpmn:userTask>'
    );
    expect(expandSelfClosingTags("<bpmn:userTask id='A' name='a/b' />")).toBe(
      "<bpmn:userTask id='A' name='a/b' ></bpmn:userTask>"
    );
  });

  it('有子元素的标签原样返回', () => {
    const xml = '<bpmn:userTask id="A"><bpmn:incoming>Flow_1</bpmn:incoming></bpmn:userTask>';
    expect(expandSelfClosingTags(xml)).toBe(xml);
  });

  it('不碰 bpmndi: / dc: / di: 前缀', () => {
    const xml = '<bpmndi:BPMNShape id="S_di"><dc:Bounds x="1" y="2" /></bpmndi:BPMNShape>';
    expect(expandSelfClosingTags(xml)).toBe(xml);
  });

  it('对已展开的内容幂等', () => {
    const once = expandSelfClosingTags('<bpmn:userTask id="A" name="申请" />');
    expect(expandSelfClosingTags(once)).toBe(once);
  });
});
