import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseSafeHtmlToNodes,
  sanitizeRichHtml,
  stripHtmlTags,
} from './richText.ts';

test('sanitizeRichHtml preserves allowed structural formatting and multi-line content', () => {
  const html =
    '<h2>Technical Specs</h2><p>Line 1<br>Line 2</p><ul><li>Intel Core i7</li><li>16GB DDR5</li></ul><table><thead><tr><th>Spec</th><th>Value</th></tr></thead><tbody><tr><td>GPU</td><td>RTX 4060</td></tr></tbody></table>';
  const cleaned = sanitizeRichHtml(html);
  assert.ok(cleaned.includes('<h2>Technical Specs</h2>'));
  assert.ok(cleaned.includes('<ul><li>Intel Core i7</li><li>16GB DDR5</li></ul>'));
  assert.ok(cleaned.includes('<table><thead><tr><th>Spec</th><th>Value</th></tr></thead>'));
});

test('sanitizeRichHtml strips script tags, event handlers, and disallowed attributes', () => {
  const dirty =
    '<p onclick="alert(1)" style="color:red">Hello</p><script>alert("xss")</script><img src="x" onerror="evil()"><iframe src="https://evil.com"></iframe><strong>Safe</strong>';
  const cleaned = sanitizeRichHtml(dirty);
  assert.equal(cleaned.includes('script'), false);
  assert.equal(cleaned.includes('onclick'), false);
  assert.equal(cleaned.includes('onerror'), false);
  assert.equal(cleaned.includes('iframe'), false);
  assert.equal(cleaned.includes('style='), false);
  assert.ok(cleaned.includes('<p>Hello</p>'));
  assert.ok(cleaned.includes('<strong>Safe</strong>'));
});

test('parseSafeHtmlToNodes parses multi-line plain text and HTML tables cleanly', () => {
  const plainNodes = parseSafeHtmlToNodes('Line A\nLine B\n\nParagraph 2');
  assert.equal(plainNodes.length, 2);
  assert.equal(plainNodes[0].type, 'element');
  if (plainNodes[0].type === 'element') {
    assert.equal(plainNodes[0].children.some((c) => c.type === 'br'), true);
  }

  const tableNodes = parseSafeHtmlToNodes(
    '<table><tbody><tr><td dir="ltr">CPU</td><td>Core Ultra 7</td></tr></tbody></table>'
  );
  assert.equal(tableNodes.length, 1);
  assert.equal(tableNodes[0].type, 'element');
  if (tableNodes[0].type === 'element') {
    assert.equal(tableNodes[0].tag, 'table');
  }
});

test('stripHtmlTags extracts clean readable specs for benchmarks and search', () => {
  const plain = stripHtmlTags('<h3>Specs</h3><ul><li>Intel Core i7-13700H</li><li>16GB RAM</li></ul>');
  assert.ok(plain.includes('Intel Core i7-13700H'));
  assert.ok(plain.includes('16GB RAM'));
  assert.equal(plain.includes('<h3>'), false);
});
