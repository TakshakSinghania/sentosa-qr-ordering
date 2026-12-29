import crypto from 'crypto';
import { describe, it, expect, beforeAll, beforeEach, afterEach, afterAll, vi } from 'vitest';
import supertest from 'supertest';
import { app } from '../src/index.js';
import { config } from '../src/config/env.js';
import { prisma } from '../src/utils/prisma.js';
import * as realtime from '../src/services/realtime.js';

const request = supertest(app);
const orderToken = 'ord_cancelled_payment_test';
const razorpayOrderId = 'order_cancelled_payment_test';
const razorpayPaymentId = 'pay_cancelled_payment_test';

const sign = (body: string, secret: string) => crypto.createHmac('sha256', secret).update(body).digest('hex');

const verify = () =>
  request.post('/api/payments/verify').send({
    orderToken,
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature: sign(`${razorpayOrderId}|${razorpayPaymentId}`, config.razorpay.keySecret),
  });

const sendWebhook = () => {
  const body = JSON.stringify({
    event: 'payment.captured',
    payload: { payment: { entity: { id: razorpayPaymentId, order_id: razorpayOrderId, amount: 10000, currency: 'INR' } } },
  });
  return request
    .post('/api/payments/webhook')
    .set('Content-Type', 'application/json')
    .set('x-razorpay-signature', sign(body, config.razorpay.webhookSecret))
    .send(body);
};

const getOrder = () =>
  prisma.order.findUniqueOrThrow({ where: { orderToken }, include: { payments: true } });
const cancel = () => prisma.order.update({ where: { orderToken }, data: { status: 'CANCELLED' } });

describe('A payment for a cancelled order', () => {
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
        payments: { create: { restaurantId, gatewayOrderId: razorpayOrderId, amount: 100 } },
      },
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await prisma.order.deleteMany({ where: { orderToken } });
    await prisma.$disconnect();
  });

  it('is recorded, but the order stays cancelled and is not sent to the kitchen', async () => {
    await cancel();
    const newOrder = vi.spyOn(realtime, 'notifyNewOrder');

    const res = await verify();
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('CANCELLED');
    expect(newOrder).not.toHaveBeenCalled();

    const order = await getOrder();
    expect(order.status).toBe('CANCELLED');
    expect(order.paymentStatus).toBe('COMPLETED');
    expect(order.payments[0].status).toBe('SUCCESS');
  });

  it('does not bring the order back when staff cancel it during the webhook', async () => {
    const beforeCancel = await prisma.payment.findFirstOrThrow({
      where: { gatewayOrderId: razorpayOrderId },
      include: { order: true },
    });
    await cancel();
    // Hand the webhook the order as it was just before staff cancelled it. vi.spyOn can't restore Prisma's methods.
    const payments = prisma.payment as any;
    const findFirst = payments.findFirst;
    payments.findFirst = async () => {
      payments.findFirst = findFirst;
      return beforeCancel;
    };
    const newOrder = vi.spyOn(realtime, 'notifyNewOrder');

    expect((await sendWebhook()).status).toBe(200);
    expect((await getOrder()).status).toBe('CANCELLED');
    expect(newOrder).not.toHaveBeenCalled();
  });

  it.each([
    ['verify', verify],
    ['webhook', sendWebhook],
  ])('still confirms an open order through %s', async (_name, pay) => {
    const newOrder = vi.spyOn(realtime, 'notifyNewOrder');

    expect((await pay()).status).toBe(200);

    const order = await getOrder();
    expect(order.status).toBe('CONFIRMED');
    expect(order.paymentStatus).toBe('COMPLETED');
    expect(newOrder).toHaveBeenCalledOnce();
  });
});
