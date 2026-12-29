// Google Sheet > Extensions > Apps Script এ পুরোটা paste করুন।
// KEY বদলে নিজের একটা লম্বা password দিন, আর Worker-এর ORDER_KEY-তেও ঠিক সেটাই দিন।
const KEY = 'CHANGE-ME';

function doPost(e) {
  const out = (o) => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
  const d = JSON.parse(e.postData.contents);
  if (KEY === 'CHANGE-ME' || d.key !== KEY) return out({ ok: false });

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
    if (sheet.getLastRow() === 0) sheet.appendRow(['সময়', 'অর্ডার', 'বই', 'নাম', 'মোবাইল', 'ঠিকানা', 'ডেলিভারি', 'কপি', 'মোট', 'id']);
    // the same order sent twice is written once
    if (sheet.getRange('J:J').createTextFinder(d.id).matchEntireCell(true).findNext()) return out({ ok: true });
    // the leading ' keeps the 0 in phone numbers and stops text from running as a formula
    const t = (v) => "'" + v;
    sheet.appendRow([new Date(), t(d.id.slice(0, 6).toUpperCase()), t(d.book), t(d.name), t(d.phone), t(d.address), t(d.area), d.qty, d.total, t(d.id)]);
    return out({ ok: true });
  } finally {
    lock.releaseLock();
  }
}
