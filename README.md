# Portal Unit ICT MRSM Arau (dahulu e-Aset ICT)

Sistem inventori dan senggaraan aset ICT Unit ICT MRSM Arau. Ia dibina atas GitHub Pages, Google Sheet dan Google Apps Script, sama seperti e-Kenderaan.

## Fungsi

- **Senarai aset**: carian dan tapisan ikut jenis, lokasi, status, no siri, no harta dan pengguna. Boleh tambah dan edit aset.
- **Pelupusan**: isytihar lupus (tarikh, sebab, no rujukan). Aset dipindah ke tab `PELUPUSAN` dan tidak dipadam. Butang **Pulihkan** memulangkannya ke senarai aktif.
- **Senggaraan (PM)**:
  - Rekod PM pukal ikut bilik, dengan senarai semak ikut jenis aset.
  - Rekod pembaikan bagi satu aset, termasuk sejarah senggaraan setiap aset.
  - Jadual PM tahunan, 6 kitaran setahun (setiap 2 bulan) untuk SKT.
- **Laporan** (cetak/PDF dan Excel):
  - Senarai aset ikut lokasi
  - Ringkasan aset
  - Laporan PM kitaran
  - Laporan PM tahunan (SKT)
  - Aset belum PM
  - Senarai pelupusan
- **Pengguna**: pentadbir boleh tambah pengguna. Kata laluan sementara wajib ditukar semasa log masuk pertama.

## Struktur Google Sheet

| Tab | Isi |
|---|---|
| `ASET` | Aset aktif dan rosak |
| `PELUPUSAN` | Aset dilupus, dengan lajur yang sama seperti `ASET` serta `TARIKH_LUPUS`, `SEBAB_LUPUS`, `NO_RUJUKAN_LUPUS` dan `DILUPUS_OLEH` |
| `SENGGARAAN` | Satu baris untuk setiap rekod PM atau pembaikan |
| `JADUAL_PM` | Lokasi dirancang untuk setiap kitaran (tahun, kitaran 1 hingga 6) |
| `PENGGUNA` | Akaun log masuk. Kata laluan disimpan sebagai hash, bukan teks biasa |
| `LOG` | Jejak audit semua perubahan |
| `SENARAI`, `PERLU SEMAK` | Rujukan daripada import. Sistem tidak menggunakan tab ini |

## Cara pasang

1. **Buat Google Sheet.**
   1. Buka Google Drive dan upload `e-Aset_data_import.xlsx`.
   2. Buka fail itu, kemudian pilih **File > Save as Google Sheets**.
2. **Pasang Apps Script.**
   1. Dalam Sheet tadi, pilih **Extensions > Apps Script**.
   2. Padam kod asal, kemudian tampal kandungan `apps-script/Code.gs`.
   3. Pilih **Project Settings** dan tetapkan zon masa kepada `(GMT+08:00) Kuala Lumpur`.
3. **Jalankan setup sekali.** Pilih fungsi `setup` dan tekan **Run**, kemudian benarkan akses yang diminta. Langkah ini:
   - menambah tab `SENGGARAAN`, `JADUAL_PM`, `PENGGUNA` dan `LOG`;
   - mencipta pengguna awal dengan ID `admin` dan kata laluan sementara `Aset#Arau2026!`.
4. **Deploy.**
   1. Pilih **Deploy > New deployment > Web app**.
   2. Tetapkan *Execute as* kepada **Me** dan *Who has access* kepada **Anyone**.
   3. Salin URL yang berakhir dengan `/exec`.
5. **Sambung laman.** Dalam `app.js`, tukar baris ini kepada URL tadi:
   ```js
   var API_URL = "PASTE_URL_WEB_APP_DI_SINI";
   ```
6. **Hidupkan GitHub Pages.** Dalam repo, pilih **Settings > Pages**, kemudian pilih *Deploy from a branch* dengan cawangan `main` dan folder `/ (root)`.
7. **Log masuk.** Buka laman dan log masuk sebagai `admin`. Anda akan diminta menukar kata laluan.

Setiap kali `Code.gs` diubah, pilih **Deploy > Manage deployments > Edit > New version** supaya URL kekal sama.

## Kitaran PM

| Kitaran | Bulan |
|---|---|
| 1 | Jan - Feb |
| 2 | Mac - Apr |
| 3 | Mei - Jun |
| 4 | Jul - Ogos |
| 5 | Sep - Okt |
| 6 | Nov - Dis |

Kitaran setiap rekod dikira automatik daripada tarikh PM.
