'use strict';

/**
 * Test-only data. The delivered project ships no accounts and no orders; the
 * API and browser suites create what they need here, against their own
 * throwaway database. Never point this at a real deployment.
 */
const User = require('../src/models/User');
const { writeCatalogue } = require('../scripts/load-catalogue');

const ACCOUNTS = [
  { name: 'Store Admin', email: 'admin@nexora.store', password: 'Admin123!', role: 'admin' },
  { name: 'Sara Hassan', email: 'sara@example.com', password: 'Customer123!', role: 'customer' },
];

/** Catalogue plus the two accounts the suites sign in with. Assumes a live connection. */
async function loadFixtures({ fresh = false } = {}) {
  await writeCatalogue({ fresh });

  for (const account of ACCOUNTS) {
    const existing = await User.findOne({ email: account.email });
    if (existing) continue;
    // Seeded accounts are already confirmed: they are fixtures, not signups.
    const user = new User({
      name: account.name,
      email: account.email,
      role: account.role,
      emailVerified: true,
      emailVerifiedAt: new Date(),
    });
    await user.setPassword(account.password);
    await user.save();
  }

  return ACCOUNTS;
}

module.exports = { loadFixtures, ACCOUNTS };
