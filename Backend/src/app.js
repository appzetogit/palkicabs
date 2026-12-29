import cors from 'cors';
import express from 'express';
import morgan from 'morgan';
import path from 'path';
import { fileURLToPath } from 'url';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './modules/taxi/middlewares/errorMiddleware.js';
import { taxiRouter } from './modules/taxi/routes/index.js';
import { razorpayWebhook } from './modules/taxi/services/razorpayWebhook.js';

export const createApp = () => {
  const app = express();

app.use(
  cors({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);
  app.use(express.json({
    limit: '25mb',
    // Razorpay signs the exact bytes it sent.
    verify: (req, _res, buf) => {
      if (req.originalUrl.includes('/payments/razorpay/webhook')) req.rawBody = buf;
    },
  }));
  app.use(express.urlencoded({ extended: true })); 
  // In production nginx already logs every request; here only failures are worth the disk and CPU.
  app.use(env.nodeEnv === 'production'
    ? morgan('combined', { skip: (_req, res) => res.statusCode < 400 })
    : morgan('dev'));

  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  // Upload names are unique per file, so browsers can keep them.
  app.use("/uploads", express.static(path.join(__dirname, "../uploads"), { maxAge: "30d" }));

  app.get('/health', (_req, res) => {
    res.json({ success: true, message: 'Taxi backend is healthy' });
  });

  // Keep both mounts during integration so existing clients using /api or /api/v1 continue to work.
  app.post(['/api/payments/razorpay/webhook', '/api/v1/payments/razorpay/webhook'], razorpayWebhook);
  app.use('/api', taxiRouter);
  app.use('/api/v1', taxiRouter);

  app.get(['/api', '/api/v1'], (_req, res) => {
    res.json({
      success: true,
      message: 'Taxi API is mounted',
      routes: {
        admins: ['/api/admin', '/api/v1/admin'],
        users: ['/api/users', '/api/v1/users'],
        drivers: ['/api/drivers', '/api/v1/drivers'],
        rides: ['/api/rides', '/api/v1/rides'],
        deliveries: ['/api/deliveries', '/api/v1/deliveries'],
      },
    });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
