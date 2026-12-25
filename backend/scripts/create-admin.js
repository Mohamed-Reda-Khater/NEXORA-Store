'use strict';

/**
 * Creates (or repairs) the first admin account. With no seed there is no
 * account to sign in with, so this is the bootstrap path.
 *
 *   npm run admin:create -- --email you@example.com --password "a long password" --name "Your Name"
 *
 * or set ADMIN_EMAIL, ADMIN_PASSWORD and ADMIN_NAME in .env and run `npm run admin:create`.
 * The password is never printed back.
 */
const { connectDB, disconnectDB } = require('../src/config/db');
const User = require('../src/models/User');

function arg(name) {
  const index = process.argv.indexOf(`--${name}`);
  return index > -1 ? process.argv[index + 1] : undefined;
}

async function main() {
  const email = (arg('email') || process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = arg('password') || process.env.ADMIN_PASSWORD || '';
  const name = (arg('name') || process.env.ADMIN_NAME || 'Store Admin').trim();

  if (!email || !password) {
    console.error('Usage: npm run admin:create -- --email you@example.com --password "..." [--name "Your Name"]');
    process.exit(1);
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    console.error('That email address does not look right.');
    process.exit(1);
  }
  if (password.length < 8 || !/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
    console.error('The password needs at least 8 characters, with a letter and a number.');
    process.exit(1);
  }

  await connectDB();

  let user = await User.findOne({ email }).select('+passwordHash');
  const created = !user;
  if (!user) user = new User({ email, name, role: 'admin' });
  user.role = 'admin';
  // Bootstrapped by hand on the server, so there is no code to wait for.
  user.emailVerified = true;
  user.emailVerifiedAt = user.emailVerifiedAt || new Date();
  if (name) user.name = name;
  await user.setPassword(password);
  await user.save();

  console.log(
    created
      ? `[admin] created ${email} as an admin. You can sign in now.`
      : `[admin] ${email} already existed: role set to admin and the password replaced.`
  );
  await disconnectDB();
}

main().catch(async (error) => {
  console.error('[admin] failed:', error.message);
  await disconnectDB().catch(() => undefined);
  process.exit(1);
});
