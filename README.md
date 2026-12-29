# Inspire Publishing

Live: https://mwhzz.github.io/inspire-pub/

File বদলে push করলে (বা GitHub-এ সরাসরি upload করলে) ১-২ মিনিটে site বদলে যায়।

| কোথায় | কী |
|---|---|
| `index.html` | Home page |
| `banners/` | Home page-এর ব্যানার, ছবি ফেললেই চলে আসে |
| `bostu-jogoter-ontorale/` | প্রথম বইয়ের landing page |
| `bostu-jogoter-ontorale/book.json` | ওই বইয়ের লেখক, দাম, ডেলিভারি, Pixel ID |
| `demo-uponnash/`, `demo-shishu/`, `demo-gonit/` | ডেমো landing page: উপন্যাস, শিশুদের বই, গণিত |
| `assets/site.json` | সব page-এর জন্য: hero-র ফরম্যাট, order server-এর ঠিকানা, WhatsApp, ফোন, email, Facebook |
| `worker/` | CAPI ও order server (Cloudflare Worker) |

## Home page-এর ব্যানার

দুটো ফরম্যাট আছে। কোনটা চলবে তা `assets/site.json`-এর `"hero"`-তে লিখুন:

| `"hero"` | কী দেখায় | ছবি কোথায় দেবেন |
|---|---|---|
| `"multiple"` | পাশাপাশি তিনটা চৌকো ব্যানার, বেশি দিলে পালা করে বদলায় | [`banners/multiple/`](banners/multiple/) |
| `"single"` | চওড়া একটা ব্যানার, এলোমেলো ক্রমে একটার পর একটা | [`banners/single/`](banners/single/) |

ছবির সাইজ, নাম আর upload-এর link প্রতিটা folder-এর ভেতরে লেখা আছে।

বদলানোর আগে দেখে নিতে ঠিকানার শেষে লিখুন: `?hero=single` বা `?hero=multiple`। ডেমো ব্যানার দিয়ে ভরা অবস্থায় দেখতে: `?demo` বা `?demo&hero=single`। ডেমোগুলো সাধারণ দর্শক দেখবে না।

## দাম, লেখক, যোগাযোগ

`book.json`:

```json
{
  "title": "বস্তু জগতের অন্তরালে",
  "author": "লেখকের নাম",
  "price": 300,
  "delivery": [
    { "label": "ঢাকার ভেতরে", "amount": 60 },
    { "label": "ঢাকার বাইরে", "amount": 120 }
  ],
  "pixelId": "123456789012345",
  "details": { "পৃষ্ঠা": "১৬০", "ISBN": "..." }
}
```

ওপরের সংখ্যাগুলো উদাহরণ। `price`, `amount` আর `pixelId` ইংরেজি সংখ্যায় লিখবেন। যা ফাঁকা রাখবেন, page-এ তা দেখাবে না।

Order form দেখা যাবে যখন `price` আর `site.json`-এর `endpoint` দুটোই বসানো থাকবে। আগে দেখতে চাইলে page-এর শেষে `?demo` লিখুন: `/bostu-jogoter-ontorale/?demo`। তাতে কিছু পাঠানো হয় না।

## Pixel ও CAPI চালু করা

CAPI-র access token গোপন জিনিস, আর এই repo সবার জন্য খোলা। তাই token থাকে Cloudflare Worker-এ। **Token কখনো এই repo-তে লিখবেন না।**

1. **Pixel ID:** Meta Events Manager থেকে নিয়ে বইয়ের `book.json`-এ `pixelId`-তে বসান।
2. **Order sheet:** নতুন Google Sheet > Extensions > Apps Script। `worker/google-sheet.gs` পুরোটা paste করুন, `KEY` বদলান। Deploy > New deployment > Web app; Execute as: Me; Who has access: Anyone। যে ঠিকানা পাবেন সেটা রাখুন।
3. **Worker** (ফ্রি Cloudflare account লাগবে):
   ```
   cd worker
   npx wrangler login
   npx wrangler deploy
   npx wrangler secret put CAPI_TOKEN_BOSTU_JOGOTER_ONTORALE
   npx wrangler secret put ORDER_WEBHOOK
   npx wrangler secret put ORDER_KEY
   ```
   Token পাবেন Events Manager > আপনার Pixel > Settings > Conversions API > Generate access token।
4. `deploy` শেষে যে `https://...workers.dev` ঠিকানা দেখাবে, সেটা `assets/site.json`-এর `endpoint`-এ বসিয়ে push করুন।
5. **যাচাই:** `https://...workers.dev/check?book=bostu-jogoter-ontorale` খুলুন। `testMode` ছাড়া সব `true` হলে setup ঠিক আছে। এরপর Events Manager > Test events-এর code দিয়ে `npx wrangler secret put TEST_EVENT_CODE` করলে event সেখানে দেখা যাবে। দেখা শেষে `npx wrangler secret delete TEST_EVENT_CODE` দিয়ে মুছে দিন।

যে event যায়: `PageView`, `ViewContent`, `InitiateCheckout` (form-এ হাত দিলে), `Purchase` (order sheet-এ লেখা হলে)। Pixel আর CAPI দুটোতেই একই `event_id` যায়, তাই Meta একবারই গোনে।

## নতুন বই যোগ করা

1. যে page-টা বইয়ের সাথে মানায় (ডেমোগুলোর একটা বা প্রথম বইয়েরটা) সেই folder copy করে নতুন নাম দিন, ছোট হাতের ইংরেজিতে, যেমন `notun-boi/`।
2. `index.html`-এ `data-book="notun-boi"` লিখুন, লেখা ও ছবি বদলান। ডেমো থেকে নিলে `demo-note` লাইন, `noindex` লাইন আর শিরোনামের "(ডেমো)" মুছুন, আর `book.json` থেকে `"demo": true` মুছুন। এটা থাকলে order ও Pixel বন্ধ থাকে।
3. ওই বইয়ের token: `npx wrangler secret put CAPI_TOKEN_NOTUN_BOI`
4. বইয়ের ছবি `img/hero.webp` নামে রাখুন (পেছনটা স্বচ্ছ হলে ভালো)। Home page-এ বইটি নিজে থেকেই চলে আসবে, এই ছবি আর `book.json`-এর নাম ও দাম নিয়ে।

## Domain বদলালে

`worker/wrangler.toml`-এর `SITE_URL` ও `ALLOWED_ORIGINS`, আর HTML-এর `canonical` ও `og:` ঠিকানা বদলে `npx wrangler deploy` চালান।

Font: Noto Serif Bengali, Anek Bangla, Tiro Bangla, Baloo Da 2 (SIL OFL)।
