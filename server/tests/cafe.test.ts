import { describe, it, expect, afterAll } from 'vitest';
import supertest from 'supertest';
import { app } from '../src/index.js';
import { prisma } from '../src/utils/prisma.js';

const request = supertest(app);

describe('GET /api/cafe/:slug (café website)', () => {
  afterAll(() => prisma.$disconnect());

  it('returns the café and its menu without a table token', async () => {
    const res = await request.get('/api/cafe/sentosa');
    expect(res.status).toBe(200);
    expect(res.body.address).toBeTruthy();
    expect(res.body.categories.length).toBeGreaterThan(0);
    expect(res.body.categories[0].items[0]).toHaveProperty('price');
  });

  it('never exposes the restaurant id or anything that allows ordering', async () => {
    const res = await request.get('/api/cafe/sentosa');
    expect(res.body).not.toHaveProperty('id');
    expect(res.body).not.toHaveProperty('tableSessionToken');
    expect(JSON.stringify(res.body)).not.toContain('tbl_');
  });

  it('returns 404 for an unknown café', async () => {
    expect((await request.get('/api/cafe/nope')).status).toBe(404);
  });
});
