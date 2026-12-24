/**
 * hCaptcha verification utility
 * Uses the hcaptcha npm package for server-side verification
 */

import fetch from 'node-fetch';

/**
 * Verify hCaptcha token
 * @param {string} token - The hCaptcha response token from the client
 * @returns {Promise<boolean>} - True if verification succeeds
 */
export async function verifyHcaptcha(token) {
  if (!token) {
    console.warn('hCaptcha: No token provided');
    return false;
  }

  const secretKey = process.env.HCAPTCHA_SECRET_KEY;
  const isProd = process.env.NODE_ENV === 'production';

  if (!secretKey || secretKey === 'your_secret_key_here') {
    if (isProd) {
      console.error(
        'hCaptcha: secret key not configured in production — blocking verification (fail closed)'
      );
      return false;
    }
    console.warn('hCaptcha: Secret key not configured, skipping verification (development mode)');
    return true; // Allow in development when not configured
  }

  try {
    const response = await fetch('https://hcaptcha.com/siteverify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        secret: secretKey,
        response: token,
      }),
    });

    const data = await response.json();

    if (!data.success) {
      console.warn('hCaptcha verification failed:', data['error-codes'] || 'Unknown error');
      return false;
    }

    // Optional: Check score for enterprise accounts (0.0 to 1.0)
    // if (data.score !== undefined && data.score < 0.5) {
    //   console.warn('hCaptcha: Low score', data.score);
    //   return false;
    // }

    return true;
  } catch (error) {
    console.error('hCaptcha verification error:', error);
    // In case of network error, we might want to allow or deny based on security policy
    // For now, deny to be safe
    return false;
  }
}

/**
 * Get hCaptcha site key for frontend
 * @returns {string} - The site key or empty string if not configured
 */
export function getHcaptchaSiteKey() {
  const siteKey = process.env.HCAPTCHA_SITE_KEY;
  if (!siteKey || siteKey === 'your_site_key_here') {
    return '';
  }
  return siteKey;
}