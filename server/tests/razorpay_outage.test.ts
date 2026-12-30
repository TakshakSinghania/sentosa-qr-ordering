import { describe, it, expect, beforeAll, beforeEach, afterAll, vi } from 'vitest';
import supertest from 'supertest';
import jwt from 'jsonwebtoken';

// Set before the app loads, so it builds a real client (mocked below) instead of using sandbox mode
const { createGatewayOrder } = vi.hoisted(() => {
  process.env.RAZORPAY_KEY_ID = 'rzp_test_outage';
  process.env.RAZORPAY_KEY_SECRET = 'outage-test-secret';
  process.env.RAZORPAY_MOCK_SANDBOX = 'false';
  return { createGatewayOrder: vi.fn() };
});

vi.mock('razorpay', () => ({
  default: class {
    orders = { create: createGatewayOrder };
  },
}));

import { app } from '../src/index.js';
import { config } from '../src/config/env.js';
import { prisma } from '../src/utils/prisma.js';

const request = supertest(app);
const phone = '+919999944444';

describe('Placing an order with real Razorpay keys', () => {
  let customerId: string;
  let placeOrder: () => supertest.Test;

  beforeAll(async () => {
    const restaurant = await prisma.restaurant.findUniqueOrThrow({
      where: { slug: 'demo-cafe' },
      include: { tables: true, menuItems: { where: { isAvailable: true, customizationGroups: { none: {} } } } },
    });
    const customer = await prisma.customer.upsert({
      where: { restaurantId_phone: { restaurantId: restaurant.id, phone } },
      update: {},
      create: { restaurantId: restaurant.id, phone, name: 'Outage Test' },
    });
    customerId = customer.id;
    const token = jwt.sign({ id: customerId, phone, role: 'CUSTOMER' }, config.jwtSecret);
    placeOrder = () =>
      request
        .post('/api/orders')
        .set('Authorization', `Bearer ${token}`)
        .send({
          restaurantSlug: 'demo-cafe',
          tableToken: restaurant.tables[0].token,
          items: [{ menuItemId: restaurant.menuItems[0].id, quantity: 1 }],
        });
  });

  beforeEach(async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await prisma.order.deleteMany({ where: { customerId } });
  });

  afterAll(async () => {
    await prisma.order.deleteMany({ where: { customerId } });
    await prisma.customer.delete({ where: { id: customerId } });
    await prisma.$disconnect();
  });

  it('shows an error and saves no order when Razorpay is down', async () => {
    createGatewayOrder.mockRejectedValueOnce(new Error('connect ETIMEDOUT'));

    const res = await placeOrder();
    expect(res.status).toBe(503);
    expect(res.body.error).toMatch(/payment/i);
    expect(res.body.error).not.toContain('ETIMEDOUT');
    expect(await prisma.order.count({ where: { customerId } })).toBe(0);
  });

  it('returns the real Razorpay order when it works', async () => {
    createGatewayOrder.mockResolvedValueOnce({ id: 'order_real', amount: 10000, currency: 'INR' });

    const res = await placeOrder();
    expect(res.status).toBe(201);
    expect(res.body.razorpay).toMatchObject({ gatewayOrderId: 'order_real', isSandboxMock: false });
  });
});
