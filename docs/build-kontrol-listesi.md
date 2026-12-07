# EAS build kontrol listesi

Free planda ayda 15 iOS build hakkı var ve hata veren build de bir hak yer. Bu yüzden build komutu verilmeden önce aşağıdaki maddelerin **hepsi** kontrol edilir. Bir madde kontrol edilemiyorsa "dene, olmazsa bakarız" denmez: önce o madde çözülür.

## Geçmiş hatalar

| Tarih | Build | Adım | Sebep |
|---|---|---|---|
| 2026-12-02 | production ×2 | Configure expo-updates | Türkçe locale yüzünden yereldeki fingerprint EAS'tan farklı çıktı |
| 2026-12-06 | development ×2 | Configure expo-updates | Aynı sebep; `eas build` locale ayarı olmadan çalıştırıldı |

Locale sorunu `package.json`'daki script'lerle çözüldü (`LC_ALL=en_US.UTF-8`). Çıplak `eas build` ya da `npx eas-cli build` **asla** kullanılmaz.

## Build'den önce

Komutlar `LC_ALL=en_US.UTF-8` ile çalıştırılır.

### 1. Hangi kod gidiyor

- [ ] Doğru klasör ve branch mi? (`git status -sb`)
- [ ] Commit'li kod main ile aynı mı? (`git diff --stat HEAD origin/main` boş olmalı)
- [ ] **Commit'lenmemiş değişiklik var mı?** EAS çalışma klasörünü olduğu gibi yükler; commit'lenmemiş dosyalar da build'e girer. Ya hepsi commit'lenir ya da build temiz bir main kopyasından alınır. Bilerek dahil edilecekse kullanıcıya söylenir.

### 2. Kod derleniyor mu

- [ ] `npx tsc --noEmit` hatasız
- [ ] `npm test` hepsi geçiyor
- [ ] `npx expo lint` hata yok
- [ ] `npx -y expo-doctor` bütün kontroller geçiyor
- [ ] Widget Swift kodu derleniyor:
  ```bash
  SDK=$(xcrun --sdk iphoneos --show-sdk-path); xcrun --sdk iphoneos swiftc -typecheck -parse-as-library -target arm64-apple-ios17.0 -sdk "$SDK" targets/widget/*.swift
  ```
- [ ] `targets/widget/ReadingRoomAttributes.swift` ile `modules/reading-activity/ios/ReadingRoomAttributes.swift` aynı (yalnızca yorum satırı farklı olabilir)

### 3. Config ve fingerprint

- [ ] `npx expo config --type public` hatasız çözülüyor; plugin listesi beklenen gibi
- [ ] Runtime version yerelde hesaplanıyor:
  ```bash
  LC_ALL=en_US.UTF-8 npx expo-updates runtimeversion:resolve --platform ios --workflow managed
  ```
  Dev build için başına `APP_VARIANT=development` eklenir.
- [ ] Aynı komut `LC_ALL=tr_TR.UTF-8` ile farklı sonuç veriyorsa bu beklenen bir durum; script'ler İngilizce locale kullandığı için sorun değil. Yine de build **yalnızca** script'le alınır.
- [ ] Native bir şey değişti mi? `npx -y eas-cli fingerprint:compare --build-id <son build>` neyin değiştiğini gösterir. Değişiklik yoksa build'e gerek yoktur, OTA yeterlidir.

### 4. EAS tarafı

- [ ] Ortam değişkenleri tanımlı: `npx -y eas-cli env:list production --format short`. `EXPO_PUBLIC_SUPABASE_URL` ve `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` olmalı. `.env.local` EAS'a gitmez.
- [ ] Kalan hak: `npx -y eas-cli account:usage irmakari --non-interactive`
- [ ] Yeni bir yetenek eklendiyse (push, App Group, Live Activity) kimlik bilgileri etkileşimli olarak yenilenir. Build'i bu yüzden kullanıcı kendi terminalinde başlatır; Apple ve Expo girişleri ile 2FA onundur.
- [ ] Sürüm: `appVersionSource: remote` ve `autoIncrement` açık, build numarası kendiliğinden artar. 1.0.0 App Store'da yayınlandıysa önce sürüm numarası yükseltilir.

### 5. Sunucu

- [ ] Build'deki kodun ihtiyaç duyduğu migration'lar ve edge function'lar production'da (`supabase/migrations` ile karşılaştırılır; deploy'u kullanıcı yapar)

## Komutlar

```bash
npm run build:ios
```
Production build alır ve TestFlight'a otomatik gönderir.

```bash
npm run build:dev
```
Telefon için dev client build'i alır.

## Build sürerken

- `npx -y eas-cli build:view <id> --json` ile durum izlenir.
- Logda kritik adımlar: **Configure expo-updates** (eski hataların hepsi burada), **Prepare credentials** (her iki hedef), **Eager bundle** (JS) ve **Run fastlane** (Xcode derlemesi).

## Build'den sonra

- Yeni build'in runtime version'ı not edilir. Bundan sonraki OTA'lar (`npm run update`) yalnızca bu runtime'a sahip build'lere iner.
