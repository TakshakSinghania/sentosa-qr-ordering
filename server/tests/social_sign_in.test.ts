import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import supertest from 'supertest';
import { app } from '../src/index.js';
import { config } from '../src/config/env.js';
import { prisma } from '../src/utils/prisma.js';

const request = supertest(app);
const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const stranger = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const RUN = `test-${Date.now()}`;

const PROVIDERS = {
  google: { iss: 'https://accounts.google.com', aud: 'google-client' },
  apple: { iss: 'https://appleid.apple.com', aud: 'apple-client' },
};

function token(provider: 'google' | 'apple', claims: object = {}, key = privateKey, options: jwt.SignOptions = {}) {
  return jwt.sign({ ...PROVIDERS[provider], sub: `${RUN}-user`, ...claims }, key, {
    algorithm: 'RS256',
    keyid: 'key-1',
    expiresIn: '5m',
    ...options,
  });
}

const signIn = (provider: string, idToken: string, name?: string) =>
  request.post('/api/customer/auth/social').send({ provider, idToken, name, restaurantSlug: 'demo-cafe' });

describe('Google and Apple sign-in', () => {
  beforeAll(() => {
    config.socialSignIn = { google: 'google-client', apple: 'apple-client' };
    vi.stubGlobal('fetch', vi.fn(async () =>
      Response.json({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'key-1', alg: 'RS256' }] })
    ));
  });

  afterAll(async () => {
    vi.unstubAllGlobals();
    await prisma.order.deleteMany({ where: { customer: { socialId: { contains: RUN } } } });
    await prisma.customer.deleteMany({ where: { socialId: { contains: RUN } } });
    await prisma.$disconnect();
  });

  it('creates a Google customer, then finds the same one next time', async () => {
    const first = await signIn('google', token('google', { name: 'Asha Rao', email: 'asha@example.com' }));
    expect(first.status).toBe(200);
    expect(first.body.customer).toMatchObject({ name: 'Asha Rao', email: 'asha@example.com', phone: null });

    const second = await signIn('google', token('google', { name: 'Asha Rao' }));
    expect(second.body.customer.id).toBe(first.body.customer.id);

    const me = await request.get('/api/customer/auth/me').set('Authorization', `Bearer ${second.body.token}`);
    expect(me.body.customer.id).toBe(first.body.customer.id);
  });

  it('keeps the name Apple only sends the first time, and never mixes accounts across providers', async () => {
    const first = await signIn('apple', token('apple'), 'Dev Mehta');
    expect(first.body.customer.name).toBe('Dev Mehta');
    const second = await signIn('apple', token('apple'));
    expect(second.body.customer).toEqual(first.body.customer);

    const google = await signIn('google', token('google'));
    expect(google.body.customer.id).not.toBe(first.body.customer.id);
  });

  it('gives one account when the same person signs in twice at once', async () => {
    const idToken = token('google', { sub: `${RUN}-double-tap` });
    const results = await Promise.all([signIn('google', idToken), signIn('google', idToken), signIn('google', idToken)]);
    expect(results.map((r) => r.status)).toEqual([200, 200, 200]);
    expect(new Set(results.map((r) => r.body.customer.id)).size).toBe(1);
  });

  it('lets a customer without a phone number place an order', async () => {
    const cafe = await prisma.restaurant.findUniqueOrThrow({
      where: { slug: 'demo-cafe' },
      include: { tables: true, menuItems: { where: { isAvailable: true, customizationGroups: { none: {} } } } },
    });
    const { body } = await signIn('google', token('google'));
    const order = await request
      .post('/api/orders')
      .set('Authorization', `Bearer ${body.token}`)
      .send({
        restaurantSlug: 'demo-cafe',
        tableToken: cafe.tables[0].token,
        items: [{ menuItemId: cafe.menuItems[0].id, quantity: 1, selectedOptionIds: [] }],
      });
    expect(order.status).toBe(201);
    const saved = await prisma.order.findUniqueOrThrow({ where: { orderToken: order.body.orderToken } });
    expect(saved).toMatchObject({ customerId: body.customer.id, customerPhone: null });
  });

  it.each([
    ['signed by someone else', () => token('google', {}, stranger.privateKey)],
    ['made for another website', () => token('google', { aud: 'another-site' })],
    ['from another issuer', () => token('google', { iss: 'https://evil.example' })],
    ['issued by Apple but sent as Google', () => token('apple')],
    ['expired', () => token('google', {}, privateKey, { expiresIn: -10 })],
    ['signed with an unknown key id', () => token('google', {}, privateKey, { keyid: 'key-2' })],
    ['signed with the public key as a shared secret', () => {
      const head = Buffer.from(JSON.stringify({ alg: 'HS256', kid: 'key-1' })).toString('base64url');
      const body = token('google').split('.')[1];
      const secret = publicKey.export({ type: 'spki', format: 'pem' });
      return `${head}.${body}.${crypto.createHmac('sha256', secret).update(`${head}.${body}`).digest('base64url')}`;
    }],
    ['not a token', () => 'nonsense'],
  ])('rejects a token that is %s', async (_case, makeToken) => {
    const res = await signIn('google', makeToken());
    expect(res.status).toBe(401);
    expect(res.body.token).toBeUndefined();
  });

  it('refuses a provider that is not set up, and hides its button', async () => {
    config.socialSignIn.google = '';
    expect((await signIn('google', token('google'))).status).toBe(401);
    expect((await signIn('google', token('google', { aud: '' }))).status).toBe(401);
    const res = await request.get('/api/customer/auth/social-config');
    expect(res.body).toEqual({ googleClientId: null, appleClientId: 'apple-client' });
    config.socialSignIn.google = 'google-client';
  });
});
