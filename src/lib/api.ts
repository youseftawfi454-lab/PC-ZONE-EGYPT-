let inMemoryAuthToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryAuthToken = token;
}

export function getAuthToken(): string | null {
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
}

export interface PaymentConfig {
  instapayHandle: string;
  vodafoneCashNumber: string;
  etisalatCashNumber: string;
  orangeCashNumber: string;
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
  last_message_at: string;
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
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (inMemoryAuthToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${inMemoryAuthToken}`);
  }

  const response = await fetch(path, {
    ...options,
    headers,
    credentials: 'include',
  });

  let data: any = {};
  const text = await response.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (!response.ok) {
    const err = new Error(data?.error || `Request failed (${response.status})`) as Error & {
      status?: number;
      errorAr?: string;
    };
    err.status = response.status;
    err.errorAr = data?.errorAr;
    throw err;
  }

  return data as T;
}
