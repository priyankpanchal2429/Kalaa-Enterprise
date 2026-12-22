import webpush from 'web-push';
import { env, isWebPushConfigured as hasVapidEnv } from './env.js';
import { logger } from '../database/connection.js';

let configured = false;

if (hasVapidEnv) {
  try {
    const subject =
      env.VAPID_SUBJECT.startsWith('mailto:') || env.VAPID_SUBJECT.startsWith('https://')
        ? env.VAPID_SUBJECT
        : `mailto:${env.VAPID_SUBJECT}`;
    webpush.setVapidDetails(subject, env.VAPID_PUBLIC_KEY.trim(), env.VAPID_PRIVATE_KEY.trim());
    configured = true;
  } catch (err) {
    logger.error({ err }, 'Invalid VAPID push configuration; Web Push disabled');
    configured = false;
  }
}

export const isWebPushConfigured = configured;
export { webpush };
