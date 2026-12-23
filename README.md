# erdemvontrier.com

- `public/` sitenin kendisi. Metinler ve projeler `public/index.html` içinde.
- `netlify/functions/blog.mjs` blog yazılarını kaydeden sunucu fonksiyonu.
- Yazılar Netlify Blobs içinde durur, bu depoda değil.

## Kurulum (bir kez)

Sürükle bırak yüklemede fonksiyon çalışmaz. Siteyi GitHub deposundan yayınla:

1. Bu klasörün içindekileri bir GitHub deposuna yükle.
2. Netlify'da mevcut siteni aç ve bu depoya bağla. Alan adın aynı sitede kalır. Ayarlar `netlify.toml` dosyasından okunur.
3. Netlify'da sitenin ortam değişkenlerine `ADMIN_PASSWORD` ekle. En az 12 karakterlik, başka yerde kullanmadığın bir şifre seç.
4. Siteyi yeniden yayınla. Şifre ancak yeni yayından sonra geçerli olur.

Kontrol: `https://erdemvontrier.com/api/posts` adresi `[]` göstermeli.

## Yazı yazmak

`https://erdemvontrier.com/#yaz` adresini aç, yaz, **Yayınla**'ya bas. Şifre ilk seferde sorulur.
Taslaklar yalnızca yazdığın tarayıcıda durur. Ara sıra **Yedek al**.
