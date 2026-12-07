import crypto from 'node:crypto';
import { getPool } from './db.ts';

function toBase64Url(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(str: string): Buffer {
  let b64 = str.replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4) b64 += '=';
  return Buffer.from(b64, 'base64');
}

export async function getOrCreateVapidKeys(): Promise<{ publicKey: string; privateKey: string }> {
  const envPub = process.env.VAPID_PUBLIC_KEY?.trim();
  const envPriv = process.env.VAPID_PRIVATE_KEY?.trim();
  if (envPub && envPriv) {
    return { publicKey: envPub, privateKey: envPriv };
  }

  const pool = getPool();
  const rowRes = await pool.query<{ vapid_public_key: string; vapid_private_key: string }>(
    'SELECT vapid_public_key, vapid_private_key FROM site_settings WHERE id = 1'
  );
  const existing = rowRes.rows[0];
  if (existing?.vapid_public_key && existing?.vapid_private_key) {
    return {
      publicKey: existing.vapid_public_key,
      privateKey: existing.vapid_private_key,
    };
  }

  // Generate ECDSA P-256 VAPID keys using Node crypto (uncompressed 65-byte public key + JWK private key JSON)
  const ecdh = crypto.createECDH('prime256v1');
  ecdh.generateKeys();
  const publicKey = toBase64Url(ecdh.getPublicKey());

  const keyObj = crypto.createPrivateKey({
    key: {
      kty: 'EC',
      crv: 'P-256',
      d: toBase64Url(ecdh.getPrivateKey()),
      x: toBase64Url(ecdh.getPublicKey().subarray(1, 33)),
      y: toBase64Url(ecdh.getPublicKey().subarray(33, 65)),
    },
    format: 'jwk',
  });
  const privateKey = keyObj.export({ type: 'pkcs8', format: 'pem' }).toString();

  await pool.query(
    `INSERT INTO site_settings (id, config_json, vapid_public_key, vapid_private_key)
     VALUES (1, '{}', $1, $2)
     ON CONFLICT (id) DO UPDATE
     SET vapid_public_key = EXCLUDED.vapid_public_key,
         vapid_private_key = EXCLUDED.vapid_private_key`,
    [publicKey, privateKey]
  );

  return { publicKey, privateKey };
}

function createVapidAuthHeader(
  endpoint: string,
  subject: string,
  publicKey: string,
  privateKeyPem: string
): string {
  const url = new URL(endpoint);
  const audience = `${url.protocol}//${url.host}`;
  const exp = Math.floor(Date.now() / 1000) + 12 * 60 * 60;

  const headerB64 = toBase64Url(Buffer.from(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const payloadB64 = toBase64Url(Buffer.from(JSON.stringify({ aud: audience, exp, sub: subject })));
  const signingInput = `${headerB64}.${payloadB64}`;

  const signature = crypto.sign('sha256', Buffer.from(signingInput), {
    key: privateKeyPem,
    dsaEncoding: 'ieee-p1363',
  });

  const jwt = `${signingInput}.${toBase64Url(signature)}`;
  return `vapid t=${jwt}, k=${publicKey}`;
}

function encryptRfc8291Payload(
  plaintext: Buffer,
  subscriberP256dh: string,
  subscriberAuth: string
): Buffer {
  const uaPublic = fromBase64Url(subscriberP256dh);
  const authSecret = fromBase64Url(subscriberAuth);
  const salt = crypto.randomBytes(16);

  const asEcdh = crypto.createECDH('prime256v1');
  asEcdh.generateKeys();
  const asPublic = asEcdh.getPublicKey();
  const sharedSecret = asEcdh.computeSecret(uaPublic);

  const keyInfo = Buffer.concat([Buffer.from('WebPush: info\0'), uaPublic, asPublic]);
  const ikm = Buffer.from(crypto.hkdfSync('sha256', sharedSecret, authSecret, keyInfo, 32));

  const cekInfo = Buffer.from('Content-Encoding: aes128gcm\0');
  const cek = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, cekInfo, 16));

  const nonceInfo = Buffer.from('Content-Encoding: nonce\0');
  const nonce = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, nonceInfo, 12));

  const paddedPlaintext = Buffer.concat([plaintext, Buffer.from([2])]);
  const cipher = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const encrypted = Buffer.concat([cipher.update(paddedPlaintext), cipher.final(), cipher.getAuthTag()]);

  const rsBuf = Buffer.alloc(4);
  rsBuf.writeUInt32BE(4096, 0);
  const header = Buffer.concat([salt, rsBuf, Buffer.from([asPublic.length]), asPublic]);

  return Buffer.concat([header, encrypted]);
}

export interface CreateNotificationInput {
  targetRole: 'admin_staff' | 'customer';
  targetUserId?: number | null;
  targetRoomCode?: string;
  eventType: 'new_order' | 'order_status' | 'new_chat' | 'chat_reply' | 'new_booking' | 'test';
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  linkUrl?: string;
}

export async function createAndDispatchNotification(input: CreateNotificationInput): Promise<number | null> {
  try {
    const pool = getPool();
    const inserted = await pool.query<{ id: number }>(
      `INSERT INTO notifications (
        target_role, target_user_id, target_room_code, event_type,
        title_ar, title_en, body_ar, body_en, link_url
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING id`,
      [
        input.targetRole,
        input.targetUserId ?? null,
        input.targetRoomCode || '',
        input.eventType,
        input.titleAr,
        input.titleEn,
        input.bodyAr,
        input.bodyEn,
        input.linkUrl || '/',
      ]
    );
    const notifId = inserted.rows[0]?.id ?? null;

    // Best-effort real Web Push dispatch to active PushManager endpoints
    const subRows =
      input.targetRole === 'admin_staff'
        ? await pool.query<any>(
            "SELECT * FROM push_subscriptions WHERE role IN ('admin', 'staff')"
          )
        : await pool.query<any>(
            `SELECT * FROM push_subscriptions
             WHERE role = 'customer'
               AND (($1::integer IS NOT NULL AND user_id = $1) OR ($2 <> '' AND chat_room_code = $2))`,
            [input.targetUserId ?? null, input.targetRoomCode || '']
          );

    if (subRows.rows.length > 0) {
      const { publicKey, privateKey } = await getOrCreateVapidKeys();
      const subject = process.env.VAPID_SUBJECT || 'mailto:support@pczonestore.com';
      const payload = Buffer.from(
        JSON.stringify({
          title: input.titleAr,
          body: input.bodyAr,
          url: input.linkUrl || (input.targetRole === 'admin_staff' ? '/admin' : '/account'),
          tag: `pczone-${input.eventType}-${notifId || Date.now()}`,
        })
      );

      await Promise.allSettled(
        subRows.rows.map(async (sub) => {
          if (!sub.endpoint || !sub.p256dh || !sub.auth) return;
          try {
            const encrypted = encryptRfc8291Payload(payload, sub.p256dh, sub.auth);
            const authHeader = createVapidAuthHeader(sub.endpoint, subject, publicKey, privateKey);
            const resp = await fetch(sub.endpoint, {
              method: 'POST',
              headers: {
                Authorization: authHeader,
                TTL: '3600',
                'Content-Encoding': 'aes128gcm',
                'Content-Type': 'application/octet-stream',
                'Content-Length': String(encrypted.length),
              },
              body: new Uint8Array(encrypted),
            });
            if (resp.status === 404 || resp.status === 410) {
              await pool.query('DELETE FROM push_subscriptions WHERE id = $1', [sub.id]);
            }
          } catch {
            // Ignore transient push gateway failures
          }
        })
      );
    }

    return notifId;
  } catch (err) {
    console.error('Notification dispatch failed:', err);
    return null;
  }
}
