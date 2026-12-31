# ДілиЧек

Personal Android helper for splitting one receipt among friends. Scan a Ukrainian fiscal QR, import a CSV or fiscal XML file, or add items by hand, then assign lines and copy who pays what.

<p>
  <img src="docs/screenshots/check.png" width="240" alt="Receipt items with the price per person">
  <img src="docs/screenshots/item.png" width="240" alt="Choosing who shares one item">
  <img src="docs/screenshots/summary.png" width="240" alt="Summary of who pays how much">
</p>

- Split each item equally, by quantity or by shares
- Combine several receipts into one split
- Mark who paid and see who owes whom
- Trip fuel calculator, tips, saved groups and history
- Copy the summary for a chat, with an optional monobank Jar link
- No account: receipts stay in SQLite on the phone

This is a prototype: not in Play Store, sideload only. A test APK is in the artifacts of the latest
[Android build](https://github.com/lobt2000/dilycheck/actions/workflows/android.yml) (needs a GitHub account).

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
