<div dir="rtl">

# סל קניות – מעקב הוצאות בסופר

רישום קניות (סופר, פריט, מחיר, כמות ותאריך), סיכום חודשי והשוואת מחירים בין סופרים. עובד בלי אינטרנט, והנתונים נשמרים רק בטלפון.

## התקנה

**אנדרואיד (7 ומעלה):** מורידים לטלפון את [`dist/supermarket.apk`](dist/supermarket.apk), פותחים ומאשרים התקנה ממקור לא מוכר.

**אייפון:** צריך לארח את התיקייה `docs/` בכתובת HTTPS (למשל GitHub Pages), לפתוח ב‑Safari ולבחור "שיתוף" ואז "הוספה למסך הבית".

</div>

## Development

- `docs/` – the web app (no build step, no dependencies). `logic.js` holds the calculations.
- `android/` – a small WebView wrapper that bundles `docs/`. Build with `android/build.sh` (requirements are listed in the script).
- `node --test` runs the tests.

When releasing: bump `CACHE` in `docs/sw.js` and `versionCode` in `android/AndroidManifest.xml`. Sign with the same `release.jks`, which is not in the repository; Android refuses updates signed with a different key.
