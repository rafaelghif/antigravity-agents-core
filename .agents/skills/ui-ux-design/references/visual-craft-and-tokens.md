# Visual Craft, Contextual Anti-Slop, Tokens & Bilingual Microcopy

Read this when defining a Design Brief, choosing typography and colors, writing UI copy, or polishing spacing and motion.

## 1. Contextual Anti-AI-Slop Rules (By Product Archetype)

Generic defaults ruin generated UIs. Match visual expression to the product archetype rather than applying one blind template:

| Product Archetype | Typography Strategy | Visual Tone & Density |
| :--- | :--- | :--- |
| **Operational / SaaS / Admin / Fintech** | Ultra-legible sans (`Geist`, `Plus Jakarta Sans`, `Inter`, `DM Sans`) paired optionally with monospace (`JetBrains Mono`, `Geist Mono`) for IDs/logs. Enforce sharp weight/size contrast + `tabular-nums`. | Calm neutral surfaces, crisp `1px` hairlines, compact–comfortable density, high data-to-ink ratio, 1 restrained brand accent. |
| **Editorial / Content / Reading** | Expressive serif display (`Fraunces`, `Instrument Serif`, `Newsreader`, `Source Serif 4`) paired with clean sans body. | Airy line-height (`1.6–1.75`), strict `60–68ch` measure, restrained metadata, generous vertical rhythm. |
| **Marketing / Landing / Brand** | **Must** use intentional expressive font pairing (distinct display + readable body). Never fall back to flat default `Inter`/`Arial` everywhere. | Strong focal composition, real product artifact/visual proof, asymmetric rhythm, deliberate brand color anchored to the domain. |
| **Consumer Mobile / Field Tool** | Platform-native clarity (`SF Pro`/Cupertino or `Roboto`/M3) or friendly geometric sans (`Plus Jakarta Sans`, `DM Sans`). | Thumb-friendly bottom actions, `48dp` targets, bold scannable status cues, high outdoor sunlight contrast. |

### Universal Bans (ALL Product Types)
- **No default purple/indigo/blue-pink gradients** (e.g., `from-indigo-500 via-purple-500 to-pink-500`), glowing neon borders, or dark-mode rainbow SaaS clichés unless explicitly requested by the brand.
- **No card-in-card nesting** (`Card > bordered panel > Card`) and no heavy drop shadows on every list row.
- **No excessive glassmorphism** (`backdrop-blur` stacked across cards, forms, and tables). Reserve translucency sparingly for sticky bars or overlays with solid contrast backing.
- **No decorative emojis** in nav items, section headings, table headers, KPI titles, or primary buttons. Use the repo's consistent icon set with restrained sizing.
- **No identical 3-column icon-title-blurb grids** by default when workflow demands a table, split pane, timeline, or editorial hierarchy.
- **No AI cliché copy or fake filler** (see §5 below).

## 2. Do vs Don't Anti-Slop Examples

| Area | ❌ Don't (AI Slop) | ✅ Do (Modern Product Craft) |
| :--- | :--- | :--- |
| **Hero / Header** | Purple gradient banner: *"🚀 Elevate Your Workflow with Next-Gen AI Magic"* + 2 competing shiny buttons + 3 generic icon cards | Crisp neutral surface, specific outcome headline (*"Lacak tagihan dan rekonsiliasi bank dalam satu tempat"*), 1 primary CTA (*"Mulai Rekonsiliasi"*), 1 quiet secondary link, real table preview |
| **Dashboard Layout** | 6 rainbow bordered KPI boxes (`shadow-lg`) stacked above cards inside cards | Quiet summary strip separated by `1px` hairlines (`tabular-nums`, delta badge with color+text), followed by an actionable exception table sorted by urgency |
| **Form Controls** | Placeholder-only inputs inside a blurry card, red alert box at top saying *"Invalid input"* | Persistent visible `<label>`, logical 2-column grouping only for short paired fields (e.g., City / Postal), inline `aria-describedby` message right beneath the invalid field |
| **Destructive Action** | Instant modal wall for every archive click, or silent delete | Undo toast for reversible actions; concise modal naming the exact item and consequence (*"Hapus invoice #INV-2041?"*) with neutral Cancel + red Confirm |
| **Empty State** | Blank table or *"No data available."* | Concise domain copy (*"Belum ada pengiriman yang terlambat hari ini."*) + clear secondary reset or 1 primary CTA when action is needed |
| **Color / Status** | Hardcoded `#7c3aed` everywhere and status dots with no text | Semantic CSS / theme tokens (`--surface`, `--surface-elevated`, `--fg`, `--fg-muted`, `--border`, `--accent`, `--danger`) + icon/text label on every status badge |

## 3. Color System (`oklch` & Semantic Tokens)

Prefer perceptually uniform **`oklch()`** tokens (or semantic theme roles mapped to existing repo tokens — never raw hex scattered in components):

```css
:root {
  /* Neutrals carry a tiny hue tint matching the brand for cohesion */
  --surface: oklch(0.985 0.004 250);
  --surface-subtle: oklch(0.955 0.006 250);
  --surface-elevated: oklch(1 0 0);
  --fg: oklch(0.18 0.015 250);
  --fg-muted: oklch(0.46 0.015 250);
  --border: oklch(0.89 0.008 250);

  /* One restrained primary accent + semantic states */
  --accent: oklch(0.48 0.14 235);
  --accent-fg: oklch(0.985 0.004 235);
  --success: oklch(0.50 0.13 155);
  --warning: oklch(0.62 0.15 70);
  --danger: oklch(0.52 0.18 25);
}
```

- **60-30-10 balance**: ~60% base canvas, ~30% subtle surface/structural chrome, ~10% accent & status cues.
- **Dark mode**: Never invert to pure `#000000` with `#ffffff` glare. Step luminance gently (`0.14` base → `0.18` panel → `0.22` popover), lower accent chroma slightly, and verify `>= 4.5:1` contrast independently.
- **Flutter**: Map roles through `ColorScheme.fromSeed(...)` or explicit `ThemeExtension` tokens — never hardcode `Color(0xFF...)` inside widgets.

## 4. Typography, Spacing, Elevation & Motion

- **Type scale**: Clear hierarchy with `>= 1.2×` step ratio between body (`14–16px`), section heading (`18–22px`), and page title (`26–36px`). Tight display tracking (`-0.02em` to `-0.03em`), crisp display leading (`1.1–1.2`), comfortable body leading (`1.5–1.65`), max `65ch` paragraph width.
- **Numbers & alignment**: Right-align numeric table columns and apply `font-variant-numeric: tabular-nums` (Flutter: `FontFeature.tabularFigures()`) for money, metrics, IDs, and timestamps.
- **Spacing rhythm**: Use a strict `4px` / `8px` grid (`4, 8, 12, 16, 24, 32, 48, 64`). Related elements sit closer (`4–8px`) than separate groups (`24–32px`) — Proximity Principle beats extra borders.
- **Elevation**: Prefer surface shifts + `1px` hairlines for resting layers; reserve soft low-opacity shadows strictly for floating layers (popovers, dropdowns, modals, sticky headers).
- **Motion**: Fast, purposeful, GPU-composited (`transform`, `opacity` only): `120–180ms` micro-interactions, `200–280ms` drawers/sheets, `ease-out` enter, `ease-in` exit. Always honor `prefers-reduced-motion: reduce` / `MediaQuery.disableAnimationsOf(context)`.

## 5. Natural Product-Language Microcopy (ID / EN) & Authentic Data

Write concise, direct copy in the product's real language — never literal stiff AI translations.

| Context | ❌ AI Cliché / Stiff Copy | ✅ Natural Copy (ID / EN) |
| :--- | :--- | :--- |
| Welcome / Header | *"Selamat datang kembali!"*, *"Tingkatkan produktivitas Anda hari ini!"*, *"Supercharge your workflow!"* | *"Ringkasan Kas — Desember 2026"* / *"3 invoice menunggu persetujuan"* |
| Marketing Value | *"Solusi revolusioner yang seamless"*, *"Elevate"*, *"Unlock"*, *"Next-gen"* | *"Tutup buku akhir bulan lebih cepat tanpa impor CSV manual"* / *"Reconcile payouts automatically"* |
| Buttons | *"Submit"*, *"Click Here"*, *"OK"*, *"Proses Data Sekarang"* | *"Simpan Perubahan"*, *"Kirim Invoice"*, *"Hapus Draft"* / *"Save changes"*, *"Create rule"* |
| Empty State | *"Tidak ada data ditemukan"* / *"Lorem ipsum"* | *"Belum ada transaksi untuk periode ini. Impor mutasi bank atau catat transaksi pertama."* |
| Error Message | *"Terjadi kesalahan sistem (Error 500)"* | *"Gagal menyimpan tagihan karena koneksi terputus. Data Anda tetap aman — coba simpan ulang."* |

**Authentic sample data**: When mocking/seeding previews or prototypes, use realistic domain names, varied string lengths (short + long names), non-round figures (`Rp1.482.500`, `$1,284.40`), realistic dates, and mixed statuses — never `John Doe`, `Acme Corp`, `Test 123`, `$100.00`, or `Lorem ipsum`.
