# Inspire Publishing

Live: https://mwhzz.github.io/inspire-pub/

কোনো build লাগে না। file বদলে push করলেই site বদলে যায়।

| কোথায় | কী |
|---|---|
| `index.html` | Home page, বইয়ের তাক |
| `bostu-jogoter-ontorale/` | প্রথম বইয়ের landing page |
| `bostu-jogoter-ontorale/book.json` | ওই বইয়ের লেখক, দাম, ডেলিভারি, Pixel ID |
| `assets/site.json` | সব page-এর জন্য: order server-এর ঠিকানা, WhatsApp, ফোন, email, Facebook |
| `worker/` | CAPI ও order server (Cloudflare Worker) |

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

1. নতুন folder বানান, নাম ছোট হাতের ইংরেজিতে, যেমন `notun-boi/`। ভেতরে `index.html` ও `book.json` থাকবে। Page-এর চেহারা বই অনুযায়ী আলাদা হবে।
2. `<body data-book="notun-boi">` লিখুন, আর order form ও `data-...` অংশগুলো প্রথম বইয়ের page থেকে নিন। Tracking ও order নিজে থেকেই চলবে (`assets/js/landing.js`)।
3. ওই বইয়ের token: `npx wrangler secret put CAPI_TOKEN_NOTUN_BOI`
4. Home page-এ `cell--book` block-টা copy করে একটা ফাঁকা ঘরে বসান।

## Domain বদলালে

`worker/wrangler.toml`-এর `SITE_URL` ও `ALLOWED_ORIGINS`, আর HTML-এর `canonical` ও `og:` ঠিকানা বদলে `npx wrangler deploy` চালান।

Font: Anek Bangla, Tiro Bangla (SIL OFL)। 3D: three.js (MIT)।
