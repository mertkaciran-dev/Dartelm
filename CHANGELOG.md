# Faz Çalışma Kaydı

## Faz 2C — Mobil uyumluluk denetimi

- **Durum:** Bu çalışma turunda kaynak kodunda yeni bir mobil düzeltme gerektiren bulgu çıkmadı. Daha önce uygulanmış mobil düzenlemeler 360, 390, 768 ve 1280 px hedefleri için kaynak üzerinden yeniden gözden geçirildi. Bu turda Supabase bağlantısı veya gerçek kullanıcı oturumuyla tarayıcı testi yapılmadı.
- **Sayfa denetimi / bulgu ve çözüm:**
  - `/`, `/kesfet`, `/kesfet/yukle`: dar ekranda içerik genişliğini aşmayan hero/video alanları ve yatay kaydırılabilir içerik şeritleri; video görünümü `100dvh` kullanıyor.
  - `/fikirler`, `/fikirler/[id]`, `/fikirler/yeni`: filtreler tek satır yatay kayıyor; içerik ve formlar dar ekranda sütuna düşüyor.
  - `/topluluk`, `/topluluk/[id]`: filtre şeridi yatay kayıyor; gönderi/cevap formları dar ekranda kullanılabilir genişlikte.
  - `/pazar`, `/pazar/[id]`, `/pazar/yeni`: filtreler yatay kayıyor; uzun ve boşluksuz ürün metinlerinin taşması engellenmiş, formlar mobilde sütun düzeninde.
  - `/projeler`, `/projeler/[id]`: mobil filtre satırı yatay kayıyor; içerik kartları ekran genişliğine sığıyor.
  - `/mesajlar`, `/mesajlar/[username]`: sohbet yüksekliği `100dvh` ile sınırlandırılmış; mesaj alanı kayıyor ve gönderim alanı görünür kalıyor.
  - `/u/[username]`: profil sekmeleri mobilde yatay kayıyor; uzun metinler sarılıyor/kırpılıyor.
  - `/liderlik`, `/siparisler`, `/ara`, `/ayarlar`: denetlenen yerleşimlerde ek yatay taşma bulgusu yok.
  - `/login`, `/kayit`, `/sifremi-unuttum`, `/sifre-yenile`, `/panel`: dar ekranda form/kart yerleşimleri tek sütuna düşüyor.
  - Ortak gezinme: 768 px masaüstü menü taşması, masaüstü eşiğinin `lg` olarak ayarlanmasıyla giderilmiş; mobil alt menü için safe-area ve alt içerik boşluğu mevcut.
  - Ortak modal/galeri: komut paleti ve tam ekran galeri safe-area boşluklarıyla açılıyor; medya kontrollerinde dokunma hedefleri en az 44 px.
- **Önceden uygulanmış ilgili dosyalar:** `app/layout.js`, `app/globals.css`, `app/page.js`, `app/ara/page.js`, `app/fikirler/page.js`, `app/pazar/page.js`, `app/pazar/[id]/page.js`, `app/projeler/page.js`, `app/topluluk/page.js`, `app/u/[username]/page.js`, `app/mesajlar/[username]/page.js`, `components/Nav.js`, `components/NavLinks.js`, `components/MobileNav.js`, `components/CommandPalette.js`, `components/CommandPaletteTrigger.js`, `components/LanguageSwitcher.js`, `components/AuthForm.js`, `components/HeroPromptBox.js`, `components/MediaCarousel.js`, `components/MediaUploader.js`, `components/ProductCard.js`, `components/VideoFeed.js`, `components/SkyClouds.js`.
- **SQL sırası:** SQL yazılmadı.
- **Build:** `npm run build` başarılı.
- **Yapılamayanlar:** Bu turda canlı cihaz/browser ölçümü ve oturum gerektiren sayfaların authenticated görünüm testi yapılmadı; kullanıcı Supabase/Storage'a bağlanılmamasını istedi.
- **Karar:** Daha önce tamamlanmış ve build edilmiş mobil düzeltmeler tekrarlanmadı; değişiklik kapsamı gereksiz yere genişletilmedi.
- **Sabah elle test:** 360, 390, 768 ve 1280 px'de gezinme, filtre şeritleri, video/mesaj alanları, formlar, command palette, galeri modalları ve safe-area davranışı; giriş yapılmış görünüm dahil.

## Faz 3 — Mesajlaşma

- **Değişen dosyalar:** `app/actions2.js`, `app/actions-messages.js`, `app/mesajlar/page.js`, `app/mesajlar/[username]/page.js`, `app/mesajlar/loading.js`, `components/ConversationList.js`, `components/MessageWorkspace.js`, `components/MessageThread.js`, `lib/i18n-messages.js`, `lib/i18n-extra.js`, `supabase/009_messaging_realtime.sql`, `CHANGELOG.md`.
- **Yapılanlar:** Konuşma özeti ve okunmamış adetleri; 50 konuşmalık sayfalama ve arama; mobil tek panel ve masaüstü iki panel; mesajlarda 50'şer eski kayıt yükleme; Realtime mesaj/okundu güncellemeleri ve özel kanalda geçici yazıyor göstergesi; 5 MB tür sınırlı görsel eki özel Storage bucket'ında; gönderici kendi mesajını silebilir; kullanıcı engelleme ve şikayet. Eski otomatik yenileme bileşeni mesaj rotalarından kaldırıldı.
- **Güvenlik:** Mesaj/engelleme/şikayet RLS'i; mesaj yetki sütunlarına özgü grant'ler; engellenen çiftler için `SECURITY DEFINER` kontrolü ve Realtime topic politikası; görsellere yalnızca konuşma katılımcısına imzalı bağlantı.
- **SQL çalıştırma sırası:** `supabase/schema.sql` → `002_mesaj_topluluk.sql` → `003_kesfet.sql` → `004_video_yorum_kaydet_proje.sql` → `005_pazar.sql` → `006_kesfet_yatay_akis.sql` → `007_media_galeri.sql` → `008_notifications.sql` → `009_messaging_realtime.sql`. SQL bu çalışma sırasında **çalıştırılmadı**.
- **Build:** `npm run build` başarılı; mesaj listesi ve konuşma rotaları üretim derlemesinde yer aldı.
- **Yapılamayanlar:** Supabase Realtime, Storage, RLS ve e-posta/oturum gerektiren gerçek uçtan uca senaryolar kullanıcı talimatı gereği bağlanıp test edilmedi. Şikayet formu kullanıcıyı hedefler; mesaj hedefi için tablo modeli mevcut olsa da UI akışı eklenmedi.
- **Kararlar:** Mesaj görselleri mevcut herkese açık galeri bucket'ı yerine ayrı private bucket'ta tutulur. Yazıyor bilgisi veritabanına kaydedilmez; yalnızca katılımcılara yetkili Realtime broadcast ile geçici iletilir. Engelleme iki yönde mesajlaşmayı kapatır ve sohbet listesinden gizler.
- **Sabah elle test:** İki gerçek hesapla anlık gönder/al, okunma bilgisi, yazıyor durumu, 50 kayıt üstünde eski mesaj yükleme, konuşma araması ve unread sayısı; JPEG/PNG/WebP 5 MB sınırı ve private imzalı görsel erişimi; engelleme sonrası iki tarafın mesaj gönderememesi; kullanıcı şikayeti; mobil 360/390 ve masaüstü iki panel.

## Depo / commit işlemi

- Çalışma klasörü başlangıçta Git deposu değildi. İstenen faz commit'lerini üretebilmek için yerel `main` deposu başlatıldı; ilk commit mevcut çalışma ağacının tamamını içerir. `.env.local`, `.next`, `node_modules` ve `.vercel` `.gitignore` ile hariç tutuldu. Uzak depo eklenmedi.

## Faz 4 — Topluluk oluşturma

- **Durum:** Uygulama kodu ve `supabase/010_communities.sql` hazırlandı. SQL bu çalışma sırasında çalıştırılmadı; Supabase, veritabanı ve Storage'a bağlanılmadı.
- **Değişen / eklenen dosyalar:**
  - `app/actions-communities.js`
  - `app/actions2.js`
  - `app/t/[slug]/page.js`, `app/t/[slug]/loading.js`
  - `app/topluluk/page.js`
  - `app/topluluklar/page.js`, `app/topluluklar/loading.js`
  - `app/topluluklar/yeni/page.js`, `app/topluluklar/yeni/loading.js`
  - `components/AuthForm.js`, `components/CommunityActions.js`, `components/CommunityComposer.js`, `components/CommunityModeration.js`
  - `lib/i18n-community.js`, `lib/i18n-extra.js`, `lib/media-data.js`
  - `supabase/010_communities.sql`
  - `CHANGELOG.md`
- **Yapılanlar:** Topluluk keşif/arama ve oluşturma; herkese açık, onaylı ve gizli erişim seçenekleri; slug sayfası, kurallar, akış, üye/istek listesi, katılma/ayrılma, istek onaylama/reddetme, davet bağlantısı, sabitleme ve moderasyon. Topluluk gönderileri mevcut gönderi/galeri altyapısını kullanır. Yeni arayüz metinleri altı dilde tanımlanıp `EXTRA` içine eklendi. Davetle giriş akışında `next` adresi yalnızca aynı sitedeki dahili yola izin verir.
- **Gizlilik ve SQL:** `010_communities.sql`, `schema.sql` ve `002`–`009` dosyalarından sonra çalıştırılmalıdır. Yeni tablolarda RLS, dar sütun izinleri, RPC tabanlı yazma ve gereken `SECURITY DEFINER` yardımcıları bulunur. Özel/onaylı topluluk gönderileri, yanıtları ve görselleri RLS ile kısıtlanır. `media` bucket'ı private yapılır; görseller uygulama tarafından süreli imzalı bağlantıyla sunulur. Moderatörlerin bekleyen istekleri görmesini sağlayan politika ve anon çağrısı güvenli biçimde false dönen moderatör kontrolü de bu SQL'dedir.
- **SQL çalıştırma sırası:** `supabase/schema.sql` → `002_mesaj_topluluk.sql` → `003_kesfet.sql` → `004_video_yorum_kaydet_proje.sql` → `005_pazar.sql` → `006_kesfet_yatay_akis.sql` → `007_media_galeri.sql` → `008_notifications.sql` → `009_messaging_realtime.sql` → `010_communities.sql`. **Hiçbir SQL çalıştırılmadı.**
- **Build:** `npm run build` başarılı; `/t/[slug]`, `/topluluklar` ve `/topluluklar/yeni` rotaları üretim derlemesinde yer aldı.
- **Yapılamayanlar / sınırlar:** Gerçek Supabase RLS, RPC, Realtime/Storage davranışı ve veri gizliliği entegrasyon testi kullanıcı talimatı gereği yapılamadı. Topluluk avatarı ve kapak görseli dosya yüklemesi yerine HTTPS görsel URL'si olarak alınır. Davet bağlantısı 7 gün geçerlidir ve 20 kullanımla sınırlıdır. Yeni topluluk akışında başlık araması ve 20 gönderilik sayfalama vardır; bildirim gönderimi ve gelişmiş moderasyon günlüğü eklenmedi.
- **Kararlar:** Gizli içerik için en güvenli varsayılan seçildi: token olmadan gizli topluluk sayfası bulunamaz; davet token'ı giriş dönüş yolunda korunur; gizli ve onaylı gönderi/yanıt/görsel erişimi üyelik olmadan kapalıdır. Mevcut public media bucket'ının private yapılması nedeniyle tüm galeri gösterimleri imzalı URL üretir. Topluluk ve üyelik yazmaları istemciden doğrudan tabloya değil, sunucu doğrulaması ve yetki kontrolü içeren RPC'lere gider.
- **Elle test listesi (SQL uygulandıktan sonra):**
  1. Sıralı tüm migration'ları, özellikle `010_communities.sql` dosyasını, Supabase üzerinde uygula; policy/function oluşturma hatası olup olmadığını doğrula.
  2. Her görünürlük türünde topluluk oluştur; slug çakışmasını, hatalı URL'leri ve gerekli alan doğrulamasını dene.
  3. Çıkış yapılmış oturumda public akışı; approval topluluğunda yalnızca metadata/aktif üye listesini; private toplulukta token olmadan 404'ü doğrula.
  4. İki hesapla katıl/ayrıl, approval isteği gönderme/onaylama/reddetme ve private davet linkiyle giriş sonrası katılmayı dene.
  5. Aktif üye olarak metin/görsel gönderisi, arama ve sayfalama; moderatör olarak sabitleme/kaldırma, üyeyi çıkarma/engelleme ve istek moderasyonunu dene.
  6. Private community post, reply ve görsellerine üye olmayan hesapla uygulama rotasından, media tablosundan ve doğrudan Storage URL'sinden erişilemediğini; üye hesabında imzalı görsellerin yüklendiğini doğrula.
  7. Türkçe, İngilizce, İspanyolca, Rusça, Almanca ve Çince arayüz metinlerini; mobil görünümü ve davet bağlantısının login/signup doğrulama dönüşünü kontrol et.

## Faz 5 — Proje satışı ve pazar genişletme

- **Durum:** Ürün listeleme, özel teslim dosyaları, wishlist, alıcı değerlendirmeleri, satıcı paneli ve iade talebi akışları hazır. `supabase/011_project_marketplace.sql` yalnızca dosyaya yazıldı; çalıştırılmadı. Supabase, veritabanı veya Storage'a bağlanılmadı.
- **Değişen / eklenen dosyalar:**
  - `app/actions5.js`, `app/pazar/page.js`, `app/pazar/yeni/page.js`, `app/pazar/[id]/page.js`
  - `app/pazar/satici/page.js`, `app/pazar/satici/loading.js`, `app/pazar/istek-listem/page.js`, `app/pazar/istek-listem/loading.js`
  - `app/siparisler/page.js`, `app/api/payments/webhook/route.js`
  - `components/ProductCard.js`, `components/ProductDeliveryManager.js`, `components/ProductWishlistButton.js`, `components/ProductReviewForm.js`, `components/SellerReviewReplyForm.js`, `components/ProductRefundRequestForm.js`, `components/SellerProductControls.js`, `components/RefundRequestControls.js`
  - `lib/format.js`, `lib/i18n-market.js`, `lib/i18n-extra.js`, `lib/product-delivery.js`
  - `lib/payments/index.js`, `lib/payments/test.js`, `lib/payments/stripe.js`, `lib/payments/iyzico.js`
  - `supabase/011_project_marketplace.sql`, `CHANGELOG.md`
- **Yapılanlar:** Ürün türleri (şablon, kaynak kod, tam proje/startup devri, hizmet paketi), HTTPS demo bağlantısı, teknoloji etiketleri, lisans ve sürüm notları; 10 görsele kadar galeri desteği mevcut medya altyapısıyla birlikte. Ürün taslak olarak açılır ve gerekli ZIP/PDF teslim dosyaları doğrulanınca yayınlanır. Ürün başına 5 dosya, dosya başına 100 MB sınırı vardır. Alıcılar ürünleri istek listesine ekleyebilir; ücretsiz edinim veya doğrulanmış ödeme kaydı olanlar değerlendirme yazabilir. Satıcı yanıtı, durum/satış/gelir paneli, sipariş geçmişi ve iade talebi inceleme akışı eklendi.
- **Güvenlik / ödeme:** Teslim dosyaları `product-deliverables` private bucket'ında; Storage erişimi satıcı veya erişim hakkı doğrulanmış alıcıyla sınırlı, uygulama en fazla 5 dakikalık imzalı URL üretir. `delivery_url` artık uygulama sorgularında kullanılmaz ve migration sütun izinlerini daraltır. `payment_verified` varsayılanı false olduğundan eski, `paid` durumunda görünen test siparişleri dosya, yorum veya gelir hakkı vermez. Sıfır fiyatlı ürün ayrı `fulfilled` akışıyla alınabilir. Ücretli checkout devre dışıdır: sipariş veya sahte başarı üretilmez. Stripe adapter'ı webhook imzasını zaman toleransı ve timing-safe karşılaştırmayla doğrular ama sipariş/ödeme değiştirmez; iyzico adapter'ı yapılandırılmamış olarak 503 döndürür.
- **Media gizliliği:** `011` içindeki `community_media_visible` güncellemesi, public ürün görsellerini görünür tutarken taslak ürün görsellerini yalnızca satıcıya; yayından kaldırılmış ürün görsellerini ise satıcıya ve erişim hakkı olan alıcılara açar. Böylece 010'daki community-görsel politikasının ürün taslaklarını herkese açan varsayılanı daraltılır.
- **SQL çalıştırma sırası:** `supabase/schema.sql` → `002_mesaj_topluluk.sql` → `003_kesfet.sql` → `004_video_yorum_kaydet_proje.sql` → `005_pazar.sql` → `006_kesfet_yatay_akis.sql` → `007_media_galeri.sql` → `008_notifications.sql` → `009_messaging_realtime.sql` → `010_communities.sql` → `011_project_marketplace.sql`. **Hiçbir SQL çalıştırılmadı.**
- **Build / kontroller:** `npm run build` başarılı. `i18n-market.js` için altı dilde anahtar/tür şekilleri eşleşti; marketplace ve sipariş UI kodunda `delivery_url` veya `select('*')` kullanımı bulunmadı. SQL parser/psql aracı bu ortamda mevcut olmadığından migration statik olarak gözden geçirildi, Postgres üzerinde doğrulanmadı.
- **Yapılamayanlar:** Gerçek ödeme, webhook'tan sipariş mutasyonu, otomatik para iadesi, satıcı yanıt/bildirim sistemi, gerçek Supabase RLS ve Storage entegrasyon testi eklenmedi. Stripe ve iyzico canlı tahsilat için hazır değildir. Dosya teslimi ZIP/PDF ile sınırlıdır. Migration çalıştırılmadan Faz 5 uygulaması canlıya alınmamalıdır.
- **Kararlar:** Test modunda ücretli ürün için satın alma/sipariş oluşturmak yerine ödeme açıkça devre dışı bırakıldı. Eski ücretli test kayıtları `payment_verified=false` kaldığı için doğrulanmış alım sayılmadı. İade kabulü yalnızca talep durumunu kaydeder; para hareketi olarak gösterilmez. Ücretsiz ürün edinimi, gerçek ödeme iddiası olmadan sıfır tutarlı `fulfilled` kayıt üretir. Migration `011`, mevcut `delivery_url` sütunlarını silmez; sadece yeni uygulama erişimini kapatır.
- **Vercel yayını:** Kullanıcı isteği gereği Faz 5 sonrasında yayın planlandı; ancak bu oturumda `011` uygulanmadığı için yayın yapılmadı. Yeni uygulama migration'ın eklediği alan ve tablolara bağlıdır; migration uygulanıp doğrulanmadan deploy etmek marketplace rotalarını bozabilir. Gerçek Supabase migration kontrolü ve onayından sonra yayınlanmalıdır.
- **Elle test listesi (SQL uygulandıktan sonra):**
  1. Sıralı migration'ları, özellikle `011_project_marketplace.sql` dosyasını uygula; policy, grant, function ve bucket oluşturma hatası olmadığını doğrula.
  2. Altı dilde `/pazar/yeni` üzerinden her ürün türü, sıfır/ücretli fiyat, HTTPS demo, etiket, lisans, sürüm notu ve fotoğraf galerisi oluşturmayı dene; geçersiz URL, fiyat ve alan sınırlarını doğrula.
  3. ZIP/PDF dosyalarında yanlış tür, 100 MB üstü dosya ve 5 dosya sınırını dene; taslakta satıcı görüntüle/sil/yükle; yayınlandıktan sonra doğrudan Storage silmesinin reddedildiğini doğrula.
  4. Çıkış yapılmış kullanıcıyla ücretli checkout'un ödeme/sipariş başarı mesajı üretmediğini; sıfır fiyatlı ürünün giriş gerektirip ücretsiz edinim kaydı oluşturduğunu doğrula.
  5. Alıcı ve satıcı hesaplarıyla süreli indirme bağlantılarını, sahip olmayan üçüncü hesaptan private Storage erişiminin reddini ve eski doğrulanmamış `paid` siparişin yetki vermediğini test et.
  6. Ücretsiz edinmiş alıcıyla değerlendirme/rozet, başka kullanıcıyla değerlendirme reddi, istek listesi, satıcı yanıtı ve liste sayfalarını kontrol et.
  7. İade talebi oluşturup satıcı hesabında kabul/red et; her iki ekranda da gerçek para iadesi yapılmadığı uyarısını doğrula.
  8. Satıcı paneli, gelir hesabı, sipariş geçmişi, ürün durumları, boş/hata durumları ve mobil görünümü kontrol et.
  9. Stripe imza doğrulama davranışını test ortamında doğrula; iyzico'nun yapılandırılmamış yanıtını ve iki adapter'ın da sipariş/ödeme değiştirmediğini teyit et.

## Faz 6 — İnsan bulma ve ortak geliştirme

- **Durum:** Ekip keşfi, proje başvurusu/kararı, proje üyeliği, görev atama, profil becerileri/portfolyo, etkinlik akışı ve proje sohbeti hazırlandı. `supabase/012_project_collaboration.sql` yalnızca dosyaya yazıldı; çalıştırılmadı. Supabase, veritabanı veya Storage'a bağlanılmadı.
- **Değişen / eklenen dosyalar:**
  - `app/actions4.js`, `app/actions-projects.js`
  - `app/ayarlar/page.js`, `app/page.js`, `app/projeler/page.js`, `app/projeler/[id]/page.js`, `app/u/[username]/page.js`
  - `app/ekip-bul/page.js`, `app/ekip-bul/loading.js`
  - `components/ProjectApplicationForm.js`, `components/ProjectChat.js`
  - `lib/i18n-projects.js`, `lib/i18n-extra.js`
  - `supabase/012_project_collaboration.sql`, `CHANGELOG.md`
- **Yapılanlar:** `/ekip-bul` sayfasında rol, beceri ve zaman taahhüdüne göre açık proje/üretici keşfi ve sayfalama; proje sahibi için ekip ilanı ayarları; başvuru, kabul/red, üye rolü, üye çıkarma ve görev atama; profilde beceri, işbirliğine açıklık ve HTTPS portfolyo bağlantıları; proje üyelerine sınırlı görev/not düzenleme, etkinlik akışı ve Realtime proje sohbeti. Proje listesi ve ana sayfadaki devam kartı artık proje üyeliklerini de dikkate alır. Yeni metinler altı dilde tanımlanıp `EXTRA.projects` içine eklendi.
- **Gizlilik / SQL:** Proje üyeliği, başvuru, etkinlik ve mesaj tablolarında RLS ve dar sütun grant'leri vardır. Proje görev/not değişiklikleri yetki denetleyen RPC'lere gider; başvuruların yazılması ve kararları da RPC üzerinden yapılır. Açık ilanların özel görev/not alanlarını açmamak için herkese açık proje keşfi iki `SECURITY DEFINER` RPC'sine ayrıldı; bu RPC'ler yalnızca ilan/profil için gerekli sınırlı sütunları döndürür. Proje detayında görevler, notlar, üyeler, etkinlik ve sohbet yalnızca proje üyesine gösterilir. Sohbet geçmişi hatası boş durum gibi gösterilmez.
- **SQL çalıştırma sırası:** `supabase/schema.sql` → `002_mesaj_topluluk.sql` → `003_kesfet.sql` → `004_video_yorum_kaydet_proje.sql` → `005_pazar.sql` → `006_kesfet_yatay_akis.sql` → `007_media_galeri.sql` → `008_notifications.sql` → `009_messaging_realtime.sql` → `010_communities.sql` → `011_project_marketplace.sql` → `012_project_collaboration.sql`. **Hiçbir SQL çalıştırılmadı.**
- **Build / kontroller:** Son kod için `npm run build` başarılı; `/ekip-bul` ve `/projeler/[id]` üretim rotaları derlendi. `lib/i18n-projects.js` iç içe anahtarları altı dilde karşılaştırıldı; uyumsuzluk bulunmadı. `git diff --check` başarılı. PostgreSQL üzerinde migration doğrulaması yapılmadı.
- **Yapılamayanlar:** SQL migration'ı, RLS/RPC ve Realtime davranışı gerçek Supabase'de sınanmadı; gerçek hesaplarla uçtan uca test ve yayın/deploy yapılmadı. Proje sohbetinde yazıyor göstergesi, başvuru bildirimi dışında moderasyon/ek davet akışları eklenmedi. Gerçek para/ödeme akışı eklenmedi.
- **Kararlar:** `008_notifications.sql` zaten bildirim tablosunu kurduğundan yeni bildirim tablosu oluşturulmadı; yeni bildirimler mevcut `notifications` yapısına eklendi ve ana sayfada altı dilde etiketlenir. İlan sorgusunda tabloya herkese açık select policy eklemek görev/not gizliliğini bozabileceğinden sınırlı çıktı döndüren RPC'ler kullanıldı. Görevler mevcut JSON yapısında tutuldu; yetkili RPC aracılığıyla üye ataması sağlandı. Üye olmayanlar projeye başvuru yapmadan önce yalnızca herkese açık ilan alanlarını görür. Migration sırası `012`'yi önceki tüm migration'lardan sonra çalıştıracak şekilde belirlendi.
- **Elle test listesi (SQL uygulandıktan sonra):**
  1. Sıralı migration'ları, özellikle `012_project_collaboration.sql` dosyasını uygula; policy, grant, function, trigger ve Realtime publication hatası olmadığını doğrula.
  2. İki hesapla projeyi aç/kapat, rol/beceri/taahhüt/gelir notu tanımla; `/ekip-bul` filtreleri, sayfalama ve boş/hata durumlarını altı dilde kontrol et.
  3. Üye olmayan hesaptan ilan detayını ve başvuruyu görüntüle/gönder; başvuru sonrası tekrar gönderme, yanlış rol/mesaj uzunluğu ve yinelenen başvuruyu dene.
  4. Proje sahibi olarak başvuruyu kabul et ve reddet; bildirimin türünü/başlığını, üye rolünü ve bildirim bağlantısını doğrula. Editor, viewer ve üye olmayan kullanıcıyla yetki sınırlarını karşılaştır.
  5. Owner/editor görev ekleme, tamamlama, silme, atama ve not kaydetmeyi; viewer/üye olmayan hesaptan aynı değişikliklerin reddedilmesini doğrula. Üyeyi çıkarma ve atama başarısızlığı bildirimlerini de dene.
  6. İki proje üyesiyle anlık sohbeti, geçmişin son 50 mesajını, uzun mesaj sınırını, boş/hata durumunu ve üyelik kaldırıldıktan sonra mesaj erişiminin kesilmesini dene.
  7. Bir üyenin proje görev/not/sohbet/activity verilerine erişemediğini; açık ilana başvurmayan hesabın yalnızca ilan alanlarını gördüğünü RPC, tablo API'si ve proje detay rotası üzerinden doğrula.
  8. Profil ayarlarında beceri, işbirliğine açıklık ve HTTPS portfolyo bağlantılarını kaydet; geçersiz URL, 20 beceri/10 bağlantı ve uzunluk sınırlarını dene; herkese açık profilde görüntülenmesini kontrol et.
  9. Oturum açmış ana sayfada ekip üyesi projesi/başvuru bildirimi/okunmamış mesaj özetini; mobil ve masaüstü düzenlerini kontrol et.

## Faz 7 — Platform cilası

- **Durum:** Takip sistemi ve takip akışı, bildirim tercihleri, ortak üretici seviyeleri, sayfa metadata'sı ve hata ekranları tamamlandı. `supabase/013_platform_polish.sql` yalnızca dosyaya yazıldı; çalıştırılmadı. Supabase'e bağlanılmadı ve yayın yapılmadı.
- **Değişen / eklenen dosyalar:**
  - `app/actions-social.js`, `app/takip/page.js`, `app/takip/loading.js`
  - `app/ayarlar/page.js`, `app/layout.js`, `app/page.js`, `app/u/[username]/page.js`, `app/fikirler/[id]/page.js`, `app/pazar/[id]/page.js`, `app/liderlik/page.js`
  - `app/error.js`, `app/not-found.js`, `app/opengraph-image.js`
  - `components/FollowButton.js`, `components/NavLinks.js`, `components/MobileNav.js`
  - `lib/creator-levels.js`, `lib/i18n-platform.js`, `lib/i18n-extra.js`, `lib/i18n.js`, `lib/i18n-home.js`
  - `supabase/013_platform_polish.sql`, `CHANGELOG.md`
- **Yapılanlar:** Kullanıcılar takip edilebilir; `/takip` yalnızca takip edilen hesapların fikir/video gönderilerini sayfalı akışta gösterir. Profil sayfasında takip etme ve takipçi/takip edilen sayıları bulunur. Profil ve liderlik ekranları aynı itibar seviye yardımcılarını ve altı dildeki etiketleri kullanır. Bildirim tercihleri ve bunları uygulayan SQL trigger'ı eklendi. Ana sayfadaki gerçek veri bölümleri ve sıfırda gizlenen sayaçlar korundu; uydurma sayaç eklenmedi. Root, profil, fikir ve ürün metadata'sı; Open Graph/Twitter kartı; 404 ve hata ekranları eklendi. `/takip` arama motorlarından gizlidir.
- **SQL çalıştırma sırası:** `supabase/schema.sql` → `002_mesaj_topluluk.sql` → `003_kesfet.sql` → `004_video_yorum_kaydet_proje.sql` → `005_pazar.sql` → `006_kesfet_yatay_akis.sql` → `007_media_galeri.sql` → `008_notifications.sql` → `009_messaging_realtime.sql` → `010_communities.sql` → `011_project_marketplace.sql` → `012_project_collaboration.sql` → `013_platform_polish.sql`. **Hiçbir SQL çalıştırılmadı.**
- **Build / kontroller:** İlk `npm run build`, Open Graph görsel rotasının Node runtime'da Windows ortamında `Invalid URL` hatası vermesi nedeniyle başarısız oldu. Görsel rotası Edge runtime'a alındıktan sonra `npm run build` başarılı oldu. `git diff --check` başarılı. Platform sözlüğü altı dilde tanımlanıp `EXTRA.platform` üzerinden kaydedildi.
- **Yapılamayanlar:** Supabase migration'ı, takip/RLS/politikalar ve bildirim trigger'ı canlı veritabanında çalıştırılmadı; gerçek kullanıcılarla uçtan uca takip/bildirim testi yapılmadı. Vercel deploy edilmedi.
- **Kararlar:** Takip akışı cursor'ı aynı `created_at` değerindeki kayıtları atlamamak için kayıt kimliğiyle birlikte kullanılır. Open Graph rotası derleme hatasını gidermek için Edge runtime kullanır; bu nedenle görsel rotası statik olarak önceden üretilmez. Ana sayfadaki mevcut gerçek veri bölümleri korundu, yinelenen bir "son eklenenler" bölümü ve sahte veri eklenmedi. Migration `013` bildirim tablosunu yeniden oluşturmaz; daha önceki `008_notifications.sql` tablosunu kullanır.
- **Elle test listesi (SQL uygulandıktan sonra):**
  1. `013_platform_polish.sql` dosyasını önceki migration'lardan sonra çalıştır; RLS, grant, trigger ve bildirim tercihlerini kontrol et.
  2. İki hesapla profilden takip et/takibi bırak; takipçi/takip edilen sayılarını ve düğme durumunu her iki hesapta doğrula.
  3. Fikir ve videoları eşit zaman damgalarıyla oluştur; `/takip` sayfalamasında yinelenen/atlanan kayıt olmadığını, boş ve hata ekranlarını kontrol et.
  4. Her bildirim kategorisini ayrı ayrı kapatıp ilgili etkinlik oluştur; bildirimlerin tercihe uyduğunu, tercih yokken varsayılanın açık kaldığını doğrula.
  5. Profil ve liderlik seviyelerini itibar eşiklerinin altında/üstünde kontrol et; altı dilde etiket, sayı biçimi ve takip düğmesini dene.
  6. Ana sayfa, profil, fikir ve ürün sayfalarının Open Graph/Twitter metadata'sını; `/opengraph-image`, 404 ve hata ekranlarını tarayıcı/önizleme kartı araçlarında kontrol et.
  7. Takip akışının `noindex` olduğunu; mobil görünüm, klavye erişimi ve yüklenme/boş/hata durumlarını doğrula.

