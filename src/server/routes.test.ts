import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import http from 'node:http';
import { createApiRouter } from './routes';
import { resetPoolForTests } from './db';
import { resetSeedStateForTests } from './seed';

async function startTestServer() {
  resetPoolForTests();
  resetSeedStateForTests();
  const app = express();
  app.use(express.json());
  app.use('/api', createApiRouter());

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as { port: number };
  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

test('Full-stack API lifecycle: seed, auth, admin product/stock CRUD, order & live chat', async () => {
  const srv = await startTestServer();
  try {
    // 1. Products seeded
    const prodsRes = await fetch(`${srv.baseUrl}/api/products`);
    assert.equal(prodsRes.status, 200);
    const prodsData = (await prodsRes.json()) as { products: any[] };
    assert.ok(prodsData.products.length >= 10);

    // 2. Customer register
    const regRes = await fetch(`${srv.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Karim Hassan',
        phone: '01012345678',
        email: 'karim@example.com',
        password: 'password123',
      }),
    });
    assert.equal(regRes.status, 201);
    const regData = (await regRes.json()) as { token: string; user: any };
    assert.equal(regData.user.role, 'customer');

    // 3. Primary admin account is permanently seeded; /api/admin/setup is locked
    const statusRes = await fetch(`${srv.baseUrl}/api/admin/status`);
    assert.equal(statusRes.status, 200);
    const statusData = (await statusRes.json()) as { needsSetup: boolean; hasAdmin: boolean };
    assert.equal(statusData.needsSetup, false);
    assert.equal(statusData.hasAdmin, true);

    const lockedSetup = await fetch(`${srv.baseUrl}/api/admin/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Attacker',
        email: 'evil@example.com',
        password: 'password123',
      }),
    });
    assert.equal(lockedSetup.status, 403);

    const adminLoginRes = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'youseftawfi454@gmail.com',
        password: 'yousef67890',
      }),
    });
    assert.equal(adminLoginRes.status, 200);
    const setupData = (await adminLoginRes.json()) as { token: string; user: any };
    assert.equal(setupData.user.role, 'admin');
    assert.equal(setupData.user.is_active, true);

    // 4. Admin creates product, toggles stock to Out of Stock, then verifies order rejection
    const createProdRes = await fetch(`${srv.baseUrl}/api/admin/products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${setupData.token}`,
      },
      body: JSON.stringify({
        name_en: 'Test Workstation Z2',
        name_ar: 'وركستيشن Z2',
        category: 'workstations',
        brand: 'HP',
        condition: 'New',
        price_egp: 45000,
        in_stock: true,
      }),
    });
    assert.equal(createProdRes.status, 201);
    const createdProd = ((await createProdRes.json()) as { product: any }).product;

    // Toggle to out of stock
    const toggleRes = await fetch(`${srv.baseUrl}/api/admin/products/${createdProd.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${setupData.token}`,
      },
      body: JSON.stringify({ in_stock: false }),
    });
    assert.equal(toggleRes.status, 200);
    const toggledProd = ((await toggleRes.json()) as { product: any }).product;
    assert.equal(toggledProd.in_stock, false);

    // Ordering out-of-stock item fails with 409
    const oosOrderRes = await fetch(`${srv.baseUrl}/api/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${regData.token}`,
      },
      body: JSON.stringify({
        customerName: 'Karim Hassan',
        customerPhone: '01012345678',
        city: 'Cairo',
        address: 'Maadi, Street 9, Bldg 2',
        paymentMethod: 'cod',
        items: [{ productId: createdProd.id, quantity: 1 }],
      }),
    });
    assert.equal(oosOrderRes.status, 409);

    // Delete test product
    const delRes = await fetch(`${srv.baseUrl}/api/admin/products/${createdProd.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${setupData.token}` },
    });
    assert.equal(delRes.status, 200);

    // 5. Public & Admin Payment Methods API + Visa/Mastercard & InstaPay order checks
    const publicPmRes = await fetch(`${srv.baseUrl}/api/payment-methods`);
    assert.equal(publicPmRes.status, 200);
    const publicPmData = (await publicPmRes.json()) as { paymentMethods: any[] };
    const activeCodes = publicPmData.paymentMethods.map((m) => m.code);
    assert.ok(activeCodes.includes('instapay'));
    assert.ok(activeCodes.includes('visa_mastercard'));
    assert.ok(activeCodes.includes('cod'));
    assert.ok(!activeCodes.includes('mobile_wallet'));

    // Admin creates & toggles custom payment method
    const createPmRes = await fetch(`${srv.baseUrl}/api/admin/payment-methods`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${setupData.token}`,
      },
      body: JSON.stringify({
        code: 'bank_transfer',
        name_en: 'CIB Bank Transfer',
        name_ar: 'تحويل بنكي CIB',
        account_label_en: 'IBAN',
        account_value: 'EG12000011112222',
        icon_type: 'custom',
        requires_tx_ref: true,
        is_active: true,
      }),
    });
    assert.equal(createPmRes.status, 201);
    const createdPm = ((await createPmRes.json()) as { paymentMethod: any }).paymentMethod;

    // Deactivating hides from public /api/payment-methods
    const disablePmRes = await fetch(`${srv.baseUrl}/api/admin/payment-methods/${createdPm.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${setupData.token}`,
      },
      body: JSON.stringify({ is_active: false }),
    });
    assert.equal(disablePmRes.status, 200);

    const publicPmAfterDisable = (await (await fetch(`${srv.baseUrl}/api/payment-methods`)).json()) as {
      paymentMethods: any[];
    };
    assert.ok(!publicPmAfterDisable.paymentMethods.some((m) => m.code === 'bank_transfer'));

    const delPmRes = await fetch(`${srv.baseUrl}/api/admin/payment-methods/${createdPm.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${setupData.token}` },
    });
    assert.equal(delPmRes.status, 200);

    // Reject legacy mobile_wallet and full card PAN/CVV submissions
    const inStockProduct = prodsData.products.find((p) => p.in_stock);
    const rejectedWalletOrder = await fetch(`${srv.baseUrl}/api/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${regData.token}`,
      },
      body: JSON.stringify({
        customerName: 'Karim Hassan',
        customerPhone: '01012345678',
        city: 'Cairo',
        address: 'Maadi, Street 9, Bldg 2',
        paymentMethod: 'mobile_wallet',
        paymentSenderPhone: '01099887766',
        items: [{ productId: inStockProduct.id, quantity: 1 }],
      }),
    });
    assert.equal(rejectedWalletOrder.status, 400);

    const rejectedPanOrder = await fetch(`${srv.baseUrl}/api/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${regData.token}`,
      },
      body: JSON.stringify({
        customerName: 'Karim Hassan',
        customerPhone: '01012345678',
        city: 'Cairo',
        address: 'Maadi, Street 9, Bldg 2',
        paymentMethod: 'visa_mastercard',
        paymentSenderName: 'Karim Hassan',
        cardNumber: '4111111111111111',
        items: [{ productId: inStockProduct.id, quantity: 1 }],
      }),
    });
    assert.equal(rejectedPanOrder.status, 400);

    // Place valid Visa/Mastercard order (masked last4 only)
    const validOrderRes = await fetch(`${srv.baseUrl}/api/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${regData.token}`,
      },
      body: JSON.stringify({
        customerName: 'Karim Hassan',
        customerPhone: '01012345678',
        city: 'Cairo',
        address: 'Maadi, Street 9, Bldg 2',
        paymentMethod: 'visa_mastercard',
        paymentSenderName: 'Karim Hassan',
        cardLast4: '4242',
        txReference: 'AUTH-9988',
        items: [{ productId: inStockProduct.id, quantity: 1 }],
      }),
    });
    assert.equal(validOrderRes.status, 201);
    const orderData = (await validOrderRes.json()) as { order: any };
    assert.equal(orderData.order.payment_method, 'visa_mastercard');
    assert.equal(orderData.order.wallet_provider, '****4242');
    assert.ok(String(orderData.order.order_code).startsWith('PZ-'));

    // 6. Customer sends chat message & Admin replies
    const chatSend = await fetch(`${srv.baseUrl}/api/chat/send`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${regData.token}`,
      },
      body: JSON.stringify({
        customerName: 'Karim Hassan',
        senderType: 'customer',
        messageText: 'Hello, checking my order status',
      }),
    });
    assert.equal(chatSend.status, 201);
    const chatData = (await chatSend.json()) as { roomCode: string };

    const adminReply = await fetch(`${srv.baseUrl}/api/chat/send`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${setupData.token}`,
      },
      body: JSON.stringify({
        roomCode: chatData.roomCode,
        senderType: 'staff',
        messageText: 'Confirmed! Shipping today.',
      }),
    });
    assert.equal(adminReply.status, 201);

    const historyRes = await fetch(
      `${srv.baseUrl}/api/chat/messages?roomCode=${encodeURIComponent(chatData.roomCode)}`
    );
    const historyData = (await historyRes.json()) as { messages: any[] };
    assert.equal(historyData.messages.length, 2);

    // 7. Staff security, CRUD, suspension, password reset, and admin-protection checks
    // Guest & customer blocked from /api/admin/staff
    assert.equal((await fetch(`${srv.baseUrl}/api/admin/staff`)).status, 401);
    assert.equal(
      (
        await fetch(`${srv.baseUrl}/api/admin/staff`, {
          headers: { Authorization: `Bearer ${regData.token}` },
        })
      ).status,
      403
    );

    const createStaffRes = await fetch(`${srv.baseUrl}/api/admin/staff`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${setupData.token}`,
      },
      body: JSON.stringify({
        name: 'Sara Support',
        email: 'sara.staff@betarstore.com',
        phone: '01098765432',
        password: 'staffpassword123',
      }),
    });
    assert.equal(createStaffRes.status, 201);
    const createdStaff = ((await createStaffRes.json()) as { member: any }).member;
    assert.equal(createdStaff.role, 'staff');
    assert.equal(createdStaff.is_active, true);
    assert.equal(createdStaff.password_hash, undefined);

    // Duplicate email rejected with 409
    const dupStaffRes = await fetch(`${srv.baseUrl}/api/admin/staff`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${setupData.token}`,
      },
      body: JSON.stringify({
        name: 'Duplicate Sara',
        email: 'sara.staff@betarstore.com',
        password: 'anotherpassword',
      }),
    });
    assert.equal(dupStaffRes.status, 409);

    // Admin lists staff accounts cleanly (no password_hash)
    const listStaffRes = await fetch(`${srv.baseUrl}/api/admin/staff`, {
      headers: { Authorization: `Bearer ${setupData.token}` },
    });
    assert.equal(listStaffRes.status, 200);
    const listStaffData = (await listStaffRes.json()) as { staff: any[] };
    assert.equal(listStaffData.staff.length, 1);
    assert.equal(listStaffData.staff[0].password_hash, undefined);

    // Cannot modify or delete admin account via /api/admin/staff/:id
    const modAdminRes = await fetch(`${srv.baseUrl}/api/admin/staff/${setupData.user.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${setupData.token}`,
      },
      body: JSON.stringify({ is_active: false }),
    });
    assert.equal(modAdminRes.status, 403);

    const delAdminRes = await fetch(`${srv.baseUrl}/api/admin/staff/${setupData.user.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${setupData.token}` },
    });
    assert.equal(delAdminRes.status, 403);

    const staffLoginRes = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'sara.staff@betarstore.com',
        password: 'staffpassword123',
      }),
    });
    assert.equal(staffLoginRes.status, 200);
    const staffLoginData = (await staffLoginRes.json()) as { token: string; user: any };
    assert.equal(staffLoginData.user.role, 'staff');
    assert.equal(staffLoginData.user.is_active, true);

    // Staff cannot manage other staff accounts (admin only)
    const staffListByStaff = await fetch(`${srv.baseUrl}/api/admin/staff`, {
      headers: { Authorization: `Bearer ${staffLoginData.token}` },
    });
    assert.equal(staffListByStaff.status, 403);

    // Staff can list chat rooms and reply to customer
    const roomsRes = await fetch(`${srv.baseUrl}/api/chat/rooms`, {
      headers: { Authorization: `Bearer ${staffLoginData.token}` },
    });
    assert.equal(roomsRes.status, 200);
    const roomsData = (await roomsRes.json()) as { rooms: any[] };
    assert.ok(roomsData.rooms.some((r) => r.room_code === chatData.roomCode));

    const staffReplyRes = await fetch(`${srv.baseUrl}/api/chat/send`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${staffLoginData.token}`,
      },
      body: JSON.stringify({
        roomCode: chatData.roomCode,
        senderType: 'staff',
        messageText: 'Staff verified tracking number.',
      }),
    });
    assert.equal(staffReplyRes.status, 201);

    // Suspend staff -> login blocked (403) AND active JWT rejected (403)
    const suspendRes = await fetch(`${srv.baseUrl}/api/admin/staff/${createdStaff.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${setupData.token}`,
      },
      body: JSON.stringify({ is_active: false }),
    });
    assert.equal(suspendRes.status, 200);
    assert.equal(((await suspendRes.json()) as { member: any }).member.is_active, false);

    const suspendedRoomsRes = await fetch(`${srv.baseUrl}/api/chat/rooms`, {
      headers: { Authorization: `Bearer ${staffLoginData.token}` },
    });
    assert.equal(suspendedRoomsRes.status, 403);

    const suspendedLoginRes = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'sara.staff@betarstore.com',
        password: 'staffpassword123',
      }),
    });
    assert.equal(suspendedLoginRes.status, 403);

    // Re-enable staff and reset password -> old password fails (401), new password succeeds (200)
    const reactivateRes = await fetch(`${srv.baseUrl}/api/admin/staff/${createdStaff.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${setupData.token}`,
      },
      body: JSON.stringify({ is_active: true, password: 'newstaffpass99' }),
    });
    assert.equal(reactivateRes.status, 200);

    const oldPassLogin = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'sara.staff@betarstore.com',
        password: 'staffpassword123',
      }),
    });
    assert.equal(oldPassLogin.status, 401);

    const newPassLogin = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'sara.staff@betarstore.com',
        password: 'newstaffpass99',
      }),
    });
    assert.equal(newPassLogin.status, 200);
    const activeStaffToken = ((await newPassLogin.json()) as { token: string }).token;

    // 8. Staff creates product with hardware specs -> auto-calculated benchmark, then manual override via PATCH
    const benchProdRes = await fetch(`${srv.baseUrl}/api/admin/products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${activeStaffToken}`,
      },
      body: JSON.stringify({
        name_en: 'Lenovo Legion Pro 5',
        name_ar: 'لينوفو ليجن برو 5',
        category: 'laptops',
        brand: 'Lenovo',
        condition: 'New',
        price_egp: 78000,
        cpu: 'AMD Ryzen 9 7945HX',
        gpu: 'NVIDIA RTX 4070 8GB',
        ram_gb: 32,
        storage_gb: 1024,
        refresh_hz: 240,
      }),
    });
    assert.equal(benchProdRes.status, 201);
    const benchProd = ((await benchProdRes.json()) as { product: any }).product;
    assert.ok(benchProd.benchmark_score >= 85);
    assert.equal(benchProd.performance_tier, 'Flagship');

    const patchBenchRes = await fetch(`${srv.baseUrl}/api/admin/products/${benchProd.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${activeStaffToken}`,
      },
      body: JSON.stringify({
        benchmark_score: 77,
      }),
    });
    assert.equal(patchBenchRes.status, 200);
    const patchedBench = ((await patchBenchRes.json()) as { product: any }).product;
    assert.equal(patchedBench.benchmark_score, 77);
    assert.equal(patchedBench.performance_tier, 'High-End');

    // 9. Guest starts chat, then logs in / registers -> chat room binds to user_id
    const guestChatRes = await fetch(`${srv.baseUrl}/api/chat/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Guest Mona',
        senderType: 'customer',
        messageText: 'Can I reserve a monitor?',
      }),
    });
    assert.equal(guestChatRes.status, 201);
    const guestChatData = (await guestChatRes.json()) as { roomCode: string };

    const regWithRoom = await fetch(`${srv.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Mona Adel',
        phone: '01122334455',
        email: 'mona@example.com',
        password: 'password123',
        guestRoomCode: guestChatData.roomCode,
      }),
    });
    assert.equal(regWithRoom.status, 201);
    const monaAuth = (await regWithRoom.json()) as { token: string };

    const monaChatRes = await fetch(`${srv.baseUrl}/api/chat/messages`, {
      headers: { Authorization: `Bearer ${monaAuth.token}` },
    });
    assert.equal(monaChatRes.status, 200);
    const monaChatData = (await monaChatRes.json()) as { room: any; messages: any[] };
    assert.equal(monaChatData.room.room_code, guestChatData.roomCode);
    assert.equal(monaChatData.messages.length, 1);

    // 10. Admin deletes staff account -> subsequent access & login fail
    const delStaffRes = await fetch(`${srv.baseUrl}/api/admin/staff/${createdStaff.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${setupData.token}` },
    });
    assert.equal(delStaffRes.status, 200);

    const deletedStaffCheck = await fetch(`${srv.baseUrl}/api/chat/rooms`, {
      headers: { Authorization: `Bearer ${activeStaffToken}` },
    });
    assert.equal(deletedStaffCheck.status, 401);

    // 11. Granular staff permissions enforcement & Customers CRM endpoint
    const permStaffRes = await fetch(`${srv.baseUrl}/api/admin/staff`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${setupData.token}`,
      },
      body: JSON.stringify({
        name: 'Tarek Restricted',
        email: 'tarek.staff@pczonestore.com',
        phone: '01033445566',
        password: 'tarekpassword123',
        permissions: {
          manage_products: true,
          manage_orders: true,
          manage_chat: false,
          view_customers: true,
          manage_payments: false,
          manage_staff: false,
        },
      }),
    });
    assert.equal(permStaffRes.status, 201);
    const permStaff = ((await permStaffRes.json()) as { member: any }).member;
    assert.equal(permStaff.permissions.manage_chat, false);
    assert.equal(permStaff.permissions.manage_products, true);

    const tarekLogin = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'tarek.staff@pczonestore.com',
        password: 'tarekpassword123',
      }),
    });
    const tarekToken = ((await tarekLogin.json()) as { token: string }).token;

    // Allowed: CRM customers & orders & overview
    const crmRes = await fetch(`${srv.baseUrl}/api/admin/customers`, {
      headers: { Authorization: `Bearer ${tarekToken}` },
    });
    assert.equal(crmRes.status, 200);
    const crmData = (await crmRes.json()) as { customers: any[] };
    assert.ok(crmData.customers.some((c) => c.email === 'karim@example.com'));

    const overviewRes = await fetch(`${srv.baseUrl}/api/admin/overview`, {
      headers: { Authorization: `Bearer ${tarekToken}` },
    });
    assert.equal(overviewRes.status, 200);
    const overviewData = (await overviewRes.json()) as { summary: any; alerts: any[] };
    assert.ok(overviewData.summary.totalProducts >= 10);

    // Denied: chat rooms & payment methods & staff management
    assert.equal(
      (
        await fetch(`${srv.baseUrl}/api/chat/rooms`, {
          headers: { Authorization: `Bearer ${tarekToken}` },
        })
      ).status,
      403
    );
    assert.equal(
      (
        await fetch(`${srv.baseUrl}/api/admin/payment-methods`, {
          headers: { Authorization: `Bearer ${tarekToken}` },
        })
      ).status,
      403
    );

    // Admin revokes manage_products from Tarek -> creating product returns 403 immediately
    const revokeRes = await fetch(`${srv.baseUrl}/api/admin/staff/${permStaff.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${setupData.token}`,
      },
      body: JSON.stringify({
        permissions: {
          manage_products: false,
          manage_orders: true,
          manage_chat: false,
          view_customers: true,
        },
      }),
    });
    assert.equal(revokeRes.status, 200);

    const deniedProdRes = await fetch(`${srv.baseUrl}/api/admin/products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tarekToken}`,
      },
      body: JSON.stringify({
        name_en: 'Blocked Product',
        category: 'laptops',
        brand: 'Dell',
        price_egp: 19000,
      }),
    });
    assert.equal(deniedProdRes.status, 403);

    // 12. Site Config, Dynamic Categories & Brands, Visual Pages, Web Push & Notifications
    const cfgRes = await fetch(`${srv.baseUrl}/api/site-config`);
    assert.equal(cfgRes.status, 200);
    const cfgData = (await cfgRes.json()) as {
      settings: any;
      categories: any[];
      brands: any[];
      pages: any[];
    };
    assert.ok(cfgData.settings.store_name_en);
    assert.ok(cfgData.categories.some((c) => c.slug === 'vga'));
    assert.ok(cfgData.brands.some((b) => b.slug === 'lenovo'));
    assert.ok(cfgData.pages.some((p) => p.slug === 'about'));

    // Dynamic VGA category filter returns RTX/Radeon cards (not laptops)
    const vgaProdsRes = await fetch(`${srv.baseUrl}/api/products?category=vga`);
    assert.equal(vgaProdsRes.status, 200);
    const vgaProdsData = (await vgaProdsRes.json()) as { products: any[] };
    assert.ok(vgaProdsData.products.length >= 1);
    assert.ok(vgaProdsData.products.every((p) => p.category !== 'laptops'));

    // Admin creates and edits a custom category
    const newCatRes = await fetch(`${srv.baseUrl}/api/admin/categories`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${setupData.token}`,
      },
      body: JSON.stringify({
        name_ar: 'وحدات تبريد مائي',
        name_en: 'Liquid Coolers',
        slug: '/category/coolers',
        image_url: '/src/assets/images/hardware_gpu_ssd_studio_1796425695862.jpg',
        filter_category: 'coolers',
      }),
    });
    assert.equal(newCatRes.status, 201);
    const newCat = ((await newCatRes.json()) as { category: any }).category;
    assert.equal(newCat.route_path, '/category/coolers');

    const editCatRes = await fetch(`${srv.baseUrl}/api/admin/categories/${newCat.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${setupData.token}`,
      },
      body: JSON.stringify({ name_ar: 'تبريد مائي وهوائي' }),
    });
    assert.equal(editCatRes.status, 200);
    assert.equal(((await editCatRes.json()) as { category: any }).category.name_ar, 'تبريد مائي وهوائي');

    // Admin creates and edits a Brand
    const newBrandRes = await fetch(`${srv.baseUrl}/api/admin/brands`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${setupData.token}`,
      },
      body: JSON.stringify({
        name_ar: 'إنفيديا NVIDIA',
        name_en: 'NVIDIA',
        description_ar: 'بطاقات رسومات GeForce RTX الاحترافية',
        slug: '/mark/nvidia',
      }),
    });
    assert.equal(newBrandRes.status, 201);
    const newBrand = ((await newBrandRes.json()) as { brand: any }).brand;
    assert.equal(newBrand.route_path, '/mark/nvidia');

    const editBrandRes = await fetch(`${srv.baseUrl}/api/admin/brands/${newBrand.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${setupData.token}`,
      },
      body: JSON.stringify({ description_ar: 'أقوى معالجات الرسوميات في العالم' }),
    });
    assert.equal(editBrandRes.status, 200);
    assert.equal(
      ((await editBrandRes.json()) as { brand: any }).brand.description_ar,
      'أقوى معالجات الرسوميات في العالم'
    );

    // Admin creates a custom Visual Builder page & fetches it publicly
    const newPageRes = await fetch(`${srv.baseUrl}/api/admin/pages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${setupData.token}`,
      },
      body: JSON.stringify({
        slug: 'warranty-vip',
        title_ar: 'باقات الضمان VIP',
        title_en: 'VIP Warranty Plans',
        blocks: [
          {
            id: 'blk-1',
            type: 'pricing_grid',
            heading_ar: 'خطط الصيانة',
            heading_en: 'Care Plans',
            body_ar: 'اختر الخطة المناسبة',
            body_en: 'Pick a plan',
            bg_color: '#ffffff',
            text_color: '#0f172a',
            font_size: 'lg',
            font_weight: 'bold',
            text_align: 'center',
            pricing_items: [
              {
                id: 'p1',
                title_ar: 'باقة سنة',
                title_en: '1-Year Care',
                price_text: '950 EGP',
                features_ar: 'صيانة وتنظيف مجاني',
                features_en: 'Free maintenance',
                cta_label_ar: 'احجز الآن',
                cta_label_en: 'Book Now',
                cta_link: '/',
                highlight_color: '#1CA3EC',
              },
            ],
          },
        ],
      }),
    });
    assert.equal(newPageRes.status, 201);

    const pubPageRes = await fetch(`${srv.baseUrl}/api/pages/warranty-vip`);
    assert.equal(pubPageRes.status, 200);
    const pubPageData = (await pubPageRes.json()) as { page: any };
    assert.equal(pubPageData.page.blocks.length, 1);

    // Site settings update
    const updSettingsRes = await fetch(`${srv.baseUrl}/api/admin/site-settings`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${setupData.token}`,
      },
      body: JSON.stringify({
        store_name_ar: 'متجر بي سي زون برو',
        pc_builder_enabled: false,
        primary_color: '#0B1D36',
      }),
    });
    assert.equal(updSettingsRes.status, 200);
    const updSettingsData = (await updSettingsRes.json()) as { settings: any };
    assert.equal(updSettingsData.settings.pc_builder_enabled, false);
    assert.equal(updSettingsData.settings.primary_color, '#0B1D36');

    // Web Push VAPID + notifications polling + test trigger
    const vapidRes = await fetch(`${srv.baseUrl}/api/push/vapid-public-key`);
    assert.equal(vapidRes.status, 200);
    const vapidData = (await vapidRes.json()) as { publicKey: string };
    assert.ok(vapidData.publicKey.length > 20);

    const testPushRes = await fetch(`${srv.baseUrl}/api/admin/push/test`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${setupData.token}`,
      },
      body: JSON.stringify({ titleAr: 'اختبار التنبيهات' }),
    });
    assert.equal(testPushRes.status, 201);

    const pollRes = await fetch(`${srv.baseUrl}/api/notifications/poll`, {
      headers: { Authorization: `Bearer ${setupData.token}` },
    });
    assert.equal(pollRes.status, 200);
    const pollData = (await pollRes.json()) as { notifications: any[]; unreadCount: number };
    assert.ok(pollData.notifications.some((n) => n.title_ar === 'اختبار التنبيهات'));
    assert.ok(pollData.unreadCount >= 1);

    // 13. Separated Payments Log & Status Review + Permission Enforcement
    assert.equal(
      (
        await fetch(`${srv.baseUrl}/api/admin/payments`, {
          headers: { Authorization: `Bearer ${tarekToken}` },
        })
      ).status,
      403
    );

    const adminPaymentsRes = await fetch(`${srv.baseUrl}/api/admin/payments`, {
      headers: { Authorization: `Bearer ${setupData.token}` },
    });
    assert.equal(adminPaymentsRes.status, 200);
    const adminPaymentsData = (await adminPaymentsRes.json()) as {
      ok: boolean;
      payments: any[];
      paymentMethods: any[];
      summary: any;
    };
    assert.equal(adminPaymentsData.ok, true);
    assert.ok(adminPaymentsData.payments.some((p) => p.id === orderData.order.id));
    assert.ok(adminPaymentsData.paymentMethods.some((m) => m.code === 'instapay'));
    assert.ok(adminPaymentsData.summary.prepaidCount >= 1);

    const reviewPaymentRes = await fetch(
      `${srv.baseUrl}/api/admin/payments/${orderData.order.id}/status`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${setupData.token}`,
        },
        body: JSON.stringify({ status: 'confirmed' }),
      }
    );
    assert.equal(reviewPaymentRes.status, 200);
    const reviewedPayment = (await reviewPaymentRes.json()) as { ok: boolean; order: any };
    assert.equal(reviewedPayment.ok, true);
    assert.equal(reviewedPayment.order.status, 'confirmed');

    // 14. Category Add -> Product Link -> Slug Rename Propagation -> Delete Detachment
    const linkProdRes = await fetch(`${srv.baseUrl}/api/admin/products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${setupData.token}`,
      },
      body: JSON.stringify({
        name_en: 'DeepCool AIO 360',
        name_ar: 'مبرد مائي 360',
        category: 'coolers',
        brand: 'DeepCool',
        condition: 'New',
        price_egp: 6500,
      }),
    });
    assert.equal(linkProdRes.status, 201);
    const linkProd = ((await linkProdRes.json()) as { product: any }).product;

    // Verify product_count in /api/admin/categories
    const adminCatsRes = await fetch(`${srv.baseUrl}/api/admin/categories`, {
      headers: { Authorization: `Bearer ${setupData.token}` },
    });
    assert.equal(adminCatsRes.status, 200);
    const adminCatsData = (await adminCatsRes.json()) as { ok: boolean; categories: any[] };
    assert.equal(adminCatsData.ok, true);
    const coolerCat = adminCatsData.categories.find((c) => c.id === newCat.id);
    assert.ok(coolerCat && coolerCat.product_count >= 1);

    // Rename category slug -> product's category propagates automatically
    const renameCatRes = await fetch(`${srv.baseUrl}/api/admin/categories/${newCat.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${setupData.token}`,
      },
      body: JSON.stringify({ slug: 'liquid_cooling' }),
    });
    assert.equal(renameCatRes.status, 200);

    const linkedProdAfterRename = (
      (await (await fetch(`${srv.baseUrl}/api/products/${linkProd.id}`)).json()) as { product: any }
    ).product;
    assert.equal(linkedProdAfterRename.category, 'liquid_cooling');

    // Delete category -> detaches product cleanly to 'uncategorized' instead of breaking/deleting product
    const delCatRes = await fetch(`${srv.baseUrl}/api/admin/categories/${newCat.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${setupData.token}` },
    });
    assert.equal(delCatRes.status, 200);
    const delCatData = (await delCatRes.json()) as { ok: boolean; affectedProductsCount: number };
    assert.equal(delCatData.ok, true);
    assert.equal(delCatData.affectedProductsCount, 1);

    const linkedProdAfterDelete = (
      (await (await fetch(`${srv.baseUrl}/api/products/${linkProd.id}`)).json()) as { product: any }
    ).product;
    assert.equal(linkedProdAfterDelete.category, 'uncategorized');

    // Clean up linked test product
    await fetch(`${srv.baseUrl}/api/admin/products/${linkProd.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${setupData.token}` },
    });

    // Unknown /api/* route strictly returns JSON 404 (not HTML)
    const unknownApiRes = await fetch(`${srv.baseUrl}/api/does-not-exist-xyz`);
    assert.equal(unknownApiRes.status, 404);
    assert.ok((unknownApiRes.headers.get('content-type') || '').includes('application/json'));
  } finally {
    await srv.close();
  }
});
