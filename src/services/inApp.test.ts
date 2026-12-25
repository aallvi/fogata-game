import { describe, expect, it } from 'vitest'
import { isInAppBrowser } from './inApp'

const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)'
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 8'
const CHROME = 'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36'

describe('in-app browser', () => {
  it.each([
    `${IOS} Mobile/15E148 musical_ly_40.1.0 JsSdk/2.0 NetType/WIFI BytedanceWebview/d8a21c6`,
    `${ANDROID}; wv) ${CHROME} trill_400103 BytedanceWebview/d8a21c6`,
    `${IOS} Mobile/15E148 Instagram 380.0.0.0`,
    `${IOS} Mobile/15E148 [FBAN/FBIOS;FBAV/500.0]`,
  ])('detects %s', (ua) => expect(isInAppBrowser(ua)).toBe(true))

  it.each([
    `${IOS} Version/18.5 Mobile/15E148 Safari/604.1`,
    `${IOS} CriOS/140.0.0.0 Mobile/15E148 Safari/604.1`,
    `${IOS} Mobile/15E148`, // installed on the home screen
    `${ANDROID}) ${CHROME}`,
    `Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${CHROME}`,
  ])('not %s', (ua) => expect(isInAppBrowser(ua)).toBe(false))
})
