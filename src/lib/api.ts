import type { PaymentMethodRecord } from '../shared/catalogLogic';
import type { CrmCustomerRecord, StaffPermissions } from '../shared/permissions';
import type { ProductReviewRecord, ProductSpecRow } from '../shared/specSheet';
import type {
  BrandRecord,
  CategoryRecord,
  HomeSectionConfig,
  NavMenuItem,
  PageBlock,
  PricingCardItem,
  SiteSettings,
  StoreActivityPreset,
  StorePageRecord,
} from '../shared/siteConfig';

export type {
  BrandRecord,
  CategoryRecord,
  CrmCustomerRecord,
  HomeSectionConfig,
  NavMenuItem,
  PageBlock,
  PaymentMethodRecord,
  PricingCardItem,
  ProductReviewRecord,
  ProductSpecRow,
  SiteSettings,
  StaffPermissions,
  StoreActivityPreset,
  StorePageRecord,
};

export interface WebNotificationRecord {
  id: number;
  target_role: 'admin_staff' | 'customer';
  target_user_id: number | null;
  target_room_code: string;
  event_type: string;
  title_ar: string;
  title_en: string;
  body_ar: string;
  body_en: string;
  link_url: string;
  is_read: boolean;
  created_at: string;
}

const AUTH_STORAGE_KEY = 'pczone_auth_token';

function readStoredToken(): string | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage.getItem(AUTH_STORAGE_KEY);
    }
  } catch {
    // ignore storage access issues
  }
  return null;
}

let inMemoryAuthToken: string | null = readStoredToken();

export function setAuthToken(token: string | null): void {
  inMemoryAuthToken = token;
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      if (token) {
        window.sessionStorage.setItem(AUTH_STORAGE_KEY, token);
      } else {
        window.sessionStorage.removeItem(AUTH_STORAGE_KEY);
      }
    }
  } catch {
    // ignore storage access issues
  }
}

export function getAuthToken(): string | null {
  if (!inMemoryAuthToken) {
    inMemoryAuthToken = readStoredToken();
  }
  return inMemoryAuthToken;
}

export interface ApiUser {
  id: number;
  name: string;
  phone: string;
  email: string;
  role: 'customer' | 'staff' | 'admin';
  is_active?: boolean;
  default_address?: string;
  permissions?: StaffPermissions;
}

export interface StaffMember {
  id: number;
  name: string;
  phone: string;
  email: string;
  role: 'admin' | 'staff';
  is_active: boolean;
  permissions?: StaffPermissions;
  created_at?: string;
}

export interface AdminAlertItem {
  id: string;
  type: 'order_new' | 'order_shipping' | 'chat_open' | 'stock_low';
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  targetTab:
    | 'overview'
    | 'store'
    | 'products'
    | 'categories'
    | 'brands'
    | 'orders'
    | 'customers'
    | 'staff'
    | 'payments'
    | 'messages'
    | 'chat'
    | 'pages'
    | 'navigation'
    | 'site_settings';
  createdAt: string;
}

export interface AdminPaymentsSummary {
  totalOrdersCount: number;
  prepaidCount: number;
  codCount: number;
  pendingReviewCount: number;
  completedAmountEgp: number;
}

export interface AdminPaymentsResponse {
  ok: boolean;
  payments: OrderRecord[];
  paymentMethods: PaymentMethodRecord[];
  summary: AdminPaymentsSummary;
}

export interface PaymentConfig {
  instapayHandle: string;
}

export interface OrderRecord {
  id: number;
  order_code: string;
  user_id: number | null;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  city: string;
  address: string;
  notes: string;
  payment_method: string;
  wallet_provider: string;
  sender_phone: string;
  tx_reference: string;
  payment_sender_name?: string;
  payment_sender_phone?: string;
  payment_screenshot_url?: string;
  subtotal_egp: number;
  shipping_egp: number;
  total_egp: number;
  status: string;
  created_at: string;
  items?: Array<{
    id: number;
    product_id: number | null;
    product_name_en: string;
    product_name_ar: string;
    unit_price_egp: number;
    quantity: number;
    customization: string;
  }>;
}

export interface ChatRoom {
  id: number;
  room_code: string;
  user_id: number | null;
  customer_name: string;
  customer_phone: string;
  customer_email?: string;
  status: 'open' | 'closed';
  customer_is_online?: boolean;
  customer_last_seen_at?: string | null;
  last_message_at: string;
  created_at?: string;
  lastMessage?: {
    message_text: string;
    sender_type: string;
    created_at: string;
  } | null;
  messageCount?: number;
}

export interface ChatMessage {
  id: number;
  room_id: number;
  sender_type: 'customer' | 'staff';
  sender_name: string;
  message_text: string;
  created_at: string;
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('Accept', 'application/json');
  headers.set('X-Requested-With', 'XMLHttpRequest');
  const token = getAuthToken();
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(path, {
      ...options,
      headers,
      credentials: 'include',
    });
  } catch (networkErr: any) {
    const err = new Error(
      networkErr?.message || 'Unable to reach store server. Please check your connection.'
    ) as Error & { status?: number };
    err.status = 0;
    throw err;
  }

  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  const text = await response.text();
  const trimmed = text.trim();
  let data: any = {};

  if (trimmed) {
    const looksHtml = trimmed.startsWith('<');
    const isJsonContent = contentType.includes('application/json') || contentType.includes('+json');

    if (looksHtml) {
      data = {
        error: 'Server returned HTML instead of JSON. Please verify backend API routing.',
      };
    } else if (isJsonContent || trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        data = JSON.parse(text);
      } catch {
        data = {
          error: 'Invalid JSON response from server.',
        };
      }
    } else {
      data = { error: trimmed.slice(0, 200) };
    }

    if (!isJsonContent && !response.ok && !data?.error) {
      data = {
        error: `Unexpected server response (${response.status}).`,
      };
    }
  }

  if (!response.ok) {
    if (response.status === 401 && path !== '/api/auth/login') {
      setAuthToken(null);
    }
    const err = new Error(data?.error || `HTTP ${response.status}`) as Error & {
      status?: number;
      errorAr?: string;
    };
    err.status = response.status;
    err.errorAr = data?.errorAr;
    throw err;
  }

  if (response.status === 204) {
    return {} as T;
  }

  if (trimmed && !contentType.includes('application/json') && !contentType.includes('+json') && trimmed.startsWith('<')) {
    const err = new Error('Server returned HTML instead of JSON. Please verify backend API routing.') as Error & {
      status?: number;
    };
    err.status = 502;
    throw err;
  }

  return (data && typeof data === 'object' ? data : {}) as T;
}
