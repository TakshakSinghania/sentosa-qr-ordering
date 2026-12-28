import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import supertest from 'supertest';
import { app } from '../src/index.js';
import { config } from '../src/config/env.js';
import { prisma } from '../src/utils/prisma.js';

const request = supertest(app);

describe('POST /api/payments/sandbox-simulate', () => {
  const originalMockSandbox = config.razorpay.mockSandbox;
  const orderToken = 'ord_sandbox_payment_test';
  let restaurantId: string;
  let tableId: string;

  beforeAll(async () => {
    const restaurant = await prisma.restaurant.findUniqueOrThrow({
      where: { slug: 'demo-cafe' },
      include: { tables: true },
    });
    restaurantId = restaurant.id;
    tableId = restaurant.tables[0].id;
  });

  beforeEach(async () => {
    await prisma.order.deleteMany({ where: { orderToken } });
    await prisma.order.create({
      data: {
        orderNumber: 0,
        orderToken,
        restaurantId,
        tableId,
        subtotal: 100,
        taxAmount: 0,
        totalAmount: 100,
        payments: {
          create: { restaurantId, gatewayOrderId: 'order_sandbox_payment_test', amount: 100 },
        },
      },
    });
  });

  afterAll(async () => {
    config.razorpay.mockSandbox = originalMockSandbox;
    await prisma.order.deleteMany({ where: { orderToken } });
    await prisma.$disconnect();
  });

  it('refuses and leaves the order unpaid when sandbox mode is off', async () => {
    config.razorpay.mockSandbox = false;

    const res = await request.post('/api/payments/sandbox-simulate').send({ orderToken });
    expect(res.status).toBe(403);

    const order = await prisma.order.findUniqueOrThrow({
      where: { orderToken },
      include: { payments: true },
    });
    expect(order.status).toBe('PENDING');
    expect(order.paymentStatus).toBe('PENDING');
    expect(order.payments[0].status).toBe('PENDING');
  });

  it('still confirms the order in sandbox mode', async () => {
    config.razorpay.mockSandbox = true;

    const res = await request.post('/api/payments/sandbox-simulate').send({ orderToken });
    expect(res.status).toBe(200);

    const order = await prisma.order.findUniqueOrThrow({ where: { orderToken } });
    expect(order.status).toBe('CONFIRMED');
    expect(order.paymentStatus).toBe('COMPLETED');
  });
});
