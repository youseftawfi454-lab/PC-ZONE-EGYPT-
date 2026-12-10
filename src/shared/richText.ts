const ALLOWED_TAGS = new Set([
  'p',
  'br',
  'div',
  'h1',
  'h2',
  'h3',
  'h4',
  'strong',
  'b',
  'em',
  'i',
  'u',
  'ul',
  'ol',
  'li',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'hr',
  'blockquote',
  'span',
]);

const VOID_TAGS = new Set(['br', 'hr']);

const DANGEROUS_WITH_BODY_RE =
  /<\s*(script|style|iframe|object|embed|svg|form|noscript|template)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi;

const DANGEROUS_SINGLE_RE =
  /<\s*\/?\s*(script|style|iframe|object|embed|svg|form|input|textarea|select|button|meta|link|base|noscript|template)[^>]*>/gi;

export type SafeElementTag =
  | 'p'
  | 'div'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'h4'
  | 'strong'
  | 'em'
  | 'u'
  | 'ul'
  | 'ol'
  | 'li'
  | 'table'
  | 'thead'
  | 'tbody'
  | 'tr'
  | 'th'
  | 'td'
  | 'blockquote'
  | 'span';

export type SafeHtmlNode =
  | { type: 'text'; text: string }
  | { type: 'br' }
  | { type: 'hr' }
  | {
      type: 'element';
      tag: SafeElementTag;
      dir?: 'rtl' | 'ltr';
      colSpan?: number;
      rowSpan?: number;
      children: SafeHtmlNode[];
    };

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");
}

export function stripHtmlTags(input: unknown): string {
  if (typeof input !== 'string') return '';
  const withoutDangerous = input
    .replace(DANGEROUS_WITH_BODY_RE, ' ')
    .replace(DANGEROUS_SINGLE_RE, ' ');
  const withBreaks = withoutDangerous
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\/\s*(p|div|li|tr|h[1-6]|blockquote)\s*>/gi, '\n')
    .replace(/<\/\s*(td|th)\s*>/gi, ' | ')
    .replace(/<[^>]+>/g, ' ');
  return decodeHtmlEntities(withBreaks)
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function normalizeTagAlias(tag: string): string {
  if (tag === 'b') return 'strong';
  if (tag === 'i') return 'em';
  return tag;
}

function extractSafeAttributes(attrString: string): string {
  if (!attrString) return '';
  const parts: string[] = [];

  const dirMatch = attrString.match(/\bdir\s*=\s*(?:"(rtl|ltr)"|'(rtl|ltr)'|(rtl|ltr))/i);
  if (dirMatch) {
    const dirVal = (dirMatch[1] || dirMatch[2] || dirMatch[3] || '').toLowerCase();
    if (dirVal === 'rtl' || dirVal === 'ltr') {
      parts.push(`dir="${dirVal}"`);
    }
  }

  const colMatch = attrString.match(/\bcolspan\s*=\s*(?:"(\d+)"|'(\d+)'|(\d+))/i);
  if (colMatch) {
    const val = Math.max(1, Math.min(12, Number(colMatch[1] || colMatch[2] || colMatch[3])));
    if (Number.isFinite(val)) parts.push(`colspan="${val}"`);
  }

  const rowMatch = attrString.match(/\browspan\s*=\s*(?:"(\d+)"|'(\d+)'|(\d+))/i);
  if (rowMatch) {
    const val = Math.max(1, Math.min(20, Number(rowMatch[1] || rowMatch[2] || rowMatch[3])));
    if (Number.isFinite(val)) parts.push(`rowspan="${val}"`);
  }

  return parts.length > 0 ? ` ${parts.join(' ')}` : '';
}

export function sanitizeRichHtml(input: unknown, maxLength = 25000): string {
  if (typeof input !== 'string') return '';
  let cleaned = input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<!DOCTYPE[^>]*>/gi, '')
    .replace(DANGEROUS_WITH_BODY_RE, '')
    .replace(DANGEROUS_SINGLE_RE, '');

  cleaned = cleaned.replace(/<\s*(\/?)\s*([a-zA-Z0-9]+)([^>]*)>/g, (_full, slash, rawTag, attrs) => {
    const lowerTag = String(rawTag || '').toLowerCase();
    if (!ALLOWED_TAGS.has(lowerTag)) {
      return '';
    }
    const tag = normalizeTagAlias(lowerTag);
    if (slash) {
      return VOID_TAGS.has(tag) ? '' : `</${tag}>`;
    }
    if (VOID_TAGS.has(tag)) {
      return `<${tag}>`;
    }
    const safeAttrs = extractSafeAttributes(String(attrs || ''));
    return `<${tag}${safeAttrs}>`;
  });

  cleaned = cleaned.trim();
  if (cleaned.length > maxLength) {
    cleaned = cleaned.slice(0, maxLength);
  }
  return cleaned;
}

export function hasHtmlMarkup(value: string): boolean {
  return /<\s*(p|br|div|h[1-4]|strong|b|em|i|u|ul|ol|li|table|thead|tbody|tr|th|td|hr|blockquote|span)\b/i.test(
    value
  );
}

function parseTagAttributes(attrString: string): {
  dir?: 'rtl' | 'ltr';
  colSpan?: number;
  rowSpan?: number;
} {
  const out: { dir?: 'rtl' | 'ltr'; colSpan?: number; rowSpan?: number } = {};
  const dirMatch = attrString.match(/\bdir\s*=\s*"(rtl|ltr)"/i);
  if (dirMatch) {
    out.dir = dirMatch[1].toLowerCase() as 'rtl' | 'ltr';
  }
  const colMatch = attrString.match(/\bcolspan\s*=\s*"(\d+)"/i);
  if (colMatch) {
    out.colSpan = Math.max(1, Math.min(12, Number(colMatch[1])));
  }
  const rowMatch = attrString.match(/\browspan\s*=\s*"(\d+)"/i);
  if (rowMatch) {
    out.rowSpan = Math.max(1, Math.min(20, Number(rowMatch[1])));
  }
  return out;
}

export function parseSafeHtmlToNodes(rawInput: string): SafeHtmlNode[] {
  const sanitized = sanitizeRichHtml(rawInput);
  if (!sanitized) return [];

  // Preserve plain multi-line formatting cleanly when no HTML markup exists
  if (!hasHtmlMarkup(sanitized)) {
    const paragraphs = sanitized.split(/\n{2,}/);
    return paragraphs.map((block) => {
      const lines = block.split('\n');
      const children: SafeHtmlNode[] = [];
      lines.forEach((line, idx) => {
        if (idx > 0) children.push({ type: 'br' });
        children.push({ type: 'text', text: decodeHtmlEntities(line) });
      });
      return {
        type: 'element',
        tag: 'p',
        children,
      };
    });
  }

  const rootChildren: SafeHtmlNode[] = [];
  const stack: Array<{
    tag: SafeElementTag;
    dir?: 'rtl' | 'ltr';
    colSpan?: number;
    rowSpan?: number;
    children: SafeHtmlNode[];
  }> = [];

  const currentChildren = () => (stack.length > 0 ? stack[stack.length - 1].children : rootChildren);

  const tokenRegex = /<(\/?)([a-zA-Z0-9]+)([^>]*)>|([^<]+)/g;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(sanitized)) !== null) {
    if (match[4] !== undefined) {
      const decoded = decodeHtmlEntities(match[4]);
      if (decoded.length > 0) {
        currentChildren().push({ type: 'text', text: decoded });
      }
      continue;
    }

    const isClosing = Boolean(match[1]);
    const rawTag = (match[2] || '').toLowerCase();
    const attrStr = match[3] || '';
    const normalizedTag = normalizeTagAlias(rawTag);

    if (normalizedTag === 'br') {
      if (!isClosing) currentChildren().push({ type: 'br' });
      continue;
    }
    if (normalizedTag === 'hr') {
      if (!isClosing) currentChildren().push({ type: 'hr' });
      continue;
    }

    if (!ALLOWED_TAGS.has(normalizedTag)) continue;
    const elemTag = normalizedTag as SafeElementTag;

    if (!isClosing) {
      const parsedAttrs = parseTagAttributes(attrStr);
      stack.push({
        tag: elemTag,
        ...parsedAttrs,
        children: [],
      });
    } else {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].tag === elemTag) {
          while (stack.length - 1 >= i) {
            const popped = stack.pop()!;
            currentChildren().push({
              type: 'element',
              tag: popped.tag,
              dir: popped.dir,
              colSpan: popped.colSpan,
              rowSpan: popped.rowSpan,
              children: popped.children,
            });
          }
          break;
        }
      }
    }
  }

  while (stack.length > 0) {
    const popped = stack.pop()!;
    currentChildren().push({
      type: 'element',
      tag: popped.tag,
      dir: popped.dir,
      colSpan: popped.colSpan,
      rowSpan: popped.rowSpan,
      children: popped.children,
    });
  }

  return rootChildren;
}

export function normalizeSpecsInputForSave(raw: unknown, maxLength = 25000): string {
  return sanitizeRichHtml(raw, maxLength);
}
