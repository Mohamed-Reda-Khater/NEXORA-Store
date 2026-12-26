'use strict';

/**
 * The four messages the account layer sends. Every template returns plain text
 * and the same content as simple HTML: no images, no tracking pixels, nothing
 * that needs a browser to be readable. Each one is written in English first and
 * repeated in Arabic, because the shop serves both.
 */

/** Keeps anything a visitor typed from becoming markup in the HTML part. */
function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrap(title, paragraphs) {
  const body = paragraphs.map((line) => `<p style="margin:0 0 14px">${line}</p>`).join('\n');
  return `<!doctype html>
<html><body style="margin:0;padding:24px;background:#f6f4f1;font-family:Arial,Helvetica,sans-serif;color:#141414">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;padding:28px;border:1px solid #e6e2dc">
    <h1 style="margin:0 0 18px;font-size:20px;font-weight:600">${title}</h1>
    ${body}
  </div>
</body></html>`;
}

function verificationEmail({ name, code, minutes }) {
  const who = name || 'there';
  const subject = `Your NEXORA confirmation code: ${code}`;
  const text = [
    `Hello ${who},`,
    '',
    `Your NEXORA confirmation code is ${code}.`,
    `It works for ${minutes} minutes and can be used once.`,
    '',
    'Enter it on the confirmation screen to finish creating your account.',
    'If you did not sign up, you can ignore this message and the account will stay unconfirmed.',
    '',
    '---',
    '',
    `مرحبًا ${who}،`,
    '',
    `كود تأكيد حسابك على نيكسورا هو ${code}.`,
    `الكود صالح لمدة ${minutes} دقيقة ويُستخدم مرة واحدة.`,
    '',
    'أدخل الكود في شاشة التأكيد لإكمال إنشاء الحساب.',
    'إذا لم تسجّل حسابًا، تجاهل هذه الرسالة وسيبقى الحساب غير مؤكد.',
    '',
    'NEXORA',
  ].join('\n');

  const html = wrap('Confirm your NEXORA account', [
    `Hello ${who},`,
    `Your confirmation code is <strong style="font-size:22px;letter-spacing:4px">${code}</strong>`,
    `It works for ${minutes} minutes and can be used once.`,
    'Enter it on the confirmation screen to finish creating your account.',
    'If you did not sign up, you can ignore this message.',
    '<span style="display:block;border-top:1px solid #e6e2dc;margin:18px 0"></span>',
    `مرحبًا ${who}، كود تأكيد حسابك هو <strong style="font-size:22px;letter-spacing:4px">${code}</strong>`,
    `الكود صالح لمدة ${minutes} دقيقة ويُستخدم مرة واحدة.`,
  ]);

  return { subject, text, html };
}

function resetEmail({ name, link, minutes }) {
  const who = name || 'there';
  const subject = 'Reset your NEXORA password';
  const text = [
    `Hello ${who},`,
    '',
    'Someone asked to reset the password for this NEXORA account.',
    'Open this link to choose a new one:',
    link,
    '',
    `The link works for ${minutes} minutes, once only.`,
    'If it was not you, ignore this message: your password stays as it is.',
    '',
    '---',
    '',
    `مرحبًا ${who}،`,
    '',
    'طلب أحدهم إعادة تعيين كلمة المرور لحسابك على نيكسورا.',
    'افتح هذا الرابط لاختيار كلمة مرور جديدة:',
    link,
    '',
    `الرابط صالح لمدة ${minutes} دقيقة ولمرة واحدة فقط.`,
    'إذا لم تكن أنت، تجاهل الرسالة وستبقى كلمة المرور كما هي.',
    '',
    'NEXORA',
  ].join('\n');

  const html = wrap('Reset your NEXORA password', [
    `Hello ${who},`,
    'Someone asked to reset the password for this NEXORA account.',
    `<a href="${link}" style="color:#c8452d">Choose a new password</a>`,
    `<span style="color:#6b6b6b;font-size:13px">${link}</span>`,
    `The link works for ${minutes} minutes, once only.`,
    'If it was not you, ignore this message.',
    '<span style="display:block;border-top:1px solid #e6e2dc;margin:18px 0"></span>',
    `مرحبًا ${who}، لاختيار كلمة مرور جديدة افتح الرابط. صالح لمدة ${minutes} دقيقة ولمرة واحدة.`,
  ]);

  return { subject, text, html };
}

function welcomeEmail({ name, storeUrl }) {
  const who = name || 'there';
  const subject = 'Welcome to NEXORA';
  const text = [
    `Hello ${who},`,
    '',
    'Your NEXORA account is confirmed. Welcome.',
    'You can now save a wishlist, keep your addresses and follow your orders.',
    storeUrl ? `Start here: ${storeUrl}` : '',
    '',
    '---',
    '',
    `مرحبًا ${who}،`,
    '',
    'تم تأكيد حسابك على نيكسورا. أهلًا بك.',
    'يمكنك الآن حفظ قائمة أمنياتك وعناوينك ومتابعة طلباتك.',
    storeUrl ? `ابدأ من هنا: ${storeUrl}` : '',
    '',
    'NEXORA',
  ]
    .filter((line) => line !== '')
    .join('\n');

  const html = wrap('Welcome to NEXORA', [
    `Hello ${who},`,
    'Your NEXORA account is confirmed. Welcome.',
    'You can now save a wishlist, keep your addresses and follow your orders.',
    storeUrl ? `<a href="${storeUrl}" style="color:#c8452d">Open the shop</a>` : '',
    '<span style="display:block;border-top:1px solid #e6e2dc;margin:18px 0"></span>',
    `مرحبًا ${who}، تم تأكيد حسابك على نيكسورا. أهلًا بك.`,
  ]);

  return { subject, text, html };
}

function passwordChangedEmail({ name }) {
  const who = name || 'there';
  const subject = 'Your NEXORA password was changed';
  const text = [
    `Hello ${who},`,
    '',
    'The password for this NEXORA account was just changed, and every device that was signed in has been signed out.',
    'If this was you, nothing else to do.',
    'If it was not, reset the password again right away and reply to this message.',
    '',
    '---',
    '',
    `مرحبًا ${who}،`,
    '',
    'تم تغيير كلمة المرور لهذا الحساب، وتم تسجيل الخروج من كل الأجهزة.',
    'إذا كان هذا أنت، فلا حاجة لأي خطوة أخرى.',
    'إذا لم تكن أنت، أعد تعيين كلمة المرور فورًا.',
    '',
    'NEXORA',
  ].join('\n');

  const html = wrap('Your NEXORA password was changed', [
    `Hello ${who},`,
    'The password for this NEXORA account was just changed, and every device that was signed in has been signed out.',
    'If this was you, nothing else to do.',
    'If it was not, reset the password again right away.',
    '<span style="display:block;border-top:1px solid #e6e2dc;margin:18px 0"></span>',
    `مرحبًا ${who}، تم تغيير كلمة المرور وتم تسجيل الخروج من كل الأجهزة.`,
  ]);

  return { subject, text, html };
}

/**
 * The contact form: one message to the shop owner, with replyTo set to the
 * visitor's address by the caller, so answering in a mail client goes straight
 * back to them. Everything the visitor typed is escaped before it reaches the
 * HTML part.
 */
function contactMessage({ name, email, phone, subject, message, reference, receivedAt, language }) {
  const heading = String(subject || '').replace(/[\r\n]+/g, ' ').trim();
  const subjectLine = heading ? `[NEXORA] ${heading}` : `[NEXORA] Message from ${name}`;
  const when = (receivedAt instanceof Date ? receivedAt : new Date()).toISOString();
  const wroteIn = language === 'ar' ? 'كتب الرسالة بالعربية' : 'wrote in English';

  const text = [
    `New message from the contact form (${reference}).`,
    '',
    `Name:  ${name}`,
    `Email: ${email}`,
    `Phone: ${phone || '-'}`,
    `Subject: ${heading || '-'}`,
    `Sent:  ${when}`,
    `Language: ${wroteIn}`,
    '',
    '---',
    '',
    message,
    '',
    '---',
    'Reply to this email and the answer goes to the visitor, not to the shop.',
  ].join('\n');

  const html = wrap('New message from the contact form', [
    `<span style="color:#6b6b6b;font-size:13px">Reference ${escapeHtml(reference)} · ${escapeHtml(when)} · ${escapeHtml(wroteIn)}</span>`,
    `<strong>${escapeHtml(name)}</strong> &lt;${escapeHtml(email)}&gt;`,
    phone ? `Phone: ${escapeHtml(phone)}` : '',
    heading ? `Subject: ${escapeHtml(heading)}` : '',
    `<span style="display:block;border-top:1px solid #e6e2dc;margin:18px 0"></span>`,
    escapeHtml(message).replace(/\n/g, '<br>'),
    `<span style="display:block;border-top:1px solid #e6e2dc;margin:18px 0"></span>`,
    '<span style="color:#6b6b6b;font-size:13px">Replying to this email answers the visitor directly.</span>',
  ]);

  return { subject: subjectLine, text, html };
}

/**
 * Sent once an order is placed and confirmed: for cash on delivery right away,
 * for a card order the moment Stripe confirms the payment. Lists what was
 * ordered, the total and the delivery address, in English and Arabic.
 */
function orderConfirmationEmail({ name, order, storeUrl }) {
  const who = name || 'there';
  const currency = order.currency || 'EGP';
  const money = (value) => `${currency} ${Number(value || 0).toLocaleString('en-EG', { maximumFractionDigits: 2 })}`;
  const lines = (order.items || []).map((item) => `${item.quantity} x ${item.name} — ${money(item.lineTotal)}`);
  const address = order.shippingAddress || {};
  const addressLine = [address.line1, address.city, address.governorate, address.postalCode]
    .filter(Boolean)
    .join(', ');
  const paid = order.paymentStatus === 'paid';
  const method = order.paymentMethod === 'card' ? 'Card (Stripe)' : 'Cash on delivery';

  const subject = `Your NEXORA order ${order.orderNumber} is confirmed`;
  const text = [
    `Hello ${who},`,
    '',
    `Thank you. Your order ${order.orderNumber} is confirmed.`,
    '',
    ...lines,
    '',
    `Subtotal: ${money(order.subtotal)}`,
    `Delivery: ${order.shippingFee > 0 ? money(order.shippingFee) : 'Free'}`,
    `Total: ${money(order.total)}`,
    '',
    `Payment: ${method}${paid ? ' - paid' : ' - pay the courier when the order arrives'}`,
    addressLine ? `Deliver to: ${addressLine}` : '',
    storeUrl ? `Track it here: ${storeUrl}/orders` : '',
    '',
    '---',
    '',
    `مرحبًا ${who}،`,
    '',
    `شكرًا لك. تم تأكيد طلبك ${order.orderNumber}.`,
    ...lines,
    `الإجمالي: ${money(order.total)}`,
    `طريقة الدفع: ${order.paymentMethod === 'card' ? 'بطاقة (Stripe)' : 'الدفع عند الاستلام'}`,
    '',
    'NEXORA',
  ]
    .filter((line) => line !== '')
    .join('\n');

  const html = wrap(`Order ${escapeHtml(order.orderNumber)} is confirmed`, [
    `Hello ${escapeHtml(who)},`,
    `Thank you. Your order <strong>${escapeHtml(order.orderNumber)}</strong> is confirmed.`,
    ...lines.map((line) => escapeHtml(line)),
    `<strong>Total: ${escapeHtml(money(order.total))}</strong>`,
    `Payment: ${escapeHtml(method)}${paid ? ' - paid' : ' - pay the courier when the order arrives'}`,
    addressLine ? `Deliver to: ${escapeHtml(addressLine)}` : '',
    storeUrl ? `<a href="${storeUrl}/orders" style="color:#c8452d">Track your order</a>` : '',
    '<span style="display:block;border-top:1px solid #e6e2dc;margin:18px 0"></span>',
    `مرحبًا ${escapeHtml(who)}، تم تأكيد طلبك ${escapeHtml(order.orderNumber)} بإجمالي ${escapeHtml(money(order.total))}.`,
  ]);

  return { subject, text, html };
}

/** The newsletter welcome: the single-use discount code, in both languages. */
function welcomeCouponEmail({ code, percent = 10, storeUrl }) {
  const subject = `Your NEXORA ${percent}% code is inside`;
  const text = [
    'Hello,',
    '',
    `Thank you for subscribing. Here is your ${percent}% code for your first order:`,
    '',
    code,
    '',
    'Use it in the "Discount code" box at checkout. It works once.',
    storeUrl ? `Start shopping: ${storeUrl}` : '',
    '',
    '---',
    '',
    'مرحبًا،',
    '',
    `شكرًا لاشتراكك. هذا كود خصم ${percent}% على أول طلب:`,
    '',
    code,
    '',
    'استخدمه في خانة «كود الخصم» عند إتمام الطلب. يُستخدم مرة واحدة.',
    '',
    'NEXORA',
  ]
    .filter((line) => line !== '')
    .join('\n');

  const html = wrap(`Your ${percent}% code`, [
    'Hello,',
    `Thank you for subscribing. Here is your ${percent}% code for your first order:`,
    `<div style="font-size:22px;letter-spacing:.08em;font-weight:700;margin:10px 0">${escapeHtml(code)}</div>`,
    'Use it in the "Discount code" box at checkout. It works once.',
    storeUrl ? `<a href="${storeUrl}" style="color:#c8452d">Start shopping</a>` : '',
    '<span style="display:block;border-top:1px solid #e6e2dc;margin:18px 0"></span>',
    `مرحبًا، شكرًا لاشتراكك. كود خصم ${percent}% على أول طلب: <strong>${escapeHtml(code)}</strong>`,
  ]);

  return { subject, text, html };
}

module.exports = { verificationEmail, resetEmail, welcomeEmail, passwordChangedEmail, contactMessage, orderConfirmationEmail, welcomeCouponEmail };


