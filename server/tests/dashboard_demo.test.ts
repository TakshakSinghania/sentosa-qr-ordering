import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import supertest from 'supertest';
import jwt from 'jsonwebtoken';
import { app } from '../src/index.js';
import router from '../src/routes/index.js';
import { config } from '../src/config/env.js';
import { prisma } from '../src/utils/prisma.js';
import { kitchenRoom } from '../src/services/realtime.js';

const request = supertest(app);
const READABLE = ['/orders/live', '/orders/history', '/waiter-requests', '/menu', '/analytics'];
const PRIVATE = ['Zelda Private', '+919812345678', 'Leave it with Zelda', 'No nuts for Zelda', 'ord_trk_private_zelda_0001', 'pay_private_zelda', 'Zelda is at the door'];

describe('Dashboard demo (view only)', () => {
  let restaurantId: string;
  let orderId: string;
  let waiterId: string;
  let demo: string;
  let manager: string;

  const get = (path: string, token = demo) => request.get(`/api/admin${path}`).set('Authorization', `Bearer ${token}`);

  beforeAll(async () => {
    const restaurant = await prisma.restaurant.findUniqueOrThrow({ where: { slug: 'demo-cafe' }, include: { tables: true, menuItems: true } });
    restaurantId = restaurant.id;
    const tableId = restaurant.tables[0].id;
    const order = await prisma.order.create({
      data: {
        restaurantId, tableId, orderNumber: 987654, orderToken: PRIVATE[4], status: 'CONFIRMED', paymentStatus: 'COMPLETED',
        customerName: PRIVATE[0], customerPhone: PRIVATE[1], customerNote: PRIVATE[2], subtotal: 100, taxAmount: 5, totalAmount: 105,
        items: { create: { menuItemId: restaurant.menuItems[0].id, nameSnapshot: 'Flat White', priceSnapshot: 100, quantity: 1, itemTotal: 100, specialInstructions: PRIVATE[3] } },
        payments: { create: { restaurantId, amount: 105, gatewayOrderId: 'order_zelda', gatewayPaymentId: PRIVATE[5], status: 'COMPLETED' } },
      },
    });
    orderId = order.id;
    waiterId = (await prisma.waiterRequest.create({ data: { restaurantId, tableId, reason: PRIVATE[6], note: PRIVATE[6] } })).id;
    manager = jwt.sign({ id: 'm', restaurantId, email: 'm@x.co', name: 'M', role: 'MANAGER' }, config.jwtSecret);
    config.dashboardDemo = true;
    demo = (await request.post('/api/auth/demo')).body.token;
  });

  afterAll(async () => {
    config.dashboardDemo = false;
    await prisma.waiterRequest.delete({ where: { id: waiterId } });
    await prisma.order.delete({ where: { id: orderId } });
    await prisma.$disconnect();
  });

  it('opens and keeps a session without an account', async () => {
    expect((await request.get('/api/auth/demo')).body).toEqual({ enabled: true });
    const me = await request.get('/api/auth/me').set('Authorization', `Bearer ${demo}`);
    expect(me.status).toBe(200);
    expect(me.body.user.role).toBe('DEMO');
  });

  it('refuses every dashboard route except the readable ones', async () => {
    const layers = (router as any).stack.find((l: any) => l.name === 'router').handle.stack.filter((l: any) => l.route);
    expect(layers.length).toBeGreaterThan(30);
    for (const { route } of layers) {
      for (const method of Object.keys(route.methods)) {
        const path = route.path.replace(/:\w+/g, orderId);
        const res = await (request as any)[method](`/api/admin${path}`).set('Authorization', `Bearer ${demo}`).send({ status: 'CANCELLED', name: 'x' });
        expect([method, path, res.status]).toEqual([method, path, method === 'get' && READABLE.includes(path) ? 200 : 403]);
      }
    }
    expect((await prisma.order.findUniqueOrThrow({ where: { id: orderId } })).status).toBe('CONFIRMED');
  });

  it('never sends customer details, which a manager still gets', async () => {
    const read = async (token: string) =>
      JSON.stringify(await Promise.all(['/orders/live', '/orders/history?filter=all', '/waiter-requests'].map(async (p) => (await get(p, token)).body)));
    const seen = await read(demo);
    expect(seen).toContain('987654');
    expect(PRIVATE.filter((text) => seen.includes(text))).toEqual([]);
    const full = await read(manager);
    expect(PRIVATE.filter((text) => !full.includes(text))).toEqual([]);
  });

  it('does not reveal a customer through search', async () => {
    for (const term of ['Zelda', '9812345678']) {
      expect((await get(`/orders/history?filter=all&search=${term}`)).body).toEqual([]);
      expect((await get(`/orders/history?filter=all&search=${term}`, manager)).body).toHaveLength(1);
    }
    expect((await get('/orders/history?filter=all&search=987654')).body).toHaveLength(1);
  });

  it('opens the live kitchen feed only to staff', () => {
    expect(kitchenRoom(manager)).toBe(`restaurant:${restaurantId}`);
    for (const token of [demo, restaurantId, '', undefined, { role: 'MANAGER' }, jwt.sign({ restaurantId, role: 'CUSTOMER' }, config.jwtSecret), jwt.sign({ restaurantId, role: 'MANAGER' }, 'wrong-secret')]) {
      expect(kitchenRoom(token)).toBeNull();
    }
  });

  it('stops at once when it is switched off, even for a session already open', async () => {
    config.dashboardDemo = false;
    expect((await request.get('/api/auth/demo')).body).toEqual({ enabled: false });
    expect((await request.post('/api/auth/demo')).status).toBe(404);
    expect((await get('/orders/live')).status).toBe(403);
    expect((await request.get('/api/auth/me').set('Authorization', `Bearer ${demo}`)).status).toBe(401);
    config.dashboardDemo = true;
  });
});
