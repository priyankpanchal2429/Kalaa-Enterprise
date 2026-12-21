import webpush from 'web-push';
import { env, isWebPushConfigured } from './env.js';

if (isWebPushConfigured) {
  webpush.setVapidDetails(env.VAPID_SUBJECT, env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);
}

export { webpush, isWebPushConfigured };
