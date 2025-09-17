export interface Config {
  pagerdutyApiToken: string;
  pagerdutyApiUrl: string;
}

export function loadConfig(): Config {
  const pagerdutyApiToken = process.env.PAGERDUTY_API_TOKEN;
  const pagerdutyApiUrl = process.env.PAGERDUTY_API_URL || 'https://api.pagerduty.com';

  if (!pagerdutyApiToken) {
    throw new Error('PAGERDUTY_API_TOKEN environment variable is required');
  }

  return {
    pagerdutyApiToken,
    pagerdutyApiUrl,
  };
}