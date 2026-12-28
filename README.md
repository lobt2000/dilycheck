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

Or with GitHub Actions: `.github/workflows/android.yml` builds the APK on every push to `master`, on pull
requests, and on demand (Actions → Android build → Run workflow). Download it from the run's **Artifacts**
(`dilycheck-release`). The build is for 64-bit phones (arm64-v8a).

To publish a release, push a version tag. The signed APK is attached to a GitHub Release:

```bash
git tag v1.0.0
git push origin v1.0.0
```

Releases need these repository secrets (Settings → Secrets and variables → Actions). Without them other builds
get a debug key and will not install over the existing app. To use the EAS keystore, run
`npx eas-cli@latest credentials -p android` → preview → credentials.json → Download:

| Secret | Value |
|--------|-------|
| `SIGNING_KEYSTORE_BASE64` | the keystore file, base64-encoded |
| `SIGNING_KEYSTORE_PASSWORD` | `keystorePassword` |
| `SIGNING_KEY_ALIAS` | `keyAlias` |
| `SIGNING_KEY_PASSWORD` | `keyPassword` |
