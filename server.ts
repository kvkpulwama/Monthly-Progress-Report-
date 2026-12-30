import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import nodemailer from 'nodemailer';
import cron, { type ScheduledTask } from 'node-cron';
import { z } from 'zod';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load Firebase projectId safely from config (never hardcode secrets)
let firebaseProjectId = process.env.FIREBASE_PROJECT_ID || '';
try {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
    if (cfg && typeof cfg.projectId === 'string') {
      firebaseProjectId = cfg.projectId;
    }
  }
} catch {
  // Ignore config read errors
}

const ADMIN_EMAIL = 'pcpulwama@gmail.com';
const PORT = Number(process.env.PORT) || 3000;

// ---- Firebase ID Token Verification (No Admin IAM Required) ----
interface GoogleCertCache {
  certs: Record<string, string>;
  expiresAt: number;
}
let certCache: GoogleCertCache = { certs: {}, expiresAt: 0 };

async function getGoogleCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (now < certCache.expiresAt && Object.keys(certCache.certs).length > 0) {
    return certCache.certs;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error('Failed to fetch Google token verification certificates');
  }
  const certs = (await resp.json()) as Record<string, string>;
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  certCache = { certs, expiresAt: now + maxAgeSec * 1000 };
  return certs;
}

function base64UrlDecode(str: string): Buffer {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64');
}

interface VerifiedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedUser> {
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed token');
  }
  const [headerB64, payloadB64, signatureB64] = parts;
  const header = JSON.parse(base64UrlDecode(headerB64).toString('utf-8')) as {
    alg?: string;
    kid?: string;
  };
  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported token algorithm');
  }

  const certs = await getGoogleCerts();
  const cert = certs[header.kid];
  if (!cert) {
    throw new Error('Unknown token signing key');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const isValidSig = verifier.verify(cert, base64UrlDecode(signatureB64));
  if (!isValidSig) {
    throw new Error('Invalid token signature');
  }

  const payload = JSON.parse(base64UrlDecode(payloadB64).toString('utf-8')) as {
    aud?: string;
    iss?: string;
    exp?: number;
    iat?: number;
    sub?: string;
    email?: string;
    email_verified?: boolean;
  };

  const nowSec = Math.floor(Date.now() / 1000);
  if (!payload.exp || payload.exp <= nowSec) {
    throw new Error('Token expired');
  }
  if (!payload.sub || typeof payload.sub !== 'string') {
    throw new Error('Missing subject');
  }
  if (firebaseProjectId) {
    if (payload.aud !== firebaseProjectId) {
      throw new Error('Invalid token audience');
    }
    if (payload.iss !== `https://securetoken.google.com/${firebaseProjectId}`) {
      throw new Error('Invalid token issuer');
    }
  }

  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email.toLowerCase() : '',
    emailVerified: payload.email_verified === true,
  };
}

interface AuthedRequest extends Request {
  user?: VerifiedUser;
}

async function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const token = authHeader.slice(7).trim();
    if (!token) {
      res.status(401).json({ error: 'Empty bearer token.' });
      return;
    }
    const user = await verifyFirebaseIdToken(token);
    if (!user.emailVerified || user.email !== ADMIN_EMAIL) {
      res.status(403).json({ error: 'Programme Coordinator access required.' });
      return;
    }
    req.user = user;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired sign-in token.' });
  }
}

// ---- SMTP Email Helpers ----
function isSmtpConfigured(): boolean {
  return Boolean(
    process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASS?.trim()
  );
}

function createTransporter() {
  const port = Number(process.env.SMTP_PORT) || 587;
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST!.trim(),
    port,
    secure,
    auth: {
      user: process.env.SMTP_USER!.trim(),
      pass: process.env.SMTP_PASS!.trim(),
    },
  });
}

function sanitizeHeaderLine(input: string): string {
  return input.replace(/[\r\n]+/g, ' ').trim();
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function buildHtmlEmail(bodyText: string, portalUrl: string): string {
  const safeBody = escapeHtml(bodyText).replace(/\n/g, '<br/>');
  const safeUrl = /^https?:\/\//i.test(portalUrl) ? escapeHtml(portalUrl) : '';
  return `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; color: #151b18; max-width: 600px; margin: 0 auto; border: 1px solid #e2e5e2; border-radius: 8px; overflow: hidden;">
      <div style="background-color: #14532d; color: #ffffff; padding: 18px 24px;">
        <div style="font-size: 16px; font-weight: 700; letter-spacing: -0.01em;">KVK Pulwama — Monthly Progress Report Portal</div>
        <div style="font-size: 12px; opacity: 0.85; margin-top: 2px;">Automated Submission Reminder</div>
      </div>
      <div style="padding: 24px; line-height: 1.6; font-size: 14px; background: #ffffff;">
        ${safeBody}
        ${
          safeUrl
            ? `<div style="margin-top: 24px;">
                <a href="${safeUrl}" style="display: inline-block; background-color: #14532d; color: #ffffff; text-decoration: none; padding: 10px 18px; border-radius: 6px; font-size: 13px; font-weight: 600;">Open MPR Submission Form</a>
              </div>`
            : ''
        }
      </div>
      <div style="padding: 12px 24px; background: #f7f8f7; border-top: 1px solid #e2e5e2; font-size: 12px; color: #535e58;">
        Krishi Vigyan Kendra Pulwama · Please submit your monthly report on time.
      </div>
    </div>
  `;
}

// ---- Validation Schemas ----
const recipientSchema = z.object({
  name: z.string().min(1).max(120),
  email: z.string().email().max(150),
  discipline: z.string().max(100).optional(),
});

const sendRemindersSchema = z.object({
  periodLabel: z.string().min(3).max(40),
  subject: z.string().min(1).max(200),
  bodyTemplate: z.string().min(1).max(2500),
  senderName: z.string().min(1).max(120).optional(),
  replyToEmail: z.union([z.string().email().max(150), z.literal('')]).optional(),
  portalUrl: z.string().max(500).optional(),
  recipients: z.array(recipientSchema).min(1).max(100),
});

const scheduleSchema = z.object({
  enabled: z.boolean(),
  firstReminderDay: z.number().int().min(1).max(28),
  secondReminderDay: z.number().int().min(1).max(28),
  sendHourIst: z.number().int().min(0).max(23),
  subjectTemplate: z.string().min(1).max(200),
  bodyTemplate: z.string().min(1).max(2500),
  senderName: z.string().min(1).max(120),
  replyToEmail: z.union([z.string().email().max(150), z.literal('')]).optional(),
  portalUrl: z.string().max(500).optional(),
  roster: z.array(recipientSchema).max(100).optional(),
});

// ---- Automated Monthly Scheduler State (Server-side node-cron) ----
let activeCronTasks: ScheduledTask[] = [];
let activeScheduleMeta: {
  enabled: boolean;
  firstReminderDay: number;
  secondReminderDay: number;
  sendHourIst: number;
  rosterCount: number;
  lastTriggeredAt: string | null;
} = {
  enabled: false,
  firstReminderDay: 25,
  secondReminderDay: 28,
  sendHourIst: 9,
  rosterCount: 0,
  lastTriggeredAt: null,
};

function clearCronTasks() {
  for (const task of activeCronTasks) {
    task.stop();
  }
  activeCronTasks = [];
}

function getCurrentMonthLabel(): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(new Date());
}

function setupCronSchedule(config: z.infer<typeof scheduleSchema>) {
  clearCronTasks();
  activeScheduleMeta = {
    enabled: config.enabled,
    firstReminderDay: config.firstReminderDay,
    secondReminderDay: config.secondReminderDay,
    sendHourIst: config.sendHourIst,
    rosterCount: config.roster?.length || 0,
    lastTriggeredAt: activeScheduleMeta.lastTriggeredAt,
  };

  if (!config.enabled || !isSmtpConfigured()) {
    return;
  }

  const days = Array.from(new Set([config.firstReminderDay, config.secondReminderDay]));
  const portalUrl = config.portalUrl || process.env.APP_URL || '';

  for (const day of days) {
    const expr = `0 ${config.sendHourIst} ${day} * *`;
    const task = cron.schedule(
      expr,
      async () => {
        if (!config.roster || config.roster.length === 0) return;
        const periodLabel = getCurrentMonthLabel();
        const transporter = createTransporter();
        const fromAddress =
          process.env.SMTP_FROM?.trim() ||
          `"${sanitizeHeaderLine(config.senderName)}" <${process.env.SMTP_USER!.trim()}>`;

        for (const r of config.roster) {
          try {
            const personalizedSubject = sanitizeHeaderLine(
              config.subjectTemplate
                .replace(/\{month\}/gi, periodLabel)
                .replace(/\{name\}/gi, r.name)
            );
            const personalizedBody = config.bodyTemplate
              .replace(/\{month\}/gi, periodLabel)
              .replace(/\{name\}/gi, r.name)
              .replace(/\{discipline\}/gi, r.discipline || 'Scientist')
              .replace(/\{link\}/gi, portalUrl);

            await transporter.sendMail({
              from: fromAddress,
              to: r.email,
              replyTo: config.replyToEmail || undefined,
              subject: personalizedSubject,
              text: personalizedBody,
              html: buildHtmlEmail(personalizedBody, portalUrl),
            });
          } catch {
            // Continue notifying remaining scientists
          }
        }
        activeScheduleMeta.lastTriggeredAt = new Date().toISOString();
      },
      { timezone: 'Asia/Kolkata' }
    );
    activeCronTasks.push(task);
  }
}

// ---- Express App Setup ----
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '512kb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/reminders/status', requireAdmin, (_req, res) => {
  const configured = isSmtpConfigured();
  res.json({
    smtpConfigured: configured,
    fromConfigured: Boolean(process.env.SMTP_FROM?.trim() || process.env.SMTP_USER?.trim()),
    timezone: 'Asia/Kolkata',
    schedule: activeScheduleMeta,
    activeJobCount: activeCronTasks.length,
    portalUrl: process.env.APP_URL || '',
  });
});

app.post('/api/reminders/test', requireAdmin, async (req: AuthedRequest, res: Response) => {
  if (!isSmtpConfigured()) {
    res.status(400).json({
      smtpConfigured: false,
      error:
        'SMTP credentials are not configured. Set SMTP_HOST, SMTP_USER, and SMTP_PASS in Settings -> Secrets.',
    });
    return;
  }

  try {
    const transporter = createTransporter();
    const targetEmail = req.user!.email;
    const fromAddress =
      process.env.SMTP_FROM?.trim() ||
      `"KVK Pulwama MPR Portal" <${process.env.SMTP_USER!.trim()}>`;
    const portalUrl = process.env.APP_URL || '';

    await transporter.sendMail({
      from: fromAddress,
      to: targetEmail,
      subject: sanitizeHeaderLine('KVK Pulwama MPR Portal — SMTP Test Email'),
      text: `Your automated email reminder service is working properly.\n\nPortal URL: ${portalUrl}`,
      html: buildHtmlEmail(
        'Your automated email reminder service is connected and ready to dispatch monthly reminders to scientists.',
        portalUrl
      ),
    });

    res.json({ ok: true, sentTo: targetEmail });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'SMTP delivery failed.';
    res.status(500).json({ ok: false, error: msg.slice(0, 300) });
  }
});

app.post('/api/reminders/send', requireAdmin, async (req: AuthedRequest, res: Response) => {
  const parsed = sendRemindersSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid reminder request payload.' });
    return;
  }

  const data = parsed.data;
  const portalUrl =
    data.portalUrl && /^https?:\/\//i.test(data.portalUrl)
      ? data.portalUrl
      : process.env.APP_URL || '';

  if (!isSmtpConfigured()) {
    res.status(200).json({
      smtpConfigured: false,
      message:
        'Live SMTP is not configured in Secrets yet. Use the built-in Mail Client / Copy buttons or add SMTP_HOST, SMTP_USER, and SMTP_PASS to enable direct server sending.',
      results: data.recipients.map((r) => ({
        email: r.email,
        name: r.name,
        status: 'unconfigured' as const,
      })),
    });
    return;
  }

  const transporter = createTransporter();
  const senderName = sanitizeHeaderLine(data.senderName || 'KVK Pulwama MPR Portal');
  const fromAddress =
    process.env.SMTP_FROM?.trim() || `"${senderName}" <${process.env.SMTP_USER!.trim()}>`;

  const results: Array<{
    email: string;
    name: string;
    status: 'sent' | 'failed';
    error?: string;
  }> = [];

  for (const r of data.recipients) {
    try {
      const subject = sanitizeHeaderLine(
        data.subject.replace(/\{month\}/gi, data.periodLabel).replace(/\{name\}/gi, r.name)
      );
      const body = data.bodyTemplate
        .replace(/\{month\}/gi, data.periodLabel)
        .replace(/\{name\}/gi, r.name)
        .replace(/\{discipline\}/gi, r.discipline || 'Scientist')
        .replace(/\{link\}/gi, portalUrl);

      await transporter.sendMail({
        from: fromAddress,
        to: r.email,
        replyTo: data.replyToEmail ? sanitizeHeaderLine(data.replyToEmail) : undefined,
        subject,
        text: body,
        html: buildHtmlEmail(body, portalUrl),
      });
      results.push({ email: r.email, name: r.name, status: 'sent' });
    } catch (err) {
      results.push({
        email: r.email,
        name: r.name,
        status: 'failed',
        error: err instanceof Error ? err.message.slice(0, 200) : 'Send failed',
      });
    }
  }

  const sentCount = results.filter((x) => x.status === 'sent').length;
  res.json({
    smtpConfigured: true,
    sentCount,
    failedCount: results.length - sentCount,
    results,
  });
});

app.post('/api/reminders/schedule', requireAdmin, (req: AuthedRequest, res: Response) => {
  const parsed = scheduleSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid schedule configuration.' });
    return;
  }
  setupCronSchedule(parsed.data);
  res.json({
    ok: true,
    smtpConfigured: isSmtpConfigured(),
    schedule: activeScheduleMeta,
    activeJobCount: activeCronTasks.length,
  });
});

// ---- Serve Vite in Dev / Static Build in Production ----
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KVK Pulwama MPR Portal server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup error:', err);
  process.exit(1);
});
