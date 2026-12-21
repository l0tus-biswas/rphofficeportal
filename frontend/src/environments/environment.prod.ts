export const environment = {
  production: true,
  apiUrl: 'https://rhpoffice.com/api',
  baseUrl: 'https://rhpoffice.com',
  // Prefix for server-hosted files (/uploads/...). Dev: the API origin. Production: '' = same origin as the page,
  // so images always satisfy the CSP `img-src 'self'` whichever hostname (apex, www) the user arrived on.
  assetBase: '',
  appUrl: 'https://rhpoffice.com',
  // Stripe publishable key is served at runtime from the backend .env
  // (GET /api/public/stripe-key). This is only a fallback if that fetch fails.
  stripePublishableKey: ''
};
