# ДілиЧек

Personal Android helper for splitting one receipt among friends. Scan a Ukrainian fiscal QR, import CSV, or add items by hand, then assign lines and copy who pays what.

Not for Play Store. Sideload only.

## Run

```bash
npm install
npm start
```

Then press `a` for Android.

## Tests

```bash
npm test
npx tsc --noEmit
npx expo lint
```

## Personal APK

```bash
npx eas-cli build --platform android --profile preview
```
