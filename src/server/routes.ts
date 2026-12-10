import express from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { getPool, ensureInitialized } from './db.ts';
import { seedDatabase } from './seed.ts';
import {
  attachAuthUser,
  clearAuthCookie,
  requireAuth,
  requirePermission,
  requireStaffOrAdmin,
  setAuthCookie,
  signAuthToken,
  type AuthenticatedRequest,
  type UserRole,
} from './auth.ts';
import {
  calculateOrderTotals,
  isValidEgyptianPhone,
  isValidImageUrl,
  sanitizeText,
  validateCheckoutInput,
  type OrderStatus,
  type PaymentMethod,
  type PaymentMethodRecord,
} from '../shared/catalogLogic.ts';
import {
  estimateHardwareBenchmark,
  getTierFromScore,
  type PerformanceTier,
} from '../shared/benchmarkLogic.ts';
import {
  aggregateCustomersCrm,
  hasPermission,
  normalizePermissions,
} from '../shared/permissions.ts';

import {
  computePlacedProductOrder,
  DEFAULT_SITE_SETTINGS,
  normalizeBrandSlug,
  normalizeCategorySlug,
  normalizePageSlug,
  type PageBlock,
  type PlacementMode,
  type SiteSettings,
} from '../shared/siteConfig.ts';
import { sanitizeRichHtml, stripHtmlTags } from '../shared/richText.ts';
import { sanitizeSpecRows } from '../shared/specSheet.ts';
import { createAndDispatchNotification, getOrCreateVapidKeys } from './push.ts';

function mapProductRow(row: any) {
  if (!row || typeof row !== 'object') return row;
  return {
    ...row,
    spec_rows: sanitizeSpecRows(row.spec_rows),
  };
}

const VALID_TIERS = new Set<PerformanceTier>(['Entry', 'Mid-Range', 'High-End', 'Flagship']);

function clampBenchScore(val: unknown): number | null {
  if (val === undefined || val === null || val === '') return null;
  const num = Math.round(Number(val));
  if (!Number.isFinite(num)) return null;
  return Math.max(10, Math.min(99, num));
}

const VALID_CATEGORIES = new Set([
  'laptops',
  'desktops',
  'workstations',
  'all_in_one',
  'monitors',
  'cpus',
  'vga',
  'hardware',
  'accessories',
]);

const VALID_ORDER_STATUSES = new Set<OrderStatus>([
  'pending',
  'confirmed',
  'shipped',
  'delivered',
  'cancelled',
]);

function requireAnyPermission(...permissions: Array<'manage_products' | 'manage_settings' | 'manage_orders' | 'manage_chat' | 'view_customers' | 'manage_payments' | 'manage_staff'>): express.RequestHandler {
  return async (req: AuthenticatedRequest, res, next) => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    try {
      const pool = getPool();
      const result = await pool.query<{
        role: UserRole;
        is_active: boolean;
        permissions: string;
      }>('SELECT role, is_active, permissions FROM users WHERE id = $1', [req.authUser.userId]);
      const user = result.rows[0];
      if (!user) {
        res.status(401).json({ error: 'User account no longer exists.' });
        return;
      }
      if (user.is_active === false) {
        res.status(403).json({ error: 'Account is suspended or disabled.' });
        return;
      }
      const allowed = permissions.some((p) => hasPermission(user, p));
      if (!allowed) {
        res.status(403).json({ error: 'Insufficient permissions for this action.' });
        return;
      }
      req.authUser.role = user.role;
      req.authUser.permissions = normalizePermissions(user.permissions, user.role);
      next();
    } catch {
      res.status(500).json({ error: 'Authorization check failed' });
    }
  };
}

function sanitizeHexColor(raw: unknown, fallback: string): string {
  const s = sanitizeText(raw, 24);
  return /^#[0-9a-fA-F]{3,8}$/.test(s) ? s : fallback;
}

function parseJsonSafe<T>(raw: unknown, fallback: T): T {
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }
  if (raw && typeof raw === 'object') return raw as T;
  return fallback;
}

function sanitizeSiteSettingsInput(raw: any, base: SiteSettings): SiteSettings {
  if (!raw || typeof raw !== 'object') return base;
  const navItems = Array.isArray(raw.nav_items)
    ? raw.nav_items
        .map((item: any, idx: number) => ({
          id: sanitizeText(item?.id, 60) || `nav-${idx + 1}`,
          type: (['pc_builder', 'category', 'page', 'all_products'].includes(item?.type)
            ? item.type
            : 'category') as SiteSettings['nav_items'][number]['type'],
          target: sanitizeText(item?.target, 80) || 'all',
          label_ar: sanitizeText(item?.label_ar, 80) || sanitizeText(item?.label_en, 80) || 'رابط',
          label_en: sanitizeText(item?.label_en, 80) || sanitizeText(item?.label_ar, 80) || 'Link',
          visible: item?.visible !== false,
          sort_order: Number.isFinite(Number(item?.sort_order)) ? Number(item.sort_order) : idx + 1,
        }))
        .sort((a: any, b: any) => a.sort_order - b.sort_order)
    : base.nav_items;

  const homeSections = Array.isArray(raw.home_sections)
    ? raw.home_sections
        .map((sec: any, idx: number) => ({
          id: sanitizeText(sec?.id, 60) || `sec-${idx + 1}`,
          kind: sanitizeText(sec?.kind, 40) || 'category_showcase',
          title_ar: sanitizeText(sec?.title_ar, 120) || 'قسم المتجر',
          title_en: sanitizeText(sec?.title_en, 120) || 'Store Section',
          subtitle_ar: sanitizeText(sec?.subtitle_ar, 240) || '',
          subtitle_en: sanitizeText(sec?.subtitle_en, 240) || '',
          category_slug: sanitizeText(sec?.category_slug, 60) || '',
          layout_style: (['carousel', 'curved_slider', 'style_3_banner', 'grid'].includes(sec?.layout_style)
            ? sec.layout_style
            : 'carousel') as SiteSettings['home_sections'][number]['layout_style'],
          banner_image_url: sanitizeText(sec?.banner_image_url, 1000),
          visible: sec?.visible !== false,
          sort_order: Number.isFinite(Number(sec?.sort_order)) ? Number(sec.sort_order) : idx + 1,
        }))
        .sort((a: any, b: any) => a.sort_order - b.sort_order)
    : base.home_sections;

  const validActivities = new Set([
    'full_pc_store',
    'laptops_only',
    'pc_builds_only',
    'import_monitors',
    'import_desktops',
  ]);

  const imgOrKeep = (val: unknown, fallback: string) => {
    if (val === undefined) return fallback;
    const s = sanitizeText(val, 1000);
    if (s === '') return '';
    return isValidImageUrl(s) ? s : fallback;
  };

  return {
    store_name_ar: sanitizeText(raw.store_name_ar, 100) || base.store_name_ar,
    store_name_en: sanitizeText(raw.store_name_en, 100) || base.store_name_en,
    tagline_ar: raw.tagline_ar !== undefined ? sanitizeText(raw.tagline_ar, 220) : base.tagline_ar,
    tagline_en: raw.tagline_en !== undefined ? sanitizeText(raw.tagline_en, 220) : base.tagline_en,
    primary_color: sanitizeHexColor(raw.primary_color, base.primary_color),
    accent_color: sanitizeHexColor(raw.accent_color, base.accent_color),
    secondary_color: sanitizeHexColor(raw.secondary_color, base.secondary_color),
    logo_desktop_light: imgOrKeep(raw.logo_desktop_light, base.logo_desktop_light),
    logo_desktop_dark: imgOrKeep(raw.logo_desktop_dark, base.logo_desktop_dark),
    logo_mobile_light: imgOrKeep(raw.logo_mobile_light, base.logo_mobile_light),
    logo_mobile_dark: imgOrKeep(raw.logo_mobile_dark, base.logo_mobile_dark),
    seo_title_ar: raw.seo_title_ar !== undefined ? sanitizeText(raw.seo_title_ar, 160) : base.seo_title_ar,
    seo_title_en: raw.seo_title_en !== undefined ? sanitizeText(raw.seo_title_en, 160) : base.seo_title_en,
    seo_description_ar:
      raw.seo_description_ar !== undefined ? sanitizeText(raw.seo_description_ar, 320) : base.seo_description_ar,
    seo_description_en:
      raw.seo_description_en !== undefined ? sanitizeText(raw.seo_description_en, 320) : base.seo_description_en,
    seo_keywords: raw.seo_keywords !== undefined ? sanitizeText(raw.seo_keywords, 320) : base.seo_keywords,
    contact_phone: raw.contact_phone !== undefined ? sanitizeText(raw.contact_phone, 40) : base.contact_phone,
    contact_email: raw.contact_email !== undefined ? sanitizeText(raw.contact_email, 160) : base.contact_email,
    contact_address_ar:
      raw.contact_address_ar !== undefined ? sanitizeText(raw.contact_address_ar, 200) : base.contact_address_ar,
    contact_address_en:
      raw.contact_address_en !== undefined ? sanitizeText(raw.contact_address_en, 200) : base.contact_address_en,
    whatsapp_number: raw.whatsapp_number !== undefined ? sanitizeText(raw.whatsapp_number, 30) : base.whatsapp_number,
    facebook_url: raw.facebook_url !== undefined ? sanitizeText(raw.facebook_url, 300) : base.facebook_url,
    telegram_url: raw.telegram_url !== undefined ? sanitizeText(raw.telegram_url, 300) : base.telegram_url,
    youtube_url: raw.youtube_url !== undefined ? sanitizeText(raw.youtube_url, 300) : base.youtube_url,
    instagram_url: raw.instagram_url !== undefined ? sanitizeText(raw.instagram_url, 300) : base.instagram_url,
    store_activity: validActivities.has(raw.store_activity) ? raw.store_activity : base.store_activity,
    pc_builder_enabled:
      typeof raw.pc_builder_enabled === 'boolean' ? raw.pc_builder_enabled : base.pc_builder_enabled,
    nav_items: navItems,
    home_sections: homeSections,
  };
}

function sanitizePageBlocks(rawBlocks: unknown): PageBlock[] {
  if (!Array.isArray(rawBlocks)) return [];
  const validTypes = new Set(['hero', 'richtext', 'image_text', 'pricing_grid', 'cta_banner']);
  const validSizes = new Set(['sm', 'base', 'lg', 'xl', '2xl']);
  const validWeights = new Set(['normal', 'semibold', 'bold', 'extrabold']);
  return rawBlocks.slice(0, 30).map((b: any, idx: number) => ({
    id: sanitizeText(b?.id, 60) || `blk-${Date.now()}-${idx + 1}`,
    type: (validTypes.has(b?.type) ? b.type : 'richtext') as PageBlock['type'],
    heading_ar: sanitizeText(b?.heading_ar, 240),
    heading_en: sanitizeText(b?.heading_en, 240),
    body_ar: sanitizeText(b?.body_ar, 4000),
    body_en: sanitizeText(b?.body_en, 4000),
    image_url: sanitizeText(b?.image_url, 1000),
    cta_label_ar: sanitizeText(b?.cta_label_ar, 80),
    cta_label_en: sanitizeText(b?.cta_label_en, 80),
    cta_link: sanitizeText(b?.cta_link, 300),
    bg_color: sanitizeHexColor(b?.bg_color, '#ffffff'),
    text_color: sanitizeHexColor(b?.text_color, '#0f172a'),
    font_size: (validSizes.has(b?.font_size) ? b.font_size : 'base') as PageBlock['font_size'],
    font_weight: (validWeights.has(b?.font_weight) ? b.font_weight : 'normal') as PageBlock['font_weight'],
    text_align: b?.text_align === 'center' ? 'center' : 'start',
    pricing_items: Array.isArray(b?.pricing_items)
      ? b.pricing_items.slice(0, 12).map((p: any, pIdx: number) => ({
          id: sanitizeText(p?.id, 50) || `price-${idx}-${pIdx}`,
          title_ar: sanitizeText(p?.title_ar, 120),
          title_en: sanitizeText(p?.title_en, 120),
          price_text: sanitizeText(p?.price_text, 60),
          features_ar: sanitizeText(p?.features_ar, 1000),
          features_en: sanitizeText(p?.features_en, 1000),
          cta_label_ar: sanitizeText(p?.cta_label_ar, 60) || 'اطلب الآن',
          cta_label_en: sanitizeText(p?.cta_label_en, 60) || 'Order Now',
          cta_link: sanitizeText(p?.cta_link, 200) || '/',
          highlight_color: sanitizeHexColor(p?.highlight_color, '#1CA3EC'),
        }))
      : [],
  }));
}

async function isCategoryAllowed(pool: ReturnType<typeof getPool>, categorySlug: string): Promise<boolean> {
  const clean = categorySlug.trim().toLowerCase();
  if (!clean) return false;
  if (VALID_CATEGORIES.has(clean)) return true;
  const res = await pool.query<{ id: number }>(
    'SELECT id FROM categories WHERE slug = $1 OR filter_category = $1 LIMIT 1',
    [clean]
  );
  return res.rows.length > 0;
}

async function persistGlobalProductOrder(
  pool: ReturnType<typeof getPool>,
  orderedRows: Array<{ id: number; sort_order: number }>
): Promise<void> {
  for (let idx = 0; idx < orderedRows.length; idx++) {
    const targetSort = (idx + 1) * 10;
    if (Number(orderedRows[idx].sort_order) !== targetSort) {
      await pool.query('UPDATE products SET sort_order = $1 WHERE id = $2', [
        targetSort,
        orderedRows[idx].id,
      ]);
    }
  }
}

async function applyCategoryProductPlacement(
  pool: ReturnType<typeof getPool>,
  productId: number,
  category: string,
  placement: PlacementMode = 'end',
  afterProductId?: number | null
): Promise<void> {
  const allRes = await pool.query<{ id: number; category: string; sort_order: number }>(
    'SELECT id, category, sort_order FROM products ORDER BY sort_order ASC, id ASC'
  );
  const allRows = allRes.rows.map((r) => ({
    id: Number(r.id),
    category: String(r.category || '').trim().toLowerCase(),
    sort_order: Number(r.sort_order || 0),
  }));

  const normCat = category.trim().toLowerCase();
  const withoutTarget = allRows.filter((r) => r.id !== productId);
  const catIds = withoutTarget.filter((r) => r.category === normCat).map((r) => r.id);
  const nextCatIds = computePlacedProductOrder(catIds, productId, placement, afterProductId ?? undefined);

  const catPositions: number[] = [];
  for (let i = 0; i < withoutTarget.length; i++) {
    if (withoutTarget[i].category === normCat) {
      catPositions.push(i);
    }
  }

  let nextGlobalIds: number[];
  if (placement === 'end') {
    if (catPositions.length > 0) {
      const lastCatIdx = catPositions[catPositions.length - 1];
      const base = withoutTarget.map((r) => r.id);
      base.splice(lastCatIdx + 1, 0, productId);
      nextGlobalIds = base;
    } else {
      nextGlobalIds = [...withoutTarget.map((r) => r.id), productId];
    }
  } else if (placement === 'start') {
    if (catPositions.length > 0) {
      const firstCatIdx = catPositions[0];
      const base = withoutTarget.map((r) => r.id);
      base.splice(firstCatIdx, 0, productId);
      nextGlobalIds = base;
    } else {
      nextGlobalIds = [productId, ...withoutTarget.map((r) => r.id)];
    }
  } else {
    // placement === 'after'
    const anchorTargetId =
      afterProductId && afterProductId !== productId && nextCatIds.includes(afterProductId)
        ? afterProductId
        : null;
    const anchorGlobalIdx = anchorTargetId
      ? withoutTarget.findIndex((r) => r.id === anchorTargetId)
      : -1;
    if (anchorGlobalIdx >= 0) {
      const base = withoutTarget.map((r) => r.id);
      base.splice(anchorGlobalIdx + 1, 0, productId);
      nextGlobalIds = base;
    } else if (catPositions.length > 0) {
      const lastCatIdx = catPositions[catPositions.length - 1];
      const base = withoutTarget.map((r) => r.id);
      base.splice(lastCatIdx + 1, 0, productId);
      nextGlobalIds = base;
    } else {
      nextGlobalIds = [...withoutTarget.map((r) => r.id), productId];
    }
  }

  const sortMap = new Map(allRows.map((r) => [r.id, r.sort_order]));
  const finalOrdered = nextGlobalIds.map((id) => ({
    id,
    sort_order: sortMap.get(id) ?? 0,
  }));
  await persistGlobalProductOrder(pool, finalOrdered);
}

export function createApiRouter(): express.Router {
  const router = express.Router();

  router.use(async (_req, res, next) => {
    try {
      await ensureInitialized();
      await seedDatabase();
      next();
    } catch (error) {
      console.error('Database initialization error:', error);
      res.status(500).json({ error: 'Database initialization failed' });
    }
  });

  router.use(attachAuthUser);

  router.get('/health', async (_req, res) => {
    try {
      const pool = getPool();
      await pool.query('SELECT 1');
      res.json({ ok: true, status: 'healthy' });
    } catch (error) {
      console.error('Health check failed:', error);
      res.status(500).json({ ok: false, error: 'Database unavailable' });
    }
  });

  router.get('/payment-config', async (_req, res) => {
    try {
      const pool = getPool();
      const instapayRes = await pool.query<{ account_value: string }>(
        "SELECT account_value FROM payment_methods WHERE LOWER(code) = 'instapay' AND is_active = true LIMIT 1"
      );
      const dbHandle = instapayRes.rows[0]?.account_value?.trim();
      res.json({
        instapayHandle: dbHandle || process.env.INSTAPAY_HANDLE || 'pczonestore@instapay',
      });
    } catch {
      res.json({
        instapayHandle: process.env.INSTAPAY_HANDLE || 'pczonestore@instapay',
      });
    }
  });

  // ==================== PAYMENT METHODS ====================

  router.get('/payment-methods', async (_req, res) => {
    try {
      const pool = getPool();
      const result = await pool.query<PaymentMethodRecord>(
        `SELECT * FROM payment_methods
         WHERE is_active = true AND LOWER(code) <> 'mobile_wallet'
         ORDER BY sort_order ASC, id ASC`
      );
      res.json({ paymentMethods: result.rows });
    } catch (error) {
      console.error('List active payment methods failed:', error);
      res.status(500).json({ error: 'Failed to load payment methods' });
    }
  });

  router.get('/admin/payment-methods', requirePermission('manage_payments'), async (_req, res) => {
    try {
      const pool = getPool();
      const result = await pool.query<PaymentMethodRecord>(
        `SELECT * FROM payment_methods
         WHERE LOWER(code) <> 'mobile_wallet'
         ORDER BY sort_order ASC, id ASC`
      );
      res.json({ paymentMethods: result.rows });
    } catch (error) {
      console.error('List admin payment methods failed:', error);
      res.status(500).json({ error: 'Failed to load payment methods' });
    }
  });

  router.post('/admin/payment-methods', requirePermission('manage_payments'), async (req, res) => {
    try {
      const rawCode = sanitizeText(req.body?.code, 40)
        .toLowerCase()
        .replace(/[^a-z0-9_]+/g, '_')
        .replace(/^_+|_+$/g, '');
      const name_en = sanitizeText(req.body?.name_en, 120);
      const name_ar = sanitizeText(req.body?.name_ar, 120) || name_en;
      const description_en = sanitizeText(req.body?.description_en, 240);
      const description_ar = sanitizeText(req.body?.description_ar, 240) || description_en;
      const instructions_en = sanitizeText(req.body?.instructions_en, 600);
      const instructions_ar = sanitizeText(req.body?.instructions_ar, 600) || instructions_en;
      const account_label_en = sanitizeText(req.body?.account_label_en, 120);
      const account_label_ar = sanitizeText(req.body?.account_label_ar, 120) || account_label_en;
      const account_value = sanitizeText(req.body?.account_value, 200);
      const rawIcon = sanitizeText(req.body?.icon_type, 20);
      const icon_type = ['instapay', 'card', 'cod', 'custom'].includes(rawIcon) ? rawIcon : 'custom';
      const requires_sender_name = Boolean(req.body?.requires_sender_name);
      const requires_sender_phone = Boolean(req.body?.requires_sender_phone);
      const requires_tx_ref = Boolean(req.body?.requires_tx_ref);
      const requires_screenshot = Boolean(req.body?.requires_screenshot);
      const is_active = req.body?.is_active !== false;
      const sort_order = Math.max(0, Math.min(999, Math.round(Number(req.body?.sort_order ?? 10))));

      if (!rawCode || rawCode === 'mobile_wallet') {
        res.status(400).json({ error: 'Valid unique payment method code is required.' });
        return;
      }
      if (!name_en) {
        res.status(400).json({ error: 'Payment method name is required.' });
        return;
      }

      const pool = getPool();
      const existing = await pool.query<{ id: number }>(
        'SELECT id FROM payment_methods WHERE LOWER(code) = $1',
        [rawCode]
      );
      if (existing.rows.length > 0) {
        res.status(409).json({ error: 'A payment method with this code already exists.' });
        return;
      }

      const inserted = await pool.query<PaymentMethodRecord>(
        `INSERT INTO payment_methods (
          code, name_en, name_ar, description_en, description_ar,
          instructions_en, instructions_ar, account_label_en, account_label_ar,
          account_value, icon_type, requires_sender_name, requires_sender_phone,
          requires_tx_ref, requires_screenshot, is_active, sort_order
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
        RETURNING *`,
        [
          rawCode,
          name_en,
          name_ar,
          description_en,
          description_ar,
          instructions_en,
          instructions_ar,
          account_label_en,
          account_label_ar,
          account_value,
          icon_type,
          requires_sender_name,
          requires_sender_phone,
          requires_tx_ref,
          requires_screenshot,
          is_active,
          sort_order,
        ]
      );

      res.status(201).json({ paymentMethod: inserted.rows[0] });
    } catch (error) {
      console.error('Create payment method failed:', error);
      res.status(500).json({ error: 'Failed to create payment method' });
    }
  });

  const updatePaymentMethodHandler: express.RequestHandler = async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid payment method ID' });
        return;
      }

      const pool = getPool();
      const existingRes = await pool.query<PaymentMethodRecord>(
        'SELECT * FROM payment_methods WHERE id = $1',
        [id]
      );
      if (existingRes.rows.length === 0) {
        res.status(404).json({ error: 'Payment method not found' });
        return;
      }

      const cur = existingRes.rows[0];
      const name_en = req.body?.name_en !== undefined ? sanitizeText(req.body.name_en, 120) || cur.name_en : cur.name_en;
      const name_ar = req.body?.name_ar !== undefined ? sanitizeText(req.body.name_ar, 120) || cur.name_ar : cur.name_ar;
      const description_en =
        req.body?.description_en !== undefined ? sanitizeText(req.body.description_en, 240) : cur.description_en;
      const description_ar =
        req.body?.description_ar !== undefined ? sanitizeText(req.body.description_ar, 240) : cur.description_ar;
      const instructions_en =
        req.body?.instructions_en !== undefined ? sanitizeText(req.body.instructions_en, 600) : cur.instructions_en;
      const instructions_ar =
        req.body?.instructions_ar !== undefined ? sanitizeText(req.body.instructions_ar, 600) : cur.instructions_ar;
      const account_label_en =
        req.body?.account_label_en !== undefined ? sanitizeText(req.body.account_label_en, 120) : cur.account_label_en;
      const account_label_ar =
        req.body?.account_label_ar !== undefined ? sanitizeText(req.body.account_label_ar, 120) : cur.account_label_ar;
      const account_value =
        req.body?.account_value !== undefined ? sanitizeText(req.body.account_value, 200) : cur.account_value;
      const rawIcon = req.body?.icon_type !== undefined ? sanitizeText(req.body.icon_type, 20) : cur.icon_type;
      const icon_type = ['instapay', 'card', 'cod', 'custom'].includes(rawIcon) ? rawIcon : cur.icon_type;
      const requires_sender_name =
        typeof req.body?.requires_sender_name === 'boolean'
          ? req.body.requires_sender_name
          : cur.requires_sender_name;
      const requires_sender_phone =
        typeof req.body?.requires_sender_phone === 'boolean'
          ? req.body.requires_sender_phone
          : cur.requires_sender_phone;
      const requires_tx_ref =
        typeof req.body?.requires_tx_ref === 'boolean' ? req.body.requires_tx_ref : cur.requires_tx_ref;
      const requires_screenshot =
        typeof req.body?.requires_screenshot === 'boolean' ? req.body.requires_screenshot : cur.requires_screenshot;
      const is_active = typeof req.body?.is_active === 'boolean' ? req.body.is_active : cur.is_active;
      const sort_order =
        req.body?.sort_order !== undefined
          ? Math.max(0, Math.min(999, Math.round(Number(req.body.sort_order) || 0)))
          : cur.sort_order;

      const updated = await pool.query<PaymentMethodRecord>(
        `UPDATE payment_methods
         SET name_en = $1, name_ar = $2, description_en = $3, description_ar = $4,
             instructions_en = $5, instructions_ar = $6, account_label_en = $7, account_label_ar = $8,
             account_value = $9, icon_type = $10, requires_sender_name = $11, requires_sender_phone = $12,
             requires_tx_ref = $13, requires_screenshot = $14, is_active = $15, sort_order = $16
         WHERE id = $17
         RETURNING *`,
        [
          name_en,
          name_ar,
          description_en,
          description_ar,
          instructions_en,
          instructions_ar,
          account_label_en,
          account_label_ar,
          account_value,
          icon_type,
          requires_sender_name,
          requires_sender_phone,
          requires_tx_ref,
          requires_screenshot,
          is_active,
          sort_order,
          id,
        ]
      );

      res.json({ paymentMethod: updated.rows[0] });
    } catch (error) {
      console.error('Update payment method failed:', error);
      res.status(500).json({ error: 'Failed to update payment method' });
    }
  };

  router.patch('/admin/payment-methods/:id', requirePermission('manage_payments'), updatePaymentMethodHandler);
  router.put('/admin/payment-methods/:id', requirePermission('manage_payments'), updatePaymentMethodHandler);

  router.delete('/admin/payment-methods/:id', requirePermission('manage_payments'), async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid payment method ID' });
        return;
      }
      const pool = getPool();
      const target = await pool.query<{ id: number; code: string }>(
        'SELECT id, code FROM payment_methods WHERE id = $1',
        [id]
      );
      if (target.rows.length === 0) {
        res.status(404).json({ error: 'Payment method not found' });
        return;
      }
      if (target.rows[0].code.toLowerCase() === 'cod') {
        res.status(403).json({ error: 'Cash on Delivery cannot be deleted (you can toggle it inactive instead).' });
        return;
      }
      await pool.query('DELETE FROM payment_methods WHERE id = $1', [id]);
      res.json({ ok: true, deletedId: id });
    } catch (error) {
      console.error('Delete payment method failed:', error);
      res.status(500).json({ error: 'Failed to delete payment method' });
    }
  });

  // ==================== ADMIN PAYMENTS LOG & VERIFICATION ====================

  router.get('/admin/payments', requirePermission('manage_payments'), async (_req, res) => {
    try {
      const pool = getPool();
      const [ordersRes, methodsRes] = await Promise.all([
        pool.query(
          `SELECT id, order_code, user_id, customer_name, customer_phone, customer_email,
                  city, address, notes, payment_method, wallet_provider, sender_phone,
                  tx_reference, payment_sender_name, payment_sender_phone, payment_screenshot_url,
                  subtotal_egp, shipping_egp, total_egp, status, created_at
           FROM orders
           ORDER BY created_at DESC, id DESC`
        ),
        pool.query<PaymentMethodRecord>(
          `SELECT * FROM payment_methods
           WHERE LOWER(code) <> 'mobile_wallet'
           ORDER BY sort_order ASC, id ASC`
        ),
      ]);

      const payments = ordersRes.rows || [];
      const prepaidOrders = payments.filter((o: any) => String(o.payment_method || '').toLowerCase() !== 'cod');
      const codOrders = payments.filter((o: any) => String(o.payment_method || '').toLowerCase() === 'cod');
      const pendingReviewCount = prepaidOrders.filter(
        (o: any) => String(o.status || '').toLowerCase() === 'pending'
      ).length;
      const completedAmountEgp = payments
        .filter((o: any) => String(o.status || '').toLowerCase() !== 'cancelled')
        .reduce((sum: number, o: any) => sum + Number(o.total_egp || 0), 0);

      res.json({
        ok: true,
        payments,
        paymentMethods: methodsRes.rows || [],
        summary: {
          totalOrdersCount: payments.length,
          prepaidCount: prepaidOrders.length,
          codCount: codOrders.length,
          pendingReviewCount,
          completedAmountEgp,
        },
      });
    } catch (error) {
      console.error('Admin payments load failed:', error);
      res.status(500).json({ error: 'Failed to load payment records' });
    }
  });

  router.patch('/admin/payments/:orderId/status', requirePermission('manage_payments'), async (req, res) => {
    try {
      const orderId = Number(req.params.orderId);
      const status = sanitizeText(req.body?.status, 30) as OrderStatus;
      if (!Number.isInteger(orderId) || orderId <= 0 || !VALID_ORDER_STATUSES.has(status)) {
        res.status(400).json({ error: 'Valid order ID and payment review status are required.' });
        return;
      }
      const pool = getPool();
      const updated = await pool.query('UPDATE orders SET status = $1 WHERE id = $2 RETURNING *', [status, orderId]);
      if (updated.rows.length === 0) {
        res.status(404).json({ error: 'Order payment record not found' });
        return;
      }
      const updatedOrder = updated.rows[0];
      void createAndDispatchNotification({
        targetRole: 'customer',
        targetUserId: updatedOrder.user_id ?? null,
        eventType: 'order_status',
        titleAr: `تحديث حالة الدفع للطلب ${updatedOrder.order_code}`,
        titleEn: `Payment status updated for ${updatedOrder.order_code}`,
        bodyAr:
          status === 'confirmed'
            ? 'تم تأكيد الدفع وجاري تجهيز طلبك'
            : status === 'cancelled'
              ? 'تم إلغاء الطلب ومراجعة عملية الدفع'
              : `حالة الطلب الحالية: ${status}`,
        bodyEn: `Your order payment/order status is now: ${status}`,
        linkUrl: '/account',
      });
      res.json({ ok: true, order: updatedOrder });
    } catch (error) {
      console.error('Update payment order status failed:', error);
      res.status(500).json({ error: 'Failed to update payment order status' });
    }
  });

  // ==================== AUTH ====================

  router.post('/auth/register', async (req, res) => {
    try {
      const name = sanitizeText(req.body?.name, 100);
      const phone = sanitizeText(req.body?.phone, 30);
      const email = sanitizeText(req.body?.email, 160).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const defaultAddress = sanitizeText(req.body?.defaultAddress, 300);

      if (name.length < 2) {
        res.status(400).json({ error: 'Name must be at least 2 characters.' });
        return;
      }
      if (!isValidEgyptianPhone(phone)) {
        res.status(400).json({ error: 'Please provide a valid Egyptian phone number.' });
        return;
      }
      if (!email || !email.includes('@') || email.length < 5) {
        res.status(400).json({ error: 'Please provide a valid email address.' });
        return;
      }
      if (password.length < 6) {
        res.status(400).json({ error: 'Password must be at least 6 characters.' });
        return;
      }

      const pool = getPool();
      const existing = await pool.query<{ id: number }>('SELECT id FROM users WHERE email = $1', [email]);
      if (existing.rows.length > 0) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const guestRoomCode = sanitizeText(req.body?.guestRoomCode, 64);

      const passwordHash = await bcrypt.hash(password, 10);
      const inserted = await pool.query<{
        id: number;
        name: string;
        phone: string;
        email: string;
        role: UserRole;
        is_active: boolean;
        default_address: string;
      }>(
        `INSERT INTO users (name, phone, email, password_hash, role, is_active, default_address)
         VALUES ($1, $2, $3, $4, 'customer', true, $5)
         RETURNING id, name, phone, email, role, is_active, default_address`,
        [name, phone, email, passwordHash, defaultAddress]
      );

      const userRow = inserted.rows[0];
      const user = {
        ...userRow,
        permissions: normalizePermissions({}, userRow.role),
      };

      if (guestRoomCode) {
        await pool.query(
          `UPDATE chat_rooms
           SET user_id = $1, customer_name = $2, customer_phone = $3
           WHERE room_code = $4 AND user_id IS NULL`,
          [user.id, user.name, user.phone, guestRoomCode]
        );
      }

      const token = signAuthToken({
        userId: user.id,
        email: user.email,
        role: user.role,
        name: user.name,
        permissions: user.permissions,
      });
      setAuthCookie(req, res, token);

      res.status(201).json({ token, user });
    } catch (error) {
      console.error('Register failed:', error);
      res.status(500).json({ error: 'Registration failed' });
    }
  });

  router.post('/auth/login', async (req, res) => {
    try {
      const email = sanitizeText(req.body?.email, 160).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const guestRoomCode = sanitizeText(req.body?.guestRoomCode, 64);

      if (!email || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }

      const pool = getPool();
      const result = await pool.query<{
        id: number;
        name: string;
        phone: string;
        email: string;
        password_hash: string;
        role: UserRole;
        is_active: boolean;
        default_address: string;
        permissions: string;
      }>(
        'SELECT id, name, phone, email, password_hash, role, is_active, default_address, permissions FROM users WHERE email = $1',
        [email]
      );

      if (result.rows.length === 0) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const userRow = result.rows[0];
      const match = await bcrypt.compare(password, userRow.password_hash);
      if (!match) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      if (userRow.is_active === false) {
        clearAuthCookie(req, res);
        res.status(403).json({
          error: 'This account is suspended. Please contact the store administrator.',
        });
        return;
      }

      if (guestRoomCode && userRow.role === 'customer') {
        const existingUserRoom = await pool.query(
          'SELECT id FROM chat_rooms WHERE user_id = $1 LIMIT 1',
          [userRow.id]
        );
        if (existingUserRoom.rows.length === 0) {
          await pool.query(
            `UPDATE chat_rooms
             SET user_id = $1, customer_name = $2, customer_phone = $3
             WHERE room_code = $4 AND user_id IS NULL`,
            [userRow.id, userRow.name, userRow.phone, guestRoomCode]
          );
        }
      }

      const normalizedPerms = normalizePermissions(userRow.permissions, userRow.role);
      const token = signAuthToken({
        userId: userRow.id,
        email: userRow.email,
        role: userRow.role,
        name: userRow.name,
        permissions: normalizedPerms,
      });
      setAuthCookie(req, res, token);

      res.json({
        token,
        user: {
          id: userRow.id,
          name: userRow.name,
          phone: userRow.phone,
          email: userRow.email,
          role: userRow.role,
          is_active: userRow.is_active,
          default_address: userRow.default_address,
          permissions: normalizedPerms,
        },
      });
    } catch (error) {
      console.error('Login failed:', error);
      res.status(500).json({ error: 'Login failed' });
    }
  });

  router.post('/auth/logout', (req, res) => {
    clearAuthCookie(req, res);
    res.json({ ok: true });
  });

  router.get('/auth/me', async (req: AuthenticatedRequest, res) => {
    if (!req.authUser) {
      res.json({ user: null });
      return;
    }
    try {
      const pool = getPool();
      const result = await pool.query<{
        id: number;
        name: string;
        phone: string;
        email: string;
        role: UserRole;
        is_active: boolean;
        default_address: string;
        permissions: string;
      }>(
        'SELECT id, name, phone, email, role, is_active, default_address, permissions FROM users WHERE id = $1',
        [req.authUser.userId]
      );
      if (result.rows.length === 0 || result.rows[0].is_active === false) {
        clearAuthCookie(req, res);
        res.json({ user: null });
        return;
      }
      const row = result.rows[0];
      res.json({
        user: {
          id: row.id,
          name: row.name,
          phone: row.phone,
          email: row.email,
          role: row.role,
          is_active: row.is_active,
          default_address: row.default_address,
          permissions: normalizePermissions(row.permissions, row.role),
        },
      });
    } catch (error) {
      console.error('Fetch me failed:', error);
      res.status(500).json({ error: 'Failed to load profile' });
    }
  });

  router.patch('/auth/profile', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const name = sanitizeText(req.body?.name, 100);
      const phone = sanitizeText(req.body?.phone, 30);
      const defaultAddress = sanitizeText(req.body?.defaultAddress, 300);

      if (name.length < 2 || !isValidEgyptianPhone(phone)) {
        res.status(400).json({ error: 'Valid name and Egyptian phone number required.' });
        return;
      }

      const pool = getPool();
      const updated = await pool.query(
        `UPDATE users SET name = $1, phone = $2, default_address = $3
         WHERE id = $4
         RETURNING id, name, phone, email, role, is_active, default_address, permissions`,
        [name, phone, defaultAddress, req.authUser!.userId]
      );
      const row = updated.rows[0];
      res.json({
        user: {
          ...row,
          permissions: normalizePermissions(row.permissions, row.role),
        },
      });
    } catch (error) {
      console.error('Profile update failed:', error);
      res.status(500).json({ error: 'Failed to update profile' });
    }
  });

  // ==================== ADMIN SETUP & AUTH ====================

  router.get('/admin/status', async (_req, res) => {
    try {
      const pool = getPool();
      const adminCount = await pool.query<{ count: string }>(
        "SELECT COUNT(*) AS count FROM users WHERE role = 'admin'"
      );
      const hasAdmin = Number(adminCount.rows[0]?.count ?? 0) > 0;
      const envConfigured = Boolean(process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD);
      res.json({
        needsSetup: !hasAdmin && !envConfigured,
        hasAdmin,
      });
    } catch (error) {
      console.error('Admin status check failed:', error);
      res.status(500).json({ error: 'Failed to check admin status' });
    }
  });

  router.post('/admin/setup', async (req, res) => {
    try {
      const pool = getPool();
      const envConfigured = Boolean(process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD);
      if (envConfigured) {
        res.status(403).json({ error: 'Admin account is configured via server environment.' });
        return;
      }

      const adminCount = await pool.query<{ count: string }>(
        "SELECT COUNT(*) AS count FROM users WHERE role = 'admin'"
      );
      if (Number(adminCount.rows[0]?.count ?? 0) > 0) {
        res.status(403).json({ error: 'Admin account already exists. Please sign in.' });
        return;
      }

      const name = sanitizeText(req.body?.name, 100) || 'Store Admin';
      const email = sanitizeText(req.body?.email, 160).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const phone = sanitizeText(req.body?.phone, 30) || '01000000000';

      if (!email || !email.includes('@') || password.length < 6) {
        res.status(400).json({ error: 'Valid admin email and password (min 6 chars) required.' });
        return;
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const existingEmail = await pool.query<{ id: number }>(
        'SELECT id FROM users WHERE email = $1',
        [email]
      );

      let adminUser;
      if (existingEmail.rows.length > 0) {
        const upd = await pool.query(
          `UPDATE users SET name = $1, password_hash = $2, role = 'admin' WHERE email = $3
           RETURNING id, name, phone, email, role, default_address`,
          [name, passwordHash, email]
        );
        adminUser = upd.rows[0];
      } else {
        const ins = await pool.query(
          `INSERT INTO users (name, phone, email, password_hash, role)
           VALUES ($1, $2, $3, $4, 'admin')
           RETURNING id, name, phone, email, role, default_address`,
          [name, phone, email, passwordHash]
        );
        adminUser = ins.rows[0];
      }

      const adminPerms = normalizePermissions({}, 'admin');
      const token = signAuthToken({
        userId: adminUser.id,
        email: adminUser.email,
        role: 'admin',
        name: adminUser.name,
        permissions: adminPerms,
      });
      setAuthCookie(req, res, token);

      res.status(201).json({
        token,
        user: { ...adminUser, permissions: adminPerms },
      });
    } catch (error) {
      console.error('Admin setup failed:', error);
      res.status(500).json({ error: 'Failed to configure admin account' });
    }
  });

  // ==================== ADMIN OVERVIEW & CUSTOMERS CRM ====================

  router.get('/admin/overview', requireStaffOrAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const pool = getPool();
      const perms = normalizePermissions(req.authUser?.permissions, req.authUser?.role || 'staff');
      const canOrders = perms.manage_orders;
      const canPayments = perms.manage_payments;
      const canChat = perms.manage_chat;
      const canProducts = perms.manage_products;
      const canCustomers = perms.view_customers;

      const [productsRes, ordersRes, chatsRes, customersRes] = await Promise.all([
        pool.query<{ count: string; out_of_stock: string }>(
          `SELECT COUNT(*) AS count,
                  SUM(CASE WHEN in_stock = false THEN 1 ELSE 0 END) AS out_of_stock
           FROM products`
        ),
        canOrders || canPayments
          ? pool.query<{
              id: number;
              order_code: string;
              customer_name: string;
              payment_method: string;
              status: string;
              total_egp: number;
              created_at: string;
            }>(
              'SELECT id, order_code, customer_name, payment_method, status, total_egp, created_at FROM orders ORDER BY created_at DESC LIMIT 30'
            )
          : Promise.resolve({ rows: [] as any[] }),
        canChat
          ? pool.query<{
              id: number;
              room_code: string;
              customer_name: string;
              status: string;
              last_message_at: string;
            }>("SELECT id, room_code, customer_name, status, last_message_at FROM chat_rooms ORDER BY last_message_at DESC LIMIT 20")
          : Promise.resolve({ rows: [] as any[] }),
        canCustomers
          ? pool.query<{ count: string }>("SELECT COUNT(*) AS count FROM users WHERE role = 'customer'")
          : Promise.resolve({ rows: [{ count: '0' }] }),
      ]);

      const pendingOrders = canOrders ? ordersRes.rows.filter((o) => o.status === 'pending') : [];
      const shippingOrders = canOrders
        ? ordersRes.rows.filter((o) => o.status === 'shipped' || o.status === 'confirmed')
        : [];
      const pendingPrepaidPayments = canPayments
        ? ordersRes.rows.filter(
            (o) =>
              o.status === 'pending' &&
              String(o.payment_method || '').toLowerCase() !== 'cod'
          )
        : [];
      const openChats = chatsRes.rows.filter((c) => c.status !== 'closed');

      const alerts: Array<{
        id: string;
        type: 'order_new' | 'order_shipping' | 'chat_open' | 'stock_low';
        titleAr: string;
        titleEn: string;
        subtitleAr: string;
        subtitleEn: string;
        targetTab: 'orders' | 'payments' | 'messages' | 'store';
        createdAt: string;
      }> = [];

      for (const o of pendingOrders.slice(0, 6)) {
        alerts.push({
          id: `order-new-${o.id}`,
          type: 'order_new',
          titleAr: `طلب جديد ${o.order_code}`,
          titleEn: `New order ${o.order_code}`,
          subtitleAr: `${o.customer_name} · ${Number(o.total_egp || 0).toLocaleString('en-US')} EGP`,
          subtitleEn: `${o.customer_name} · ${Number(o.total_egp || 0).toLocaleString('en-US')} EGP`,
          targetTab: 'orders',
          createdAt: o.created_at,
        });
      }

      for (const p of pendingPrepaidPayments.slice(0, 4)) {
        alerts.push({
          id: `payment-review-${p.id}`,
          type: 'order_new',
          titleAr: `مراجعة دفع ${p.order_code}`,
          titleEn: `Payment review ${p.order_code}`,
          subtitleAr: `${p.customer_name} · ${p.payment_method} · ${Number(p.total_egp || 0).toLocaleString('en-US')} EGP`,
          subtitleEn: `${p.customer_name} · ${p.payment_method}`,
          targetTab: 'payments',
          createdAt: p.created_at,
        });
      }

      for (const o of shippingOrders.slice(0, 4)) {
        alerts.push({
          id: `order-ship-${o.id}`,
          type: 'order_shipping',
          titleAr: `طلب ${o.status === 'shipped' ? 'قيد الشحن' : 'قيد التجهيز'}: ${o.order_code}`,
          titleEn: `Order ${o.status}: ${o.order_code}`,
          subtitleAr: o.customer_name,
          subtitleEn: o.customer_name,
          targetTab: 'orders',
          createdAt: o.created_at,
        });
      }

      for (const c of openChats.slice(0, 5)) {
        alerts.push({
          id: `chat-open-${c.id}`,
          type: 'chat_open',
          titleAr: `رسالة / محادثة مفتوحة: ${c.customer_name}`,
          titleEn: `Open message thread: ${c.customer_name}`,
          subtitleAr: c.room_code,
          subtitleEn: c.room_code,
          targetTab: 'messages',
          createdAt: c.last_message_at,
        });
      }

      const outOfStockCount = Number(productsRes.rows[0]?.out_of_stock ?? 0);
      if (canProducts && outOfStockCount > 0) {
        alerts.push({
          id: 'stock-out',
          type: 'stock_low',
          titleAr: `${outOfStockCount} منتجات غير متوفرة بالمخزون`,
          titleEn: `${outOfStockCount} products out of stock`,
          subtitleAr: 'يرجى مراجعة حالة المخزون في المتجر',
          subtitleEn: 'Review store inventory availability',
          targetTab: 'store',
          createdAt: new Date().toISOString(),
        });
      }

      res.json({
        ok: true,
        summary: {
          totalProducts: Number(productsRes.rows[0]?.count ?? 0),
          outOfStockCount,
          pendingOrdersCount: pendingOrders.length,
          shippingOrdersCount: shippingOrders.length,
          pendingPaymentsCount: pendingPrepaidPayments.length,
          openChatsCount: openChats.length,
          registeredCustomersCount: Number(customersRes.rows[0]?.count ?? 0),
        },
        alerts,
      });
    } catch (error) {
      console.error('Admin overview failed:', error);
      res.status(500).json({ error: 'Failed to load dashboard overview' });
    }
  });

  router.get('/admin/customers', requirePermission('view_customers'), async (_req, res) => {
    try {
      const pool = getPool();
      const [usersRes, ordersRes, roomsRes] = await Promise.all([
        pool.query<{
          id: number;
          name: string;
          phone: string;
          email: string;
          default_address: string;
          created_at: string;
        }>("SELECT id, name, phone, email, default_address, created_at FROM users WHERE role = 'customer' ORDER BY id DESC"),
        pool.query('SELECT * FROM orders ORDER BY created_at DESC'),
        pool.query<{ room_code: string; user_id: number | null; customer_phone: string }>(
          'SELECT room_code, user_id, customer_phone FROM chat_rooms ORDER BY last_message_at DESC'
        ),
      ]);

      const customers = aggregateCustomersCrm(usersRes.rows, ordersRes.rows, roomsRes.rows);
      res.json({ customers });
    } catch (error) {
      console.error('Admin customers CRM failed:', error);
      res.status(500).json({ error: 'Failed to load customer records' });
    }
  });

  // ==================== STAFF MANAGEMENT & PERMISSIONS ====================

  router.get('/admin/staff', requirePermission('manage_staff'), async (_req, res) => {
    try {
      const pool = getPool();
      const result = await pool.query<{
        id: number;
        name: string;
        phone: string;
        email: string;
        role: UserRole;
        is_active: boolean;
        permissions: string;
        created_at: string;
      }>(
        `SELECT id, name, phone, email, role, is_active, permissions, created_at
         FROM users
         WHERE role = 'staff'
         ORDER BY id ASC`
      );
      res.json({
        staff: result.rows.map((row) => ({
          ...row,
          permissions: normalizePermissions(row.permissions, row.role),
        })),
      });
    } catch (error) {
      console.error('List staff failed:', error);
      res.status(500).json({ error: 'Failed to list staff accounts' });
    }
  });

  router.post('/admin/staff', requirePermission('manage_staff'), async (req, res) => {
    try {
      const name = sanitizeText(req.body?.name, 100);
      const email = sanitizeText(req.body?.email, 160).toLowerCase();
      const phone = sanitizeText(req.body?.phone, 30) || '01000000001';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const permissions = normalizePermissions(req.body?.permissions, 'staff');

      if (name.length < 2 || !email || !email.includes('@') || password.length < 6) {
        res.status(400).json({ error: 'Valid name, email, and password (min 6 chars) required.' });
        return;
      }

      const pool = getPool();
      const existing = await pool.query<{ id: number }>(
        'SELECT id FROM users WHERE email = $1',
        [email]
      );
      if (existing.rows.length > 0) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const ins = await pool.query(
        `INSERT INTO users (name, phone, email, password_hash, role, is_active, permissions)
         VALUES ($1, $2, $3, $4, 'staff', true, $5)
         RETURNING id, name, phone, email, role, is_active, permissions, created_at`,
        [name, phone, email, passwordHash, JSON.stringify(permissions)]
      );
      const row = ins.rows[0];
      res.status(201).json({
        member: {
          ...row,
          permissions: normalizePermissions(row.permissions, 'staff'),
        },
      });
    } catch (error) {
      console.error('Create staff failed:', error);
      res.status(500).json({ error: 'Failed to create staff account' });
    }
  });

  router.patch('/admin/staff/:id', requirePermission('manage_staff'), async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid staff ID' });
        return;
      }

      const pool = getPool();
      const targetRes = await pool.query<{ id: number; role: string }>(
        'SELECT id, role FROM users WHERE id = $1',
        [id]
      );
      if (targetRes.rows.length === 0) {
        res.status(404).json({ error: 'Staff member not found' });
        return;
      }
      if (targetRes.rows[0].role === 'admin') {
        res.status(403).json({ error: 'Admin accounts cannot be modified via staff management.' });
        return;
      }
      if (targetRes.rows[0].role !== 'staff') {
        res.status(403).json({ error: 'Only staff accounts can be modified here.' });
        return;
      }

      const updates: string[] = [];
      const values: unknown[] = [];

      if (req.body?.is_active !== undefined) {
        if (typeof req.body.is_active !== 'boolean') {
          res.status(400).json({ error: 'is_active must be a boolean.' });
          return;
        }
        values.push(req.body.is_active);
        updates.push(`is_active = $${values.length}`);
      }

      if (req.body?.password !== undefined && req.body.password !== '') {
        if (typeof req.body.password !== 'string' || req.body.password.length < 6) {
          res.status(400).json({ error: 'Password must be at least 6 characters.' });
          return;
        }
        const passwordHash = await bcrypt.hash(req.body.password, 10);
        values.push(passwordHash);
        updates.push(`password_hash = $${values.length}`);
      }

      if (req.body?.name !== undefined) {
        const nextName = sanitizeText(req.body.name, 100);
        if (nextName.length < 2) {
          res.status(400).json({ error: 'Name must be at least 2 characters.' });
          return;
        }
        values.push(nextName);
        updates.push(`name = $${values.length}`);
      }

      if (req.body?.phone !== undefined) {
        const nextPhone = sanitizeText(req.body.phone, 30);
        if (nextPhone) {
          values.push(nextPhone);
          updates.push(`phone = $${values.length}`);
        }
      }

      if (req.body?.permissions !== undefined) {
        const normalizedPerms = normalizePermissions(req.body.permissions, 'staff');
        values.push(JSON.stringify(normalizedPerms));
        updates.push(`permissions = $${values.length}`);
      }

      if (updates.length === 0) {
        res.status(400).json({ error: 'No valid fields provided to update.' });
        return;
      }

      values.push(id);
      const updated = await pool.query(
        `UPDATE users
         SET ${updates.join(', ')}
         WHERE id = $${values.length} AND role = 'staff'
         RETURNING id, name, phone, email, role, is_active, permissions, created_at`,
        values
      );

      const row = updated.rows[0];
      res.json({
        member: {
          ...row,
          permissions: normalizePermissions(row.permissions, 'staff'),
        },
      });
    } catch (error) {
      console.error('Update staff failed:', error);
      res.status(500).json({ error: 'Failed to update staff account' });
    }
  });

  router.delete('/admin/staff/:id', requirePermission('manage_staff'), async (req: AuthenticatedRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid staff ID' });
        return;
      }

      const pool = getPool();
      const targetRes = await pool.query<{ id: number; role: string }>(
        'SELECT id, role FROM users WHERE id = $1',
        [id]
      );
      if (targetRes.rows.length === 0) {
        res.status(404).json({ error: 'Staff member not found' });
        return;
      }
      if (targetRes.rows[0].role === 'admin' || id === req.authUser?.userId) {
        res.status(403).json({ error: 'Admin accounts cannot be deleted.' });
        return;
      }
      if (targetRes.rows[0].role !== 'staff') {
        res.status(403).json({ error: 'Only staff accounts can be deleted here.' });
        return;
      }

      await pool.query("DELETE FROM users WHERE id = $1 AND role = 'staff'", [id]);
      res.json({ ok: true, deletedId: id });
    } catch (error) {
      console.error('Delete staff failed:', error);
      res.status(500).json({ error: 'Failed to remove staff account' });
    }
  });

  // ==================== PRODUCTS ====================

  router.get('/products', async (req, res) => {
    try {
      const pool = getPool();
      const category = sanitizeText(req.query.category, 40);
      const search = sanitizeText(req.query.search, 120);

      const conditions: string[] = [];
      const params: unknown[] = [];

      if (category && category !== 'all') {
        const lowerCat = category.toLowerCase();
        const poolCatRes = await pool.query<{
          slug: string;
          filter_category: string;
          filter_keywords: string;
        }>('SELECT slug, filter_category, filter_keywords FROM categories WHERE slug = $1 LIMIT 1', [
          lowerCat,
        ]);
        const dynamicCat = poolCatRes.rows[0];
        if (dynamicCat && dynamicCat.filter_keywords) {
          const keywords = dynamicCat.filter_keywords
            .split(/[,|]+/)
            .map((k) => k.trim())
            .filter(Boolean);
          const baseCat = (dynamicCat.filter_category || '').trim().toLowerCase();
          if (baseCat && baseCat !== 'all') {
            params.push(baseCat);
            const catIdx = params.length;
            params.push(dynamicCat.slug.toLowerCase());
            const slugIdx = params.length;
            if (keywords.length > 0) {
              const kwConds = keywords.map((kw) => {
                params.push(`%${kw}%`);
                const i = params.length;
                return `(name_en ILIKE $${i} OR name_ar ILIKE $${i} OR specs_en ILIKE $${i} OR specs_ar ILIKE $${i} OR gpu ILIKE $${i} OR cpu ILIKE $${i} OR model_tag ILIKE $${i})`;
              });
              const legacyHardwareCond =
                slugIdx && (dynamicCat.slug === 'cpus' || dynamicCat.slug === 'vga')
                  ? ` OR (LOWER(category) = 'hardware' AND (${kwConds.join(' OR ')}))`
                  : '';
              conditions.push(
                `(LOWER(category) = $${slugIdx} OR (LOWER(category) = $${catIdx} AND (${kwConds.join(' OR ')}))${legacyHardwareCond})`
              );
            } else {
              conditions.push(`(LOWER(category) = $${slugIdx} OR LOWER(category) = $${catIdx})`);
            }
          }
        } else {
          params.push(lowerCat);
          conditions.push(`LOWER(category) = $${params.length}`);
        }
      }

      if (search) {
        params.push(`%${search}%`);
        const idx = params.length;
        conditions.push(
          `(name_en ILIKE $${idx} OR name_ar ILIKE $${idx} OR specs_en ILIKE $${idx} OR brand ILIKE $${idx} OR model_tag ILIKE $${idx} OR sku ILIKE $${idx} OR cpu ILIKE $${idx} OR gpu ILIKE $${idx})`
        );
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const result = await pool.query(
        `SELECT id, sku, name_en, name_ar, specs_en, specs_ar, spec_rows, category, brand, condition,
                model_tag, price_egp, in_stock, customizable, image_url, featured, sort_order,
                cpu, gpu, ram_gb, storage_gb, refresh_hz, benchmark_score,
                gaming_score, productivity_score, performance_tier, created_at
         FROM products ${whereClause}
         ORDER BY sort_order ASC, id ASC`,
        params
      );

      res.json({ products: result.rows.map(mapProductRow) });
    } catch (error) {
      console.error('List products failed:', error);
      res.status(500).json({ error: 'Failed to load products' });
    }
  });

  router.get('/products/:id', async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid product ID' });
        return;
      }
      const pool = getPool();
      const result = await pool.query('SELECT * FROM products WHERE id = $1', [id]);
      if (result.rows.length === 0) {
        res.status(404).json({ error: 'Product not found' });
        return;
      }
      res.json({ product: mapProductRow(result.rows[0]) });
    } catch (error) {
      console.error('Get product failed:', error);
      res.status(500).json({ error: 'Failed to fetch product' });
    }
  });

  router.get('/products/:id/reviews', async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid product ID' });
        return;
      }
      const pool = getPool();
      const result = await pool.query(
        `SELECT id, product_id, user_id, reviewer_name, rating, comment, created_at
         FROM product_reviews
         WHERE product_id = $1
         ORDER BY created_at DESC, id DESC`,
        [id]
      );
      const reviews = result.rows;
      const reviewCount = reviews.length;
      const averageRating =
        reviewCount > 0
          ? Number(
              (reviews.reduce((sum: number, r: any) => sum + Number(r.rating || 0), 0) / reviewCount).toFixed(1)
            )
          : 0;
      res.json({ reviews, averageRating, reviewCount });
    } catch (error) {
      console.error('Get product reviews failed:', error);
      res.status(500).json({ error: 'Failed to load reviews' });
    }
  });

  router.post('/products/:id/reviews', async (req: AuthenticatedRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid product ID' });
        return;
      }
      const pool = getPool();
      const prodCheck = await pool.query('SELECT id FROM products WHERE id = $1', [id]);
      if (prodCheck.rows.length === 0) {
        res.status(404).json({ error: 'Product not found' });
        return;
      }

      const rating = Math.round(Number(req.body?.rating));
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        res.status(400).json({ error: 'Rating must be between 1 and 5.' });
        return;
      }

      const reviewerName = sanitizeText(req.body?.reviewerName, 80) || req.authUser?.name || '';
      const comment = sanitizeText(req.body?.comment, 1000);

      if (reviewerName.length < 2) {
        res.status(400).json({ error: 'Please enter your name (at least 2 characters).' });
        return;
      }
      if (comment.length < 2) {
        res.status(400).json({ error: 'Please write a short review comment.' });
        return;
      }

      const inserted = await pool.query(
        `INSERT INTO product_reviews (product_id, user_id, reviewer_name, rating, comment)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, product_id, user_id, reviewer_name, rating, comment, created_at`,
        [id, req.authUser?.userId ?? null, reviewerName, rating, comment]
      );

      res.status(201).json({ review: inserted.rows[0] });
    } catch (error) {
      console.error('Create product review failed:', error);
      res.status(500).json({ error: 'Failed to submit review' });
    }
  });

  const createProductHandler: express.RequestHandler = async (req, res) => {
    try {
      const name_en = sanitizeText(req.body?.name_en, 240);
      const name_ar = sanitizeText(req.body?.name_ar, 240) || name_en;
      const specs_en = sanitizeRichHtml(req.body?.specs_en, 25000);
      const specs_ar = sanitizeRichHtml(req.body?.specs_ar, 25000) || specs_en;
      const category = sanitizeText(req.body?.category, 40);
      const brand = sanitizeText(req.body?.brand, 60);
      const condition = req.body?.condition === 'Used' ? 'Used' : 'New';
      const model_tag = sanitizeText(req.body?.model_tag, 40);
      const price_egp = Math.round(Number(req.body?.price_egp));
      const in_stock = req.body?.in_stock !== false;
      const customizable = Boolean(req.body?.customizable);
      const featured = Boolean(req.body?.featured);
      const hasExplicitImageUrl = req.body?.image_url !== undefined;
      const rawImageUrl = sanitizeText(req.body?.image_url, 2000);
      const image_url = hasExplicitImageUrl
        ? rawImageUrl === ''
          ? ''
          : isValidImageUrl(rawImageUrl)
            ? rawImageUrl
            : '/src/assets/images/gaming_laptop_studio_1796425693713.jpg'
        : '/src/assets/images/gaming_laptop_studio_1796425693713.jpg';
      const sku =
        sanitizeText(req.body?.sku, 40) ||
        `BS-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

      const pool = getPool();
      const catAllowed = await isCategoryAllowed(pool, category);
      if (!name_en || !catAllowed || !brand || !Number.isFinite(price_egp) || price_egp <= 0) {
        res.status(400).json({
          error: 'Valid product name, category, brand, and positive price in EGP are required.',
        });
        return;
      }

      const estimated = estimateHardwareBenchmark({
        category,
        cpu: sanitizeText(req.body?.cpu, 120),
        gpu: sanitizeText(req.body?.gpu, 120),
        ram_gb: req.body?.ram_gb !== undefined ? Math.max(0, Math.round(Number(req.body.ram_gb) || 0)) : undefined,
        storage_gb:
          req.body?.storage_gb !== undefined ? Math.max(0, Math.round(Number(req.body.storage_gb) || 0)) : undefined,
        refresh_hz:
          req.body?.refresh_hz !== undefined ? Math.max(0, Math.round(Number(req.body.refresh_hz) || 0)) : undefined,
        name_en,
        specs_en: stripHtmlTags(specs_en) || name_en,
      });

      const manualBench = clampBenchScore(req.body?.benchmark_score);
      const manualGaming = clampBenchScore(req.body?.gaming_score);
      const manualProd = clampBenchScore(req.body?.productivity_score);
      const requestedTier = sanitizeText(req.body?.performance_tier, 30) as PerformanceTier;

      const benchmark_score = manualBench ?? estimated.benchmark_score;
      const gaming_score = manualGaming ?? estimated.gaming_score;
      const productivity_score = manualProd ?? estimated.productivity_score;
      const performance_tier = VALID_TIERS.has(requestedTier)
        ? requestedTier
        : getTierFromScore(benchmark_score);

      const spec_rows = sanitizeSpecRows(req.body?.spec_rows);
      const rawPlacement = sanitizeText(req.body?.placement, 20).toLowerCase();
      const placement: PlacementMode =
        rawPlacement === 'start' || rawPlacement === 'after' ? rawPlacement : 'end';
      const parsedAfterId = Number(req.body?.afterProductId);
      const afterProductId = Number.isInteger(parsedAfterId) && parsedAfterId > 0 ? parsedAfterId : null;

      const maxSortRes = await pool.query<{ max_sort: number }>(
        'SELECT COALESCE(MAX(sort_order), 0) AS max_sort FROM products'
      );
      const initialSortOrder = Number(maxSortRes.rows[0]?.max_sort || 0) + 10;

      const inserted = await pool.query(
        `INSERT INTO products (
          sku, name_en, name_ar, specs_en, specs_ar, spec_rows, category, brand,
          condition, model_tag, price_egp, in_stock, customizable, image_url, featured, sort_order,
          cpu, gpu, ram_gb, storage_gb, refresh_hz, benchmark_score,
          gaming_score, productivity_score, performance_tier
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25)
        RETURNING *`,
        [
          sku,
          name_en,
          name_ar,
          specs_en || name_en,
          specs_ar || name_ar,
          JSON.stringify(spec_rows),
          category.toLowerCase(),
          brand,
          condition,
          model_tag || brand.toUpperCase(),
          price_egp,
          in_stock,
          customizable,
          image_url,
          featured,
          initialSortOrder,
          estimated.cpu,
          estimated.gpu,
          estimated.ram_gb,
          estimated.storage_gb,
          estimated.refresh_hz,
          benchmark_score,
          gaming_score,
          productivity_score,
          performance_tier,
        ]
      );

      const newProdId = Number(inserted.rows[0].id);
      await applyCategoryProductPlacement(pool, newProdId, category, placement, afterProductId);
      const refreshed = await pool.query('SELECT * FROM products WHERE id = $1', [newProdId]);

      res.status(201).json({ product: mapProductRow(refreshed.rows[0] || inserted.rows[0]) });
    } catch (error: any) {
      console.error('Create product failed:', error);
      if (String(error?.message || '').toLowerCase().includes('unique')) {
        res.status(409).json({ error: 'A product with this SKU already exists.' });
        return;
      }
      res.status(500).json({ error: 'Failed to create product' });
    }
  };

  const updateProductHandler: express.RequestHandler = async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid product ID' });
        return;
      }

      const pool = getPool();
      const existing = await pool.query('SELECT * FROM products WHERE id = $1', [id]);
      if (existing.rows.length === 0) {
        res.status(404).json({ error: 'Product not found' });
        return;
      }

      const current = existing.rows[0];
      const in_stock = typeof req.body?.in_stock === 'boolean' ? req.body.in_stock : current.in_stock;
      const customizable =
        typeof req.body?.customizable === 'boolean' ? req.body.customizable : current.customizable;
      const price_egp =
        req.body?.price_egp !== undefined && Number(req.body.price_egp) > 0
          ? Math.round(Number(req.body.price_egp))
          : current.price_egp;
      const name_en = req.body?.name_en ? sanitizeText(req.body.name_en, 240) : current.name_en;
      const name_ar = req.body?.name_ar ? sanitizeText(req.body.name_ar, 240) : current.name_ar;
      const specs_en =
        req.body?.specs_en !== undefined
          ? sanitizeRichHtml(req.body.specs_en, 25000) || name_en
          : current.specs_en;
      const specs_ar =
        req.body?.specs_ar !== undefined
          ? sanitizeRichHtml(req.body.specs_ar, 25000) || specs_en || name_ar
          : current.specs_ar;
      const brand = req.body?.brand ? sanitizeText(req.body.brand, 60) : current.brand;
      const model_tag =
        req.body?.model_tag !== undefined ? sanitizeText(req.body.model_tag, 40) : current.model_tag;
      const requestedCategory = sanitizeText(req.body?.category, 40).toLowerCase();
      const category =
        requestedCategory && (await isCategoryAllowed(pool, requestedCategory))
          ? requestedCategory
          : current.category;
      const condition =
        req.body?.condition === 'Used' || req.body?.condition === 'New'
          ? req.body.condition
          : current.condition;
      const hasExplicitImageUrl = req.body?.image_url !== undefined;
      const rawImageUrl = hasExplicitImageUrl
        ? sanitizeText(req.body?.image_url, 2000)
        : current.image_url;
      const image_url = hasExplicitImageUrl
        ? rawImageUrl === ''
          ? ''
          : isValidImageUrl(rawImageUrl)
            ? rawImageUrl
            : current.image_url
        : current.image_url;

      const cpu = req.body?.cpu !== undefined ? sanitizeText(req.body.cpu, 120) : current.cpu;
      const gpu = req.body?.gpu !== undefined ? sanitizeText(req.body.gpu, 120) : current.gpu;
      const ram_gb =
        req.body?.ram_gb !== undefined
          ? Math.max(0, Math.round(Number(req.body.ram_gb) || 0))
          : Number(current.ram_gb || 0);
      const storage_gb =
        req.body?.storage_gb !== undefined
          ? Math.max(0, Math.round(Number(req.body.storage_gb) || 0))
          : Number(current.storage_gb || 0);
      const refresh_hz =
        req.body?.refresh_hz !== undefined
          ? Math.max(0, Math.round(Number(req.body.refresh_hz) || 0))
          : Number(current.refresh_hz || 0);

      const estimated = estimateHardwareBenchmark({
        category,
        cpu,
        gpu,
        ram_gb,
        storage_gb,
        refresh_hz,
        name_en,
        specs_en: stripHtmlTags(specs_en) || name_en,
      });

      const specsChanged =
        req.body?.cpu !== undefined ||
        req.body?.gpu !== undefined ||
        req.body?.ram_gb !== undefined ||
        req.body?.storage_gb !== undefined ||
        req.body?.refresh_hz !== undefined;

      const manualBench = clampBenchScore(req.body?.benchmark_score);
      const manualGaming = clampBenchScore(req.body?.gaming_score);
      const manualProd = clampBenchScore(req.body?.productivity_score);

      const benchmark_score =
        manualBench ?? (specsChanged || !current.benchmark_score ? estimated.benchmark_score : current.benchmark_score);
      const gaming_score =
        manualGaming ?? (specsChanged || !current.gaming_score ? estimated.gaming_score : current.gaming_score);
      const productivity_score =
        manualProd ??
        (specsChanged || !current.productivity_score ? estimated.productivity_score : current.productivity_score);

      const requestedTier = sanitizeText(req.body?.performance_tier, 30) as PerformanceTier;
      const performance_tier = VALID_TIERS.has(requestedTier)
        ? requestedTier
        : manualBench !== null || specsChanged || !current.performance_tier
          ? getTierFromScore(benchmark_score)
          : current.performance_tier;

      const nextSpecRowsJson =
        req.body?.spec_rows !== undefined
          ? JSON.stringify(sanitizeSpecRows(req.body.spec_rows))
          : current.spec_rows || '[]';

      await pool.query(
        `UPDATE products
         SET in_stock = $1, price_egp = $2, name_en = $3, name_ar = $4,
             specs_en = $5, specs_ar = $6, spec_rows = $7, category = $8, condition = $9,
             brand = $10, model_tag = $11, customizable = $12, image_url = $13,
             cpu = $14, gpu = $15, ram_gb = $16, storage_gb = $17, refresh_hz = $18,
             benchmark_score = $19, gaming_score = $20, productivity_score = $21, performance_tier = $22
         WHERE id = $23`,
        [
          in_stock,
          price_egp,
          name_en,
          name_ar,
          specs_en,
          specs_ar,
          nextSpecRowsJson,
          category,
          condition,
          brand,
          model_tag,
          customizable,
          image_url,
          cpu,
          gpu,
          ram_gb,
          storage_gb,
          refresh_hz,
          benchmark_score,
          gaming_score,
          productivity_score,
          performance_tier,
          id,
        ]
      );

      const rawPlacement = sanitizeText(req.body?.placement, 20).toLowerCase();
      const parsedAfterId = Number(req.body?.afterProductId);
      const afterProductId = Number.isInteger(parsedAfterId) && parsedAfterId > 0 ? parsedAfterId : null;
      const categoryChanged = String(current.category || '').toLowerCase() !== String(category || '').toLowerCase();

      if (rawPlacement === 'start' || rawPlacement === 'end' || rawPlacement === 'after') {
        await applyCategoryProductPlacement(pool, id, category, rawPlacement as PlacementMode, afterProductId);
      } else if (categoryChanged && rawPlacement !== 'keep') {
        await applyCategoryProductPlacement(pool, id, category, 'end', null);
      }

      const refreshed = await pool.query('SELECT * FROM products WHERE id = $1', [id]);
      res.json({ product: mapProductRow(refreshed.rows[0]) });
    } catch (error) {
      console.error('Update product failed:', error);
      res.status(500).json({ error: 'Failed to update product' });
    }
  };

  const reorderProductsHandler: express.RequestHandler = async (req, res) => {
    try {
      const pool = getPool();
      const allRes = await pool.query<{ id: number; category: string; sort_order: number }>(
        'SELECT id, category, sort_order FROM products ORDER BY sort_order ASC, id ASC'
      );
      const allRows = allRes.rows.map((r) => ({
        id: Number(r.id),
        category: String(r.category || '').trim().toLowerCase(),
        sort_order: Number(r.sort_order || 0),
      }));

      const categoryFilter = sanitizeText(req.body?.category, 40).toLowerCase();
      const hasCategoryFilter = Boolean(categoryFilter && categoryFilter !== 'all');

      let nextGlobalIds: number[] | null = null;

      if (Array.isArray(req.body?.orderedIds) && req.body.orderedIds.length > 0) {
        const requestedIds = Array.from(
          new Set(
            req.body.orderedIds
              .map((v: unknown) => Number(v))
              .filter((v: number) => Number.isInteger(v) && v > 0)
          )
        ) as number[];

        if (hasCategoryFilter) {
          const catRows = allRows.filter((r) => r.category === categoryFilter);
          const validSet = new Set(catRows.map((r) => r.id));
          const orderedCatIds = requestedIds.filter((id) => validSet.has(id));
          for (const r of catRows) {
            if (!orderedCatIds.includes(r.id)) orderedCatIds.push(r.id);
          }
          let cursor = 0;
          nextGlobalIds = allRows.map((r) =>
            r.category === categoryFilter ? orderedCatIds[cursor++] : r.id
          );
        } else {
          const validSet = new Set(allRows.map((r) => r.id));
          const orderedAll = requestedIds.filter((id) => validSet.has(id));
          for (const r of allRows) {
            if (!orderedAll.includes(r.id)) orderedAll.push(r.id);
          }
          nextGlobalIds = orderedAll;
        }
      } else {
        const productId = Number(req.body?.productId);
        const direction = sanitizeText(req.body?.direction, 10).toLowerCase();
        if (!Number.isInteger(productId) || productId <= 0 || (direction !== 'up' && direction !== 'down')) {
          res.status(400).json({ error: 'orderedIds or valid productId and direction (up/down) are required.' });
          return;
        }

        const scopedRows = hasCategoryFilter
          ? allRows.filter((r) => r.category === categoryFilter)
          : allRows;
        const idx = scopedRows.findIndex((r) => r.id === productId);
        if (idx < 0) {
          res.status(404).json({ error: 'Product not found in selected scope.' });
          return;
        }

        const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
        if (swapIdx >= 0 && swapIdx < scopedRows.length) {
          const swappedIds = scopedRows.map((r) => r.id);
          const tmp = swappedIds[idx];
          swappedIds[idx] = swappedIds[swapIdx];
          swappedIds[swapIdx] = tmp;

          if (hasCategoryFilter) {
            let cursor = 0;
            nextGlobalIds = allRows.map((r) =>
              r.category === categoryFilter ? swappedIds[cursor++] : r.id
            );
          } else {
            nextGlobalIds = swappedIds;
          }
        } else {
          nextGlobalIds = allRows.map((r) => r.id);
        }
      }

      if (nextGlobalIds) {
        const sortMap = new Map(allRows.map((r) => [r.id, r.sort_order]));
        await persistGlobalProductOrder(
          pool,
          nextGlobalIds.map((id) => ({ id, sort_order: sortMap.get(id) ?? 0 }))
        );
      }

      const refreshedRes = await pool.query(
        'SELECT * FROM products ORDER BY sort_order ASC, id ASC'
      );
      res.json({ ok: true, products: refreshedRes.rows.map(mapProductRow) });
    } catch (error) {
      console.error('Reorder products failed:', error);
      res.status(500).json({ error: 'Failed to reorder products' });
    }
  };

  const deleteProductHandler: express.RequestHandler = async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid product ID' });
        return;
      }
      const pool = getPool();
      const deleted = await pool.query('DELETE FROM products WHERE id = $1 RETURNING id', [id]);
      if (deleted.rows.length === 0) {
        res.status(404).json({ error: 'Product not found' });
        return;
      }
      res.json({ ok: true, deletedId: id });
    } catch (error) {
      console.error('Delete product failed:', error);
      res.status(500).json({ error: 'Failed to delete product' });
    }
  };

  router.post('/admin/products/reorder', requirePermission('manage_products'), reorderProductsHandler);
  router.post('/admin/products', requirePermission('manage_products'), createProductHandler);
  router.patch('/admin/products/:id', requirePermission('manage_products'), updateProductHandler);
  router.put('/admin/products/:id', requirePermission('manage_products'), updateProductHandler);
  router.delete('/admin/products/:id', requirePermission('manage_products'), deleteProductHandler);

  // Direct REST parity endpoints on /api/products
  router.post('/products', requirePermission('manage_products'), createProductHandler);
  router.patch('/products/:id', requirePermission('manage_products'), updateProductHandler);
  router.put('/products/:id', requirePermission('manage_products'), updateProductHandler);
  router.delete('/products/:id', requirePermission('manage_products'), deleteProductHandler);

  // ==================== ORDERS ====================

  router.post('/orders', async (req: AuthenticatedRequest, res) => {
    try {
      const itemsInput = Array.isArray(req.body?.items) ? req.body.items : [];
      if (itemsInput.length === 0) {
        res.status(400).json({ error: 'Cart is empty.' });
        return;
      }

      const customerName = sanitizeText(req.body?.customerName, 120);
      const customerPhone = sanitizeText(req.body?.customerPhone, 30);
      const customerEmail = sanitizeText(req.body?.customerEmail, 160).toLowerCase();
      const city = sanitizeText(req.body?.city, 60) || 'Cairo';
      const address = sanitizeText(req.body?.address, 300);
      const notes = sanitizeText(req.body?.notes, 400);
      const paymentMethod = sanitizeText(req.body?.paymentMethod, 40).toLowerCase() as PaymentMethod;
      const paymentSenderName = sanitizeText(req.body?.paymentSenderName, 120);
      const paymentSenderPhone = sanitizeText(req.body?.paymentSenderPhone, 30);
      const paymentScreenshotUrl = sanitizeText(req.body?.paymentScreenshotUrl, 500);
      const senderPhone = sanitizeText(req.body?.senderPhone || req.body?.paymentSenderPhone, 30);
      const rawCardLast4 = sanitizeText(req.body?.cardLast4, 10);
      const cardLast4 = rawCardLast4.replace(/\D/g, '').slice(-4);
      const txReferenceInput = sanitizeText(req.body?.txReference, 80);
      const couponCode = sanitizeText(req.body?.couponCode, 32);

      // Reject mobile_wallet outright and never accept full PAN/CVV fields
      if (paymentMethod === 'mobile_wallet') {
        res.status(400).json({
          error: 'Mobile Wallets have been replaced with InstaPay, Visa & Mastercard, and Cash on Delivery.',
          errorAr: 'تم استبدال المحافظ الإلكترونية بـ إنستاباي، فيزا وماستركارد، والدفع عند الاستلام.',
        });
        return;
      }
      if (req.body?.cardNumber || req.body?.cvv || req.body?.cardCvv) {
        res.status(400).json({
          error: 'Full card numbers and CVV codes must never be sent or stored. Provide only cardholder name and optional last 4 digits.',
        });
        return;
      }

      const pool = getPool();
      const methodRes = await pool.query<PaymentMethodRecord>(
        'SELECT * FROM payment_methods WHERE LOWER(code) = $1 LIMIT 1',
        [paymentMethod]
      );
      const methodConfig = methodRes.rows[0] || null;
      if (methodConfig && !methodConfig.is_active) {
        res.status(400).json({
          error: 'This payment method is currently disabled. Please choose an active payment method.',
          errorAr: 'طريقة الدفع المختارة غير متاحة حالياً. يرجى اختيار طريقة دفع أخرى.',
        });
        return;
      }

      const validation = validateCheckoutInput({
        customerName,
        customerPhone,
        customerEmail,
        city,
        address,
        notes,
        paymentMethod,
        senderPhone,
        txReference: txReferenceInput,
        couponCode,
        paymentSenderName,
        paymentSenderPhone,
        paymentScreenshotUrl,
        cardLast4: rawCardLast4,
        methodConfig,
      });

      if (!validation.valid) {
        res.status(400).json({ error: validation.errorEn, errorAr: validation.errorAr });
        return;
      }

      const resolvedItems: Array<{
        productId: number;
        nameEn: string;
        nameAr: string;
        unitPriceEgp: number;
        quantity: number;
        customization: string;
      }> = [];

      for (const rawItem of itemsInput) {
        const productId = Number(rawItem?.productId);
        const quantity = Math.max(1, Math.min(20, Math.floor(Number(rawItem?.quantity) || 1)));
        const customization = sanitizeText(rawItem?.customization, 120);
        const extraPrice = Math.max(0, Math.min(50000, Math.round(Number(rawItem?.extraPriceEgp) || 0)));

        if (!Number.isInteger(productId) || productId <= 0) {
          res.status(400).json({ error: 'Invalid product in cart.' });
          return;
        }

        const prodResult = await pool.query<{
          id: number;
          name_en: string;
          name_ar: string;
          price_egp: number;
          in_stock: boolean;
          customizable: boolean;
        }>(
          'SELECT id, name_en, name_ar, price_egp, in_stock, customizable FROM products WHERE id = $1',
          [productId]
        );

        if (prodResult.rows.length === 0) {
          res.status(404).json({ error: `Product #${productId} no longer exists.` });
          return;
        }

        const prod = prodResult.rows[0];
        if (!prod.in_stock) {
          res.status(409).json({
            error: `"${prod.name_en}" is currently out of stock.`,
            errorAr: `المنتج "${prod.name_ar}" غير متوفر حالياً.`,
          });
          return;
        }

        const safeExtra = prod.customizable && customization ? extraPrice : 0;
        resolvedItems.push({
          productId: prod.id,
          nameEn: prod.name_en,
          nameAr: prod.name_ar,
          unitPriceEgp: prod.price_egp + safeExtra,
          quantity,
          customization,
        });
      }

      const totals = calculateOrderTotals(resolvedItems, city, couponCode);
      const orderCode = `PZ-${Date.now().toString().slice(-6)}-${crypto.randomInt(100, 999)}`;
      const storedTxReference =
        paymentMethod === 'visa_mastercard'
          ? [cardLast4 ? `CARD ****${cardLast4}` : 'VISA/MASTERCARD', txReferenceInput]
              .filter(Boolean)
              .join(' · ')
          : txReferenceInput;

      const orderInsert = await pool.query(
        `INSERT INTO orders (
          order_code, user_id, customer_name, customer_phone, customer_email,
          city, address, notes, payment_method, wallet_provider, sender_phone,
          tx_reference, subtotal_egp, shipping_egp, total_egp, status,
          payment_sender_name, payment_sender_phone, payment_screenshot_url
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, 'pending', $16, $17, $18)
        RETURNING *`,
        [
          orderCode,
          req.authUser?.userId ?? null,
          customerName,
          customerPhone,
          customerEmail,
          city,
          address,
          notes,
          paymentMethod,
          paymentMethod === 'visa_mastercard' ? (cardLast4 ? `****${cardLast4}` : 'VISA/MC') : '',
          paymentSenderPhone || senderPhone,
          storedTxReference,
          totals.subtotalEgp,
          totals.shippingEgp,
          totals.totalEgp,
          paymentSenderName,
          paymentSenderPhone || senderPhone,
          paymentScreenshotUrl,
        ]
      );

      const order = orderInsert.rows[0];
      const insertedItems = [];

      for (const item of resolvedItems) {
        const itemRes = await pool.query(
          `INSERT INTO order_items (
            order_id, product_id, product_name_en, product_name_ar,
            unit_price_egp, quantity, customization
          ) VALUES ($1, $2, $3, $4, $5, $6, $7)
          RETURNING *`,
          [
            order.id,
            item.productId,
            item.nameEn,
            item.nameAr,
            item.unitPriceEgp,
            item.quantity,
            item.customization,
          ]
        );
        insertedItems.push(itemRes.rows[0]);
      }

      void createAndDispatchNotification({
        targetRole: 'admin_staff',
        eventType: 'new_order',
        titleAr: `طلب جديد ${orderCode}`,
        titleEn: `New Order ${orderCode}`,
        bodyAr: `${customerName} · ${totals.totalEgp.toLocaleString('en-US')} ج.م`,
        bodyEn: `${customerName} · ${totals.totalEgp.toLocaleString('en-US')} EGP`,
        linkUrl: '/admin',
      });
      if (req.authUser?.userId) {
        void createAndDispatchNotification({
          targetRole: 'customer',
          targetUserId: req.authUser.userId,
          eventType: 'order_status',
          titleAr: `تم استلام طلبك ${orderCode}`,
          titleEn: `Order ${orderCode} Received`,
          bodyAr: `تم تأكيد تسجيل طلبك بنجاح بقيمة ${totals.totalEgp.toLocaleString('en-US')} ج.م`,
          bodyEn: `Your order of ${totals.totalEgp.toLocaleString('en-US')} EGP has been placed.`,
          linkUrl: '/account',
        });
      }

      res.status(201).json({
        order: {
          ...order,
          items: insertedItems,
        },
      });
    } catch (error) {
      console.error('Create order failed:', error);
      res.status(500).json({ error: 'Failed to place order' });
    }
  });

  router.get('/orders/my', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const pool = getPool();
      const ordersRes = await pool.query(
        'SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC',
        [req.authUser!.userId]
      );
      const orders = [];
      for (const o of ordersRes.rows) {
        const itemsRes = await pool.query('SELECT * FROM order_items WHERE order_id = $1', [o.id]);
        orders.push({ ...o, items: itemsRes.rows });
      }
      res.json({ orders });
    } catch (error) {
      console.error('Load my orders failed:', error);
      res.status(500).json({ error: 'Failed to fetch orders' });
    }
  });

  router.get('/orders/lookup', async (req, res) => {
    try {
      const orderCode = sanitizeText(req.query.orderCode, 40).toUpperCase();
      const phone = sanitizeText(req.query.phone, 30).replace(/[\s-]/g, '');
      if (!orderCode || !phone) {
        res.status(400).json({ error: 'Order code and phone number are required.' });
        return;
      }

      const pool = getPool();
      const ordersRes = await pool.query(
        'SELECT * FROM orders WHERE UPPER(order_code) = $1',
        [orderCode]
      );
      const matched = ordersRes.rows.find(
        (row: any) => String(row.customer_phone || '').replace(/[\s-]/g, '') === phone
      );
      if (!matched) {
        res.status(404).json({ error: 'Order not found for this phone number.' });
        return;
      }
      const itemsRes = await pool.query('SELECT * FROM order_items WHERE order_id = $1', [matched.id]);
      res.json({ order: { ...matched, items: itemsRes.rows } });
    } catch (error) {
      console.error('Lookup order failed:', error);
      res.status(500).json({ error: 'Failed to look up order' });
    }
  });

  router.get('/admin/orders', requirePermission('manage_orders'), async (_req, res) => {
    try {
      const pool = getPool();
      const ordersRes = await pool.query('SELECT * FROM orders ORDER BY created_at DESC');
      const orders = [];
      for (const o of ordersRes.rows) {
        const itemsRes = await pool.query('SELECT * FROM order_items WHERE order_id = $1', [o.id]);
        orders.push({ ...o, items: itemsRes.rows });
      }
      res.json({ orders });
    } catch (error) {
      console.error('Admin orders failed:', error);
      res.status(500).json({ error: 'Failed to load orders' });
    }
  });

  router.patch('/admin/orders/:id/status', requirePermission('manage_orders'), async (req, res) => {
    try {
      const id = Number(req.params.id);
      const status = sanitizeText(req.body?.status, 30) as OrderStatus;
      if (!Number.isInteger(id) || id <= 0 || !VALID_ORDER_STATUSES.has(status)) {
        res.status(400).json({ error: 'Valid order ID and status required.' });
        return;
      }

      const pool = getPool();
      const updated = await pool.query(
        'UPDATE orders SET status = $1 WHERE id = $2 RETURNING *',
        [status, id]
      );
      if (updated.rows.length === 0) {
        res.status(404).json({ error: 'Order not found' });
        return;
      }
      const updatedOrder = updated.rows[0];
      const statusArMap: Record<string, string> = {
        pending: 'طلب جديد / قيد المراجعة',
        confirmed: 'قيد التجهيز',
        shipped: 'قيد الشحن وفي الطريق إليك',
        delivered: 'تم التسليم بنجاح',
        cancelled: 'تم إلغاء الطلب',
      };
      void createAndDispatchNotification({
        targetRole: 'customer',
        targetUserId: updatedOrder.user_id ?? null,
        eventType: 'order_status',
        titleAr: `تحديث حالة الطلب ${updatedOrder.order_code}`,
        titleEn: `Order ${updatedOrder.order_code} Update`,
        bodyAr: `أصبحت حالة طلبك الآن: ${statusArMap[status] || status}`,
        bodyEn: `Your order status is now: ${status}`,
        linkUrl: '/account',
      });

      res.json({ order: updatedOrder });
    } catch (error) {
      console.error('Update order status failed:', error);
      res.status(500).json({ error: 'Failed to update order status' });
    }
  });

  // ==================== PERSISTENT HTTP LIVE CHAT ====================

  router.post('/chat/claim', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const roomCode = sanitizeText(req.body?.roomCode, 64);
      if (!roomCode) {
        res.status(400).json({ error: 'Room code is required.' });
        return;
      }
      const pool = getPool();
      const userRes = await pool.query<{ name: string; phone: string }>(
        'SELECT name, phone FROM users WHERE id = $1',
        [req.authUser!.userId]
      );
      const userRow = userRes.rows[0];
      await pool.query(
        `UPDATE chat_rooms
         SET user_id = $1,
             customer_name = COALESCE(NULLIF($2, ''), customer_name),
             customer_phone = COALESCE(NULLIF($3, ''), customer_phone)
         WHERE room_code = $4 AND user_id IS NULL`,
        [req.authUser!.userId, userRow?.name || req.authUser!.name, userRow?.phone || '', roomCode]
      );

      const roomRes = await pool.query(
        'SELECT * FROM chat_rooms WHERE user_id = $1 ORDER BY last_message_at DESC LIMIT 1',
        [req.authUser!.userId]
      );
      const room = roomRes.rows[0] || null;
      if (!room) {
        res.json({ room: null, messages: [] });
        return;
      }
      const msgs = await pool.query(
        'SELECT * FROM chat_messages WHERE room_id = $1 ORDER BY created_at ASC, id ASC',
        [room.id]
      );
      res.json({ room, messages: msgs.rows });
    } catch (error) {
      console.error('Claim chat room failed:', error);
      res.status(500).json({ error: 'Failed to link chat room' });
    }
  });

  router.post('/chat/send', async (req: AuthenticatedRequest, res) => {
    try {
      const messageText = sanitizeText(req.body?.messageText, 1000);
      if (!messageText) {
        res.status(400).json({ error: 'Message cannot be empty.' });
        return;
      }

      const pool = getPool();
      const requestedSenderType = req.body?.senderType === 'staff' ? 'staff' : 'customer';
      if (requestedSenderType === 'staff') {
        if (!req.authUser) {
          res.status(401).json({ error: 'Authentication required for staff replies.' });
          return;
        }
        const actorRes = await pool.query<{
          role: UserRole;
          is_active: boolean;
          name: string;
          permissions: string;
        }>(
          'SELECT role, is_active, name, permissions FROM users WHERE id = $1',
          [req.authUser.userId]
        );
        const actor = actorRes.rows[0];
        if (!actor || actor.is_active === false || !hasPermission(actor, 'manage_chat')) {
          res.status(403).json({ error: 'Active store admin or staff chat privileges required.' });
          return;
        }
        req.authUser.name = actor.name;
      }

      let roomCode = sanitizeText(req.body?.roomCode, 64);
      let customerName =
        sanitizeText(req.body?.customerName, 100) || req.authUser?.name || 'Guest Customer';
      let customerPhone = sanitizeText(req.body?.customerPhone, 30);

      if (req.authUser && requestedSenderType === 'customer') {
        const userRes = await pool.query<{ name: string; phone: string }>(
          'SELECT name, phone FROM users WHERE id = $1',
          [req.authUser.userId]
        );
        if (userRes.rows[0]) {
          customerName = userRes.rows[0].name || customerName;
          customerPhone = customerPhone || userRes.rows[0].phone || '';
        }
      }

      let room: any = null;

      if (roomCode) {
        const roomRes = await pool.query('SELECT * FROM chat_rooms WHERE room_code = $1', [roomCode]);
        room = roomRes.rows[0] || null;
      }

      if (!room && req.authUser && requestedSenderType === 'customer') {
        const userRoomRes = await pool.query(
          'SELECT * FROM chat_rooms WHERE user_id = $1 ORDER BY last_message_at DESC LIMIT 1',
          [req.authUser.userId]
        );
        room = userRoomRes.rows[0] || null;
        if (room) roomCode = room.room_code;
      }

      if (!room) {
        if (requestedSenderType === 'staff') {
          res.status(404).json({ error: 'Chat room not found.' });
          return;
        }
        roomCode = roomCode || `ROOM-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
        const createdRoom = await pool.query(
          `INSERT INTO chat_rooms (room_code, user_id, customer_name, customer_phone, status, customer_is_online, customer_last_seen_at)
           VALUES ($1, $2, $3, $4, 'open', true, CURRENT_TIMESTAMP)
           RETURNING *`,
          [roomCode, req.authUser?.userId ?? null, customerName, customerPhone]
        );
        room = createdRoom.rows[0];
      } else if (req.authUser && requestedSenderType === 'customer') {
        await pool.query(
          `UPDATE chat_rooms
           SET user_id = COALESCE(user_id, $1),
               customer_name = $2,
               customer_phone = COALESCE(NULLIF($3, ''), customer_phone)
           WHERE id = $4`,
          [req.authUser.userId, customerName, customerPhone, room.id]
        );
      }

      const senderName =
        requestedSenderType === 'staff'
          ? sanitizeText(req.body?.senderName, 80) || req.authUser?.name || 'PC Zone Store Support'
          : customerName;

      const msgInsert = await pool.query(
        `INSERT INTO chat_messages (room_id, sender_type, sender_name, message_text)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [room.id, requestedSenderType, senderName, messageText]
      );

      if (requestedSenderType === 'customer') {
        await pool.query(
          `UPDATE chat_rooms
           SET last_message_at = CURRENT_TIMESTAMP,
               status = 'open',
               customer_is_online = true,
               customer_last_seen_at = CURRENT_TIMESTAMP
           WHERE id = $1`,
          [room.id]
        );
      } else {
        await pool.query(
          'UPDATE chat_rooms SET last_message_at = CURRENT_TIMESTAMP, status = $1 WHERE id = $2',
          [room.status, room.id]
        );
      }

      if (requestedSenderType === 'customer') {
        void createAndDispatchNotification({
          targetRole: 'admin_staff',
          eventType: 'new_chat',
          titleAr: `رسالة جديدة من ${customerName}`,
          titleEn: `New message from ${customerName}`,
          bodyAr: messageText.slice(0, 120),
          bodyEn: messageText.slice(0, 120),
          linkUrl: '/admin',
        });
      } else {
        void createAndDispatchNotification({
          targetRole: 'customer',
          targetUserId: room.user_id ?? null,
          targetRoomCode: room.room_code,
          eventType: 'chat_reply',
          titleAr: `رد جديد من خدمة عملاء المتجر`,
          titleEn: `New Reply from Store Support`,
          bodyAr: messageText.slice(0, 120),
          bodyEn: messageText.slice(0, 120),
          linkUrl: '/',
        });
      }

      res.status(201).json({
        roomCode: room.room_code,
        room,
        message: msgInsert.rows[0],
      });
    } catch (error) {
      console.error('Chat send failed:', error);
      res.status(500).json({ error: 'Failed to send message' });
    }
  });

  router.get('/chat/messages', async (req: AuthenticatedRequest, res) => {
    try {
      const roomCode = sanitizeText(req.query.roomCode, 64);
      const pool = getPool();

      let room: any = null;
      if (roomCode) {
        const roomRes = await pool.query('SELECT * FROM chat_rooms WHERE room_code = $1', [roomCode]);
        room = roomRes.rows[0] || null;
      } else if (req.authUser) {
        const roomRes = await pool.query(
          'SELECT * FROM chat_rooms WHERE user_id = $1 ORDER BY last_message_at DESC LIMIT 1',
          [req.authUser.userId]
        );
        room = roomRes.rows[0] || null;
      }

      if (!room) {
        res.json({ room: null, messages: [] });
        return;
      }

      const msgs = await pool.query(
        'SELECT * FROM chat_messages WHERE room_id = $1 ORDER BY created_at ASC, id ASC',
        [room.id]
      );
      res.json({ room, messages: msgs.rows });
    } catch (error) {
      console.error('Get chat messages failed:', error);
      res.status(500).json({ error: 'Failed to fetch chat messages' });
    }
  });

  router.get('/chat/rooms', requirePermission('manage_chat'), async (_req, res) => {
    try {
      const pool = getPool();
      const roomsRes = await pool.query(
        `SELECT r.*, COALESCE(u.email, '') AS customer_email
         FROM chat_rooms r
         LEFT JOIN users u ON u.id = r.user_id
         ORDER BY r.last_message_at DESC, r.id DESC`
      );
      const rooms = [];
      for (const r of roomsRes.rows) {
        const lastMsg = await pool.query(
          'SELECT message_text, sender_type, created_at FROM chat_messages WHERE room_id = $1 ORDER BY id DESC LIMIT 1',
          [r.id]
        );
        const countRes = await pool.query<{ count: string }>(
          'SELECT COUNT(*) AS count FROM chat_messages WHERE room_id = $1',
          [r.id]
        );
        rooms.push({
          ...r,
          lastMessage: lastMsg.rows[0] || null,
          messageCount: Number(countRes.rows[0]?.count ?? 0),
        });
      }
      res.json({ rooms });
    } catch (error) {
      console.error('List chat rooms failed:', error);
      res.status(500).json({ error: 'Failed to load chat rooms' });
    }
  });

  router.patch('/admin/chat/rooms/:roomCode', requirePermission('manage_chat'), async (req, res) => {
    try {
      const roomCode = sanitizeText(req.params.roomCode, 64);
      const status = req.body?.status === 'closed' ? 'closed' : 'open';
      const pool = getPool();
      const updated = await pool.query(
        'UPDATE chat_rooms SET status = $1 WHERE room_code = $2 RETURNING *',
        [status, roomCode]
      );
      if (updated.rows.length === 0) {
        res.status(404).json({ error: 'Chat room not found' });
        return;
      }
      res.json({ room: updated.rows[0] });
    } catch (error) {
      console.error('Update chat room failed:', error);
      res.status(500).json({ error: 'Failed to update chat room' });
    }
  });

  router.post(
    '/chat/presence',
    express.text({ type: 'text/plain', limit: '16kb' }),
    async (req: AuthenticatedRequest, res) => {
      try {
        let payload: any = req.body;
        if (typeof payload === 'string') {
          try {
            payload = JSON.parse(payload);
          } catch {
            payload = {};
          }
        }
        const roomCode = sanitizeText(payload?.roomCode, 64);
        const online = Boolean(payload?.online);
        const pool = getPool();

        let updatedCount = 0;
        if (roomCode) {
          const result = await pool.query(
            `UPDATE chat_rooms
             SET customer_is_online = $1,
                 customer_last_seen_at = CURRENT_TIMESTAMP
             WHERE room_code = $2
             RETURNING room_code`,
            [online, roomCode]
          );
          updatedCount = result.rows.length;
        } else if (req.authUser) {
          const result = await pool.query(
            `UPDATE chat_rooms
             SET customer_is_online = $1,
                 customer_last_seen_at = CURRENT_TIMESTAMP
             WHERE user_id = $2
             RETURNING room_code`,
            [online, req.authUser.userId]
          );
          updatedCount = result.rows.length;
        }

        res.json({ ok: true, roomCode, online, updatedCount });
      } catch (error) {
        console.error('Chat presence update failed:', error);
        res.status(500).json({ error: 'Failed to update chat presence' });
      }
    }
  );

  router.post('/admin/chat/rooms/bulk-status', requirePermission('manage_chat'), async (req, res) => {
    try {
      const rawCodes = Array.isArray(req.body?.roomCodes) ? req.body.roomCodes : [];
      const roomCodes = Array.from(
        new Set(rawCodes.map((c: unknown) => sanitizeText(c, 64)).filter(Boolean))
      ).slice(0, 100) as string[];
      if (roomCodes.length === 0) {
        res.status(400).json({ error: 'Select at least one chat room.' });
        return;
      }
      const status = req.body?.status === 'closed' ? 'closed' : 'open';
      const pool = getPool();
      const placeholders = roomCodes.map((_, idx) => `$${idx + 2}`).join(', ');
      const result = await pool.query(
        `UPDATE chat_rooms SET status = $1 WHERE room_code IN (${placeholders}) RETURNING room_code`,
        [status, ...roomCodes]
      );
      res.json({ ok: true, status, updatedCount: result.rows.length });
    } catch (error) {
      console.error('Bulk update chat rooms failed:', error);
      res.status(500).json({ error: 'Failed to update selected chat rooms' });
    }
  });

  router.post('/admin/chat/rooms/bulk-delete', requirePermission('manage_chat'), async (req, res) => {
    try {
      const rawCodes = Array.isArray(req.body?.roomCodes) ? req.body.roomCodes : [];
      const roomCodes = Array.from(
        new Set(rawCodes.map((c: unknown) => sanitizeText(c, 64)).filter(Boolean))
      ).slice(0, 100) as string[];
      if (roomCodes.length === 0) {
        res.status(400).json({ error: 'Select at least one chat room.' });
        return;
      }
      const pool = getPool();
      const codePlaceholders = roomCodes.map((_, idx) => `$${idx + 1}`).join(', ');
      const matchingRooms = await pool.query<{ id: number }>(
        `SELECT id FROM chat_rooms WHERE room_code IN (${codePlaceholders})`,
        roomCodes
      );
      const roomIds = matchingRooms.rows.map((r) => r.id);
      if (roomIds.length === 0) {
        res.json({ ok: true, deletedCount: 0 });
        return;
      }
      const idPlaceholders = roomIds.map((_, idx) => `$${idx + 1}`).join(', ');
      await pool.query(`DELETE FROM chat_messages WHERE room_id IN (${idPlaceholders})`, roomIds);
      const deleted = await pool.query(
        `DELETE FROM chat_rooms WHERE id IN (${idPlaceholders}) RETURNING id`,
        roomIds
      );
      res.json({ ok: true, deletedCount: deleted.rows.length });
    } catch (error) {
      console.error('Bulk delete chat rooms failed:', error);
      res.status(500).json({ error: 'Failed to delete selected chat rooms' });
    }
  });

  router.delete('/admin/chat/rooms/:roomCode', requirePermission('manage_chat'), async (req, res) => {
    try {
      const roomCode = sanitizeText(req.params.roomCode, 64);
      if (!roomCode) {
        res.status(400).json({ error: 'Invalid room code.' });
        return;
      }
      const pool = getPool();
      const roomRes = await pool.query<{ id: number }>(
        'SELECT id FROM chat_rooms WHERE room_code = $1',
        [roomCode]
      );
      if (roomRes.rows.length === 0) {
        res.status(404).json({ error: 'Chat room not found' });
        return;
      }
      const roomId = roomRes.rows[0].id;
      await pool.query('DELETE FROM chat_messages WHERE room_id = $1', [roomId]);
      await pool.query('DELETE FROM chat_rooms WHERE id = $1', [roomId]);
      res.json({ ok: true, deletedCount: 1 });
    } catch (error) {
      console.error('Delete chat room failed:', error);
      res.status(500).json({ error: 'Failed to delete chat room' });
    }
  });

  // ==================== NEWSLETTER ====================

  router.post('/newsletter', async (req, res) => {
    try {
      const contactType = req.body?.contactType === 'whatsapp' ? 'whatsapp' : 'email';
      const contactValue = sanitizeText(req.body?.contactValue, 160);

      if (contactType === 'whatsapp' && !isValidEgyptianPhone(contactValue)) {
        res.status(400).json({ error: 'Please enter a valid Egyptian WhatsApp number.' });
        return;
      }
      if (contactType === 'email' && (!contactValue.includes('@') || contactValue.length < 5)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }

      const pool = getPool();
      await pool.query(
        `INSERT INTO newsletter_subscribers (contact_type, contact_value)
         VALUES ($1, $2)
         ON CONFLICT (contact_value) DO NOTHING`,
        [contactType, contactValue.toLowerCase()]
      );

      res.status(201).json({ ok: true });
    } catch (error) {
      console.error('Newsletter subscribe failed:', error);
      res.status(500).json({ error: 'Subscription failed' });
    }
  });

  // ==================== MULTER IMAGE UPLOAD ====================
  const uploadDir = path.resolve(process.cwd(), 'public/uploads/products');
  fs.mkdirSync(uploadDir, { recursive: true });

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, uploadDir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname) || '.jpg';
      const uniqueName = `prod-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;
      cb(null, uniqueName);
    },
  });

  const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
    fileFilter: (_req, file, cb) => {
      if (file.mimetype.startsWith('image/')) {
        cb(null, true);
      } else {
        cb(new Error('Only image files are allowed.'));
      }
    },
  });

  router.post(
    '/admin/upload-image',
    requireAnyPermission('manage_products', 'manage_settings'),
    upload.single('image'),
    (req, res) => {
      try {
        if (!req.file) {
          res.status(400).json({ error: 'No image file uploaded.' });
          return;
        }
        const imageUrl = `/uploads/products/${req.file.filename}`;
        res.status(201).json({ imageUrl });
      } catch (error: any) {
        console.error('Image upload failed:', error);
        res.status(500).json({ error: error.message || 'Image upload failed' });
      }
    }
  );

  // ==================== SITE CONFIG, CATEGORIES, BRANDS & PAGES ====================

  router.get('/site-config', async (_req, res) => {
    try {
      const pool = getPool();
      const [settingsRes, catsRes, brandsRes, pagesRes] = await Promise.all([
        pool.query<{ config_json: string }>('SELECT config_json FROM site_settings WHERE id = 1'),
        pool.query('SELECT * FROM categories WHERE is_active = true ORDER BY sort_order ASC, id ASC'),
        pool.query('SELECT * FROM brands WHERE is_active = true ORDER BY sort_order ASC, id ASC'),
        pool.query(
          'SELECT id, slug, title_ar, title_en, is_published, show_in_footer, sort_order FROM pages WHERE is_published = true ORDER BY sort_order ASC, id ASC'
        ),
      ]);
      const rawCfg = parseJsonSafe<Partial<SiteSettings>>(settingsRes.rows[0]?.config_json, {});
      const settings = sanitizeSiteSettingsInput(rawCfg, DEFAULT_SITE_SETTINGS);
      res.json({
        settings,
        categories: catsRes.rows,
        brands: brandsRes.rows,
        pages: pagesRes.rows,
      });
    } catch (error) {
      console.error('Load site config failed:', error);
      res.status(500).json({ error: 'Failed to load site configuration' });
    }
  });

  router.get('/admin/site-settings', requirePermission('manage_settings'), async (_req, res) => {
    try {
      const pool = getPool();
      const settingsRes = await pool.query<{ config_json: string }>(
        'SELECT config_json FROM site_settings WHERE id = 1'
      );
      const rawCfg = parseJsonSafe<Partial<SiteSettings>>(settingsRes.rows[0]?.config_json, {});
      res.json({ settings: sanitizeSiteSettingsInput(rawCfg, DEFAULT_SITE_SETTINGS) });
    } catch (error) {
      console.error('Get admin site settings failed:', error);
      res.status(500).json({ error: 'Failed to load site settings' });
    }
  });

  const updateSiteSettingsHandler: express.RequestHandler = async (req, res) => {
    try {
      const pool = getPool();
      const existingRes = await pool.query<{ config_json: string }>(
        'SELECT config_json FROM site_settings WHERE id = 1'
      );
      const current = sanitizeSiteSettingsInput(
        parseJsonSafe<Partial<SiteSettings>>(existingRes.rows[0]?.config_json, {}),
        DEFAULT_SITE_SETTINGS
      );
      const nextSettings = sanitizeSiteSettingsInput(req.body?.settings ?? req.body, current);
      await pool.query(
        `INSERT INTO site_settings (id, config_json, updated_at)
         VALUES (1, $1, CURRENT_TIMESTAMP)
         ON CONFLICT (id) DO UPDATE
         SET config_json = EXCLUDED.config_json, updated_at = CURRENT_TIMESTAMP`,
        [JSON.stringify(nextSettings)]
      );
      res.json({ settings: nextSettings });
    } catch (error) {
      console.error('Update site settings failed:', error);
      res.status(500).json({ error: 'Failed to update site settings' });
    }
  };

  router.put('/admin/site-settings', requirePermission('manage_settings'), updateSiteSettingsHandler);
  router.patch('/admin/site-settings', requirePermission('manage_settings'), updateSiteSettingsHandler);

  // ---- Categories CRUD ----
  router.get('/categories', async (_req, res) => {
    try {
      const pool = getPool();
      const result = await pool.query(
        'SELECT * FROM categories WHERE is_active = true ORDER BY sort_order ASC, id ASC'
      );
      res.json({ ok: true, categories: result.rows || [] });
    } catch (error) {
      console.error('List categories failed:', error);
      res.status(500).json({ error: 'Failed to load categories' });
    }
  });

  router.get(
    '/admin/categories',
    requireAnyPermission('manage_products', 'manage_settings'),
    async (_req, res) => {
      try {
        const pool = getPool();
        const [catsRes, productsRes] = await Promise.all([
          pool.query('SELECT * FROM categories ORDER BY sort_order ASC, id ASC'),
          pool.query<{ category: string }>('SELECT category FROM products'),
        ]);
        const countsBySlug = new Map<string, number>();
        for (const p of productsRes.rows || []) {
          const key = String(p.category || '').trim().toLowerCase();
          if (key) countsBySlug.set(key, (countsBySlug.get(key) || 0) + 1);
        }
        const categories = (catsRes.rows || []).map((c: any) => {
          const slugKey = String(c.slug || '').trim().toLowerCase();
          const filterKey = String(c.filter_category || '').trim().toLowerCase();
          const directCount = countsBySlug.get(slugKey) || 0;
          const fallbackCount = filterKey && filterKey !== slugKey ? countsBySlug.get(filterKey) || 0 : 0;
          return {
            ...c,
            product_count: directCount > 0 ? directCount : fallbackCount,
          };
        });
        res.json({ ok: true, categories });
      } catch (error) {
        console.error('Admin categories failed:', error);
        res.status(500).json({ error: 'Failed to load categories' });
      }
    }
  );

  router.post(
    '/admin/categories',
    requireAnyPermission('manage_products', 'manage_settings'),
    async (req, res) => {
      try {
        const name_ar = sanitizeText(req.body?.name_ar, 120);
        const name_en = sanitizeText(req.body?.name_en, 120) || name_ar;
        const { slug, routePath } = normalizeCategorySlug(req.body?.slug || name_en || name_ar);
        const image_url = sanitizeText(req.body?.image_url, 1000);
        const filter_category = sanitizeText(req.body?.filter_category, 60) || slug;
        const filter_keywords = sanitizeText(req.body?.filter_keywords, 300);
        const show_in_nav = req.body?.show_in_nav !== false;
        const is_active = req.body?.is_active !== false;
        const sort_order = Math.max(0, Math.round(Number(req.body?.sort_order ?? 10) || 10));

        if (!name_ar) {
          res.status(400).json({ error: 'Category Arabic name is required.' });
          return;
        }

        const pool = getPool();
        const dup = await pool.query<{ id: number }>('SELECT id FROM categories WHERE slug = $1', [slug]);
        if (dup.rows.length > 0) {
          res.status(409).json({ error: 'Category slug already exists.' });
          return;
        }

        const inserted = await pool.query(
          `INSERT INTO categories (slug, route_path, name_ar, name_en, image_url, filter_category, filter_keywords, show_in_nav, is_active, sort_order)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
           RETURNING *`,
          [slug, routePath, name_ar, name_en, image_url, filter_category, filter_keywords, show_in_nav, is_active, sort_order]
        );
        res.status(201).json({ ok: true, category: inserted.rows[0] });
      } catch (error) {
        console.error('Create category failed:', error);
        res.status(500).json({ error: 'Failed to create category' });
      }
    }
  );

  const updateCategoryHandler: express.RequestHandler = async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid category ID' });
        return;
      }
      const pool = getPool();
      const existing = await pool.query('SELECT * FROM categories WHERE id = $1', [id]);
      if (existing.rows.length === 0) {
        res.status(404).json({ error: 'Category not found' });
        return;
      }
      const cur = existing.rows[0];
      const name_ar = req.body?.name_ar !== undefined ? sanitizeText(req.body.name_ar, 120) || cur.name_ar : cur.name_ar;
      const name_en = req.body?.name_en !== undefined ? sanitizeText(req.body.name_en, 120) || name_ar : cur.name_en;
      const slugObj = req.body?.slug !== undefined ? normalizeCategorySlug(req.body.slug) : { slug: cur.slug, routePath: cur.route_path };

      if (slugObj.slug !== cur.slug) {
        const dup = await pool.query<{ id: number }>(
          'SELECT id FROM categories WHERE slug = $1 AND id <> $2',
          [slugObj.slug, id]
        );
        if (dup.rows.length > 0) {
          res.status(409).json({ error: 'Another category already uses this slug.' });
          return;
        }
      }

      const image_url = req.body?.image_url !== undefined ? sanitizeText(req.body.image_url, 1000) : cur.image_url;
      let filter_category = req.body?.filter_category !== undefined ? sanitizeText(req.body.filter_category, 60) : cur.filter_category;
      if (slugObj.slug !== cur.slug && (!filter_category || filter_category === cur.slug)) {
        filter_category = slugObj.slug;
      }
      const filter_keywords = req.body?.filter_keywords !== undefined ? sanitizeText(req.body.filter_keywords, 300) : cur.filter_keywords;
      const show_in_nav = typeof req.body?.show_in_nav === 'boolean' ? req.body.show_in_nav : cur.show_in_nav;
      const is_active = typeof req.body?.is_active === 'boolean' ? req.body.is_active : cur.is_active;
      const sort_order = req.body?.sort_order !== undefined ? Math.max(0, Math.round(Number(req.body.sort_order) || 0)) : cur.sort_order;

      const updated = await pool.query(
        `UPDATE categories
         SET slug = $1, route_path = $2, name_ar = $3, name_en = $4, image_url = $5,
             filter_category = $6, filter_keywords = $7, show_in_nav = $8, is_active = $9, sort_order = $10
         WHERE id = $11
         RETURNING *`,
        [slugObj.slug, slugObj.routePath, name_ar, name_en, image_url, filter_category, filter_keywords, show_in_nav, is_active, sort_order, id]
      );

      // Keep products linked cleanly if a category slug is renamed
      if (slugObj.slug !== cur.slug) {
        await pool.query('UPDATE products SET category = $1 WHERE LOWER(category) = LOWER($2)', [
          slugObj.slug,
          cur.slug,
        ]);
      }

      res.json({ ok: true, category: updated.rows[0] });
    } catch (error) {
      console.error('Update category failed:', error);
      res.status(500).json({ error: 'Failed to update category' });
    }
  };

  router.patch('/admin/categories/:id', requireAnyPermission('manage_products', 'manage_settings'), updateCategoryHandler);
  router.put('/admin/categories/:id', requireAnyPermission('manage_products', 'manage_settings'), updateCategoryHandler);

  router.delete(
    '/admin/categories/:id',
    requireAnyPermission('manage_products', 'manage_settings'),
    async (req, res) => {
      try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
          res.status(400).json({ error: 'Invalid category ID' });
          return;
        }
        const pool = getPool();
        const existing = await pool.query<{ id: number; slug: string }>(
          'SELECT id, slug FROM categories WHERE id = $1',
          [id]
        );
        if (existing.rows.length === 0) {
          res.status(404).json({ error: 'Category not found' });
          return;
        }
        const deletedSlug = existing.rows[0].slug;
        await pool.query('DELETE FROM categories WHERE id = $1', [id]);
        const detachedRes = await pool.query(
          "UPDATE products SET category = 'uncategorized' WHERE LOWER(category) = LOWER($1)",
          [deletedSlug]
        );
        res.json({
          ok: true,
          deletedId: id,
          deletedSlug,
          affectedProductsCount: Number(detachedRes.rowCount ?? 0),
        });
      } catch (error) {
        console.error('Delete category failed:', error);
        res.status(500).json({ error: 'Failed to delete category' });
      }
    }
  );

  // ---- Brands CRUD ----
  router.get('/brands', async (_req, res) => {
    try {
      const pool = getPool();
      const result = await pool.query(
        'SELECT * FROM brands WHERE is_active = true ORDER BY sort_order ASC, id ASC'
      );
      res.json({ brands: result.rows });
    } catch (error) {
      console.error('List brands failed:', error);
      res.status(500).json({ error: 'Failed to load brands' });
    }
  });

  router.get(
    '/admin/brands',
    requireAnyPermission('manage_products', 'manage_settings'),
    async (_req, res) => {
      try {
        const pool = getPool();
        const result = await pool.query('SELECT * FROM brands ORDER BY sort_order ASC, id ASC');
        res.json({ brands: result.rows });
      } catch (error) {
        console.error('Admin brands failed:', error);
        res.status(500).json({ error: 'Failed to load brands' });
      }
    }
  );

  router.post(
    '/admin/brands',
    requireAnyPermission('manage_products', 'manage_settings'),
    async (req, res) => {
      try {
        const name_ar = sanitizeText(req.body?.name_ar, 120);
        const name_en = sanitizeText(req.body?.name_en, 120) || name_ar;
        const { slug, routePath } = normalizeBrandSlug(req.body?.slug || name_en || name_ar);
        const description_ar = sanitizeText(req.body?.description_ar, 400);
        const description_en = sanitizeText(req.body?.description_en, 400) || description_ar;
        const logo_url = sanitizeText(req.body?.logo_url, 1000);
        const featured_category = sanitizeText(req.body?.featured_category, 60);
        const is_active = req.body?.is_active !== false;
        const sort_order = Math.max(0, Math.round(Number(req.body?.sort_order ?? 10) || 10));

        if (!name_ar) {
          res.status(400).json({ error: 'Brand name is required.' });
          return;
        }

        const pool = getPool();
        const dup = await pool.query<{ id: number }>('SELECT id FROM brands WHERE slug = $1', [slug]);
        if (dup.rows.length > 0) {
          res.status(409).json({ error: 'Brand slug already exists.' });
          return;
        }

        const inserted = await pool.query(
          `INSERT INTO brands (slug, route_path, name_ar, name_en, description_ar, description_en, logo_url, featured_category, is_active, sort_order)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
           RETURNING *`,
          [slug, routePath, name_ar, name_en, description_ar, description_en, logo_url, featured_category, is_active, sort_order]
        );
        res.status(201).json({ brand: inserted.rows[0] });
      } catch (error) {
        console.error('Create brand failed:', error);
        res.status(500).json({ error: 'Failed to create brand' });
      }
    }
  );

  const updateBrandHandler: express.RequestHandler = async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid brand ID' });
        return;
      }
      const pool = getPool();
      const existing = await pool.query('SELECT * FROM brands WHERE id = $1', [id]);
      if (existing.rows.length === 0) {
        res.status(404).json({ error: 'Brand not found' });
        return;
      }
      const cur = existing.rows[0];
      const name_ar = req.body?.name_ar !== undefined ? sanitizeText(req.body.name_ar, 120) || cur.name_ar : cur.name_ar;
      const name_en = req.body?.name_en !== undefined ? sanitizeText(req.body.name_en, 120) || name_ar : cur.name_en;
      const slugObj = req.body?.slug !== undefined ? normalizeBrandSlug(req.body.slug) : { slug: cur.slug, routePath: cur.route_path };
      const description_ar = req.body?.description_ar !== undefined ? sanitizeText(req.body.description_ar, 400) : cur.description_ar;
      const description_en = req.body?.description_en !== undefined ? sanitizeText(req.body.description_en, 400) : cur.description_en;
      const logo_url = req.body?.logo_url !== undefined ? sanitizeText(req.body.logo_url, 1000) : cur.logo_url;
      const featured_category = req.body?.featured_category !== undefined ? sanitizeText(req.body.featured_category, 60) : cur.featured_category;
      const is_active = typeof req.body?.is_active === 'boolean' ? req.body.is_active : cur.is_active;
      const sort_order = req.body?.sort_order !== undefined ? Math.max(0, Math.round(Number(req.body.sort_order) || 0)) : cur.sort_order;

      const updated = await pool.query(
        `UPDATE brands
         SET slug = $1, route_path = $2, name_ar = $3, name_en = $4, description_ar = $5,
             description_en = $6, logo_url = $7, featured_category = $8, is_active = $9, sort_order = $10
         WHERE id = $11
         RETURNING *`,
        [slugObj.slug, slugObj.routePath, name_ar, name_en, description_ar, description_en, logo_url, featured_category, is_active, sort_order, id]
      );
      res.json({ brand: updated.rows[0] });
    } catch (error) {
      console.error('Update brand failed:', error);
      res.status(500).json({ error: 'Failed to update brand' });
    }
  };

  router.patch('/admin/brands/:id', requireAnyPermission('manage_products', 'manage_settings'), updateBrandHandler);
  router.put('/admin/brands/:id', requireAnyPermission('manage_products', 'manage_settings'), updateBrandHandler);

  router.delete(
    '/admin/brands/:id',
    requireAnyPermission('manage_products', 'manage_settings'),
    async (req, res) => {
      try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
          res.status(400).json({ error: 'Invalid brand ID' });
          return;
        }
        const pool = getPool();
        const deleted = await pool.query('DELETE FROM brands WHERE id = $1 RETURNING id', [id]);
        if (deleted.rows.length === 0) {
          res.status(404).json({ error: 'Brand not found' });
          return;
        }
        res.json({ ok: true, deletedId: id });
      } catch (error) {
        console.error('Delete brand failed:', error);
        res.status(500).json({ error: 'Failed to delete brand' });
      }
    }
  );

  // ---- Pages & Visual Page Builder ----
  router.get('/pages', async (_req, res) => {
    try {
      const pool = getPool();
      const result = await pool.query(
        'SELECT id, slug, title_ar, title_en, is_published, show_in_footer, sort_order FROM pages WHERE is_published = true ORDER BY sort_order ASC, id ASC'
      );
      res.json({ pages: result.rows });
    } catch (error) {
      console.error('List pages failed:', error);
      res.status(500).json({ error: 'Failed to load pages' });
    }
  });

  router.get('/pages/:slug', async (req: AuthenticatedRequest, res) => {
    try {
      const slug = normalizePageSlug(req.params.slug);
      const pool = getPool();
      const result = await pool.query('SELECT * FROM pages WHERE slug = $1 LIMIT 1', [slug]);
      const row = result.rows[0];
      if (!row) {
        res.status(404).json({ error: 'Page not found' });
        return;
      }
      const isStaffAdmin = req.authUser?.role === 'admin' || req.authUser?.role === 'staff';
      if (!row.is_published && !isStaffAdmin) {
        res.status(404).json({ error: 'Page not found' });
        return;
      }
      res.json({
        page: {
          ...row,
          blocks: parseJsonSafe<PageBlock[]>(row.blocks_json, []),
        },
      });
    } catch (error) {
      console.error('Get page failed:', error);
      res.status(500).json({ error: 'Failed to load page' });
    }
  });

  router.get('/admin/pages', requirePermission('manage_settings'), async (_req, res) => {
    try {
      const pool = getPool();
      const result = await pool.query('SELECT * FROM pages ORDER BY sort_order ASC, id ASC');
      res.json({
        pages: result.rows.map((r: any) => ({
          ...r,
          blocks: parseJsonSafe<PageBlock[]>(r.blocks_json, []),
        })),
      });
    } catch (error) {
      console.error('Admin pages failed:', error);
      res.status(500).json({ error: 'Failed to load admin pages' });
    }
  });

  router.post('/admin/pages', requirePermission('manage_settings'), async (req, res) => {
    try {
      const title_ar = sanitizeText(req.body?.title_ar, 160);
      const title_en = sanitizeText(req.body?.title_en, 160) || title_ar;
      const slug = normalizePageSlug(req.body?.slug || title_en || title_ar);
      const blocks = sanitizePageBlocks(req.body?.blocks);
      const is_published = req.body?.is_published !== false;
      const show_in_footer = req.body?.show_in_footer !== false;
      const sort_order = Math.max(0, Math.round(Number(req.body?.sort_order ?? 10) || 10));

      if (!title_ar) {
        res.status(400).json({ error: 'Page Arabic title is required.' });
        return;
      }

      const pool = getPool();
      const dup = await pool.query<{ id: number }>('SELECT id FROM pages WHERE slug = $1', [slug]);
      if (dup.rows.length > 0) {
        res.status(409).json({ error: 'A page with this slug already exists.' });
        return;
      }

      const inserted = await pool.query(
        `INSERT INTO pages (slug, title_ar, title_en, blocks_json, is_published, show_in_footer, sort_order)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        [slug, title_ar, title_en, JSON.stringify(blocks), is_published, show_in_footer, sort_order]
      );
      const row = inserted.rows[0];
      res.status(201).json({ page: { ...row, blocks } });
    } catch (error) {
      console.error('Create page failed:', error);
      res.status(500).json({ error: 'Failed to create page' });
    }
  });

  const updatePageHandler: express.RequestHandler = async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid page ID' });
        return;
      }
      const pool = getPool();
      const existing = await pool.query('SELECT * FROM pages WHERE id = $1', [id]);
      if (existing.rows.length === 0) {
        res.status(404).json({ error: 'Page not found' });
        return;
      }
      const cur = existing.rows[0];
      const title_ar = req.body?.title_ar !== undefined ? sanitizeText(req.body.title_ar, 160) || cur.title_ar : cur.title_ar;
      const title_en = req.body?.title_en !== undefined ? sanitizeText(req.body.title_en, 160) || title_ar : cur.title_en;
      const slug = req.body?.slug !== undefined ? normalizePageSlug(req.body.slug) : cur.slug;
      const blocks = req.body?.blocks !== undefined ? sanitizePageBlocks(req.body.blocks) : parseJsonSafe<PageBlock[]>(cur.blocks_json, []);
      const is_published = typeof req.body?.is_published === 'boolean' ? req.body.is_published : cur.is_published;
      const show_in_footer = typeof req.body?.show_in_footer === 'boolean' ? req.body.show_in_footer : cur.show_in_footer;
      const sort_order = req.body?.sort_order !== undefined ? Math.max(0, Math.round(Number(req.body.sort_order) || 0)) : cur.sort_order;

      const updated = await pool.query(
        `UPDATE pages
         SET slug = $1, title_ar = $2, title_en = $3, blocks_json = $4,
             is_published = $5, show_in_footer = $6, sort_order = $7, updated_at = CURRENT_TIMESTAMP
         WHERE id = $8
         RETURNING *`,
        [slug, title_ar, title_en, JSON.stringify(blocks), is_published, show_in_footer, sort_order, id]
      );
      const row = updated.rows[0];
      res.json({ page: { ...row, blocks } });
    } catch (error) {
      console.error('Update page failed:', error);
      res.status(500).json({ error: 'Failed to update page' });
    }
  };

  router.patch('/admin/pages/:id', requirePermission('manage_settings'), updatePageHandler);
  router.put('/admin/pages/:id', requirePermission('manage_settings'), updatePageHandler);

  router.delete('/admin/pages/:id', requirePermission('manage_settings'), async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid page ID' });
        return;
      }
      const pool = getPool();
      const deleted = await pool.query('DELETE FROM pages WHERE id = $1 RETURNING id', [id]);
      if (deleted.rows.length === 0) {
        res.status(404).json({ error: 'Page not found' });
        return;
      }
      res.json({ ok: true, deletedId: id });
    } catch (error) {
      console.error('Delete page failed:', error);
      res.status(500).json({ error: 'Failed to delete page' });
    }
  });

  // ==================== WEB PUSH & LIVE NOTIFICATIONS ====================

  router.get('/push/vapid-public-key', async (_req, res) => {
    try {
      const { publicKey } = await getOrCreateVapidKeys();
      res.json({ publicKey });
    } catch (error) {
      console.error('Failed to get VAPID public key:', error);
      res.status(500).json({ error: 'Failed to load Web Push key' });
    }
  });

  router.post('/push/subscribe', async (req: AuthenticatedRequest, res) => {
    try {
      const endpoint = sanitizeText(req.body?.endpoint, 1000);
      const p256dh = sanitizeText(req.body?.keys?.p256dh || req.body?.p256dh, 300);
      const auth = sanitizeText(req.body?.keys?.auth || req.body?.auth, 300);
      const chatRoomCode = sanitizeText(req.body?.chatRoomCode, 64);
      if (!endpoint || !p256dh || !auth) {
        res.status(400).json({ error: 'Valid push subscription payload is required.' });
        return;
      }

      const pool = getPool();
      let resolvedRole: UserRole = 'customer';
      let userId: number | null = req.authUser?.userId ?? null;
      if (userId) {
        const uRes = await pool.query<{ role: UserRole; is_active: boolean }>(
          'SELECT role, is_active FROM users WHERE id = $1',
          [userId]
        );
        const u = uRes.rows[0];
        if (u && u.is_active !== false) {
          resolvedRole = u.role;
        } else {
          userId = null;
        }
      }

      await pool.query(
        `INSERT INTO push_subscriptions (user_id, role, chat_room_code, endpoint, p256dh, auth)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (endpoint) DO UPDATE
         SET user_id = EXCLUDED.user_id,
             role = EXCLUDED.role,
             chat_room_code = COALESCE(NULLIF(EXCLUDED.chat_room_code, ''), push_subscriptions.chat_room_code),
             p256dh = EXCLUDED.p256dh,
             auth = EXCLUDED.auth`,
        [userId, resolvedRole, chatRoomCode, endpoint, p256dh, auth]
      );
      res.status(201).json({ ok: true, role: resolvedRole });
    } catch (error) {
      console.error('Push subscribe failed:', error);
      res.status(500).json({ error: 'Failed to save push subscription' });
    }
  });

  router.post('/push/unsubscribe', async (req, res) => {
    try {
      const endpoint = sanitizeText(req.body?.endpoint, 1000);
      if (!endpoint) {
        res.status(400).json({ error: 'Subscription endpoint required.' });
        return;
      }
      const pool = getPool();
      await pool.query('DELETE FROM push_subscriptions WHERE endpoint = $1', [endpoint]);
      res.json({ ok: true });
    } catch (error) {
      console.error('Push unsubscribe failed:', error);
      res.status(500).json({ error: 'Failed to unsubscribe' });
    }
  });

  router.get('/notifications/poll', async (req: AuthenticatedRequest, res) => {
    try {
      const pool = getPool();
      const roomCode = sanitizeText(req.query.roomCode, 64);
      let isAdminOrStaff = false;

      if (req.authUser?.userId) {
        const uRes = await pool.query<{ role: UserRole; is_active: boolean }>(
          'SELECT role, is_active FROM users WHERE id = $1',
          [req.authUser.userId]
        );
        const u = uRes.rows[0];
        if (u && u.is_active !== false && (u.role === 'admin' || u.role === 'staff')) {
          isAdminOrStaff = true;
        }
      }

      if (isAdminOrStaff) {
        const notifsRes = await pool.query(
          `SELECT * FROM notifications
           WHERE target_role = 'admin_staff'
           ORDER BY id DESC
           LIMIT 30`
        );
        const unreadCount = notifsRes.rows.filter((n: any) => !n.is_read).length;
        res.json({ notifications: notifsRes.rows, unreadCount });
        return;
      }

      if (req.authUser?.userId || roomCode) {
        const notifsRes = await pool.query(
          `SELECT * FROM notifications
           WHERE target_role = 'customer'
             AND (($1::integer IS NOT NULL AND target_user_id = $1) OR ($2 <> '' AND target_room_code = $2))
           ORDER BY id DESC
           LIMIT 25`,
          [req.authUser?.userId ?? null, roomCode]
        );
        const unreadCount = notifsRes.rows.filter((n: any) => !n.is_read).length;
        res.json({ notifications: notifsRes.rows, unreadCount });
        return;
      }

      res.json({ notifications: [], unreadCount: 0 });
    } catch (error) {
      console.error('Notification poll failed:', error);
      res.status(500).json({ error: 'Failed to poll notifications' });
    }
  });

  router.post('/notifications/read', async (req: AuthenticatedRequest, res) => {
    try {
      const pool = getPool();
      const roomCode = sanitizeText(req.body?.roomCode, 64);
      const ids = Array.isArray(req.body?.ids)
        ? req.body.ids.map((n: any) => Number(n)).filter((n: number) => Number.isInteger(n) && n > 0)
        : [];

      let isAdminOrStaff = false;
      if (req.authUser?.userId) {
        const uRes = await pool.query<{ role: UserRole; is_active: boolean }>(
          'SELECT role, is_active FROM users WHERE id = $1',
          [req.authUser.userId]
        );
        const u = uRes.rows[0];
        if (u && u.is_active !== false && (u.role === 'admin' || u.role === 'staff')) {
          isAdminOrStaff = true;
        }
      }

      if (isAdminOrStaff) {
        if (ids.length > 0) {
          await pool.query(
            `UPDATE notifications SET is_read = true WHERE target_role = 'admin_staff' AND id = ANY($1::int[])`,
            [ids]
          );
        } else {
          await pool.query(`UPDATE notifications SET is_read = true WHERE target_role = 'admin_staff'`);
        }
        res.json({ ok: true });
        return;
      }

      if (req.authUser?.userId || roomCode) {
        if (ids.length > 0) {
          await pool.query(
            `UPDATE notifications SET is_read = true
             WHERE target_role = 'customer' AND id = ANY($1::int[])
               AND (($2::integer IS NOT NULL AND target_user_id = $2) OR ($3 <> '' AND target_room_code = $3))`,
            [ids, req.authUser?.userId ?? null, roomCode]
          );
        } else {
          await pool.query(
            `UPDATE notifications SET is_read = true
             WHERE target_role = 'customer'
               AND (($1::integer IS NOT NULL AND target_user_id = $1) OR ($2 <> '' AND target_room_code = $2))`,
            [req.authUser?.userId ?? null, roomCode]
          );
        }
      }
      res.json({ ok: true });
    } catch (error) {
      console.error('Mark notifications read failed:', error);
      res.status(500).json({ error: 'Failed to update notifications' });
    }
  });

  router.post('/admin/push/test', requireStaffOrAdmin, async (req, res) => {
    try {
      const titleAr = sanitizeText(req.body?.titleAr, 120) || 'تنبيه تجريبي من PC Zone Store';
      const bodyAr = sanitizeText(req.body?.bodyAr, 240) || 'تم تفعيل إشعارات الويب الفورية بنجاح في المتجر ولوحة الإدارة.';
      const id = await createAndDispatchNotification({
        targetRole: 'admin_staff',
        eventType: 'test',
        titleAr,
        titleEn: 'Test Web Push Notification',
        bodyAr,
        bodyEn: 'Web Push notifications are active and connected.',
        linkUrl: '/admin',
      });
      res.status(201).json({ ok: true, notificationId: id });
    } catch (error) {
      console.error('Test push failed:', error);
      res.status(500).json({ error: 'Failed to send test notification' });
    }
  });

  // ==================== PAYMENT PROOF UPLOAD ====================
  const paymentsUploadDir = path.resolve(process.cwd(), 'public/uploads/payments');
  fs.mkdirSync(paymentsUploadDir, { recursive: true });

  const paymentsStorage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, paymentsUploadDir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname) || '.jpg';
      const uniqueName = `pay-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;
      cb(null, uniqueName);
    },
  });

  const uploadPaymentProof = multer({
    storage: paymentsStorage,
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
    fileFilter: (_req, file, cb) => {
      if (file.mimetype.startsWith('image/')) {
        cb(null, true);
      } else {
        cb(new Error('Only image files are allowed.'));
      }
    },
  });

  router.post('/upload-payment-proof', uploadPaymentProof.single('screenshot'), (req, res) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'No screenshot file uploaded.' });
        return;
      }
      const screenshotUrl = `/uploads/payments/${req.file.filename}`;
      res.status(201).json({ screenshotUrl });
    } catch (error: any) {
      console.error('Payment proof upload failed:', error);
      res.status(500).json({ error: error.message || 'Payment proof upload failed' });
    }
  });

  // Return JSON error for multer/body validation errors instead of HTML 500
  router.use((err: any, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err) {
      console.error('API router error:', err);
      const status = typeof err.status === 'number' ? err.status : 400;
      res.status(status).json({ error: err.message || 'Request failed' });
      return;
    }
    next();
  });

  // Catch-all JSON 404 for unknown /api/* endpoints (critical routing order!)
  router.use((_req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  return router;
}

