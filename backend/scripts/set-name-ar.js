'use strict';

/**
 * Sets the optional Arabic display name on an account, so the dashboard and
 * the storefront show it while the shop is in Arabic.
 *
 *   npm run name:ar -- --name "محمد رضا خاطر"
 *   npm run name:ar -- --name "محمد رضا خاطر" --email you@example.com
 *   npm run name:ar -- --clear
 *
 * With no --email it uses ADMIN_EMAIL from .env, which is the account that
 * signs in to the dashboard. Nothing else on the account changes.
 */
const { connectDB, disconnectDB } = require('../src/config/db');
const User = require('../src/models/User');

function arg(name) {
  const index = process.argv.indexOf(`--${name}`);
  return index > -1 ? process.argv[index + 1] : undefined;
}

async function main() {
  const email = (arg('email') || process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const nameAr = (arg('name') || '').trim();
  const clear = process.argv.includes('--clear');

  if (!email) {
    console.error('Which account? Pass --email you@example.com or set ADMIN_EMAIL in .env.');
    process.exit(1);
  }
  if (!clear && !nameAr) {
    console.error('Usage: npm run name:ar -- --name "محمد رضا خاطر" [--email you@example.com]');
    console.error('       npm run name:ar -- --clear [--email you@example.com]');
    process.exit(1);
  }
  if (nameAr.length > 80) {
    console.error('That name is longer than 80 characters.');
    process.exit(1);
  }

  await connectDB();

  const user = await User.findOne({ email });
  if (!user) {
    console.error(`No account with the email ${email}.`);
    await disconnectDB();
    process.exit(1);
  }

  user.nameAr = clear ? '' : nameAr;
  await user.save();

  console.log(
    clear
      ? `[name:ar] cleared the Arabic name for ${email}. The account name is used again.`
      : `[name:ar] ${email} now shows "${user.nameAr}" when the shop is in Arabic.`
  );
  await disconnectDB();
}

main().catch(async (error) => {
  console.error('[name:ar] failed:', error.message);
  await disconnectDB().catch(() => undefined);
  process.exit(1);
});
