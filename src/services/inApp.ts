/**
 * Browsers embedded in social apps (TikTok, Instagram, Facebook…). Google rejects logins there, and their storage is
 * not shared with Safari/Chrome, so progress made inside doesn't follow the player.
 */
export const isInAppBrowser = (ua: string): boolean =>
  /musical_ly|bytedance|tiktok|trill|instagram|fban|fbav|fb_iab|snapchat|pinterest\/|linkedinapp|; wv\)/i.test(ua)

export const IN_APP = isInAppBrowser(navigator.userAgent ?? '')
