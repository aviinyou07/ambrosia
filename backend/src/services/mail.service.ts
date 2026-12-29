/**
 * Transactional & Security Email Service powered by Resend.
 *
 * Uses `RESEND_API_KEY` from environment (same key acts as Resend SMTP password
 * or Bearer token against https://api.resend.com/emails).
 */

const RESEND_API_URL = 'https://api.resend.com/emails';

export interface SendEmailResult {
  ok: boolean;
  id?: string;
  statusCode?: number;
  error?: string;
}

const getApiKey = (): string => (process.env.RESEND_API_KEY || '').trim();

export const isMailConfigured = (): boolean => Boolean(getApiKey());

export const getMailSenders = () => ({
  auth: (process.env.MAIL_FROM_AUTH || 'Ambrosia Vastra <auth@ambrosiavastra.com>').trim(),
  security: (process.env.MAIL_FROM_SECURITY || 'Ambrosia Vastra <security@ambrosiavastra.com>').trim(),
  orders: (process.env.MAIL_FROM_ORDERS || 'Ambrosia Vastra <orders@ambrosiavastra.com>').trim(),
});

const escapeHtml = (input: string): string =>
  input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const renderBrandEmailHtml = (options: {
  eyebrow: string;
  title: string;
  bodyHtml: string;
  footerNote?: string;
}): string => `
<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:24px;background-color:#faf9f8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1f2937;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #ece7e3;">
    <tr>
      <td style="background-color:#4e342e;padding:22px 28px;text-align:center;">
        <div style="color:#ffffff;font-family:Georgia,serif;font-size:20px;letter-spacing:0.25em;text-transform:uppercase;">
          Ambrosia Vastra
        </div>
        <div style="color:#e7d8d3;font-size:10px;letter-spacing:0.2em;text-transform:uppercase;margin-top:4px;">
          ${escapeHtml(options.eyebrow)}
        </div>
      </td>
    </tr>
    <tr>
      <td style="padding:32px 28px;">
        <h1 style="margin:0 0 16px;font-family:Georgia,serif;font-size:22px;font-weight:500;color:#111827;">
          ${escapeHtml(options.title)}
        </h1>
        <div style="font-size:14px;line-height:1.65;color:#4b5563;">
          ${options.bodyHtml}
        </div>
      </td>
    </tr>
    <tr>
      <td style="padding:18px 28px;border-top:1px solid #f1ece8;background:#faf9f8;font-size:11px;line-height:1.5;color:#6b7280;text-align:center;">
        ${escapeHtml(options.footerNote || 'Ambrosia Vastra • ambrosiavastra.com • Customer Care: care@ambrosiavastra.com')}
      </td>
    </tr>
  </table>
</body>
</html>
`.trim();

export async function sendEmail(params: {
  from: string;
  to: string | string[];
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}): Promise<SendEmailResult> {
  const apiKey = getApiKey();
  if (!apiKey) {
    return { ok: false, statusCode: 503, error: 'Email service (RESEND_API_KEY) is not configured.' };
  }

  try {
    const response = await fetch(RESEND_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: params.from,
        to: Array.isArray(params.to) ? params.to : [params.to],
        subject: params.subject,
        html: params.html,
        text: params.text,
        ...(params.replyTo ? { reply_to: params.replyTo } : {}),
      }),
    });

    const data: any = await response.json().catch(() => null);
    if (!response.ok || !data?.id) {
      const errMsg = data?.message || data?.error?.message || `Resend returned HTTP ${response.status}`;
      console.error('[mail] Resend delivery failed:', response.status, errMsg);
      return { ok: false, statusCode: response.status, error: errMsg };
    }

    return { ok: true, id: String(data.id), statusCode: response.status };
  } catch (error: any) {
    const errMsg = error?.message || 'Network error while sending email';
    console.error('[mail] Resend request error:', errMsg);
    return { ok: false, statusCode: 502, error: errMsg };
  }
}

export async function sendOtpEmail(options: {
  to: string;
  code: string;
  expiresMinutes: number;
  purposeLabel?: string;
}): Promise<SendEmailResult> {
  const { auth } = getMailSenders();
  const label = options.purposeLabel || 'Sign-In Verification';
  const safeCode = escapeHtml(options.code);

  const html = renderBrandEmailHtml({
    eyebrow: 'Account Authentication',
    title: `Your ${label} Code`,
    bodyHtml: `
      <p style="margin:0 0 16px;">Use the one-time verification code below to complete your ${escapeHtml(label.toLowerCase())} on <strong>ambrosiavastra.com</strong>.</p>
      <div style="margin:22px 0;padding:18px;background:#faf9f8;border:1px dashed #8d6e63;text-align:center;font-family:'Courier New',monospace;font-size:28px;font-weight:700;letter-spacing:0.35em;color:#4e342e;">
        ${safeCode}
      </div>
      <p style="margin:0 0 10px;">This code expires in <strong>${options.expiresMinutes} minutes</strong>. Never share it with anyone.</p>
      <p style="margin:0;color:#6b7280;font-size:12px;">If you did not request this code, you can safely ignore this email.</p>
    `,
  });

  const text = [
    `Ambrosia Vastra — ${label}`,
    '',
    `Your one-time verification code is: ${options.code}`,
    `It expires in ${options.expiresMinutes} minutes. Never share this code with anyone.`,
  ].join('\n');

  return sendEmail({
    from: auth,
    to: options.to,
    subject: `${options.code} is your Ambrosia Vastra verification code`,
    html,
    text,
    replyTo: 'care@ambrosiavastra.com',
  });
}

export async function sendPasswordResetOtpEmail(options: {
  to: string;
  code: string;
  expiresMinutes: number;
}): Promise<SendEmailResult> {
  const { security } = getMailSenders();
  const safeCode = escapeHtml(options.code);

  const html = renderBrandEmailHtml({
    eyebrow: 'Security Notice',
    title: 'Reset Your Password',
    bodyHtml: `
      <p style="margin:0 0 16px;">We received a request to reset the password for your Ambrosia Vastra account.</p>
      <div style="margin:22px 0;padding:18px;background:#faf9f8;border:1px dashed #8d6e63;text-align:center;font-family:'Courier New',monospace;font-size:28px;font-weight:700;letter-spacing:0.35em;color:#4e342e;">
        ${safeCode}
      </div>
      <p style="margin:0 0 10px;">Enter this code on the password reset page within <strong>${options.expiresMinutes} minutes</strong>.</p>
      <p style="margin:0;color:#6b7280;font-size:12px;">If you did not initiate this request, your password has not been changed; contact care@ambrosiavastra.com if you have any concerns.</p>
    `,
  });

  const text = [
    'Ambrosia Vastra Security — Password Reset',
    '',
    `Your password reset code is: ${options.code}`,
    `This code expires in ${options.expiresMinutes} minutes.`,
  ].join('\n');

  return sendEmail({
    from: security,
    to: options.to,
    subject: `${options.code} — Reset your Ambrosia Vastra password`,
    html,
    text,
    replyTo: 'care@ambrosiavastra.com',
  });
}

export async function sendPasswordChangedAlertEmail(options: {
  to: string;
  name?: string;
}): Promise<SendEmailResult> {
  const { security } = getMailSenders();
  const greeting = options.name ? `Hi ${escapeHtml(options.name)},` : 'Hello,';

  const html = renderBrandEmailHtml({
    eyebrow: 'Security Alert',
    title: 'Your Password Was Changed',
    bodyHtml: `
      <p style="margin:0 0 14px;">${greeting}</p>
      <p style="margin:0 0 14px;">This is a security confirmation that the password for your Ambrosia Vastra account (<strong>${escapeHtml(options.to)}</strong>) was just updated and previous sessions were signed out.</p>
      <p style="margin:0;color:#6b7280;font-size:12px;">If you did not authorize this update, contact <a href="mailto:care@ambrosiavastra.com" style="color:#4e342e;">care@ambrosiavastra.com</a> immediately.</p>
    `,
  });

  const text = [
    greeting,
    '',
    `Security confirmation: The password for your Ambrosia Vastra account (${options.to}) was just changed.`,
    'If you did not authorize this update, contact care@ambrosiavastra.com immediately.',
  ].join('\n');

  return sendEmail({
    from: security,
    to: options.to,
    subject: 'Security Alert: Your Ambrosia Vastra password was updated',
    html,
    text,
    replyTo: 'care@ambrosiavastra.com',
  });
}

export async function sendOrderConfirmationEmail(options: {
  to: string;
  customerName: string;
  orderId: string;
  total: number;
  paymentMethod: string;
  items?: Array<{ title: string; size: string; quantity: number; unit_price: number }>;
  shippingAddress?: { address?: string; street?: string; city?: string; state?: string; pincode?: string };
}): Promise<SendEmailResult> {
  const { orders } = getMailSenders();
  const formattedTotal = Number(options.total || 0).toLocaleString('en-IN');

  const itemsHtml = Array.isArray(options.items) && options.items.length > 0
    ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="6" style="margin:16px 0;border-collapse:collapse;border-top:1px solid #ece7e3;border-bottom:1px solid #ece7e3;font-size:13px;">
        ${options.items
          .map(
            (it) => `<tr>
              <td style="padding:8px 0;color:#111827;">${escapeHtml(it.title)} <span style="color:#6b7280;">(Size ${escapeHtml(it.size)} × ${it.quantity})</span></td>
              <td align="right" style="padding:8px 0;color:#111827;font-weight:600;">₹${escapeHtml(Number(it.unit_price * it.quantity).toLocaleString('en-IN'))}</td>
            </tr>`
          )
          .join('')}
      </table>`
    : '';

  const addr = options.shippingAddress;
  const addrHtml = addr
    ? `<p style="margin:12px 0;font-size:12px;color:#6b7280;"><strong>Shipping To:</strong> ${escapeHtml([addr.address || addr.street, addr.city, addr.state, addr.pincode].filter(Boolean).join(', '))}</p>`
    : '';

  const html = renderBrandEmailHtml({
    eyebrow: 'Order Confirmed',
    title: 'Thank You for Your Order',
    bodyHtml: `
      <p style="margin:0 0 12px;">Dear ${escapeHtml(options.customerName)},</p>
      <p style="margin:0 0 12px;">We have received your order <strong>#${escapeHtml(options.orderId)}</strong> for <strong>₹${escapeHtml(formattedTotal)}</strong> (${escapeHtml(options.paymentMethod)}).</p>
      ${itemsHtml}
      ${addrHtml}
      <p style="margin:14px 0 0;">Track your order anytime at <a href="https://ambrosiavastra.com/order-tracking" style="color:#4e342e;">ambrosiavastra.com/order-tracking</a>.</p>
    `,
  });

  const text = [
    `Dear ${options.customerName},`,
    '',
    `Your Ambrosia Vastra order #${options.orderId} for INR ${formattedTotal} (${options.paymentMethod}) is confirmed.`,
    'Track your order at https://ambrosiavastra.com/order-tracking.',
  ].join('\n');

  return sendEmail({
    from: orders,
    to: options.to,
    subject: `Order Confirmed: #${options.orderId} — Ambrosia Vastra`,
    html,
    text,
    replyTo: 'care@ambrosiavastra.com',
  });
}

export async function sendOrderStatusEmail(options: {
  to: string;
  customerName: string;
  orderId: string;
  status: string;
  trackingCarrier?: string | null;
  trackingNumber?: string | null;
}): Promise<SendEmailResult> {
  const { orders } = getMailSenders();
  const trackingHtml = options.trackingNumber
    ? `<p style="margin:12px 0;padding:12px;background:#faf9f8;border:1px solid #ece7e3;font-size:13px;"><strong>Carrier:</strong> ${escapeHtml(options.trackingCarrier || 'Express Courier')}<br/><strong>Tracking / AWB:</strong> <span style="font-family:monospace;">${escapeHtml(options.trackingNumber)}</span></p>`
    : '';

  const html = renderBrandEmailHtml({
    eyebrow: `Order ${options.status}`,
    title: `Order #${options.orderId} is ${options.status}`,
    bodyHtml: `
      <p style="margin:0 0 12px;">Dear ${escapeHtml(options.customerName)},</p>
      <p style="margin:0 0 12px;">Your order <strong>#${escapeHtml(options.orderId)}</strong> status has been updated to <strong>${escapeHtml(options.status)}</strong>.</p>
      ${trackingHtml}
      <p style="margin:14px 0 0;">View live details on <a href="https://ambrosiavastra.com/order-tracking" style="color:#4e342e;">Order Tracking</a>.</p>
    `,
  });

  const text = `Dear ${options.customerName},\n\nYour Ambrosia Vastra order #${options.orderId} is now ${options.status}.${options.trackingNumber ? `\nTracking (${options.trackingCarrier || 'Courier'}): ${options.trackingNumber}` : ''}`;

  return sendEmail({
    from: orders,
    to: options.to,
    subject: `Order #${options.orderId} Update: ${options.status} — Ambrosia Vastra`,
    html,
    text,
    replyTo: 'care@ambrosiavastra.com',
  });
}

export async function sendReturnStatusEmail(options: {
  to: string;
  returnId: string;
  orderId: string;
  requestType: string;
  status: string;
  notes?: string | null;
}): Promise<SendEmailResult> {
  const { orders } = getMailSenders();
  const html = renderBrandEmailHtml({
    eyebrow: `${options.requestType} Request`,
    title: `${options.requestType} #${options.returnId}: ${options.status}`,
    bodyHtml: `
      <p style="margin:0 0 12px;">Your ${escapeHtml(options.requestType.toLowerCase())} request <strong>#${escapeHtml(options.returnId)}</strong> for order <strong>#${escapeHtml(options.orderId)}</strong> is currently <strong>${escapeHtml(options.status)}</strong>.</p>
      ${options.notes ? `<p style="margin:12px 0;padding:12px;background:#faf9f8;border:1px solid #ece7e3;font-size:13px;"><strong>Update Note:</strong> ${escapeHtml(options.notes)}</p>` : ''}
      <p style="margin:0;font-size:12px;color:#6b7280;">For questions, reply to care@ambrosiavastra.com referencing #${escapeHtml(options.returnId)}.</p>
    `,
  });

  const text = `${options.requestType} #${options.returnId} for order #${options.orderId} is now ${options.status}.${options.notes ? ` Note: ${options.notes}` : ''}`;

  return sendEmail({
    from: orders,
    to: options.to,
    subject: `${options.requestType} Update #${options.returnId}: ${options.status} — Ambrosia Vastra`,
    html,
    text,
    replyTo: 'care@ambrosiavastra.com',
  });
}

export async function sendContactInquiryEmail(options: {
  name: string;
  email: string;
  phone?: string;
  message: string;
}): Promise<SendEmailResult> {
  const { auth } = getMailSenders();
  const html = renderBrandEmailHtml({
    eyebrow: 'Storefront Contact Inquiry',
    title: `New Inquiry from ${options.name}`,
    bodyHtml: `
      <p style="margin:0 0 8px;"><strong>Name:</strong> ${escapeHtml(options.name)}</p>
      <p style="margin:0 0 8px;"><strong>Email:</strong> ${escapeHtml(options.email)}</p>
      ${options.phone ? `<p style="margin:0 0 8px;"><strong>Phone:</strong> ${escapeHtml(options.phone)}</p>` : ''}
      <p style="margin:12px 0 6px;"><strong>Message:</strong></p>
      <div style="padding:12px;background:#faf9f8;border:1px solid #ece7e3;white-space:pre-line;">${escapeHtml(options.message)}</div>
    `,
  });

  const text = `From: ${options.name} <${options.email}>${options.phone ? ` (${options.phone})` : ''}\n\n${options.message}`;

  return sendEmail({
    from: auth,
    to: (process.env.CONTACT_INBOX_EMAIL || 'care@ambrosiavastra.com').trim(),
    subject: `Contact Inquiry from ${options.name} — Ambrosia Vastra`,
    html,
    text,
    replyTo: options.email,
  });
}
