# 📋 LAPORAN FIX — Validasi Alamat Email Persona Mail

**Tanggal:** 15 Desember 2026
**Repo:** https://github.com/tinotzy/persona-mail
**Commit fix:** `b95515a` (merge ke `main`: `d714482`, via PR #3)
**PR:** https://github.com/tinotzy/persona-mail/pull/3
**Production URL:** https://persona-mail.vercel.app

---

## 1. Masalah

Website berhasil menghasilkan alamat **`mvnfxeu@smartnator.com`**, tetapi aplikasi menampilkan error **"Alamat email tidak valid."**

## 2. Akar Masalah (terkonfirmasi, bukan tebakan)

Validasi hardcode ada di **satu tempat saja** — backend `app/api/email/route.ts` baris 63:

```ts
if (!/^[^\s@]+@gmail\.com$/i.test(email)) return ...400 "Alamat email tidak valid."
```

Regex hanya menerima domain `@gmail.com`, padahal upstream Emailnator bisa menghasilkan domain lain (smartnator.com, dsb). Alamat lolos generate, tapi begitu dipakai ambil inbox → ditolak 400. Seluruh file frontend sudah diperiksa: **tidak ada validasi email di frontend**.

## 3. File yang Diubah

| File | Perubahan |
|---|---|
| `lib/email.ts` | **Baru** — helper `isValidEmail()`: format email benar (local part + `@` + domain bertitik), **tanpa daftar domain hardcode**, maks 254 char, case-insensitive, trim dulu |
| `app/api/email/route.ts` | Ganti regex `@gmail\.com` → `isValidEmail(email)`; komentar menjelaskan domain scraper (gmail / googlemail / smartnator) |
| `tests/email-validation.test.ts` | **Baru** — 7 test dengan node:test |
| `package.json` | Tambah script `"test": "node --test tests/email-validation.test.ts"` |
| `tsconfig.json` | Tambah `allowImportingTsExtensions` (wajib untuk test TS native Node; valid karena `noEmit: true`) |

**Tidak diubah:** integrasi scraper Emailnator, desain UI, fitur lain. Operasi read/delete pakai message ID (bukan email) → tidak terpengaruh domain.

## 4. Hasil Pengujian

### Unit test (`npm test`) — 7/7 PASS

- ✅ `@gmail.com` — `mvnfxeu@gmail.com`, `test.user+tag@gmail.com`
- ✅ `@googlemail.com` — `mvnfxeu@googlemail.com`
- ✅ `@smartnator.com` — `mvnfxeu@smartnator.com` (kasus bug), `a.b-c@smartnator.com`
- ✅ Domain lain: `user@example.org`, `user@mail.sub.example.co.uk`
- ✅ Invalid tetap ditolak: string kosong, tanpa `@`, tanpa titik TLD, double `@`, spasi, local part kosong, kepanjangan (>254 char)
- ✅ Trim whitespace sebelum validasi

### Integrasi (production server lokal)

| Test | Sebelum fix | Sesudah fix |
|---|---|---|
| `inbox` `mvnfxeu@smartnator.com` | ❌ 400 "Alamat email tidak valid." | ✅ lolos validasi, lanjut ke upstream |
| `inbox` `mvnfxeu@gmail.com` | ✅ | ✅ lolos |
| `inbox` `test.user@googlemail.com` | ✅ | ✅ lolos |
| `inbox` `not-an-email` / `user@nodot` / `a b@c.com` / kosong | ✅ 400 | ✅ tetap 400 |

Catatan: respons 502 pada alamat valid di sandbox = validasi diterima sampai langkah upstream, tetapi `emailnator.com` tidak terjangkau dari jaringan sandbox (dibatasi ke host github/npm/pypi).

### Build checks

- `npm run build` — ✅ (Next.js 15.5.29, React 19)
- `npm run lint` — ✅ 0 error, 0 warning
- `npx tsc --noEmit` — ✅ 0 error

## 5. Commit

- **Commit fix:** `b95515a` — `fix: accept any valid email domain in inbox validation`
- **Merge ke `main`:** `d714482` — via PR #3 (https://github.com/tinotzy/persona-mail/pull/3)
- Terverifikasi sudah ada di branch `main` GitHub

## 6. Status Deploy Vercel

| | |
|---|---|
| Deployment ID | `dpl_A7Ho5pQhm3zvRB3wNv3ozrX85HKE` |
| Status | **READY**, `PROMOTED`, alias `persona-mail.vercel.app` aktif |
| Build | Sukses (time-to-ready 29 detik) |
| URL | https://persona-mail.vercel.app |

## 7. ⚠️ Catatan Jujur

**Integrasi inbox dengan email masuk yang sebenarnya TIDAK diuji** dari lingkungan pengembangan ini — `emailnator.com` tidak terjangkau dari sandbox (jaringan dibatasi ke host github/npm/pypi). Yang terbukti dari pengujian:

1. Validasi menerima ketiga domain yang diminta (`gmail.com`, `googlemail.com`, `smartnator.com`)
2. Alamat yang dihasilkan upstream kini diterima untuk operasi inbox (tidak lagi ditolak 400)
3. Jalur upstream tercapai; read/delete tidak terpengaruh perubahan ini

**Belum terbukti:** email benar-benar masuk lalu tampil di inbox. Untuk verifikasi akhir, lakukan sekali dari jaringan biasa: generate alamat → kirim email ke alamat itu → pastikan muncul di inbox dan bisa dibaca/dihapus.
