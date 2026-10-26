const nodemailer = require('nodemailer');

let transporter = null;
let isEthereal = false;

async function getTransporter() {
  if (transporter) return transporter;

  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
    console.log('📧 Mail: using SMTP', process.env.SMTP_HOST);
  } else {
    const testAccount = await nodemailer.createTestAccount();
    transporter = nodemailer.createTransport({
      host: testAccount.smtp.host,
      port: testAccount.smtp.port,
      secure: testAccount.smtp.secure,
      auth: { user: testAccount.user, pass: testAccount.pass },
    });
    isEthereal = true;
    console.log('📧 Mail: using Ethereal test account:', testAccount.user);
  }
  return transporter;
}

async function sendMail({ to, subject, html, text }) {
  const t = await getTransporter();
  const info = await t.sendMail({
    from: process.env.MAIL_FROM || 'Riyacart <noreply@riyacart.com>',
    to,
    subject,
    html,
    text: text || html.replace(/<[^>]+>/g, ''),
  });

  if (isEthereal) {
    console.log('📬 Preview email:', nodemailer.getTestMessageUrl(info));
  } else {
    console.log('📬 Sent email to', to, '— id', info.messageId);
  }
  return info;
}

module.exports = { sendMail };