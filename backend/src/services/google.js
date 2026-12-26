'use strict';

/**
 * Google sign-in without an SDK: the consent URL, the code-for-token exchange
 * and the ID token check are plain HTTPS calls, so the project keeps its
 * dependency list.
 *
 * Only GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are needed; the redirect URI
 * defaults to the local API callback and must match the one registered in the
 * Google Cloud console.
 */
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const env = require('../config/env');

const AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
const CERTS_ENDPOINT = 'https://www.googleapis.com/oauth2/v3/certs';
const USERINFO_ENDPOINT = 'https://openidconnect.googleapis.com/v1/userinfo';
const ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];

let certCache = { fetchedAt: 0, keys: [] };

function configured() {
  return Boolean(env.googleClientId && env.googleClientSecret);
}

function redirectUri() {
  return env.googleRedirectUri || 'http://localhost:4000/api/auth/google/callback';
}

function buildAuthUrl({ state } = {}) {
  const params = new URLSearchParams({
    client_id: env.googleClientId,
    redirect_uri: redirectUri(),
    response_type: 'code',
    scope: 'openid email profile',
    access_type: 'online',
    prompt: 'select_account',
    include_granted_scopes: 'true',
  });
  if (state) params.set('state', state);
  return `${AUTH_ENDPOINT}?${params.toString()}`;
}

async function fetchJson(url, options) {
  const response = await fetch(url, options);
  const body = await response.text();
  let data;
  try {
    data = body ? JSON.parse(body) : {};
  } catch {
    data = { raw: body };
  }
  if (!response.ok) {
    const detail = data.error_description || data.error || response.statusText;
    const error = new Error(`Google request failed: ${detail}`);
    error.code = 'GOOGLE_REQUEST_FAILED';
    throw error;
  }
  return data;
}

async function signingKeys() {
  const now = Date.now();
  if (certCache.keys.length && now - certCache.fetchedAt < 60 * 60 * 1000) return certCache.keys;
  const data = await fetchJson(CERTS_ENDPOINT);
  const keys = (data.keys || []).map((jwk) => ({
    kid: jwk.kid,
    key: crypto.createPublicKey({ key: jwk, format: 'jwk' }),
  }));
  certCache = { fetchedAt: now, keys };
  return keys;
}

/**
 * Checks the ID token's signature against Google's published keys and returns
 * the claims. Anything that does not verify is refused, never trusted.
 */
async function verifyIdToken(idToken) {
  const decoded = jwt.decode(idToken, { complete: true });
  if (!decoded || !decoded.header || !decoded.header.kid) {
    const error = new Error('Google returned a token without a key id');
    error.code = 'GOOGLE_TOKEN_INVALID';
    throw error;
  }

  const keys = await signingKeys();
  let match = keys.find((entry) => entry.kid === decoded.header.kid);

  if (!match) {
    // Google rotates its keys; look again once before refusing the token.
    certCache = { fetchedAt: 0, keys: [] };
    match = (await signingKeys()).find((entry) => entry.kid === decoded.header.kid);
    if (!match) {
      const error = new Error('Google signing key not found');
      error.code = 'GOOGLE_TOKEN_INVALID';
      throw error;
    }
  }

  return jwt.verify(idToken, match.key, {
    algorithms: ['RS256'],
    audience: env.googleClientId,
    issuer: ISSUERS,
  });
}

function profileFromClaims(claims) {
  return {
    sub: claims.sub,
    email: (claims.email || '').toLowerCase(),
    emailVerified: claims.email_verified === true || claims.email_verified === 'true',
    name: claims.name || '',
    picture: claims.picture || '',
  };
}

/**
 * Trades the one-time code for tokens, then reads the profile from the ID
 * token. If Google answers without one, the userinfo endpoint is used instead,
 * over TLS, with the access token it just issued.
 */
async function exchangeCode(code) {
  if (!configured()) {
    const error = new Error('Google sign-in is not configured');
    error.code = 'GOOGLE_NOT_CONFIGURED';
    throw error;
  }

  const data = await fetchJson(TOKEN_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: env.googleClientId,
      client_secret: env.googleClientSecret,
      redirect_uri: redirectUri(),
      grant_type: 'authorization_code',
    }).toString(),
  });

  if (data.id_token) {
    const claims = await verifyIdToken(data.id_token);
    // The refresh token is what lets the store send mail as this mailbox.
    return { ...profileFromClaims(claims), refreshToken: data.refresh_token };
  }

  if (!data.access_token) {
    const error = new Error('Google did not return a token');
    error.code = 'GOOGLE_TOKEN_INVALID';
    throw error;
  }

  const info = await fetchJson(USERINFO_ENDPOINT, {
    headers: { Authorization: `Bearer ${data.access_token}` },
  });
  return profileFromClaims(info);
}

module.exports = { configured, buildAuthUrl, exchangeCode, verifyIdToken, redirectUri };
