import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const config = {
  port: parseInt(process.env.PORT || '4000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL || 'postgresql://takshak@localhost:5432/qr_cafe',
  jwtSecret: process.env.JWT_SECRET || 'dev-jwt-secret-cafe-qr-system-2025-very-long',
  appUrl: process.env.APP_URL || 'http://localhost:5173',
  apiUrl: process.env.API_URL || 'http://localhost:4000',
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID || 'rzp_test_demokey12345',
    keySecret: process.env.RAZORPAY_KEY_SECRET || 'demosecretkey1234567890',
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || 'demowebhooksecret12345',
    mockSandbox:
      process.env.RAZORPAY_MOCK_SANDBOX === 'true' ||
      !process.env.RAZORPAY_KEY_ID ||
      process.env.RAZORPAY_KEY_ID.includes('demokey') ||
      process.env.RAZORPAY_KEY_ID.includes('placeholder'),
  },
  // Public client ids. A provider's button stays hidden until its id is set.
  socialSignIn: {
    google: process.env.GOOGLE_CLIENT_ID || '',
    apple: process.env.APPLE_CLIENT_ID || '',
  },
  // Lets anyone look around the dashboard without an account, view only
  dashboardDemo: process.env.DASHBOARD_DEMO === 'true',
  allowedOrigins: process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean)
    : [],
};

// These values are printed in this repo, so anyone can sign with them
const PUBLISHED_SECRETS = [
  'dev-jwt-secret-cafe-qr-system-2025-very-long',
  'super-secret-jwt-key-replace-in-production-min-32-chars',
  'CHANGE_ME_IN_PRODUCTION_use_openssl_rand_base64_48_for_secure_session_key',
  'demosecretkey1234567890',
  'demowebhooksecret12345',
  'placeholder_secret',
  'placeholder_webhook_secret',
];

if (config.nodeEnv === 'production') {
  const secrets: Record<string, string> = { JWT_SECRET: config.jwtSecret };
  // Sandbox mode takes no real money, so it can run without Razorpay secrets
  if (!config.razorpay.mockSandbox) {
    secrets.RAZORPAY_KEY_SECRET = config.razorpay.keySecret;
    secrets.RAZORPAY_WEBHOOK_SECRET = config.razorpay.webhookSecret;
  }

  const unsafe = Object.keys(secrets).filter((name) => PUBLISHED_SECRETS.includes(secrets[name]));
  if (unsafe.length > 0) {
    throw new Error(`Refusing to start in production: set your own value for ${unsafe.join(', ')}.`);
  }
}
