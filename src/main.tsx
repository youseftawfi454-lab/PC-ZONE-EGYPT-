import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary
    lang="ar"
    titleAr="حدث خطأ غير متوقع في المتجر"
    titleEn="Unexpected error in PC Zone Store"
  >
    <App />
  </ErrorBoundary>
);
