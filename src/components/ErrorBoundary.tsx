import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, Home, RefreshCw } from 'lucide-react';
import type { Lang } from '../i18n/translations.ts';

interface ErrorBoundaryProps {
  lang?: Lang;
  titleAr?: string;
  titleEn?: string;
  onBackToStore?: () => void;
  onReset?: () => void;
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected rendering error.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('UI ErrorBoundary caught error:', error, info?.componentStack);
  }

  private handleRetry = () => {
    this.setState({ hasError: false, message: '' });
    this.props.onReset?.();
  };

  render() {
    if (this.state.hasError) {
      const isAr = (this.props.lang || 'ar') === 'ar';
      const title = isAr
        ? this.props.titleAr || 'حدث خطأ غير متوقع في عرض الصفحة'
        : this.props.titleEn || 'Something went wrong while rendering this view';

      return (
        <section
          dir={isAr ? 'rtl' : 'ltr'}
          className="max-w-lg mx-auto px-4 py-14"
        >
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800/70 p-6 sm:p-8 space-y-4 text-center shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <div className="space-y-1.5">
              <h1 className="text-lg font-extrabold text-slate-900 dark:text-white">
                {title}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 break-words">
                {this.state.message}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={this.handleRetry}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#162A45] hover:bg-[#0099E5] text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{isAr ? 'إعادة المحاولة' : 'Retry'}</span>
              </button>

              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#1CA3EC] text-xs font-bold transition-colors cursor-pointer"
              >
                <span>{isAr ? 'إعادة تحميل الصفحة' : 'Reload Page'}</span>
              </button>

              {this.props.onBackToStore && (
                <button
                  type="button"
                  onClick={() => {
                    this.setState({ hasError: false, message: '' });
                    this.props.onBackToStore?.();
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#1CA3EC] text-xs font-bold transition-colors cursor-pointer"
                >
                  <Home className="w-3.5 h-3.5" />
                  <span>{isAr ? 'العودة للمتجر' : 'Back to Store'}</span>
                </button>
              )}
            </div>
          </div>
        </section>
      );
    }

    return this.props.children;
  }
}
