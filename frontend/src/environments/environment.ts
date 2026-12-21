export const environment = {
  production: false,
  apiUrl: 'http://localhost:5000/api',
  baseUrl: 'http://localhost:5000',
  // Prefix for server-hosted files (/uploads/...). Dev: the API origin. Production: '' = same origin as the page,
  // so images always satisfy the CSP `img-src 'self'` whichever hostname (apex, www) the user arrived on.
  assetBase: 'http://localhost:5000',
  appUrl: 'http://localhost:4200',
  stripePublishableKey: 'pk_test_51Sf1ljRC7y76qYe5lOGkrLSjZAIodZ78jzWb5DVtpinHEL8MQ7HAThblflkdtLp2Q2gMeD3ZZJalWUmktJw3qmZ300jRecgalU'
};
