# ДілиЧек Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a personal Android Expo app that loads a receipt, assigns items to people, and copies who pays what.

**Architecture:** Pure TypeScript modules own money math, CSV parsing, and fiscal QR parsing. SQLite stores one active split. React Navigation tabs render the Gemini Material You UI with light/dark/system theme. QR lookup calls the public DPS check endpoint and falls back to CSV or manual entry.

**Tech Stack:** Expo SDK 58, React 19.3.0, React Native 0.88.1, TypeScript, expo-sqlite, React Navigation, expo-camera, expo-document-picker, expo-file-system, expo-clipboard, AsyncStorage.

## Global Constraints

- Project folder: `E:\dc`
- Package id: `ua.personal.dilycheck`
- Slug: `dilycheck`
- Expo `~58.1.1`, React `19.3.0`, React Native `0.88.1`
- `newArchEnabled: false`
- Portrait only
- Ukrainian UI
- Money stored as integer kopiykas
- One phone, one active split
- No photo OCR, no accounts, no Play Store
- Do not commit unless the user asks
- Install Expo packages with `npx expo install`
- Verify with `npx tsc --noEmit` and `npx expo lint`

---

### Task 1: Scaffold the Expo app

**Files:**
- Create: `package.json`, `app.json`, `eas.json`, `tsconfig.json`, `index.ts`, `App.tsx`, `eslint.config.js`, `.gitignore`, `assets/*`

**Interfaces:**
- Produces: runnable Expo app with the Grocery Cards dependency baseline

- [ ] **Step 1: Create the project files**

Use the same versions as `E:\gc\package.json` for the shared stack. Add camera, document picker, file system, and clipboard.

- [ ] **Step 2: Install**

Run: `npm install`
Expected: lockfile created, no missing peer errors that block `npx expo start`

- [ ] **Step 3: Typecheck the empty shell**

Run: `npx tsc --noEmit`
Expected: PASS

---

### Task 2: Money helpers

**Files:**
- Create: `src/split/money.ts`
- Test: `src/split/money.test.ts`

**Interfaces:**
- Produces:
  - `parseMoneyToKop(input: string): number`
  - `formatKop(kop: number): string`
  - `formatKopPlain(kop: number): string`

- [ ] **Step 1: Write the failing test**

```ts
import assert from 'node:assert/strict';
import test from 'node:test';
import { formatKop, parseMoneyToKop } from './money';

test('parses decimal comma and point', () => {
  assert.equal(parseMoneyToKop('49,90'), 4990);
  assert.equal(parseMoneyToKop('1594.78'), 159478);
});

test('formats hryvnia with thin grouping', () => {
  assert.equal(formatKop(159478), '1 594,78 ₴');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --experimental-strip-types --test src/split/money.test.ts`
Expected: FAIL, module not found

- [ ] **Step 3: Implement money helpers**

Parse `,` and `.`. Reject empty or non-numeric input. Format with space thousands separator and comma decimals.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --experimental-strip-types --test src/split/money.test.ts`
Expected: PASS

---

### Task 3: Split math

**Files:**
- Create: `src/split/types.ts`, `src/split/calculate.ts`, `src/split/exampleReceipt.ts`
- Test: `src/split/calculate.test.ts`

**Interfaces:**
- Consumes: kopiyka integers from Task 2
- Produces:
  - `calculateSplit(participants, items): SplitResult`
  - Example receipt whose person totals match the spec

- [ ] **Step 1: Write the failing test**

Use the example receipt assignments:
- Kronenbourg: qty 1 to Юра, qty 1 to Богдан, line total 9980
- tomato juice to Наталя, 5390
- Fruter to Йура, 3790
- tissues to Юра, 890
- remaining lines shared

Expected totals: Наталя 28628, Богдан 28228, Юра 29118, Йура 27028, Ігор 23238, Христина 23238, sum 159478.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --experimental-strip-types --test src/split/calculate.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement calculateSplit**

Shared lines split across every participant. Selected equal / quantity / weight modes follow the spec. Leftover kopiykas go to people in list order.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --experimental-strip-types --test src/split/calculate.test.ts`
Expected: PASS

---

### Task 4: CSV and QR parsers

**Files:**
- Create: `src/import/csv.ts`, `src/import/qr.ts`, `src/import/dpsXml.ts`, `src/import/types.ts`
- Test: `src/import/csv.test.ts`, `src/import/qr.test.ts`, `src/import/dpsXml.test.ts`

**Interfaces:**
- Produces:
  - `parseCsv(text: string): ReceiptImport`
  - `parseFiscalQr(payload: string): FiscalQr`
  - `parseCheckXml(xml: string): ReceiptImport`
  - `fetchFiscalReceipt(qr: FiscalQr): Promise<ReceiptImport>`

- [ ] **Step 1: Write failing parser tests**

CSV cases: comma header, semicolon header, decimal comma.
QR cases: full `cabinet.tax.gov.ua/cashregs/check?...` URL and a bare query string.
XML case: two `P` rows with NAME, AMOUNT, PRICE, COST, and a discount row.

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --experimental-strip-types --test src/import/*.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement parsers and DPS fetch**

`fetchFiscalReceipt` GETs `https://cabinet.tax.gov.ua/ws/api_public/rro/chkAllWeb` with `id`, `date` as `yyyy-MM-dd HH:mm:00`, `type=3`, `fn`, `sm`. Decode `checkXml` from JSON or base64, then parse items. Throw a Ukrainian error if the payload has no items.

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --experimental-strip-types --test src/import/*.test.ts`
Expected: PASS

---

### Task 5: SQLite and app state

**Files:**
- Create: `src/db/database.ts`, `src/db/queries.ts`, `src/state/SplitContext.tsx`

**Interfaces:**
- Consumes: example receipt, `ReceiptImport`, `calculateSplit`
- Produces: `useSplit()` with load, replace receipt, edit people, save item assignment, set jar URL

- [ ] **Step 1: Create schema**

Tables from the spec: `splits`, `participants`, `items`, `item_shares`. First launch inserts the example split.

- [ ] **Step 2: Wire context**

Screens read the active split and the calculated result. Mutations persist, then reload.

---

### Task 6: Theme and shell UI

**Files:**
- Create: `src/theme.ts`, `src/i18n/uk.ts`, `src/navigation.ts`, `src/components/*`
- Modify: `App.tsx`

**Interfaces:**
- Produces: light/dark/system theme, three tabs, header, bottom sheet primitives

- [ ] **Step 1: Implement theme tokens from the spec**

Light background `#F6FAF7`. Dark background `#101412`, surface `#1A211C`. Persist override in AsyncStorage.

- [ ] **Step 2: Build the tab shell**

Tabs: Чек, Учасники, Підсумок. Header theme button. Check tab scan button.

---

### Task 7: Screens and import flow

**Files:**
- Create: `src/screens/CheckScreen.tsx`, `src/screens/PeopleScreen.tsx`, `src/screens/SummaryScreen.tsx`, `src/screens/ScanScreen.tsx`, `src/components/ItemSheet.tsx`, `src/components/ImportSheet.tsx`

**Interfaces:**
- Consumes: `useSplit()`, CSV picker, camera QR, DPS fetch

- [ ] **Step 1: Check screen**

Filters, item rows, owner chips, empty state, item sheet with shared/selected, quantity, and weights.

- [ ] **Step 2: People and summary**

Add/rename/delete people. Summary totals, jar link, copy chat text.

- [ ] **Step 3: Import**

Scan QR, paste payload, CSV, manual item. Failed lookup keeps the current split and shows the error.

---

### Task 8: Verify

- [ ] **Step 1: Run unit tests**

Run: `node --experimental-strip-types --test src/split/*.test.ts src/import/*.test.ts`
Expected: PASS

- [ ] **Step 2: Typecheck and lint**

Run: `npx tsc --noEmit`
Run: `npx expo lint`
Expected: both PASS

- [ ] **Step 3: Start the app**

Run: `npx expo start`
Expected: Metro starts. Manual Android check covers example receipt, reassignment, theme, CSV, manual item, copy.
