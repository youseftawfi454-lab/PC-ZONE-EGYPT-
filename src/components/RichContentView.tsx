import React, { useMemo } from 'react';
import { parseSafeHtmlToNodes, type SafeHtmlNode } from '../shared/richText.ts';

interface RichContentViewProps {
  content: string;
  dir?: 'rtl' | 'ltr' | 'auto';
  className?: string;
}

function renderNode(node: SafeHtmlNode, key: string): React.ReactNode {
  if (node.type === 'text') {
    return node.text;
  }
  if (node.type === 'br') {
    return <br key={key} />;
  }
  if (node.type === 'hr') {
    return <hr key={key} className="my-3 border-slate-200 dark:border-slate-700" />;
  }

  const children = node.children.map((child, idx) => renderNode(child, `${key}-${idx}`));
  const dirAttr = node.dir;

  switch (node.tag) {
    case 'h1':
      return (
        <h2 key={key} dir={dirAttr} className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white mt-2 mb-1.5">
          {children}
        </h2>
      );
    case 'h2':
      return (
        <h3 key={key} dir={dirAttr} className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white mt-2 mb-1.5">
          {children}
        </h3>
      );
    case 'h3':
      return (
        <h4 key={key} dir={dirAttr} className="text-sm sm:text-base font-extrabold text-[#162A45] dark:text-sky-300 mt-2 mb-1">
          {children}
        </h4>
      );
    case 'h4':
      return (
        <h5 key={key} dir={dirAttr} className="text-sm font-bold text-slate-800 dark:text-slate-100 mt-1.5 mb-1">
          {children}
        </h5>
      );
    case 'p':
      return (
        <p key={key} dir={dirAttr} className="leading-relaxed mb-2 last:mb-0">
          {children.length > 0 ? children : <br />}
        </p>
      );
    case 'div':
      return (
        <div key={key} dir={dirAttr} className="leading-relaxed mb-1.5 last:mb-0">
          {children}
        </div>
      );
    case 'strong':
      return (
        <strong key={key} className="font-extrabold text-slate-900 dark:text-white">
          {children}
        </strong>
      );
    case 'em':
      return (
        <em key={key} className="italic">
          {children}
        </em>
      );
    case 'u':
      return (
        <u key={key} className="underline underline-offset-2">
          {children}
        </u>
      );
    case 'ul':
      return (
        <ul key={key} dir={dirAttr} className="list-disc ps-5 space-y-1 my-2">
          {children}
        </ul>
      );
    case 'ol':
      return (
        <ol key={key} dir={dirAttr} className="list-decimal ps-5 space-y-1 my-2">
          {children}
        </ol>
      );
    case 'li':
      return (
        <li key={key} dir={dirAttr} className="leading-relaxed">
          {children}
        </li>
      );
    case 'blockquote':
      return (
        <blockquote
          key={key}
          dir={dirAttr}
          className="border-s-4 border-[#0099E5] bg-white/70 dark:bg-slate-900/60 px-3.5 py-2 my-2 rounded-e-xl text-slate-700 dark:text-slate-200"
        >
          {children}
        </blockquote>
      );
    case 'table':
      return (
        <div
          key={key}
          className="my-3 w-full overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
        >
          <table dir={dirAttr} className="w-full text-xs sm:text-sm text-start border-collapse">
            {children}
          </table>
        </div>
      );
    case 'thead':
      return (
        <thead key={key} className="bg-slate-100 dark:bg-slate-800/90">
          {children}
        </thead>
      );
    case 'tbody':
      return (
        <tbody key={key} className="divide-y divide-slate-200 dark:divide-slate-700/80">
          {children}
        </tbody>
      );
    case 'tr':
      return (
        <tr key={key} className="divide-x rtl:divide-x-reverse divide-slate-200 dark:divide-slate-700/80">
          {children}
        </tr>
      );
    case 'th':
      return (
        <th
          key={key}
          colSpan={node.colSpan}
          rowSpan={node.rowSpan}
          className="px-3 py-2 font-extrabold text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800/90 text-start"
        >
          {children}
        </th>
      );
    case 'td':
      return (
        <td
          key={key}
          colSpan={node.colSpan}
          rowSpan={node.rowSpan}
          className="px-3 py-2 text-slate-700 dark:text-slate-200 align-top"
        >
          {children}
        </td>
      );
    case 'span':
    default:
      return (
        <span key={key} dir={dirAttr}>
          {children}
        </span>
      );
  }
}

export const RichContentView: React.FC<RichContentViewProps> = ({
  content,
  dir = 'auto',
  className = '',
}) => {
  const nodes = useMemo(() => parseSafeHtmlToNodes(content || ''), [content]);

  if (nodes.length === 0) {
    return null;
  }

  return (
    <div dir={dir} className={`rich-content text-sm text-slate-700 dark:text-slate-200 break-words ${className}`}>
      {nodes.map((node, idx) => renderNode(node, `rc-${idx}`))}
    </div>
  );
};
