import React from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, FileText } from 'lucide-react';
import type { Lang } from '../i18n/translations.ts';
import type { PageBlock, StorePageRecord } from '../lib/api.ts';

interface PageViewerProps {
  lang: Lang;
  page: StorePageRecord | null;
  loading: boolean;
  onBackToStore: () => void;
  onNavigateLink: (href: string) => void;
}

function getFontSizeClass(size: PageBlock['font_size']): string {
  switch (size) {
    case 'sm':
      return 'text-sm';
    case 'lg':
      return 'text-lg';
    case 'xl':
      return 'text-xl';
    case '2xl':
      return 'text-2xl';
    default:
      return 'text-base';
  }
}

function getFontWeightClass(weight: PageBlock['font_weight']): string {
  switch (weight) {
    case 'semibold':
      return 'font-semibold';
    case 'bold':
      return 'font-bold';
    case 'extrabold':
      return 'font-extrabold';
    default:
      return 'font-normal';
  }
}

export const PageViewer: React.FC<PageViewerProps> = ({
  lang,
  page,
  loading,
  onBackToStore,
  onNavigateLink,
}) => {
  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12 space-y-4">
        <div className="h-12 w-48 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
        <div className="h-64 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
      </div>
    );
  }

  if (!page) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 mx-auto flex items-center justify-center">
          <FileText className="w-8 h-8" />
        </div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
          {lang === 'ar' ? 'الصفحة غير موجودة' : 'Page Not Found'}
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {lang === 'ar'
            ? 'قد تكون هذه الصفحة محذوفة أو غير منشورة حالياً.'
            : 'This page may have been unpublished or removed.'}
        </p>
        <button
          type="button"
          onClick={onBackToStore}
          className="inline-flex items-center gap-2 rounded-xl bg-[#162A45] hover:bg-[#1CA3EC] text-white px-5 py-2.5 text-sm font-bold transition-colors cursor-pointer"
        >
          {lang === 'ar' ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
          <span>{lang === 'ar' ? 'العودة للمتجر' : 'Back to Store'}</span>
        </button>
      </div>
    );
  }

  const pageTitle = lang === 'ar' ? page.title_ar : page.title_en || page.title_ar;
  const blocks = Array.isArray(page.blocks) ? page.blocks : [];

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 py-6 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToStore}
          className="inline-flex items-center gap-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-[#1CA3EC] transition-colors cursor-pointer"
        >
          {lang === 'ar' ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
          <span>{lang === 'ar' ? 'العودة للرئيسية' : 'Back to Store'}</span>
        </button>
        <span className="text-xs font-mono text-slate-400" dir="ltr">
          /page/{page.slug}
        </span>
      </div>

      {blocks.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center">
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">{pageTitle}</h1>
        </div>
      ) : (
        <div className="space-y-6">
          {blocks.map((block) => {
            const heading = lang === 'ar' ? block.heading_ar : block.heading_en || block.heading_ar;
            const body = lang === 'ar' ? block.body_ar : block.body_en || block.body_ar;
            const ctaLabel =
              lang === 'ar' ? block.cta_label_ar : block.cta_label_en || block.cta_label_ar;
            const alignClass = block.text_align === 'center' ? 'text-center items-center' : 'text-start items-start';
            const sizeClass = getFontSizeClass(block.font_size);
            const weightClass = getFontWeightClass(block.font_weight);

            if (block.type === 'hero' || block.type === 'cta_banner') {
              return (
                <section
                  key={block.id}
                  style={{ backgroundColor: block.bg_color || '#162A45', color: block.text_color || '#ffffff' }}
                  className={`rounded-3xl p-7 sm:p-10 shadow-md flex flex-col gap-4 ${alignClass}`}
                >
                  {heading && <h1 className="text-2xl sm:text-4xl font-extrabold leading-tight">{heading}</h1>}
                  {body && (
                    <p className={`${sizeClass} ${weightClass} opacity-90 max-w-3xl whitespace-pre-line leading-relaxed`}>
                      {body}
                    </p>
                  )}
                  {ctaLabel && (
                    <button
                      type="button"
                      onClick={() => onNavigateLink(block.cta_link || '/')}
                      className="mt-2 inline-flex items-center gap-2 rounded-xl bg-[#1CA3EC] hover:bg-sky-500 text-white px-6 py-3 text-sm font-extrabold shadow-sm transition-colors cursor-pointer"
                    >
                      <span>{ctaLabel}</span>
                    </button>
                  )}
                </section>
              );
            }

            if (block.type === 'image_text') {
              return (
                <section
                  key={block.id}
                  style={{ backgroundColor: block.bg_color || '#ffffff', color: block.text_color || '#0f172a' }}
                  className="rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-xs grid grid-cols-1 md:grid-cols-12 gap-6 items-center"
                >
                  {block.image_url && (
                    <div className="md:col-span-5 rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700 aspect-[4/3] flex items-center justify-center">
                      <img
                        src={block.image_url}
                        alt={heading || pageTitle}
                        className="w-full h-full object-contain"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                  )}
                  <div className={`${block.image_url ? 'md:col-span-7' : 'md:col-span-12'} flex flex-col gap-3 ${alignClass}`}>
                    {heading && <h2 className="text-xl sm:text-2xl font-extrabold">{heading}</h2>}
                    {body && (
                      <p className={`${sizeClass} ${weightClass} whitespace-pre-line leading-relaxed opacity-90`}>
                        {body}
                      </p>
                    )}
                    {ctaLabel && (
                      <button
                        type="button"
                        onClick={() => onNavigateLink(block.cta_link || '/')}
                        className="mt-2 inline-flex items-center gap-2 rounded-xl bg-[#162A45] hover:bg-[#1CA3EC] text-white px-5 py-2.5 text-xs font-bold transition-colors cursor-pointer"
                      >
                        <span>{ctaLabel}</span>
                      </button>
                    )}
                  </div>
                </section>
              );
            }

            if (block.type === 'pricing_grid') {
              const items = Array.isArray(block.pricing_items) ? block.pricing_items : [];
              return (
                <section
                  key={block.id}
                  style={{ backgroundColor: block.bg_color || '#ffffff', color: block.text_color || '#0f172a' }}
                  className="rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-xs space-y-6"
                >
                  <div className={`flex flex-col gap-2 ${alignClass}`}>
                    {heading && <h2 className="text-xl sm:text-2xl font-extrabold">{heading}</h2>}
                    {body && <p className={`${sizeClass} ${weightClass} opacity-85`}>{body}</p>}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {items.map((card) => {
                      const title = lang === 'ar' ? card.title_ar : card.title_en || card.title_ar;
                      const featuresRaw = lang === 'ar' ? card.features_ar : card.features_en || card.features_ar;
                      const features = String(featuresRaw || '')
                        .split(/\n+/)
                        .map((f) => f.trim())
                        .filter(Boolean);
                      return (
                        <div
                          key={card.id}
                          style={{ borderTopColor: card.highlight_color || '#1CA3EC' }}
                          className="rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 bg-white dark:bg-slate-900 p-5 shadow-xs flex flex-col justify-between gap-4 text-slate-900 dark:text-white"
                        >
                          <div className="space-y-3">
                            <h3 className="text-lg font-extrabold">{title}</h3>
                            <div
                              style={{ color: card.highlight_color || '#1CA3EC' }}
                              className="text-2xl font-extrabold font-mono-num"
                              dir="ltr"
                            >
                              {card.price_text}
                            </div>
                            <ul className="space-y-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                              {features.map((feat, idx) => (
                                <li key={idx} className="flex items-start gap-2">
                                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                                  <span>{feat}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                          <button
                            type="button"
                            onClick={() => onNavigateLink(card.cta_link || '/')}
                            style={{ backgroundColor: card.highlight_color || '#162A45' }}
                            className="w-full py-2.5 rounded-xl text-white text-xs font-extrabold hover:opacity-90 transition-opacity cursor-pointer"
                          >
                            {lang === 'ar' ? card.cta_label_ar : card.cta_label_en || card.cta_label_ar}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            }

            // richtext default
            return (
              <section
                key={block.id}
                style={{ backgroundColor: block.bg_color || '#ffffff', color: block.text_color || '#0f172a' }}
                className={`rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-xs flex flex-col gap-3 ${alignClass}`}
              >
                {heading && <h2 className="text-xl sm:text-2xl font-extrabold">{heading}</h2>}
                {body && (
                  <div className={`${sizeClass} ${weightClass} whitespace-pre-line leading-relaxed opacity-90 max-w-4xl`}>
                    {body}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};
