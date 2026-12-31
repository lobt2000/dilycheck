# ДілиЧек — design

**Date:** 2026-12-20  
**Status:** Ready for user review  
**Scope:** Personal Android app that imports one receipt, lets one person assign items to people, and copies a split for the group chat.

## Decisions locked

| Topic | Choice |
|---|---|
| Product | New app **ДілиЧек**, separate from AniTube and Grocery Cards |
| Project folder | `E:\dc` |
| Stack | Same personal Expo setup as Grocery Cards (`E:\gc`) and AniTube (`E:\at`) |
| Platform | Android first, sideload APK, no Play Store |
| Users | One phone. The owner assigns items, then copies the result |
| UI | Gemini prototype **ДілиЧек** (Material You), not the dark Grocery Cards look |
| Theme | Light and dark. Default follows the phone setting. Manual override is stored |
| Import | QR of a Ukrainian fiscal receipt, CSV file, manual items |
| Photo OCR | Out of scope for this version |
| Storage | Local SQLite only. No account and no app server |
| Language | Ukrainian UI |

## Goal

Replace the manual receipt split from the Gemini chat:

1. Load a receipt.
2. Add the people who share it.
3. Leave most items on everyone.
4. Assign personal items, including quantity splits such as 1 beer to Юра and 1 beer to Богдан.
5. Copy who pays what.

On first launch the app opens the example receipt from that chat, already split the same way. The user can start a new split from the import sheet, which replaces the example after confirm.

## Stack

Match Grocery Cards / AniTube:

- Expo SDK 58 (`expo ~58.1.1`)
- React 19.3.0, React Native 0.88.1
- TypeScript strict, `expo/tsconfig.base`
- Entry: `index.ts` → `App.tsx`
- Navigation: React Navigation bottom tabs, same pattern as Grocery Cards. `AGENTS.md` in those repos mentions Expo Router, but both local apps use React Navigation. This app follows the local apps.
- `expo-sqlite` for splits
- `@react-native-async-storage/async-storage` for theme preference
- ESLint with `eslint-config-expo`
- `eas.json` profiles `development`, `preview`, `production`, all Android `apk`
- Package id: `ua.personal.dilycheck`
- Slug: `dilycheck`
- Portrait only
- `newArchEnabled: false`, same as Grocery Cards
- No committed `android/` or `ios/` folders

Extra packages, installed with `npx expo install` so versions match SDK 58:

- Camera QR scan
- Document picker for CSV
- Clipboard
- Safe area, screens, status bar

## Screens

Three bottom tabs, same labels as the Gemini prototype:

1. **Чек**
2. **Учасники**
3. **Підсумок**

The check tab has a **Сканувати** button that opens the import sheet.

### Чек

Header:

- App mark and title **ДілиЧек**
- Receipt id and date when known
- Total pill, for example `РАЗОМ 1594,78 ₴`

Filters:

- **Усі (n)**
- **Спільні (n)**
- **Індивідуальні (n)**

Hint card: tap an item to change who it belongs to.

Each item row shows:

- Name
- Quantity × unit price when quantity is not 1
- Line total after discount
- Owner chips, or **На всіх**

If the current split has no items, the check tab offers: scan QR, import CSV, add item by hand, load example receipt.

### Item sheet

Tapping a row opens a bottom sheet:

- Item name and line total
- Text: choose who takes part in this item
- Segmented control: **На всіх порівну** | **Обрані люди**
- **На кожного обраного** with the per-person amount
- Person chips with a colored initial and a check when selected
- Default for **Обрані люди** is an equal money split among the selected people.
- If quantity is greater than 1, the sheet also offers quantity assignment. Each selected person gets a quantity stepper, and the assigned quantities must add up to the item quantity.
- The sheet also offers share weights, default 1. Example: pizza 2:1. Quantity assignment and share weights cannot both be active on the same item.
- **Скасувати** and **Зберегти**

**На всіх порівну** ignores personal selection and splits that line across every current participant.

**Обрані люди** charges only the selected people. If nobody is selected, Save stays disabled.

### Учасники

- List of people with initial avatar, name, and current amount due
- Add a name
- Rename
- Delete, with confirm if that person has assigned items. Their personal assignments return to **На всіх**
- At least one person is required before a split can be calculated. The example receipt starts with Наталя, Богдан, Юра, Йура, Ігор, Христина

### Підсумок

For each person:

- Shared part
- Personal items
- Total due

Also show receipt total and a check that the person totals equal the receipt total.

Actions:

- Copy chat text
- Optional Monobank jar link field. If filled, the copied text includes that link

Chat text format:

```text
ДілиЧек · 1594,78 ₴
Наталя — 286,28 ₴
Богдан — 282,28 ₴
Юра — 291,18 ₴
Йура — 270,28 ₴
Ігор — 232,38 ₴
Христина — 232,38 ₴
```

### Import sheet

Opened from the check screen:

- Scan QR
- Paste receipt link or QR payload
- Import CSV
- Add item by hand: name, quantity, unit price, optional discount

## Theme

Light theme copies the Gemini prototype:

- Background `#F6FAF7`
- Surfaces white / mint cards
- Accent dark green
- Total pill mint
- Rounded chips, bottom sheet, bottom navigation

Dark theme keeps the same layout, type scale, and green accent:

- Background near `#101412`
- Surfaces `#1A211C`
- Text light
- Same mint/green accent, contrast-checked for chips and the total pill

A header button on every tab opens **Світла / Темна / Як у системі**. System is the default.

## Import

### QR

Ukrainian fiscal QR codes contain a DPS lookup URL:

`https://cabinet.tax.gov.ua/cashregs/check?mac=...&date=yyyyMMdd&time=HHmm&id=...&sm=...&fn=...`

The app:

1. Reads the QR or pasted text.
2. Extracts `id`, `fn`, `sm`, `date`, and `time`.
3. Requests the public check payload used by that lookup page.
4. Parses item name, quantity, unit price, line total, and discount into receipt lines.
5. Stores receipt id, timestamp, and total.

If the lookup fails, is offline, or returns no items, show the error and offer CSV or manual entry. Do not invent items.

Older QR payloads that contain the same fields without the full URL are accepted when `id`, `fn`, `sm`, and date can be read.

### CSV

UTF-8 CSV, comma or semicolon. Header row required.

Columns:

- `name` required
- `qty` optional, default `1`
- `unit_price` required unless `line_total` is present
- `line_total` optional, the sum before `discount`; if `unit_price` is also given and `qty × unit_price` differs from it, it is taken as the paid amount
- `discount` optional, default `0`, not negative; a discount can also be its own row with a negative sum

Decimal comma and decimal point are both accepted. One imported file becomes the current receipt and replaces the current item list after confirm.

### XML

Fiscal receipt XML saved from the DPS site (`CHECK` or `RQ`), UTF-8 or windows-1251. The same file button accepts CSV and XML and tells them apart by content.

A row sum may be printed before or after its discount. The reading that matches the receipt total wins. A discount on the whole receipt is spread over the rows by their sums. If the rows still do not match the total, the receipt shows a warning.

### Manual

The user can add, edit, and delete lines. Totals recalculate immediately.

## Split rules

Money is stored in kopiykas (integers). Display uses `1 594,78 ₴`.

For each item:

- Line total = quantity × unit price − discount, unless an imported line total is already the paid amount.
- **Shared:** every current participant pays an equal share of that line.
- **Selected people, equal:** selected people split that line equally.
- **Selected people, quantity:** each person pays `assigned_qty / item_qty` of the line total.
- **Selected people, shares:** each person pays `share / sum(shares)` of the line total.

Quantity mode and share mode are mutually exclusive on one item. A new **Обрані люди** assignment starts as an equal money split among the selected people.

Rounding:

- Compute each person share in kopiykas.
- Give leftover kopiykas one by one to people in list order until the item total is exact.
- The sum of all person totals must equal the receipt total.

Shared items include bags and other lines left on **На всіх**. There is no separate tip/delivery field in this version. The user adds those as manual shared lines.

Discount stays on its own line. Example: Kronenbourg Blanc, 2 × 76,90, discount 54,00, paid 99,80. Split one each: 49,90 and 49,90.

## Data

SQLite tables:

- `splits`: id, title, receipt_id, bought_at, total_kop, source (`qr` | `csv` | `xml` | `manual` | `example`), jar_url, created_at, updated_at
- `participants`: id, split_id, name, sort_order, color
- `items`: id, split_id, name, qty, unit_price_kop, discount_kop, line_total_kop, mode (`shared` | `selected`), sort_order
- `item_shares`: item_id, participant_id, qty, weight
- `qty` may be fractional, for weighed goods such as `0,178` kg of pepper.

The app keeps one active split. Starting a new import replaces the active split after confirm. History of past splits is out of scope.

## Architecture

```text
E:\dc
  App.tsx
  index.ts
  app.json
  eas.json
  package.json
  tsconfig.json
  src/
    theme.ts
    navigation.ts
    db/
    split/          pure money and assignment math
    import/         QR parse, DPS fetch, CSV parse
    screens/
    components/
    i18n/uk.ts
```

- `src/split` has no React. Screens call it and render the result.
- `src/import` returns a normalized receipt `{ receiptId, boughtAt, totalKop, items[] }`.
- UI never computes money itself.

## Errors

- Camera permission denied: explain and offer paste / CSV / manual.
- QR is not a fiscal receipt: say so and keep the current split.
- DPS lookup failed: show the reason and keep the current split.
- CSV missing `name` or price: reject the file and list the bad row numbers.
- Quantity assignment does not add up: block Save and show the remaining quantity.
- Receipt total from items differs from the QR total by more than 1 kopiyka: keep the items, show a warning, use the item sum as the split total.

## Testing

- Unit tests for split math, including the example receipt:
  - shared 1 394,28 / 6 = 232,38
  - Наталя 286,28
  - Богдан 282,28
  - Юра 291,18
  - Йура 270,28
  - Ігор 232,38
  - Христина 232,38
  - sum 1 594,78
- Unit tests for CSV parsing with comma and semicolon, and decimal comma.
- Unit tests for QR payload parsing.
- `npx tsc --noEmit` and `npx expo lint` before the work is called done.
- Manual Android check: example receipt, reassignment sheet, theme switch, CSV import, manual item, copy summary.

## Out of scope

- Photo OCR
- Multi-user editing
- Accounts, sync, Play Store
- Silpo / ATB login from Grocery Cards
- Split history
- iOS-specific polish
