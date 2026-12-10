import React, { useEffect, useRef, useState } from 'react';
import {
  Bold,
  Code2,
  Eraser,
  Heading2,
  Heading3,
  Italic,
  List,
  ListOrdered,
  Pilcrow,
  Plus,
  Redo2,
  Table2,
  Underline,
  Undo2,
} from 'lucide-react';
import { hasHtmlMarkup, sanitizeRichHtml, stripHtmlTags } from '../../shared/richText.ts';

interface RichTextEditorProps {
  id?: string;
  label: string;
  value: string;
  onChange: (nextValue: string) => void;
  defaultDir?: 'rtl' | 'ltr';
  placeholder?: string;
  minHeightPx?: number;
}

function escapeHtmlPlain(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function toEditableHtml(raw: string): string {
  const val = String(raw || '');
  if (!val.trim()) return '';
  if (hasHtmlMarkup(val)) {
    return sanitizeRichHtml(val);
  }
  return escapeHtmlPlain(val).replace(/\r\n|\n/g, '<br>');
}

export const RichTextEditor: React.FC<RichTextEditorProps> = ({
  id,
  label,
  value,
  onChange,
  defaultDir = 'rtl',
  placeholder = '',
  minHeightPx = 200,
}) => {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const lastEmittedRef = useRef<string>(value || '');
  const [sourceMode, setSourceMode] = useState(false);
  const [editorDir, setEditorDir] = useState<'rtl' | 'ltr'>(defaultDir);
  const [isEmpty, setIsEmpty] = useState(!stripHtmlTags(value || ''));

  // Sync external prop changes (e.g. opening Edit modal or clearing form after Add)
  useEffect(() => {
    const incoming = value || '';
    if (incoming !== lastEmittedRef.current) {
      lastEmittedRef.current = incoming;
      setIsEmpty(!stripHtmlTags(incoming));
      if (editorRef.current && !sourceMode) {
        const html = toEditableHtml(incoming);
        if (editorRef.current.innerHTML !== html) {
          editorRef.current.innerHTML = html;
        }
      }
    }
  }, [value, sourceMode]);

  // Populate contentEditable when switching back from source mode or on mount
  useEffect(() => {
    if (!sourceMode && editorRef.current) {
      const html = toEditableHtml(value || '');
      if (editorRef.current.innerHTML !== html) {
        editorRef.current.innerHTML = html;
      }
      setIsEmpty(!stripHtmlTags(value || ''));
    }
  }, [sourceMode]);

  const emitFromDom = () => {
    if (!editorRef.current) return;
    const rawHtml = editorRef.current.innerHTML;
    const cleanHtml = sanitizeRichHtml(rawHtml, 25000);
    lastEmittedRef.current = cleanHtml;
    setIsEmpty(!stripHtmlTags(cleanHtml));
    onChange(cleanHtml);
  };

  const runCommand = (cmd: string, cmdArg?: string) => {
    if (sourceMode || !editorRef.current) return;
    editorRef.current.focus();
    try {
      document.execCommand(cmd, false, cmdArg);
    } catch {
      // ignore unsupported browser command
    }
    emitFromDom();
  };

  const insertHtmlAtCursor = (htmlSnippet: string) => {
    if (sourceMode) {
      const next = sanitizeRichHtml(`${value || ''}\n${htmlSnippet}`, 25000);
      lastEmittedRef.current = next;
      setIsEmpty(!stripHtmlTags(next));
      onChange(next);
      return;
    }
    if (!editorRef.current) return;
    editorRef.current.focus();
    try {
      const ok = document.execCommand('insertHTML', false, htmlSnippet);
      if (!ok) {
        editorRef.current.innerHTML += htmlSnippet;
      }
    } catch {
      editorRef.current.innerHTML += htmlSnippet;
    }
    emitFromDom();
  };

  const handleInsertSpecTable = () => {
    const isAr = editorDir === 'rtl';
    const tableHtml = isAr
      ? `<table><thead><tr><th>المواصفة / القطعة</th><th>التفاصيل الفنية</th></tr></thead><tbody><tr><td>المعالج (CPU)</td><td>Intel Core i7 / Ryzen 7</td></tr><tr><td>الذاكرة (RAM)</td><td>16GB DDR5</td></tr><tr><td>كارت الشاشة (GPU)</td><td>NVIDIA RTX</td></tr><tr><td>التخزين والمنافذ</td><td>512GB NVMe SSD · USB-C · HDMI</td></tr></tbody></table><p><br></p>`
      : `<table><thead><tr><th>Component / Feature</th><th>Technical Specification</th></tr></thead><tbody><tr><td>Processor (CPU)</td><td>Intel Core i7 / Ryzen 7</td></tr><tr><td>Memory (RAM)</td><td>16GB DDR5</td></tr><tr><td>Graphics (GPU)</td><td>NVIDIA RTX</td></tr><tr><td>Storage &amp; Ports</td><td>512GB NVMe SSD · USB-C · HDMI</td></tr></tbody></table><p><br></p>`;
    insertHtmlAtCursor(tableHtml);
  };

  const handleAddTableRow = () => {
    if (sourceMode || !editorRef.current) return;
    const selection = window.getSelection();
    let anchor: Node | null = selection?.anchorNode || null;
    let targetTable: HTMLTableElement | null = null;
    while (anchor && anchor !== editorRef.current) {
      if (anchor.nodeName === 'TABLE') {
        targetTable = anchor as HTMLTableElement;
        break;
      }
      anchor = anchor.parentNode;
    }
    if (!targetTable) {
      targetTable = editorRef.current.querySelector('table:last-of-type');
    }
    if (!targetTable) {
      handleInsertSpecTable();
      return;
    }
    const tbody = targetTable.querySelector('tbody') || targetTable;
    const colCount = targetTable.querySelector('tr')?.children.length || 2;
    const newRow = document.createElement('tr');
    for (let i = 0; i < colCount; i++) {
      const td = document.createElement('td');
      td.textContent = editorDir === 'rtl' ? (i === 0 ? 'البند' : 'القيمة') : i === 0 ? 'Spec' : 'Value';
      newRow.appendChild(td);
    }
    tbody.appendChild(newRow);
    emitFromDom();
  };

  const handleToggleDir = (nextDir: 'rtl' | 'ltr') => {
    setEditorDir(nextDir);
    if (!sourceMode && editorRef.current) {
      editorRef.current.setAttribute('dir', nextDir);
      editorRef.current.focus();
    }
  };

  const handleSourceChange = (nextRaw: string) => {
    lastEmittedRef.current = nextRaw;
    setIsEmpty(!stripHtmlTags(nextRaw));
    onChange(nextRaw);
  };

  const handleSourceBlur = () => {
    const cleaned = sanitizeRichHtml(value, 25000);
    if (cleaned !== value) {
      lastEmittedRef.current = cleaned;
      onChange(cleaned);
    }
  };

  const plainCharCount = stripHtmlTags(value || '').length;

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
      {/* Header Bar */}
      <div className="px-3.5 py-2 bg-slate-100/90 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
          {label}
        </label>
        <div className="flex items-center gap-1.5 text-[11px] font-bold">
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden">
            <button
              type="button"
              onClick={() => handleToggleDir('rtl')}
              className={`px-2 py-0.5 cursor-pointer ${
                editorDir === 'rtl'
                  ? 'bg-[#162A45] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title="اتجاه من اليمين لليسار (RTL)"
            >
              RTL
            </button>
            <button
              type="button"
              onClick={() => handleToggleDir('ltr')}
              className={`px-2 py-0.5 cursor-pointer ${
                editorDir === 'ltr'
                  ? 'bg-[#162A45] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title="اتجاه من اليسار لليمين (LTR)"
            >
              LTR
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSourceMode((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg border cursor-pointer ${
              sourceMode
                ? 'border-[#0099E5] bg-sky-50 dark:bg-sky-950/50 text-[#0099E5]'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
            }`}
            title="تبديل محرر HTML"
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>{sourceMode ? 'الوضع المرئي' : 'HTML'}</span>
          </button>
        </div>
      </div>

      {/* TinyMCE-style Formatting Toolbar */}
      <div className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center gap-1">
        <button
          type="button"
          disabled={sourceMode}
          onClick={() => runCommand('undo')}
          title="تراجع"
          aria-label="تراجع"
          className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
        >
          <Undo2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          disabled={sourceMode}
          onClick={() => runCommand('redo')}
          title="إعادة"
          aria-label="إعادة"
          className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
        >
          <Redo2 className="w-3.5 h-3.5" />
        </button>

        <span className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-0.5" />

        <button
          type="button"
          disabled={sourceMode}
          onClick={() => runCommand('formatBlock', 'P')}
          title="فقرة عادية"
          aria-label="فقرة عادية"
          className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
        >
          <Pilcrow className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          disabled={sourceMode}
          onClick={() => runCommand('formatBlock', 'H2')}
          title="عنوان رئيسي H2"
          aria-label="عنوان رئيسي H2"
          className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
        >
          <Heading2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          disabled={sourceMode}
          onClick={() => runCommand('formatBlock', 'H3')}
          title="عنوان فرعي H3"
          aria-label="عنوان فرعي H3"
          className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
        >
          <Heading3 className="w-3.5 h-3.5" />
        </button>

        <span className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-0.5" />

        <button
          type="button"
          disabled={sourceMode}
          onClick={() => runCommand('bold')}
          title="عريض (Bold)"
          aria-label="عريض"
          className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
        >
          <Bold className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          disabled={sourceMode}
          onClick={() => runCommand('italic')}
          title="مائل (Italic)"
          aria-label="مائل"
          className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
        >
          <Italic className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          disabled={sourceMode}
          onClick={() => runCommand('underline')}
          title="تسطير (Underline)"
          aria-label="تسطير"
          className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
        >
          <Underline className="w-3.5 h-3.5" />
        </button>

        <span className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-0.5" />

        <button
          type="button"
          disabled={sourceMode}
          onClick={() => runCommand('insertUnorderedList')}
          title="قائمة نقطية"
          aria-label="قائمة نقطية"
          className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
        >
          <List className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          disabled={sourceMode}
          onClick={() => runCommand('insertOrderedList')}
          title="قائمة مرقمة"
          aria-label="قائمة مرقمة"
          className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
        >
          <ListOrdered className="w-3.5 h-3.5" />
        </button>

        <span className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-0.5" />

        <button
          type="button"
          onClick={handleInsertSpecTable}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 text-[#1565a8] dark:text-sky-300 text-[11px] font-bold hover:bg-sky-100 cursor-pointer"
          title="إدراج جدول مواصفات منظّم"
        >
          <Table2 className="w-3.5 h-3.5" />
          <span>جدول مواصفات</span>
        </button>

        <button
          type="button"
          disabled={sourceMode}
          onClick={handleAddTableRow}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-[11px] font-bold hover:border-[#0099E5] disabled:opacity-40 cursor-pointer"
          title="إضافة صف جديد داخل الجدول"
        >
          <Plus className="w-3 h-3" />
          <span>صف جدول</span>
        </button>

        <button
          type="button"
          disabled={sourceMode}
          onClick={() => runCommand('removeFormat')}
          title="مسح التنسيق"
          aria-label="مسح التنسيق"
          className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-40 cursor-pointer ms-auto"
        >
          <Eraser className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Editing Canvas */}
      {sourceMode ? (
        <textarea
          id={id}
          dir="ltr"
          value={value}
          onChange={(e) => handleSourceChange(e.target.value)}
          onBlur={handleSourceBlur}
          placeholder={placeholder}
          style={{ minHeight: `${minHeightPx}px` }}
          className="w-full p-3.5 bg-slate-950 text-sky-100 font-mono text-xs leading-relaxed focus:outline-none resize-y"
        />
      ) : (
        <div className="relative bg-white dark:bg-slate-950/40">
          {isEmpty && placeholder && (
            <div
              dir={editorDir}
              className="pointer-events-none absolute top-3.5 start-3.5 end-3.5 text-xs sm:text-sm text-slate-400 select-none"
            >
              {placeholder}
            </div>
          )}
          <div
            id={id}
            ref={editorRef}
            contentEditable
            suppressContentEditableWarning
            dir={editorDir}
            role="textbox"
            aria-multiline="true"
            aria-label={label}
            onInput={emitFromDom}
            onBlur={emitFromDom}
            style={{ minHeight: `${minHeightPx}px` }}
            className="w-full p-3.5 text-sm leading-relaxed text-slate-900 dark:text-slate-100 focus:outline-none overflow-y-auto max-h-[380px] [&_h2]:text-lg [&_h2]:font-extrabold [&_h2]:my-1.5 [&_h3]:text-base [&_h3]:font-extrabold [&_h3]:my-1 [&_ul]:list-disc [&_ul]:ps-5 [&_ul]:my-1.5 [&_ol]:list-decimal [&_ol]:ps-5 [&_ol]:my-1.5 [&_table]:w-full [&_table]:border-collapse [&_table]:my-2 [&_th]:border [&_th]:border-slate-300 [&_th]:dark:border-slate-700 [&_th]:bg-slate-100 [&_th]:dark:bg-slate-800 [&_th]:px-2.5 [&_th]:py-1.5 [&_th]:text-xs [&_th]:font-bold [&_td]:border [&_td]:border-slate-300 [&_td]:dark:border-slate-700 [&_td]:px-2.5 [&_td]:py-1.5 [&_td]:text-xs"
          />
        </div>
      )}

      {/* Footer Status */}
      <div className="px-3.5 py-1.5 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between text-[11px] text-slate-500">
        <span>يدعم الفقرات متعددة الأسطر، القوائم، العناوين، وجداول المواصفات الفنية</span>
        <span className="font-mono-num">{plainCharCount} حرف</span>
      </div>
    </div>
  );
};
