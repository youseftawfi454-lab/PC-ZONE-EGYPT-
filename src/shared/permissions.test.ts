import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ADMIN_FULL_PERMISSIONS,
  DEFAULT_STAFF_PERMISSIONS,
  aggregateCustomersCrm,
  getOrderStatusMeta,
  hasPermission,
  normalizePermissions,
} from './permissions';

test('normalizePermissions grants all permissions to admin and restricts customer', () => {
  const adminPerms = normalizePermissions('{}', 'admin');
  assert.deepEqual(adminPerms, ADMIN_FULL_PERMISSIONS);

  const custPerms = normalizePermissions(JSON.stringify({ manage_products: true }), 'customer');
  assert.equal(custPerms.manage_products, false);
  assert.equal(custPerms.manage_staff, false);
});

test('normalizePermissions parses staff permissions with safe defaults', () => {
  const defPerms = normalizePermissions('', 'staff');
  assert.deepEqual(defPerms, DEFAULT_STAFF_PERMISSIONS);

  const customPerms = normalizePermissions(
    JSON.stringify({ manage_products: false, manage_payments: true }),
    'staff'
  );
  assert.equal(customPerms.manage_products, false);
  assert.equal(customPerms.manage_payments, true);
  assert.equal(customPerms.manage_orders, true);
  assert.equal(customPerms.manage_staff, false);
});

test('hasPermission enforces active status, role, and individual staff flags', () => {
  assert.equal(hasPermission(null, 'manage_products'), false);
  assert.equal(
    hasPermission({ role: 'admin', is_active: true, permissions: {} }, 'manage_staff'),
    true
  );
  assert.equal(
    hasPermission({ role: 'admin', is_active: false, permissions: {} }, 'manage_products'),
    false
  );
  assert.equal(
    hasPermission(
      {
        role: 'staff',
        is_active: true,
        permissions: { manage_products: true, manage_orders: false, manage_staff: false },
      },
      'manage_products'
    ),
    true
  );
  assert.equal(
    hasPermission(
      {
        role: 'staff',
        is_active: true,
        permissions: { manage_products: true, manage_orders: false },
      },
      'manage_orders'
    ),
    false
  );
});

test('aggregateCustomersCrm merges registered users and guest orders without double-counting cancelled orders', () => {
  const users = [
    {
      id: 10,
      name: 'Ahmed Ali',
      phone: '01012345678',
      email: 'ahmed@example.com',
      default_address: 'Nasr City, Cairo',
    },
  ];
  const orders = [
    {
      id: 1,
      order_code: 'PZ-1001',
      user_id: 10,
      customer_name: 'Ahmed Ali',
      customer_phone: '01012345678',
      customer_email: 'ahmed@example.com',
      city: 'Cairo',
      address: 'Nasr City',
      payment_method: 'instapay',
      total_egp: 15000,
      status: 'delivered',
      created_at: '2026-12-01T10:00:00Z',
    },
    {
      id: 2,
      order_code: 'PZ-1002',
      user_id: 10,
      customer_name: 'Ahmed Ali',
      customer_phone: '01012345678',
      customer_email: 'ahmed@example.com',
      city: 'Cairo',
      address: 'Nasr City',
      payment_method: 'cod',
      total_egp: 5000,
      status: 'cancelled',
      created_at: '2026-12-02T10:00:00Z',
    },
    {
      id: 3,
      order_code: 'PZ-1003',
      user_id: null,
      customer_name: 'Guest Nour',
      customer_phone: '01199887766',
      customer_email: '',
      city: 'Giza',
      address: 'Dokki',
      payment_method: 'cod',
      total_egp: 22000,
      status: 'shipped',
      created_at: '2026-12-03T10:00:00Z',
    },
  ];
  const rooms = [
    { room_code: 'ROOM-AHMED', user_id: 10, customer_phone: '01012345678' },
  ];

  const crm = aggregateCustomersCrm(users, orders, rooms);
  assert.equal(crm.length, 2);
  assert.equal(crm[0].name, 'Guest Nour');
  assert.equal(crm[0].totalSpentEgp, 22000);
  assert.equal(crm[1].name, 'Ahmed Ali');
  assert.equal(crm[1].orderCount, 2);
  assert.equal(crm[1].totalSpentEgp, 15000);
  assert.equal(crm[1].chatRoomCode, 'ROOM-AHMED');
});

test('getOrderStatusMeta maps backend status codes to Arabic labels', () => {
  assert.equal(getOrderStatusMeta('pending').labelAr, 'جديد');
  assert.equal(getOrderStatusMeta('confirmed').labelAr, 'قيد التجهيز');
  assert.equal(getOrderStatusMeta('shipped').labelAr, 'قيد الشحن / لم يصل بعد');
  assert.equal(getOrderStatusMeta('delivered').labelAr, 'مكتمل');
  assert.equal(getOrderStatusMeta('cancelled').labelAr, 'ملغي');
});
