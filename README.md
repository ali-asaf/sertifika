# HSD Bakırçay — Sertifika Doğrulama Portalı

Huawei Student Developers (HSD) Bakırçay tarafından düzenlenen eğitimlerin resmi sertifika doğrulama sayfası.

- **Canlı Adres:** https://ali-asaf.github.io/sertifika/
- **Doğrudan Sorgu Örneği:** https://ali-asaf.github.io/sertifika/?id=HSD-BKC-26-4K9M-7T2P

## Gizlilik & Şifreleme

`data/sertifikalar.json` dosyasında katılımcı adları veya sertifika kodları açık metin olarak saklanmaz. Her kayıt, sertifika kodundan türetilen `SHA-256` anahtarıyla indekslenir ve `PBKDF2-SHA256 (120.000 iterasyon)` + `AES-256-GCM` ile şifrelenir.

## Yeni Katılımcı / Eğitim Ekleme

1. Stüdyodan indirilen şifreli `sertifikalar.json` dosyasını `data/sertifikalar.json` üzerine kopyalayın.
2. Değişikliği `main` dalına gönderin (`git push`); GitHub Pages birkaç saniye içinde güncellenir.
