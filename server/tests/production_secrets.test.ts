import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';

// Empty counts as not set, and stops a local .env file from filling the value in
const loadConfig = async (env: Record<string, string>) => {
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
  return (await import('../src/config/env.js')).config;
};

const SAFE = {
  NODE_ENV: 'production',
  JWT_SECRET: 'test-only-jwt-value',
  RAZORPAY_KEY_ID: 'rzp_live_testonly',
  RAZORPAY_KEY_SECRET: 'test-only-key-value',
  RAZORPAY_WEBHOOK_SECRET: 'test-only-webhook-value',
  RAZORPAY_MOCK_SANDBOX: 'false',
};

describe('Production secrets', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('starts when every secret has its own value', async () => {
    expect((await loadConfig(SAFE)).jwtSecret).toBe(SAFE.JWT_SECRET);
  });

  it.each(['JWT_SECRET', 'RAZORPAY_KEY_SECRET', 'RAZORPAY_WEBHOOK_SECRET'])(
    'refuses to start without %s and names it',
    async (name) => {
      await expect(loadConfig({ ...SAFE, [name]: '' })).rejects.toThrow(name);
    }
  );

  it.each([
    'super-secret-jwt-key-replace-in-production-min-32-chars',
    'CHANGE_ME_IN_PRODUCTION_use_openssl_rand_base64_48_for_secure_session_key',
  ])('refuses the example value %s', async (value) => {
    await expect(loadConfig({ ...SAFE, JWT_SECRET: value })).rejects.toThrow('JWT_SECRET');
  });

  it('does not ask for Razorpay secrets in sandbox mode', async () => {
    const env = { ...SAFE, RAZORPAY_MOCK_SANDBOX: 'true', RAZORPAY_KEY_SECRET: '', RAZORPAY_WEBHOOK_SECRET: '' };
    expect((await loadConfig(env)).razorpay.mockSandbox).toBe(true);
  });

  it('still falls back to the built-in values in development', async () => {
    expect((await loadConfig({ ...SAFE, NODE_ENV: 'development', JWT_SECRET: '' })).jwtSecret).toContain('dev-jwt-secret');
  });
});
