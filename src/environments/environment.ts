// Development configuration.
// The Angular dev server runs against the deployed API (CORS allows http://localhost:4200).
// To run against a local backend instead, point apiUrl at it, e.g. 'https://localhost:7001/api/v1'.
export const environment = {
  production: false,
  apiUrl: 'https://smarthub.runasp.net/api/v1',
  apiOrigin: 'https://smarthub.runasp.net',
};
