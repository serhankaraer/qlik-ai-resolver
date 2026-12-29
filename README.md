# qlik-ai-resolver

Şirket içi workflow aracındaki LLM'in (qwen3nextinstruct) Qlik Sense uygulamalarıyla konuşabilmesi için hazırlanmış bir REST servisi. NestJS, TypeScript ve enigma.js ile yazıldı.

Servisin yaptığı işler:

1. **get_metadata:** Uygulamanın ham veri modeli alanlarını (master item değil) etiket, eş anlamlı, rol ve aggregation bilgisiyle döner.
2. **match_values:** Kullanıcının yazdığı terimleri ("istanbul", "beyaz esya", "arcelk") gerçek alan değerleriyle eşleştirir. Türkçe normalizasyon ve fuzzy eşleştirme kullanır.
3. **compile_and_run:** LLM'in ürettiği yapılandırılmış planı **deterministik** olarak set expression'a derler, Engine'de `CheckExpression` ile doğrular, session hypercube ile çalıştırır ve sonuç tablosunu döner.

LLM hiçbir zaman Qlik ifadesi yazmaz, sadece JSON plan üretir. Tırnak kaçışları, alan adı köşeli parantezleri ve tarih ifadeleri kodda üretilir.

> Vektör DB yoktur. Her şey Engine'den canlı okunur. Cache anahtarı `kimlik + appId + son reload zamanı` olduğundan uygulama reload edildiğinde cache kendiliğinden geçersizleşir.

---

## İçindekiler

- [Hızlı başlangıç](#hızlı-başlangıç)
- [Yapılandırma](#yapılandırma)
- [Alan yorumları (COMMENT) formatı](#alan-yorumları-comment-formatı)
- [Uç noktalar (API)](#uç-noktalar-api)
- [Tek uçtan soru-cevap (/ask)](#tek-uçtan-soru-cevap-ask)
- [Bilgi soruları (uygulama hakkında)](#bilgi-soruları-uygulama-hakkında)
- [v2: kısa cümlelere ayırma ve kodla doğrulama](#v2-kısa-cümlelere-ayırma-ve-kodla-doğrulama)
- [Chat ekranı (/ui)](#chat-ekranı-ui)
- [Yanlış cevap bildirme (/bildirimler)](#yanlış-cevap-bildirme-bildirimler)
- [Plan şeması (compile_and_run)](#plan-şeması-compile_and_run)
- [Sorgu tipleri (queryType)](#sorgu-tipleri-querytype)
- [Dinamik Tool tanımları (Admin UI)](#dinamik-tool-tanımları-admin-ui)
- [Örnek akış (workflow) kurgusu](#örnek-akış-workflow-kurgusu)
- [Eşleştirme mantığı ve eşikler](#eşleştirme-mantığı-ve-eşikler)
- [Disk indeksi (match_values ve metadata)](#disk-indeksi-match_values-ve-metadata)
- [Kullanıcı kimliği ve section access](#kullanıcı-kimliği-ve-section-access)
- [Mimari](#mimari)
- [Test uygulaması (Qlik script)](#test-uygulaması-qlik-script)
- [Bilinen sınırlar ve sonraki adımlar](#bilinen-sınırlar-ve-sonraki-adımlar)

---

## Hızlı başlangıç

Gereksinim: Node.js 20 veya üstü.

```bash
npm install
npm test                 # 127 test (birim testleri + mock üzerinde API testi)

# 1) Qlik olmadan akışı denemek için mock mod (fixtures/mock-app.json, appId: demo-satis)
npm run start:mock       # http://localhost:3000

# 2) Gerçek Qlik Engine
cp config/default.json config/local.json   # sadece değiştirmek istediğiniz anahtarları bırakın
#   certs/ klasörüne QMC'den export edilen client.pem, client_key.pem, root.pem
npm run build && npm start
```

Hızlı deneme:

```bash
curl "http://localhost:3000/health?deep=true"
curl "http://localhost:3000/tools/get_metadata?appId=demo-satis&format=compact"
curl -X POST localhost:3000/tools/match_values -H "content-type: application/json" \
     -d '{"appId":"demo-satis","terms":"istanbul, beyaz esya, arcelk"}'
curl -X POST localhost:3000/tools/compile_and_run -H "content-type: application/json" \
     -d '{"appId":"demo-satis","plan":{"measures":[{"field":"Satış Tutarı","agg":"sum"}],"dimensions":["Bölge"],"time":{"type":"YTD"},"topN":5}}'
```

> Mock modda metadata ve eşleştirme gerçekçidir, `compile_and_run` sayıları ise sahtedir (`"mock": true` döner). Amaç akış bağlantısını Qlik'e dokunmadan test etmektir.

---

## Yapılandırma

Ayarlar şu sırayla yüklenir: `config/default.json`, sonra `config/local.json` (varsa), sonra `CONFIG_FILE` ortam değişkeni (varsa), en son da ortam değişkenleri.

**Sürüm güncellerken ayar karşılaştırma** (`config-diff.js`, repo kökünde, `unbundle.js` gibi; ek paket gerekmez):

```bash
node config-diff.js <yeni default.json> <ortam default.json>              # yeni (+), kaldırılan (-), yapısı değişen (~) anahtarlar
node config-diff.js yeni.json ortam.json --degerler                      # değeri farklı anahtarlar da (*)
node config-diff.js yeni.json ortam.json --birlestir default.ortam.json  # yeni yapı + ortamdaki değerler
node config-diff.js yeni.json ortam.json --local config/local.json       # yalnız ortamda farklı değerler
```

`_` ile başlayan açıklama anahtarları (`_aciklama`, `_ornek…`) varsayılan olarak karşılaştırılmaz (`--tum` ile dahil edilir). Önerilen kullanım: ortama özel değerleri `config/local.json` içinde tutmak. Servis bu dosyayı `default.json`'ın üstüne yazar, bundle ve `unbundle.js` ona dokunmaz; böylece her deployment'ta yeni `default.json` aynen alınır, sizin değerleriniz korunur.

| Anahtar | Açıklama |
|---|---|
| `qlik.mode` | `enigma` (gerçek) veya `mock` |
| `qlik.engineUrl` | Örn. `wss://qlik:4747/app/{appId}` (sertifika) veya `wss://qlik/vp/app/{appId}` (virtual proxy). `{identity}` yer tutucusu da kullanılabilir |
| `qlik.auth.type` | `cert` (4747 + client sertifikası + `X-Qlik-User`), `header` (header auth virtual proxy) veya `none` |
| `qlik.auth.userDirectory/userId` | Servis kullanıcısı (şimdilik tüm istekler bu kullanıcıyla) |
| `qlik.auth.rejectUnauthorized` | Self-signed sertifikada test için `false` |
| `qlik.maxOpenApps` | Aynı anda açık tutulacak en fazla app oturumu (LRU). 500-1000 app için 20-50 arası önerilir |
| `qlik.sessionIdleMs / sessionMaxAgeMs` | Boşta kalan oturum kapatma süresi ve oturumun en uzun ömrü |
| `qlik.appInfoTtlMs` | Reload zamanı kontrolünün kısa cache süresi |
| `cache.maxCachedValues` | Bellekte tutulacak toplam tekil değer sayısı (LRU, değer başına ~1,1 KB) |
| `metadata.dictionaryFile` | Alanda COMMENT yoksa kullanılacak yedek sözlük (`config/dictionary.json`) |
| `metadata.fieldWhitelist / fieldBlacklist` | `{"*": [...], "<appId>": [...]}`. Birebir ad veya `re:<regex>`. Whitelist boşsa tüm alanlar açıktır |
| `metadata.includeSamples` | Boyut alanları için örnek değer okunur mu. Adedi `metadata.samplesPerField` (varsayılan 5); LLM'e giden metinde de bu kadarı yazılır |
| `metadata.directionWords` | Yön alanındaki kuruma özel yazımlar: `{high: [], low: []}` |
| `matching.*` | Eşikler (aşağıya bakın), `localMaxCardinality` (varsayılan 50000), `aliasesFile` |
| `compiler.defaultAnchor` | Göreli tarihlerde referans: `max` (veride en büyük tarih) veya `today` |
| `compiler.allowRawExpression` | Deneysel `rawExpression` kaçış kapısı |
| `query.defaultRows / maxRows` | Dönen satır sayısı sınırları |
| `steps.*` | Çok adımlı planların sınırları ve karmaşıklık puanı: `maxSteps`, `maxDepth`, `maxInnerValues`, `maxExpressionLength`, `engineTimeoutMs`, `maxScore`, `inlineMaxScore`, `mode`, `inheritTime`, `inheritFilters`, `score.*` (bkz. [Çok adımlı sorgular](#7-steps-çok-adımlı--n-seviyeli-sorgular)) |
| `assistant.tooComplex` | Sınır aşıldığında kullanıcıya giden sade mesaj (`answer`) ve nedene göre daraltma önerisi (`hints.<REASON>`) |
| `assistant.suggestions` | Devam önerileri: `enabled`, `max` (3), `maxValues` (50), `apps.<appId>.enabled` (bkz. [Devam önerileri](#devam-önerileri)) |
| `feedback.*` | Yanlış cevap bildirimleri: `admins`, `adminKey`, `dir`, `maxReports`, `maxMb` (bkz. [Yanlış cevap bildirme](#yanlış-cevap-bildirme-bildirimler)) |
| `server.errorsAsHttp200` | `true` ise iş hataları HTTP 200 ve `ok:false` ile döner (LLM hatayı okuyup düzeltebilsin diye) |

Ortam değişkenleri: `PORT`, `QLIK_MODE`, `QLIK_ENGINE_URL`, `QLIK_AUTH_TYPE`, `QLIK_CERT_DIR`, `QLIK_USER_DIRECTORY`, `QLIK_USER_ID`, `QLIK_REJECT_UNAUTHORIZED`, `QLIK_MOCK_FIXTURE`, `CONFIG_FILE`, `SUGGESTIONS_ENABLED`. LLM ayarları için (`LLM_URL`, `LLM_HEADERS`, …) bkz. [Tek uçtan soru-cevap](#tek-uçtan-soru-cevap-ask).

**Alias dosyası** (`config/aliases.json`): kısaltma ve argo ifadeleri gerçek değere eşler. `global` tüm uygulamalarda, `apps.<appId>` yalnızca o uygulamada geçerlidir. `field` verilmezse değer aranan tüm alanlarda birebir aranır. Dosyayı değiştirdikten sonra `POST /cache/refresh` çağırın.

---

## Alan yorumları (COMMENT) formatı

Alan anlamlarının **birincil kaynağı Qlik alan yorumlarıdır**. Engine'de `Doc.GetTablesAndKeys` çağrısının döndürdüğü `FieldInTableData` yapısındaki `qComment` ve `qTags` alanlarından okunur ([Qlik dokümantasyonu](https://help.qlik.com/en-US/sense-developer/february2018/apis/EngineAPI/definitions-FieldInTableData.html)).

```
label=Ciro; syn=hasılat,gelir,satış; role=measure; agg=sum; priority=1; desc=KDV hariç net satış (TL)
```

| Anahtar | Değerler | Not |
|---|---|---|
| `label` | Kullanıcı dostu ad | Yoksa alan adı kullanılır |
| `syn` | Virgülle ayrılmış eş anlamlılar | Terim ve alan eşleştirmede kullanılır |
| `role` | `measure`, `dimension`, `date`, `key` (Türkçe: `ölçü`, `boyut`, `tarih`, `anahtar`) | Yoksa sezgisel tahmin yapılır |
| `agg` | `sum`, `avg`, `min`, `max`, `count`, `countDistinct`, `only`, `median`, `stdev`, `pNN` (yüzdelik, ör. `p90`) | Ölçünün varsayılan aggregation'ı. `only` için aşağıya bakın. Tanınmayan bir değer (ör. `mode`) yok sayılır ve varsayılan kullanılır; bu durum logda, `get_metadata` ve `compile_and_run` yanıtındaki `warnings` listesinde bildirilir |
| `priority` | Sayı (küçük olan önce gelir) | Birden fazla tarih alanı varsa varsayılanı belirler |
| `desc` | Serbest açıklama ya da `[Alan]` | Sonda yazılırsa içinde `;` kullanılabilir. Yanıtın altında "Alan açıklamaları" olarak da gösterilir |
| `dipnot` (eş: `footnote`) | Serbest metin (kaynak, kısıtlar) ya da `[Alan]` | Yanıtın altında dipnot olur (aşağıya bakın). Sonda yazılır, içinde `;` ve `=` kullanılabilir. Tablo yorumuna da yazılabilir |
| `yon` (eş: `yön`, `direction`) | `yüksek`, `düşük` ya da `[Alan]` | Hangi yönün iyi olduğu. "En kötü 5 şube" sorusunda sıralamayı bu belirler (aşağıya bakın) |
| `varsayilan` (eş: `varsayılan`, `default`) | Değer ya da virgülle ayrılmış değerler, ör. `Bütçe` | Boyut alanına yazılır: soruda bu alan geçmezse kendiliğinden filtre olur (aşağıya bakın) |
| `fmt` (ölçüde) | Ondalık sayısı (`2`), desen (`#.##0,00`, `0,0%`), `yüzde`, `adet`, `tutar` ya da `[Alan]` | Sayının gösterim biçimi (aşağıya bakın) |
| `fmt` (tarihte; eş: `format`, `biçim`) | Qlik tarih/zaman biçimi, ör. `DD.MM.YYYY`, `DD MMMM YYYY`, `DD.MM.YYYY hh:mm` | Sonuçta gösterim biçimi. Tarih alanı kırılım olarak (ya da `timeGrain: day` ile) kullanıldığında boyut `=Date([Alan], 'fmt')` olarak yazılır; biçim saat içeriyorsa `Timestamp()` kullanılır. Değer dual kalır, sıralama sayısaldır. Ay/çeyrek/yıl kırılımları (`MonthName` vb.) değişmez. Yoksa uygulamanın `DateFormat`'ı geçerlidir |
| `nulls` | `count` veya `skip` | Sayma fonksiyonlarında null davranışını belirler (aşağıya bakın). Yazılmazsa Engine'den otomatik belirlenir |
| `unit` (eş: `birim`) | `[Alan]` ya da sabit metin (`TL`, `kg`) | Değerin birimi. `[Alan]`: birim o alandan okunur (aşağıya bakın) |
| `scale` (eş: `olcek`, `ölçek`) | `[Alan]` ya da sayı (`1000`, `1000000`) | Gösterimde değerin bölüneceği sayı. `[Alan]`: ölçek o alandan okunur; alandaki değer sayısal olmalı |
| `scaled` (eş: `bolunmus`, `bölünmüş`) | `evet` | Kolondaki değer ölçeğe **zaten bölünmüş** olarak saklanıyor; servis yeniden bölmez. Yazılmazsa değer ham kabul edilir |
| `pivot` (eş: `sabit`, `fixed`) | Virgülle ayrılmış alan adları | Yalnızca bir ölçüye özel durum için. Normalde **tablo yorumuna** yazılır (aşağıya bakın) |

Ayraç olarak `;` ya da `|` kullanılabilir. Yapısal olmayan bir yorumun tamamı `desc` olarak alınır.

**`agg=only` (tek değer).** Kur, birim fiyat, sorumlu kişi gibi toplanması anlamsız alanlar içindir; ifade `Only({set} [Alan])` olur (eş yazımlar: `tekdeger`, `tekdeğer`). Örnek: `label=Kur; role=measure; agg=only`.

- `Only`, seçilen kırılımda birden fazla farklı değer varsa NULL döner. Servis bunu "veri yok" durumundan ayırmak için aynı kırılımda ek bir sorgu çalıştırır. Birden fazla farklı değer varsa `warnings` listesine "Bu kırılımda tek değer yok…" açıklaması, `multiValue` alanına satır sayısı ve örnekler (`[{measure, rows, examples:[{label, distinct}]}]`) yazılır. Chat cevabında bu açıklama yoksa kod ekler.
- Alan metin ya da tarihse sonuç sayı yerine metin olarak döner.
- `Only` toplanabilir sayılmaz: pivotta toplam satırı, grafikte yığma ve pasta önerilmez.
- Ara adım ve koşullarda ("kuru 30'dan büyük olan ürünler") birden fazla farklı değeri olan kayıtlar koşula girmez; bu da `warnings` ile bildirilir.

**Birim ve ölçek (`unit`, `scale`, `scaled`).** Her KPI'ın birimi (TL, USD, ton) ve ölçeği (bin, milyon, milyar) farklıysa ve bunlar ayrı kolonlardaysa, ölçünün yorumunda nereden okunacağı yazılır. Kolondaki değerlerin hepsi aynı birimdeyse gerek yoktur, `desc` yeterlidir; istenirse sabit de yazılabilir (`unit=TL; scale=1000000`).

```
label=Gerçekleşen; role=measure; agg=sum; unit=[BIRIM]; scale=[OLCEK]
label=Hedef; role=measure; agg=sum; unit=[BIRIM]; scale=[OLCEK]; scaled=evet
```

- İlk satırda kolon ham değeri tutar (12500000 → "12,5 milyon TL"). İkincide değer bölünmüş saklanır (12,5 → "12,5 milyon TL").
- Birim ve ölçek değerle **aynı satırda** (aynı tabloda) olmalıdır. Köşeli parantez önerilir: alan adı yanlışsa uyarı verilir. Parantezsiz yazılan ad modelde varsa alan, yoksa sabit birim sayılır.
- Bölme ve okuma Qlik ifadesidir (`src/core/compiler/units.ts`); sorguya gizli yardımcı kolonlar eklenir. Ölçek kelimesi: 1000 = bin, 1000000 = milyon, 1000000000 = milyar, 1000000000000 = trilyon; başka sayılar "× 500" gibi yazılır.
- Farklı birimler (TL ile USD) toplanmaz: o hücre ya da toplam boş bırakılır ve nedeni yazılır. Birimler birbirine çevrilmez. Birim aynı olsa da ölçekler farklıysa (milyon ile milyar) yine toplanmaz: ölçeği farklı kayıtlar farklı KPI'lardır.
- Yüzde değerleri toplanmaz: `agg=sum` olan ölçüde birimi `%` olan (ya da `fmt` ile yüzde yazılan) birden fazla kayıt bir araya gelirse değer boş bırakılır ve nedeni yazılır. Tek kayıt varsa gösterilir. `agg=avg` gibi başka toplamalar etkilenmez.
- Sayım, oran, pay ve yüzde birim almaz. Birimi farklı satırlar arasında pay, sıra ve birikimli toplam gösterilmez; iki farklı birim kıyaslanmaz.
- "10 milyondan büyük olanlar" gibi eşikler ham değerle, bölünmüş kolonda ise saklanan değerle karşılaştırılır (ikincisinde uyarı yazılır). Histogram aralıklarının adları ham değerledir.
- Birim alanı boş olan satırlar karışık sayılmaz.
- Değerler veri ambarından her seviye için **hesaplanmış** geliyorsa `agg=only` yazın: servis hiçbir şeyi toplamaz, hazır değeri okur. Soruda seviye ya da dönem eksikse birden fazla değer kalır; o zaman değer yerine açıklama gösterilir.
- Bu anahtarlar alan yorumuna (ya da merkezi sözlüğe) yazılır; `COMMENT TABLE` içinde okunmaz.

**Sayı biçimi (`fmt`).** `fmt=[FORMAT]`: biçim satırdan satıra değişir, o alandan okunur. Alanda ondalık sayısı (`2`), desen (`#.##0,00`) ya da `yüzde` / `adet` / `tutar` bulunabilir.

- Yuvarlama yalnızca gösterimdedir; hesap, sıralama ve eşikler tam değerle yapılır.
- `%` içeren biçimde değer oran kabul edilir ve 100 ile çarpılır (0,85 → "%85"). Kolonda 85 duruyorsa `fmt` yerine birimi `%` yazın (`unit=%`).
- Yüzde satırı ölçek almaz. Desendeki para birimi okunmaz, onun yeri `unit`'tir.
- Tanınmayan biçim uygulanmaz; `compile_and_run` yanıtındaki `debugNotes` listesinde (debug paneli) yazar.

**Yön (`yon`).** `yon=düşük`: düşük değer iyidir (şikayet, takipteki kredi). KPI'ya göre değişiyorsa `yon=[YON]`.

- "En iyi", "en kötü", "en başarılı", "en sorunlu" gibi sorularda sıralama yönünü LLM değil bu anahtar belirler. "En çok", "en yüksek" etkilenmez. Kendi iş akışınızda plana `quality: "best"` ya da `"worst"` yazılabilir.
- Tanınan yazımlar: yüksek/düşük, high/low, artan/azalan, yukarı/aşağı, 1/-1, +/-, ▲/▼. Sizdeki farklıysa `config/default.json` → `metadata.directionWords`: `{ "high": ["Y"], "low": ["D"] }`; sonra servis yeniden başlatılır.
- Tanınmayan değer tahmin edilmez: yön kullanılmaz, `debugNotes` içinde yazar.
- Sonuçta yönleri farklı KPI'lar varsa iyi/kötü sıralaması yapılmaz ve bu söylenir; tek KPI'ya filtreleyin.
- Yanıtta `measures[].better` (`high` / `low`) döner; göstergedeki değişim rengi buna göredir (düşük iyiyse artış kırmızı).
- "Kaçıncı sırada" sorusu yönü kullanmaz: 1. sıra varsayılan olarak en yüksek değerdir.

**Varsayılan değer (`varsayilan`).** `label=Senaryo; role=dimension; varsayilan=Bütçe`: soruda senaryo geçmezse Bütçe filtrelenir.

- Yalnızca alanla **aynı tablodaki** ölçülere uygulanır; başka tablodaki ölçülere dokunmaz.
- Alan soruda filtre ya da kırılım olarak geçiyorsa uygulanmaz. "Tüm senaryolar", "senaryoların hepsi" de kapatır. İş akışında `noDefaults: ["Senaryo"]` yazılır.
- Kullanıcı görür: "Şöyle anladım" kutusunda ve yanıtın notunda yazar; yanıtta `defaults` olarak döner.
- `pivot=` ile zorunlu tutulan alanda varsayılan varsa kullanıcıya sorulmaz.
- Değer veride yoksa uygulanmaz, uyarı yazılır.

**Açıklama ve dipnot (`desc`, `dipnot`).** Qlik nesnelerindeki dipnotun karşılığıdır: verinin kaynağı, kısıtları, güncellenme sıklığı.

```
COMMENT TABLE KpiKarne WITH 'KPI karnesi; dipnot=Kaynak: Kurumsal veri ambarı; her gün yenilenir.';
label=Ciro; role=measure; desc=KDV hariç net satış; dipnot=İadeler hariçtir; son 3 gün kesinleşmemiştir.
label=Gerçekleşen; role=measure; desc=[KPI_ACIKLAMA]; dipnot=[KPI_DIPNOT]
```

- **Tablo yorumunda:** o tablonun bütün ölçülerine uygulanır. **Alan yorumunda:** yalnız o ölçü ya da kırılım için. İkisi de varsa ikisi de gösterilir, alanınki önce.
- **`[Alan]`:** metin kayda göre değişir (her satır başka KPI). Sorunun filtreleri ve dönemiyle, isteği yapanın Qlik oturumunda okunur. Birden çok metin varsa hangi KPI'a ait olduğu yazılır. Metin kolonu değerle aynı tabloda olmalıdır. Kendi yorumu yoksa alan listesinden çıkarılır: uzun metinler LLM'e örnek değer olarak gitmez, değer aramasına karışmaz.
- `desc` ve `dipnot` en sona yazılır. `dipnot=`tan sonraki her şey metindir; oraya yazılan `pivot=`, `unit=` gibi anahtarlar uygulanmaz ve logda uyarı çıkar. Tablo yorumunda `pivot=` ve `fact=` `dipnot`tan önce gelmelidir.
- Birden fazla tabloda bulunan alan (ilişki anahtarı) üzerindeki sayımda tablo dipnotu gösterilmez: hangi tablonun kaynağı olduğu bilinemez.
- `/ask` yanıtında bu metinleri **LLM soruya göre yorumlar**, bkz. [Açıklama ve dipnotun yorumu](#açıklama-ve-dipnotun-yorumu).

**Tablo yorumu: crosstable (dikey) fact.** Değerin anlamı tablodaki sabit kolonlara bağlıysa (ör. `HedefDeger`, `HedefTipi` ve `Senaryo` seçilmeden toplanamaz) bu bilgi tablo bazındadır ve tablo yorumuna yazılır:

```
COMMENT TABLE Hedefler WITH 'Takım hedefleri (crosstable) - fact; pivot=HedefTipi,Senaryo';
```

Servis tablo yorumlarını `GetTablesAndKeys` → `TableRecord.qComment` ile okur. Yorum serbest metin içerebilir; `pivot=` (eş: `sabit=`, `fixed=`), `fact=` ve `dipnot=` parçaları kullanılır. Tablodaki her ölçü alanına (`role=measure`) bu pivot atanır; pivot alanlarının kendisi ve anahtarlar etkilenmez. Bir ölçünün kendi yorumunda `pivot=` varsa o geçerlidir. Ölçü kullanıldığında her pivot alanı ya tek değerle filtrelenmeli ya da kırılım olmalı; değilse servis `PIVOT_SELECTION_REQUIRED` döner ve `/ask` kullanıcıya hangi değeri kastettiğini sorar.

**Null değerli alanlarda sayma:** `GetTablesAndKeys` her alan için tablo bazında `qnRows` ve `qnNonNulls` döndürür. Servis aradaki farkı null satır sayısı olarak toplar (`FieldMeta.nulls`). Alanda null varsa, o alan üzerindeki `count` ve `countDistinct` ölçüleri `Count(… Hash256([Alan]))` olarak yazılır. Böylece alan değeri null olan kayıtlar da sayılır. Bu davranış `compiler.hashNullCounts` ile tamamen kapatılabilir. Alan bazında `nulls=skip` ile kapatılır, `nulls=count` ile zorlanır.

> Dikkat: `countDistinct`'te null tek bir değer olarak +1 sayılır.

**Tablo yorumu: birleştirilmiş (concatenate) fact.** Birleştirilmiş fact tablolarında bir alan, diğer kayıt tiplerinde null'dır. Örneğin olay ve talep aynı tablodaysa `OlayNo` talep satırlarında boştur. Böyle tablolar tablo yorumunda işaretlenir:

```
COMMENT TABLE Fact WITH 'Olay ve talepler; fact=concatenated';
```

Anahtar eşleri `tip`, `tür` ve `type`'tır. Değer eşleri `concat` ve `birleşik`'tir. Bu tablodaki alanlarda Hash256 ile sayma **hiçbir koşulda** kullanılmaz, alan yorumunda `nulls=count` olsa bile (`FieldMeta.concatenated`).

**Rol tahmini (yorum yoksa):** `%` veya `_` ile başlayan, `$key` etiketli ya da birden fazla tabloda geçen alanlar `key` olur. `$date` veya `$timestamp` etiketli alanlar `date` olur. `$numeric` olup tamsayı olmayan alanlar `measure` olur. Tamsayı alanlar ise kardinalite 1000'in üzerindeyse ve adı kod/ID/yıl gibi değilse `measure` sayılır. Diğer her şey `dimension` olur. `$` ile başlayan ve `$hidden`/`$system` etiketli alanlar listeye alınmaz.

### Script tarafı: merkezi sözlükten yorum basmak

```qlik
// Merkezi sözlük QVD: FieldName, Comment kolonları
FieldComments:
MAPPING LOAD FieldName, Comment
FROM [lib://Sozluk/alan_sozlugu.qvd] (qvd);

// ... tüm veri yüklemeleri bittikten sonra, script sonunda:
COMMENT FIELDS USING FieldComments;

// Tek tek de verilebilir:
COMMENT FIELD [Satış Tutarı] WITH 'label=Ciro; syn=hasılat,gelir; role=measure; agg=sum; priority=1';
```

> `COMMENT FIELDS USING` script'in sonunda, alanlar oluştuktan sonra çalışmalıdır. Yorumlar reload ile gelir, servis de reload zamanına göre cache'i yeniler.

Yorumu olmayan alanlar için `config/dictionary.json` yedek sözlüğü kullanılır (aynı format, `"*"` tüm uygulamalar, `"<appId>"` uygulamaya özel).

---

## Uç noktalar (API)

Tüm araç uçları **düz (flat) JSON** kabul eder. Dizi ve nesne parametreleri JSON string olarak da gönderilebilir (`"terms": "[\"a\",\"b\"]"`), diziler virgülle ayrılmış metin olarak da gelebilir (`"terms": "a, b"`). Yanıtlar her zaman `{ "ok": true, ... }` ya da `{ "ok": false, "error": { "code", "message", "hint", "details" } }` biçimindedir.

| Metot | Yol | Açıklama |
|---|---|---|
| GET/POST | `/tools/get_metadata` | `appId`, `includeSamples?`, `roles?`, `format?` (`json` veya `compact`) |
| GET | `/apps/:appId/metadata` | Aynısı, REST tarzı |
| POST | `/tools/match_values` (`/apps/:appId/match`) | `appId`, `terms`, `fieldHints?`, `limit?` |
| POST | `/tools/compile_and_run` (`/apps/:appId/query`) | `appId`, `plan` (nesne veya JSON string), `dryRun?`, `maxRows?` |
| POST | `/ask` (`/tools/ask`, `/apps/:appId/ask`) | Tüm akış tek uçta: `appId`, `question`, `conversationId?`, `history?`, `summarize?`, `debug?`, `maxRows?`. Bkz. [Tek uçtan soru-cevap](#tek-uçtan-soru-cevap-ask) |
| POST | `/ask/reset` | `{ conversationId }`: konuşma geçmişini siler |
| POST | `/ask/stream` | `/ask` ile aynı parametreler; aşamaları ve süreleri Server-Sent Events olarak canlı yayınlar |
| GET | `/apps` | Erişilebilir stream ve uygulamalar (`Global.GetDocList` + `GetStreamList`) |
| GET | `/ui` (`/` buraya yönlenir) | Chat ekranı |
| GET | `/bildirimler` | Bildirim inceleme ekranı |
| POST | `/feedback` | Bildirim gönderir (herkes). Yönetici uçları: `GET /feedback`, `GET/DELETE /feedback/:id`, `POST /feedback/:id/status`, `GET/POST /feedback/tests`, `DELETE /feedback/tests/:id`; yönetici olmayana 403 `FORBIDDEN` |
| GET | `/health` (`?deep=true` Engine bağlantısını da test eder) | |
| POST | `/cache/refresh` | `{ appId?, closeSessions? }`: cache temizler, alias ve sözlük dosyalarını yeniden okur |
| GET | `/cache/stats` | Cache ve açık oturum istatistikleri |
| POST | `/index/rebuild` | `{ appId, wait? }`: disk indeksini (değerler + metadata) yeniden oluşturur; `wait=true` bitene kadar bekler |
| GET | `/index/status?appId=` | İndeksin tazeliği, alan/değer sayısı, boyutu, süren ya da son oluşturma |

### get_metadata yanıtı (kısaltılmış)

```json
{ "ok": true, "appId": "demo-satis", "appTitle": "Satış Analizi", "lastReloadTime": "...",
  "appVariables": { "vAI_Aktif": "Evet", "vAI_Konu": "Satış", "vAI_AnaApp": "Evet" }, "fieldCount": 14,
  "fields": [
    { "name": "Satış Tutarı", "label": "Ciro", "role": "measure", "agg": "sum",
      "syn": ["hasılat","gelir"], "desc": "KDV hariç net satış (TL)", "cardinality": 180000, "priority": 1 },
    { "name": "Bölge", "label": "Satış Bölgesi", "role": "dimension", "syn": ["bölge"],
      "cardinality": 7, "samples": ["Marmara","Ege","İç Anadolu"] } ] }
```

**Uygulama düzeyi bilgi (`appVariables`).** Script'te `LET` (ya da `SET`) ile tanımlanan ve adı `metadata.appVariablePrefix` (varsayılan `vAI_`) ile başlayan değişkenler ad → tanım olarak döner (Engine: `qVariableListDef` session nesnesi). Metadata ile aynı cache'i (reload zamanı) ve disk indeksini kullanır. qlik-ai-agent kataloğu uygulamayı bunlarla tanır:

```
LET vAI_Aktif = 'Evet';          // Hayır: ajan bu uygulamayı kullanmaz (yoksa kullanır)
LET vAI_Konu = 'Olay, Talep';    // virgülle birden çok konu
LET vAI_Aciklama = 'Olay ve talep kayıtları, çalışan izinleri.';
LET vAI_AnaApp = 'Olay Sayısı';  // aynı ölçü birden çok uygulamada: Evet (her soruda) ya da ölçü/konu adları
LET vAI_Sahip = 'AI ekibi';
```

Örnek: `test-app/qlik-test-app.qvs`. Değişken yoksa `appVariables` boş nesnedir. Önek boş verilirse okunmaz.

`format=compact` verilirse `fieldsText` adında satır başına bir alan içeren kısa bir metin döner. Bu, LLM bağlamını küçük tutmak için önerilir.

Yanıttaki anahtarlar:

| Anahtar | Anlamı |
|---|---|
| `appId`, `appTitle` | Uygulamanın kimliği ve adı |
| `lastReloadTime` | Son reload zamanı. Cache anahtarının parçasıdır: reload sonrası metadata yeniden okunur |
| `fieldCount` | Beyaz/kara liste ve gizli alan elemesinden sonra kalan alan sayısı |
| `fields[].name` | Modeldeki gerçek alan adı. Plan ve ifadeler yalnızca bunu kullanır |
| `fields[].label` | Yorumdaki `label=`; yoksa alan adı. Kullanıcıya gösterilen ad |
| `fields[].role` | `measure` (sayısal ölçü), `dimension` (kırılım/filtre), `date` (tarih), `key` (ilişki anahtarı: birden çok tabloda geçen, `%`/`_` önekli ya da `$key` etiketli alan; sayım için `countDistinct`). Yorumdaki `role=` ya da etiket/kardinaliteye göre tahmin |
| `fields[].agg` | Ölçünün varsayılan toplama türü (`sum`, `avg`, `count`, `countDistinct`, `min`, `max`, `only`, `median`, `stdev`, `pNN`); yorumdaki `agg=` |
| `fields[].unknownAgg` | Yorumda yazılı ama tanınmayan `agg=` değeri; varsa üst düzey `warnings` listesinde açıklaması da bulunur |
| `fields[].syn` | Eş anlamlılar (`syn=` + aliases.json + merkezi sözlük). LLM alan seçerken bunlara bakar |
| `fields[].desc` | Serbest açıklama (`desc=`) |
| `fields[].cardinality` | Farklı değer sayısı (`qnTotalDistinctValues`) |
| `fields[].samples` | Boyut/tarih alanlarından yükleme sırasıyla ilk `metadata.samplesPerField` değer. LLM'in bir değerin hangi alana ait olduğunu tahmin etmesine yardım eder. `sampleMaxCardinality` üstündeki alanlarda okunmaz |
| `fields[].priority` | Yorumdaki `priority=` (1 en önemli, varsayılan 5); belirsizlikte önce gelen alan tercih edilir |
| `fields[].pivot` | Crosstable sabit kolonları (tablo ya da alan yorumundaki `pivot=`) |
| `fields[].unit` | Birim ve ölçek: `{unit?, unitField?, scale?, scaleField?, scaled?, fmtField?, decimals?}` (yorumdaki `unit=`, `scale=`, `scaled=`, `fmt=`) |
| `fields[].direction`, `fields[].defaults` | Yorumdaki `yon=` (`{value}` ya da `{field}`) ve `varsayilan=` |

`/ask` içinde: terim ayırıcı ve ayrıştırıcı alanları `fieldsText` (compact satırlar, örnek değerler dahil) olarak alır. Planlayıcı ise `assistant.plannerFieldKeys` listesindeki anahtarlarla süzülmüş JSON alır (varsayılan: name, label, role, agg, syn, desc, priority). Debug ekranındaki `get_metadata` yanıtı LLM'e giden compact satırların aynısını gösterir.

### match_values yanıtı (kısaltılmış)

```json
{ "ok": true, "needsClarification": true,
  "summary": { "matched": 2, "ambiguous": 1, "fuzzy": 0, "not_found": 1 },
  "results": [
    { "term": "istanbul", "status": "matched",
      "matches": [{ "field": "Şehir", "value": "İstanbul", "matchType": "normalized", "score": 99 }] },
    { "term": "arcelk", "status": "matched",
      "matches": [{ "field": "Marka", "value": "Arçelik", "matchType": "fuzzy", "score": 92.3 }] },
    { "term": "anadolu", "status": "ambiguous", "note": "…kullanıcıya sorun",
      "matches": [{ "field": "Bölge", "value": "İç Anadolu", "score": 97 }, { "field": "Bölge", "value": "Doğu Anadolu", "score": 97 }] },
    { "term": "ciro", "status": "not_found",
      "fieldMatches": [{ "field": "Satış Tutarı", "label": "Ciro", "role": "measure", "score": 100, "via": "label" }],
      "note": "Bu terim bir değer değil, alan adı/ölçü gibi görünüyor…" } ] }
```

**Niceleyiciler ("tüm", "bütün", "hepsi", "içeren", "içinde … geçen", "ile başlayan").** Bu kelimeler hem operatör gibi davranır hem de veride birebir geçebilir. Terimde niceleyici varsa servis iki arama yapar: birebir yazım ("tüm mobil" → `Tüm Mobil` kaydı) ve çekirdek değer (içinde "mobil" geçenler → `suggestedFilter: like '*Mobil*'`). Yanıtta `quantifier {word, core}`, varsa `literal {field, value}` ve `familyCount` döner.
- İkisi de varsa `ambiguous`: v2 plan kurucu (ve planlayıcı prompt'u) kullanıcıya sorar: `Tüm Mobil` mi, `İçinde 'mobil' geçenlerin tümü` mü.
- Yalnızca birebir kayıt varsa onu, yalnızca aile varsa `like` filtresini kullanır (yapılandırıcı `family` işaretlemese de).
- "içeren / içinde … geçen / ile başlayan" açıkça içerme demektir, birebir kayıt aranmaz. Seçenekten birebir yazılan kayıt (`Tüm Mobil`) kaydın kendisi sayılır; böylece netleştirme döngüye girmez.
- Mock uygulama `demo-kanal` bu durumu içerir (Kanal: Mobil Bireysel/Kurumsal/Ticari + Tüm Mobil; Segment: Kurumsal Altın/Gümüş).
- **"X ile başlayan" / "X ile biten"** → `like 'X*'` / `like '*X'` (aileden yalnızca baştan/sondan uyanlar).
- **Birebir değer olsa da aile:** "tüm android", "işletim sistemi adında android geçen", "android içeren" ya da yapılandırıcının `family: true` işaretlediği "android" için servis, çekirdeğin bulunduğu alanın TÜM değerlerini ayrıca tarar (düşük kardinalitede cache'teki tam liste, yüksekte Engine araması `*android*`). Alanda birden fazla değer içeriyorsa (`Android`, `Android 14`, `Android 12`) → `ambiguous` + `suggestedFilter like '*android*'` → plan `like`. (Önceden fuzzy eşleştirici birebir `Android`'i bulunca diğerlerini önermediği için yalnızca `Android` seçiliyordu.) Niceleyici/aile yoksa ("android") birebir değer kullanılır. `match_values` terimi `family` alanını da kabul eder.
- Mock `demo-kanal`: İşletim Sistemi (Android, Android 14, Android 12, iOS 17, Windows), Ürün (Bireysel Artıpara, Kurumsal Artıpara, Bireysel Kredi, Ticari Kredi).

**Çok kelimeli değer önceliği ("bireysel artıpara").** Bitişik kelimeler veride tek bir değer olabilir: Segment'te `Bireysel`, Ürün'de `Bireysel Artıpara` varken LLM "bireysel"i segment sanıp "artıpara"yı atabiliyordu. Akış:
1. LLM'den önce servis soruyu tarar (`MatchService.spotPhrases`): düşük kardinaliteli boyut alanlarındaki 2+ kelimeli değerler sorudaki bitişik kelimelerle karşılaştırılır, en uzun eşleşme önce gelir; son kelimede ek olabilir ("artıparanın"). Niceleyiciyle başlayan değerler (`Tüm Mobil`) niceleyici mantığına bırakılır.
2. Bulunanlar LLM'lere (terim ayırıcı, ayrıştırıcı, yapılandırıcı, planlayıcı) ipucu satırı olarak gider: `ÇOK KELİMELİ DEĞERLER (…): "bireysel artıpara" = Ürün: Bireysel Artıpara`.
3. LLM yine de bölerse/kelime atarsa kod düzeltir (`applyPhrases`): ifadenin parçası olan değerler ("Bireysel" + Segment, ya da ayrı "artıpara") ifadenin tamamıyla (fieldHint = Ürün) değiştirilir, kalan parçalar silinir, v2 cümlesi de düzeltilir ("bireysel segment talep sayısı" → "bireysel artıpara talep sayısı"). Parça soruda ifadenin dışında da geçiyorsa ("bireysel segmentte bireysel artıpara") ya da `family` ise dokunulmaz. Hiçbir değerde geçmeyen ifade eklenmez (kırılım/alan adı olarak anılmış olabilir).
4. "Şöyle anladım"a `↳ 'bireysel artıpara' tek değer olarak alındı: Ürün = Bireysel Artıpara` satırı eklenir; yanlışsa kullanıcı durdurup düzeltir. Debug trace: `phrases`, `phraseNotes`.
- Kapatmak için `matching.phraseSpotting: false`. Yüksek kardinaliteli alanlar (ör. müşteri adı) taranmaz.
- Aynı değer birden çok alandaysa (KPI Adı ve KPI Grubu'nda `Tahsilat Hacimleri`) sağındaki alan kelimesi alanı seçer; kelime yoksa ipucu satırında alanların tümü yazılır, tek alan dayatılmaz.

**Alan adı ≠ dönem ("son gün bakiyesi").** Zaman kelimesi (son, ilk, gün, ay, yıl, hafta, çeyrek, dönem, bu, geçen…) içeren 2+ kelimeli alan adları (`son_gun_bakiye` → "son gun bakiye"), etiketleri ve eş anlamlıları soruda aranır (`spotFieldPhrases`, ekli yazım dahil: "bakiyesi"). Bulunursa:
1. LLM'lere `ALAN ADI OLAN İFADELER (dönem/tarih DEĞİL…): "son gün bakiyesi" = son_gun_bakiye (Son Gün Bakiyesi)` satırı gider; promptlarda "alan adı ≠ dönem" kuralı var.
2. LLM yine de dönem kurarsa (`time.text` = "son gün") kod temizler (`clearFieldPhraseTimes`): dönem metninin tüm kelimeleri alan ifadesinin içindeyse ve soruda dışında geçmiyorsa. Rakamlı dönemlere ("son 3 ay") dokunulmaz. Aynı kurala uyan değerler (text "son gün") de silinir. v1'de splitter `time`, `compare.time`, `steps[].time`, `values`; v2'de ölçü/küme/sonuç dönemleri.
3. "Şöyle anladım"a `↳ 'son gün bakiyesi' bir alan adı (Son Gün Bakiyesi); dönem olarak alınmadı` eklenir. Debug trace: `fieldPhrases`.
- Mock `demo-kanal`: `son_gun_bakiye` (label=Son Gün Bakiyesi; syn=son gün bakiye; role=measure; agg=sum).

**Diğer filtre kalıpları** (bkz. "Bağlam ve filtre kelimeleri" listesi):
- **Boş (NULL) / dolu:** `filters: [{field, op: "empty"}]` / `"not_empty"`. Qlik'te NULL seçilemediği için boş olanlar kayıt anahtarı üzerinden bulunur: `[TalepNo]=E({1<[Takim]={"*"}>} [TalepNo])`; dolu `[Takim]={"*"}`. Anahtar: plandaki ilk anahtar sayımı ölçüsü (ör. TalepNo countDistinct) ya da ölçü tablosunun anahtar alanı; yoksa `NOT_SUPPORTED_YET / EMPTY_NEEDS_KEY`. v2'de değer `empty: true` ("takımı boş olan"), v1'de "boş" terimi aranmaz, planlayıcı `empty` filtresi yazar.
- **Ölçüde aralık:** adım koşulu `{op: "between", value, value2}` → `(L >= a and L <= b)` (v2 yapılandırıcı `value2`).
- **Açık uçlu dönem:** `time: {type: "range", from}` ("-den beri") ya da `{type: "range", to}` ("-e kadar"); "-den önce/sonra" bir gün kaydırılır.
- **Hiç … olmayan:** v2'de "s1: … olan takımlar" + "r: s1'de olmayan takımlar" → `[Takim]-=P({…} [Takim])` (E() karşılığı).
  - Küme her zaman **söylenen kayda** bağlanır: "2026'da olay kaydı olmayan bölgeler" → `[Bolge]-=P({1<[Tarih]={2026}, [OlayNo]={"*"}>} [Bolge])`. Böylece ortak link tablosunda yalnızca talebi olan bölge "olayı var" sayılmaz. Kayıt, planda adımın koşulsuz `measure`'ıdır (`{field: "OlayNo", agg: "countDistinct"}`, `condition.op` boş); yapılandırıcı çıktısında `sets[].record`.
  - v2'de kaydı kod da cümleden okur; cümledeki kelime LLM'in alanından önce gelir. Kayıt anlaşılmıyorsa kullanıcıya sorulur (`NO_RECORD`). Planda kaydı ve filtresi olmayan bir adım `not_in` ile kullanılırsa `INVALID_PLAN` döner.
  - `sayım > 0` ve `sayım = 0` koşulları da aynı kümeye çevrilir. `= 0` koşulunda kaydı niteleyen filtreler (öncelik) aranan üyeleri daraltmaz, üyenin kendi özelliği (takımı) daraltır. Hangisi olduğu modelden anlaşılmıyorsa plan reddedilir.
  - **Dönem kaydındır:** ana sorunun dönemi kaydınkiyle aynıysa üyeleri listeleyen ve sayan ölçülere uygulanmaz; uygulansaydı o dönemde hiçbir kaydı olmayan üye düşerdi. Yanında ölçü de isteniyorsa ölçüsü 0 olan üyeler satır olarak kalır (gizli `__uye` kolonu).
  - `auto` akışında "… kaydı olmayan / yok / kullanmayan" soruları v2'ye gider.

`status` alanının değerleri:

- `matched`: güvenle eşleşti, filtreye konabilir.
- `fuzzy`: yaklaşık eşleşme. Kullanılabilir ama cevapta bu belirtilmeli.
- `ambiguous`: birden fazla aday var, kullanıcıya sorulmalı.
- `not_found`: değer bulunamadı. Varsa `suggestions` gösterilir. `fieldMatches` doluysa terim bir değer değil, alan veya ölçü adıdır.

### compile_and_run yanıtı (kısaltılmış)

```json
{ "ok": true,
  "setExpression": "{1<[Kanal]={'Online'}, [Tarih]={\">=$(=Date(YearStart(Max({1} [Tarih]))))<=$(=Date(Max({1} [Tarih])))\"}>}",
  "measures": [{ "label": "Ciro", "expression": "Sum({1<…>} [Satış Tutarı])" }],
  "dimensions": [{ "field": "Bölge", "label": "Satış Bölgesi" }],
  "rows": [{ "Satış Bölgesi": "Marmara", "Ciro": 1250000.5 }],
  "rowCount": 5, "totalRows": 7, "truncated": true,
  "grandTotals": { "Ciro": 4262318 }, "warnings": [] }
```

Ölçünün birimi ya da ölçeği varsa yanıta şunlar eklenir; `rows` ve `grandTotals` saklanan (ham) değerleri taşımaya devam eder:

- `units`: `{"Gerçekleşen": {"uniform": true, "text": "milyon TL", "scale": 1000000}}`. `uniform: false`: satırların birimi ya da ölçeği farklı.
- `scaled`: `{"rows": [{"Gerçekleşen": [12.5, "milyon TL"]}], "totals": {…}}`. Gösterilecek değer ve birimi, `rows` ile aynı sırada.
- `mixedUnits`: `[{"measure", "rows", "total"}]`. Birim karıştığı için değeri boş bırakılan satır sayısı ve toplamın boş bırakılıp bırakılmadığı.

Yorumda `desc=` ya da `dipnot=` varsa özgün metinleri de döner:

- `descriptions`: `[{"label": "Gerçekleşen", "text": "…", "for": ["Tahsilat Hacmi"]}]`. `for` yalnızca metin bazı kırılım değerlerine aitse gelir.
- `footnotes`: `[{"text": "…", "for": ["Ciro"]}]`. `for` yoksa dipnot sonucun tamamı içindir.

`/ask` özetleyiciye değerleri hazır metin olarak verir ("12,5 milyon TL"). Kendi iş akışınızda özetleyici kullanıyorsanız `rows` yerine `scaled` değerlerini yazdırın.

Hata örneği (LLM bunu okuyup planı düzeltir):

```json
{ "ok": false, "error": { "code": "UNKNOWN_FIELD", "message": "measures[0]: 'Kar' alanı uygulamada yok.",
  "hint": "get_metadata çıktısındaki \"name\" değerini birebir kullanın." } }
```

Hata kodları: `MISSING_PARAM`, `INVALID_PARAM`, `INVALID_PLAN`, `UNKNOWN_FIELD`, `NO_DATE_FIELD`, `EXPRESSION_INVALID`, `RAW_EXPRESSION_FIELDS`, `RAW_EXPRESSION_DISABLED`, `APP_NOT_FOUND`, `ACCESS_DENIED`, `QLIK_CONNECTION`, `QLIK_TIMEOUT`, `QLIK_CALC_ERROR`, `QLIK_ERROR`.

---

## Tek uçtan soru-cevap (/ask)

Workflow aracındaki akışın tamamı servis içinde tek uçta çalışır. Mevcut uçlar aynen durur; `/ask` onları aynı servis sınıflarıyla içeriden çağırır. Akış `assistant.pipeline` ile seçilir:

- **`auto` (varsayılan):** önce terim ayırıcı çalışır. Soru **tek parçacıklıysa** (tek ya da aynı dönem/filtreli birden çok ölçü, kırılım, sıralama, dönem karşılaştırması, oran, evet/hayır, tek koşullu sayım) v1 ile planlayıcıya gider. **Çok parçacıklıysa** v2'ye geçer. Karar kodla verilir (`AssistantService.multiPartReason`): terim ayırıcı `multiPart: true` dediyse ya da ara adım (`steps`) yazdıysa çok parçacıktır. Tek koşullu sayım (`condition`, ör. "76'dan fazla talep açan takım sayısı") v1'de kalır, çünkü v1'in `nested` kalıbı (aylık ortalama gibi `per`/`outerAgg`) v2'de yok. Karar `trace.route` ve debug'daki "Tek/Çok parçacıklı soru" aşamasında görünür.
- **`v2`:** her soru ayrıştırıcı + yapılandırıcı LLM ile işlenir, **plan kodla kurulur**. Ayrıntı: [v2](#v2-kısa-cümlelere-ayırma-ve-kodla-doğrulama).
- **`v1`:** her soru terim ayırıcı + planlayıcı LLM ile işlenir (aşağıdaki şema).

v1 akışı:

```
POST /ask {appId, question, conversationId?}
  ├─ (geçmiş varsa) LLM: soru yeniden yazıcı → tek başına anlaşılır soru
  ├─ get_metadata (cache)
  ├─ LLM: terim ayırıcı           (config/prompts/terim-ayirici.txt)
  ├─ match_values (LLM yok, values aynen)
  ├─ LLM: planlayıcı              (config/prompts/planlayici.txt)
  │     ├─ clarify → {status:"clarify", question, options}
  │     └─ run → compile_and_run ── hata → planlayıcıya "ÖNCEKİ HATA" ile geri (en fazla assistant.maxPlanRetries)
  └─ LLM: özetleyici              (config/prompts/ozetleyici.txt) → cevap cümlesi; tablo ve notlar kodla
```

### LLM servisi ayarları

| Anahtar (config `llm.*`) | Ortam değişkeni | Varsayılan | Açıklama |
|---|---|---|---|
| `url` | `LLM_URL` | (boş) | LLM REST servisinin adresi |
| `headers` | `LLM_HEADERS` | `{}` | JSON nesnesi, ör. `{"x-api-key":"…","x-tenant":"…"}` |
| | `LLM_API_KEY` | | Verilirse `Authorization: Bearer <key>` eklenir |
| `model` | `LLM_MODEL` | `qwen3nextinstruct` | |
| `requestFormat` | `LLM_REQUEST_FORMAT` | `openai` | `openai`: `{model, messages, temperature, max_tokens}` gövdesi. `template`: aşağıdaki şablon |
| `requestTemplate` | `LLM_REQUEST_TEMPLATE` | | `template` biçiminde istek gövdesi (JSON) |
| `responsePath` | `LLM_RESPONSE_PATH` | `choices.0.message.content` | Yanıt metninin JSON yolu (ör. `output.text`, `data.answer`, `response`). Virgülle birden çok yol: `content,result` |
| `errorPath`, `errorCodePath` | `LLM_ERROR_PATH` | (boş) | Kurum içi wrapper (`result, error, errorcode, content`): `error` doluysa çağrı `LLM_SERVICE_ERROR` olur (bir kez tekrar denenir), kod mesaja eklenir |
| `stream` | `LLM_STREAM` | `false` | Yanıt akış olarak istenir (openai: `stream:true`; template: `{{stream}}`). SSE (`data: …`, `[DONE]`) ve satır satır JSON okunur |
| `streamPath` | | (boş) | Akış parçasındaki metin yolu; boşsa `choices.0.delta.content,choices.0.message.content,content,response,token,result` |
| `disableThinking` | `LLM_DISABLE_THINKING` | `false` | Düşünme modu kapalı: openai gövdesine `chat_template_kwargs: {enable_thinking:false}`; template'te `{{enableThinking}}` |
| `noThinkTag` | | `false` | Son kullanıcı mesajına ` /no_think` ekler (Qwen3 hibrit modellerin yumuşak anahtarı) |
| `jsonMode` | `LLM_JSON_MODE` | `none` | `json_object` ise openai biçiminde `response_format` eklenir |
| `timeoutMs`, `retries` | `LLM_TIMEOUT_MS` | `120000`, `1` | HTTP hatası ve okunamayan JSON'da bir kez tekrar dener |
| `temperature`, `maxTokens` | | `0`, `1500` | `steps` içinde değeri olmayan adımların kullandığı genel değerler |
| `steps.<adım>` | | aşağıda | Adım bazlı `temperature` / `maxTokens`. Genel değerden önce gelir |
| `tls.caFile` | `LLM_CA_FILE` | | HTTPS'te güvenilecek sertifika (PEM). Self-signed sunucuda sunucunun kendi sertifikası |
| `tls.rejectUnauthorized` | `LLM_TLS_INSECURE=true` | `true` | `false` ise LLM için sertifika doğrulaması kapanır |

**Adım ayarları.** Her LLM adımının `config/default.json` → `llm.steps` altında kendi değeri vardır:

| Adım | Ne yapar | `temperature` | `maxTokens` |
|---|---|---|---|
| `rewriter` | Takip sorusunu tek başına anlaşılır hale getirir | 0 | 600 |
| `splitter` | Soruyu terimlere ayırır | 0 | 1200 |
| `planner` | Sorgu planını kurar (v1) | 0 | 1500 |
| `decomposer` | Çok parçalı soruyu cümlelere böler (v2) | 0 | 1500 |
| `structurer` | Cümleleri JSON yapısına çevirir (v2) | 0 | 1500 |
| `summarizer` | Cevap metnini yazar | 0.1 | 1500 |
| `info` | Uygulama hakkındaki sorunun cevabını yazar | 0 | 2500 |
| `chartNames` | Grafik başlığı ve seri adlarını üretir | 0 | 1500 |
| `chartEdit` | Yazarak grafik düzenleme isteğini yorumlar | 0 | 1500 |

Değiştirmek için `config/local.json` içine yalnız istediğiniz değeri yazın, ör. `{"llm":{"steps":{"structurer":{"maxTokens":3000}}}}`. `llm.maxTokens` veya `llm.temperature` değerini değiştirmek tek başına bu adımları etkilemez; adımın kendi değerini değiştirin ya da genel değere dönmesi için `null` yazın. `requestFormat: template` ise bu ayarların servise gitmesi için şablonda `{{temperature}}` ve `{{maxTokens}}` bulunmalıdır.

**Kesilen yanıtlar.** Yanıt `maxTokens` sınırında kesilirse log'a uyarı yazılır: `Yanıt token sınırında kesildi (structurer; maxTokens 1500, üretilen 1500; servis bitiş nedeni: length). llm.steps.structurer.maxTokens değerini yükseltin.` JSON beklenen adımda kesilen metin okunamıyorsa hata kodu `LLM_TRUNCATED` olur. Metin adımında (`summarizer`) cevap yine gösterilir. Chat ekranının debug panelinde kesilen çağrı "KESİLDİ (maxTokens)" yazısıyla, JSON hatası ise hata metniyle görünür. Kesilme, servisin bitiş nedeninden (`finish_reason: length` ve benzerleri; akışta da okunur) anlaşılır. Servis neden bildirmiyorsa `usage` içindeki üretilen token sayısı sınırla karşılaştırılır. Kurum içi wrapper ikisini de döndürmüyorsa kesin tespit yapılamaz; bu durumda yalnız yarım kalan JSON `LLM_PARSE_ERROR` ("max tokens yetersiz olabilir") olarak görünür.

**Süre ölçümü.** Her LLM çağrısı `splitter: 41230 ms (ilk bayt 40980 ms, 612 karakter, usage {…})` biçiminde loglanır; chat ekranındaki debug panelinde LLM çağrısının ayrıntısında da "toplam · ilk bayt · usage" görünür. Akış açıkken ilk bayt süresi ilk token gelene kadar geçen süredir. İlk bayt ≈ toplam ise model cevabın tamamını üretip öyle gönderiyor demektir (akış kapalı ya da wrapper tamponluyor); çok uzun süreler genelde düşünme modu (çok sayıda gizli token), uzun prompt ya da guided decoding kaynaklıdır. Önce `disableThinking:true`, sonra `stream:true` deneyin ve `usage` içindeki token sayılarına bakın.

Servis OpenAI biçiminde değilse şablon kullanın. Değeri tam olarak `"{{x}}"` olan alanlar tipli değerle (dizi, sayı) doldurulur, metin içindeki `{{x}}` metin olarak eklenir. Yer tutucular: `{{model}}`, `{{messages}}` (`[{role, content}]`), `{{system}}`, `{{user}}`, `{{prompt}}` (system + user birleşik), `{{temperature}}`, `{{maxTokens}}`, `{{stream}}` (true/false), `{{enableThinking}}` (true/false).

```json
{
  "llm": {
    "url": "https://llm.sirket.local/api/chat",
    "headers": { "x-api-key": "…" },
    "requestFormat": "template",
    "requestTemplate": { "model": "{{model}}", "system_prompt": "{{system}}", "message": "{{user}}", "options": { "temperature": "{{temperature}}" } },
    "responsePath": "data.answer"
  }
}
```

#### Self-signed sertifikalı HTTPS LLM servisi

TLS ayarları **yalnızca LLM çağrılarına** uygulanır. Qlik bağlantısı ve süreç geneli etkilenmez (`NODE_TLS_REJECT_UNAUTHORIZED` kullanılmaz).

**Önerilen: sunucu sertifikasını pinlemek.** Root CA olmasa da self-signed sertifikanın kendisi güvenilir sertifika olarak verilebilir. Servisin çalıştığı makinede:

```bash
openssl s_client -connect llm.sirket.local:443 -servername llm.sirket.local -showcerts </dev/null 2>/dev/null \
  | openssl x509 -outform PEM > certs/llm-server.pem
LLM_CA_FILE=./certs/llm-server.pem npm start
```

Zincirde birden fazla sertifika varsa `-showcerts` çıktısındaki tüm `BEGIN/END CERTIFICATE` bloklarını aynı dosyaya koyun. Sertifika yenilendiğinde dosyayı da yenileyin. Bağlanılan adres sertifikadaki ad (CN/SAN) ile aynı olmalı; IP ile bağlanıyorsanız sertifikada o IP bulunmalı, yoksa `ERR_TLS_CERT_ALTNAME_INVALID` alırsınız.

**Hızlı çözüm (yalnızca güvenilir iç ağ / test):** `LLM_TLS_INSECURE=true` sertifika doğrulamasını LLM istemcisi için kapatır. Açılışta uyarı loglanır.

TLS hatasında yanıt `LLM_UNAVAILABLE` döner ve `hint` bu iki seçeneği hatırlatır.

Yanıttaki `<think>…</think>` blokları ve ```` ```json ```` çitleri temizlenir; JSON beklenen adımlarda metindeki ilk JSON nesnesi okunur.

### Konuşma geçmişi (stateless LLM)

LLM servisi geçmiş tutmadığı için geçmişi bu servis tutar ve her turda prompt'a ekler:

- İlk istekte `conversationId` vermeyin; yanıtta yeni bir `conversationId` döner. Sonraki isteklerde aynısını gönderin.
- Geçmiş varsa önce **soru yeniden yazıcı** (`config/prompts/soru-yeniden-yazici.txt`) çalışır. Son 6 tur (`assistant.historyTurns`) şu biçimde prompt'a konur ve yeni mesaj tek başına anlaşılır bir soruya çevrilir:
  ```
  ÖNCEKİ KONUŞMA:
  Kullanıcı: Nolimit tarifesinin 2026 talep sayısı
  Asistan (soru soruyor): Hangi Nolimit tarifesi? Seçenekler: Nolimit 20GB Faturalı Tarife, Nolimit Gençlik Paketi
  YENİ MESAJ: gençlik
  ```
  → `"Nolimit Gençlik Paketi tarifesinin 2026 talep sayısı"`.
- Her tur için yeniden yazıcıya şunlar da gider: o turda `match_values` ile bulunan **gerçek değerler** (`"nolmit" → Takim = Nolimit`; sonraki sorularda yazım hatalı hali değil gerçek değer kullanılır) ve kullanıcıya gösterilen **veri tablosu** (ilk 20 satır, `assistant.historyRows`):
  ```
  #1 Kullanıcı: 2025'te en çok izin kullanan 3 personel
  Asistan: 2025'te en çok izin kullanan Şule Doğan (22,5 gün).
  Veri (35 satırdan ilk 3):
  | Çalışan | İzin Günü |
  | Şule Doğan | 22.5 |
  | Emre Aydın | 18 |
  | Çağrı Kurt | 18 |
  YENİ MESAJ: bu çalışanların takımları ne?
  ```
  → `"Şule Doğan, Emre Aydın ve Çağrı Kurt çalışanlarının takımları"`. Tabloya işaret eden sorular ("bunlar", "ilk 3'ü", "en yüksek olan") az sayıda satırda değerler yazılarak, çok satırda tabloyu üreten sorunun koşulları korunarak tamamlanır. Yeni kırılım ekleme, filtreleme ve sıralama istekleri önceki soruya eklenir. "peki 2025?", "takım bazında göster" gibi devam soruları da aynı şekilde tamamlanır. Tamamlanan soru yanıtta `resolvedQuestion` olarak döner; sonraki adımlar (ayırıcı, planlayıcı, özetleyici) bu soruyla çalışır.
- **Görünüm komutları** (`core/structure/view-command.ts`): "tüm listeyi göster", "hepsini listele", "sıralamayı değiştir", "tersten sırala", "azdan çoğa sırala", "takıma göre sırala", "tarihe göre yeniden eskiye" gibi mesajlar yeni soru sayılmaz. Mesajın tamamı tanınıyorsa LLM'e hiç gidilmez: önceki cevabın planı (ölçü, filtre, dönem, kırılım) aynen kullanılır, yalnızca satır sınırı ya da sıra değiştirilip Qlik'te yeniden çalıştırılır. Mesajda tanınmayan bir kelime varsa ("sıralamayı değiştir, 2025 olsun") normal akış çalışır.
  - "sıralamayı değiştir" (sütun ve yön yoksa) mevcut sırayı tersine çevirir. Sütun söylenip yön söylenmezse ölçüde çoktan aza, metinde A'dan Z'ye, tarihte eskiden yeniye sıralanır.
  - "En çok 5" listesinde sıralama aynı 5 satırı dizer (`plan.order`), "en az 5"i getirmez. "Tüm listeyi göster" ilk N sınırını kaldırır.
  - Plan yalnızca aynı `conversationId` ve aynı uygulamada kullanılır; `history` parametresiyle gelen konuşmada bu mesajlar LLM akışından geçer.
- **Tablodaki satır sayısı:** Tam liste istenmediyse en fazla `assistant.tableRows` (20) satır yazılır ve altında "Tamamı için "tüm listeyi göster" yazın" notu çıkar. Tam listede `query.maxRows` (1000) satıra kadar hepsi gösterilir; sonuç bundan da uzunsa not bunu açıkça söyler. Tabloyu her zaman kod yazar (`core/answer/table.ts`), LLM yalnızca cevap cümlesini kurar (bkz. [Yanıtın düzeni](#yanıtın-düzeni-ve-sayı-denetimi)). Yanıttaki `view: {full, sort, sortAsked}` tablonun gösterimini bildirir.
- Clarify akışı buna dayanır: `status:"clarify"` gelince kullanıcının cevabını aynı `conversationId` ile yeni `question` olarak gönderin. (Alternatif: `clarification` parametresi cevabı doğrudan önceki soruya ekler.)
- **Seçimler kodda saklanır, döngü olmaz:** Netleştirmede yapılan her seçim (alan + değer) konuşma kaydında tutulur ve sonraki turlara taşınır.
  - Seçenek düğmesine basılınca seçim önceki soruya kodla işlenir (belirsiz terimin yerine yazılır, zorunlu seçim `(Senaryo: Bütçe)` olarak eklenir); soru tamamlayıcı LLM çağrılmaz.
  - Yanıt elle yazılırsa LLM'in tamamladığı soru denetlenir: düşürdüğü seçim, eşleşmiş değer, yıl ya da sayı parantez içinde geri eklenir (debug: `trace.rewriteLost`). Düzeltme mesajlarında ("Turbo değil", "tüm takımlar") ve bambaşka yeni sorularda eski değerler geri eklenmez.
  - `PIVOT_SELECTION_REQUIRED` konuşmada zaten seçilmiş bir alan için gelirse soru yeniden sorulmaz; seçim plana eklenip sorgu tekrar çalıştırılır (`trace.pivotPins`).
- Geçmiş bellekte tutulur (`assistant.conversationTtlMs` 30 dk, `maxConversations` 2000). Servis yeniden başlarsa silinir. Geçmişi istemci tutmak isterse `history: [{role:"user"|"assistant", content}]` gönderir; bu durumda servis kendi geçmişini kullanmaz ve kaydetmez.
- `POST /ask/reset {conversationId}` geçmişi siler.

### Yanıtın düzeni ve sayı denetimi

Her yanıt aynı sırayla gelir: tek cümle, kapsam ve veri yükleme zamanı. Tablo, grafik ve "Şöyle anladım" altındadır. Cümleyi LLM yazar; diğer her şeyi kod sorgu sonucundan alır (`core/answer/headline.ts`, `core/answer/table.ts`). LLM tablo yazmadığı için cevap kısalır ve satır atlama ya da değiştirme olmaz.

- **Kodun cümlesi:** LLM'in cümlesi kullanılamazsa kod yalnız sonuçtan kesin okunanı yazar: tek satırda bütün ölçüler, ölçüye göre sıralı listede ilk satır, kıyas sorusunda karar ve kıyaslanan değerler. Diğer durumlarda (dönem serisi, sırasız liste) satır sayısını yazar, değerler tablodadır.
- **Kapsam:** plandaki filtreler ve dönem. Hiç koşul yoksa "Tüm kayıtlar" yazar. Ara listeli soruda listenin koşulu yazılır ("Çalışan No: 2026 yılında bir aydaki en yüksek izin günü en az 3"); ölçülerin kapsamı farklıysa her ölçü kendi filtresi ve dönemiyle yazılır. En çok üç koşul görünür, kalanı ve "ya da" ile birleşen listeler "Şöyle anladım"dadır. **Veri yükleme** uygulamanın Qlik'te son yüklendiği zamandır.
- **Sayı denetimi:** LLM'in cümlesindeki her sayı sonuçta aranır. Yuvarlama kabul edilir ("1,2 milyar", "%24"); soruda, filtrede ya da satır adında geçen sayılar da geçerlidir. Sonuçta olmayan sayı, tersine çevrilmiş Evet/Hayır ya da ters yönlü "arttı / azaldı" varsa cümle `assistant.sentenceRetries` (1) kez yeniden yazdırılır, düzelmezse kodun cümlesi gösterilir (debug: `trace.sentenceCheck`). LLM hata verirse de sonuç kodun cümlesiyle gelir. Denetim sayının doğru satıra ait olduğunu kontrol etmez: sonuçta bulunan bir sayı yanlış ada yazılırsa yakalanmaz; doğru değer tablodadır. Birimi ve ölçeği olan değerde (`unit`, `scale`) sayı birimiyle birlikte denetlenir: "12,5 milyar TL" ya da "12,5" yazılırsa "12,5 milyon TL" ile eşleşmez. Birimi farklı satırlar arasında en yüksek / en düşük seçilmez.
- **API:** yanıttaki `answer` aynı bilgiyi tek Markdown metni olarak taşır; eski istemciler değişmeden çalışır.

### Açıklama ve dipnotun yorumu

Özetleyici LLM, sonuçtaki alanların `desc` ve `dipnot` metinlerini cevap cümlesiyle **aynı çağrıda** soruya göre yorumlar; ek LLM çağrısı yoktur (`core/answer/note-text.ts`).

- **Denetim:** yorumdaki sayı ve özel adlar özgün metinde (ya da soruda) aranır, "Kaynak: …" adı korunmuş mu ve "hariç / dahil" tersine dönmüş mü bakılır. Tutmazsa özgün metin gösterilir; yeniden yazdırılmaz. Nedeni debug'da `trace.noteCheck` içindedir. Denetim bir kısıtın atlandığını yakalamaz; bu yüzden yorumun altında **Özgün metin** açılabilir.
- **Özgün metin gösterilen durumlar:** denetim tutmadıysa, metinler toplam 4000 karakteri aşıyorsa, LLM yazmadıysa, tablo komutu ("tüm listeyi göster") ya da devam önerisi düğmesinde (bunlarda LLM çalışmaz).
- **Ayar:** `assistant.interpretNotes: false` yorumu kapatır, her zaman özgün metin gösterilir. Ekranda açık gelip gelmeyeceği `ui.view.desc` ve `ui.view.footnote` ile, kullanıcı için **Ayarlar** panelindedir.
- **API:** yorum yanıtta `notes: {desc, footnote}`, özgün metinler `result.descriptions` ve `result.footnotes` alanındadır. `answer` metnine eklenmez.

### Devam önerileri

Yanıtın altında en çok üç düğme çıkar: "Statü bazında", "Bir önceki yılla kıyasla", "Aylara göre". Öneriyi LLM değil kod üretir (`core/suggest/suggest.ts`): son yanıtın planı ve alan bilgileri kullanılır. Düğmeye basınca hazır plan Qlik'te çalışır, LLM'e gidilmez, yanıt metnini kod yazar.

| Öneri (`id`) | Ne zaman | Ne yapar |
|---|---|---|
| `breakdown` "X bazında" | Yanıt tek sayı ya da zaman serisi | Ölçüyü en uygun alana göre kırar |
| `drill` "Kadıköy: X bazında" | Tek kırılımlı liste | İlk satırın değerini filtre yapar, başka bir alana göre kırar |
| `reverse` "En düşük 5" | İlk N listesi ya da en az 10 satırlık liste | Sıralamanın öbür ucunu gösterir |
| `compare` "Bir önceki yılla kıyasla" | Dönem var, kıyas yok | Aynı dönemin bir yıl öncesini, farkı ve % değişimi ekler |
| `trend` "Aylara göre" / "Son 12 ay, aylara göre" | Yanıt tek sayı | Aylık seyir. Dönem iki aydan kısaysa ya da yoksa son 12 aya bakar |

- **Alan seçimi:** COMMENT'teki `priority` (küçük önce), sonra yorumu yazılmış alanlar, az değerli alanlar ve ölçünün tablosuna yakınlık. `priority=5` alanlar hiç önerilmez. Önerilmeyenler: yanıtta sabitlenmiş alan ve onun üst düzeyi (İlçe seçiliyken İl), `maxValues`'tan çok değeri olan alan, başka bir kayıt tablosunun alanı (olay sayısı için Talep Kanalı).
- **Öneri çıkmayan yanıtlar:** boş sonuç; kümülatif, sıra, pay, kümeleme, aralık ve koşullu sayım gibi kırılım değişince anlamı kayan hesaplar. Derleyicinin kabul etmediği plan düğme olarak gösterilmez. Bu denetim sorgu çalıştırmaz: önceki yıla ait veri yoksa kıyas düğmesi yine çıkabilir.
- **API:** yanıtta `turnId` ve `suggestions: [{id, label}]` döner. Basmak için aynı `conversationId` ve `appId` ile `"question": "<label>", "action": {"turnId": "…", "suggestionId": "breakdown"}` gönderilir. İstemciden plan alınmaz; plan sunucudaki konuşma turunda durur. Tur düştüyse (`historyTurns`, süre, yeniden başlatma) `SUGGESTION_EXPIRED` hatası döner. İstemci geçmişiyle (`history`) çalışan isteklerde öneri üretilmez.
- **Birden çok uygulama:** öneriler yanıtı veren uygulamanın alanlarından çıkar. Ajan modunda düğme `appId` ile gönderilir, ajan yeniden uygulama seçmez (qlik-ai-agent'ın `action` alanını ileten sürümü gerekir).
- **Açma / kapatma:** `assistant.suggestions.enabled` (ortam: `SUGGESTIONS_ENABLED=false`) hepsini kapatır; `assistant.suggestions.apps.<appId>.enabled` tek uygulama içindir ve genel ayarın yerine geçer. Kullanıcı chat ekranındaki **Ayarlar** panelinden kendi tarayıcısında kapatır; istek o zaman `"suggestions": false` ile gider ve sunucu öneri üretmez.

### İstek ve yanıt

```bash
curl -s localhost:3000/ask -H 'content-type: application/json' \
  -d '{"appId":"<appId>","question":"nolimit takımının 2026 tamamlanan olay sayısı","debug":true}'
```

```json
{
  "ok": true,
  "status": "answered",
  "conversationId": "5f0c…",
  "resolvedQuestion": "nolimit takımının 2026 tamamlanan olay sayısı",
  "answer": "2026'da Nolimit takımının tamamlanan olay sayısı **1.234**.\n\n| Ölçü | Değer |\n|---|---:|\n| Olay Sayısı | 1.234 |",
  "headline": { "sentence": "2026'da …", "scope": ["Takım: Nolimit", "2026 yılı"], "asOf": "29.12.2026 06:10" },
  "plan": { "queryType": ["kpi"], "measures": [ … ], "filters": [ … ], "time": { … } },
  "result": { "columns": [ … ], "rows": [ … ], "grandTotals": { … }, "warnings": [], "measures": [{ "label": "Olay Sayısı", "expression": "Count({1<…>} DISTINCT [OlayNo])" }] },
  "trace": { "rewrite": …, "split": …, "match": …, "attempts": [ … ], "timings": { "splitterMs": …, "plannerMs": …, "queryMs": …, "summarizerMs": …, "totalMs": … } }
}
```

| `status` | Anlamı | `answer` |
|---|---|---|
| `answered` | Sorgu çalıştı | Cümle, tablo ve notlardan oluşan Markdown cevap; aynı bilginin parçaları `headline`'da (`summarize:false` ise yok, sadece `result`) |
| `clarify` | Değer bulunamadı veya belirsiz | Sorulacak soru; `options` seçenekler |
| `info` | Soru uygulamanın kendisiyle ilgili (tanım, ölçüler, son yükleme …), sorgu planı yok. Bkz. [Bilgi soruları](#bilgi-soruları-uygulama-hakkında) | LLM'in yazdığı, kodun denetlediği Markdown cevap. `info: {kinds, facts, writtenBy}` |
| `smalltalk` / `out_of_scope` | Veri sorusu değil | `assistant.smalltalkAnswer` / `outOfScopeAnswer` |
| `rejected` | Soru reddedildi. `rejection.code` / `error.code`: `NEEDS_MODEL_CHANGE`, `NOT_SUPPORTED_YET` (sözlük dışı ilişki veya sınır aşımı, `error.reason`) ya da `OUT_OF_SCOPE` (neden/tahmin/senaryo). Kayıt `rejections.path` JSONL dosyasına yazılır | `assistant.rejectAnswers` / `assistant.tooComplex` sade mesajı; kod ve teknik ayrıntı kullanıcıya gösterilmez |

Tüm plan denemeleri başarısız olursa `{ok:false, error:{code:"PLAN_FAILED", …}}`, LLM'e ulaşılamazsa `LLM_UNAVAILABLE`, `LLM_HTTP_ERROR`, `LLM_BAD_RESPONSE` veya `LLM_CONFIG` döner. `trace` yalnızca `debug:true` ile gelir.

### Prompt dosyaları

`/ask`'in kullandığı prompt'lar bundle içindeki `config/prompts/*.txt` dosyalarıdır. Repo kökündeki `ozetleyici-prompt.md` dışındaki dosyalar (o dosya, tabloyu da LLM'e yazdıran workflow kurulumları içindir), yani `ayristirici-prompt.md`, `yapilandirici-prompt.md` (v2), `terim-ayirici-prompt.md`, `planlayici-prompt.md` (v1), `bilgi-cevaplayici-prompt.md` (bilgi soruları) ve `soru-yeniden-yazici-prompt.md` (konuşma bağlamı) bu metinlerin açıklamalı halleridir. Bir prompt'u değiştirmek için ya `.txt` dosyasını düzenleyin ya da `assistant.prompts.<adım>` değerini doğrudan bir `.md` dosyasına yönlendirin: `.md` verilirse içindeki ilk ```` ````text ```` bloğu okunur. Prompt'lar ilk istekte okunur; değişiklik sonrası servisi yeniden başlatın.

---

## Bilgi soruları (uygulama hakkında)

Kullanıcı verideki bir sonucu değil uygulamanın kendisini sorduğunda cevap `status: "info"` ile gelir. Türü terim ayırıcı (ya da ayrıştırıcı) belirler; "ne demek", "neler sorabilirim" gibi açık kalıpları LLM kaçırırsa kod yakalar.

| `kinds` | Örnek soru | Bilginin kaynağı |
|---|---|---|
| `scope` | "Neler sorabilirim?" | Uygulama açıklaması, ölçüler, kırılımlar, örnek sorular |
| `measures` / `dimensions` | "Hangi ölçüler var?" | Alan yorumları (`label`, `desc`, `agg`, `syn`) |
| `definition` | "Çözüm süresi ne demek, nasıl hesaplanıyor?" | Alanın yorumu |
| `freshness` | "Veri ne zaman yüklendi?" | Uygulamanın son yükleme zamanı |
| `date_range` | "Hangi tarihten beri veri var?" | Qlik ifadesi: ölçünün dolu olduğu kayıtların en küçük ve en büyük tarihi, kullanıcının oturumunda |
| `apps` / `find_app` | "Hangi uygulamalara yetkim var?" | Kullanıcının kendi uygulama listesi. Konunun hangi uygulamada olduğunu qlik-ai-agent bulur |

**Kim ne yapar.** Bilgileri kod toplar, LLM (`llm.steps.info`, `config/prompts/bilgi-cevaplayici.txt`) yalnızca yazar ve biçimlendirir. Kod cevabı denetler: tanımlar kelimesi kelimesine, adlar, sayılar ve tarihler aynen geçmeli, listeden satır eksilmemeli ya da eklenmemelidir. Sorun varsa LLM bir kez daha çağrılır; yine sorun varsa ya da LLM hata verirse kodun yazdığı metin gösterilir (`info.writtenBy: "code"`). Uydurulmuş yorum cümlelerinin yakalanması sezgiseldir; her cümleyi yakalama garantisi yoktur.

**Tanımı olmayan alan** için "Tanımı girilmemiş" yazılır, anlamı tahmin edilmez. `desc` metni kullanıcıya **kelimesi kelimesine** gösterilir; LLM'e yönelik yönlendirmeleri `desc` içine yazdıysanız kullanıcı da görür.

**Örnek değerler** disk indeksinden ya da ortak metadata'dan değil, kullanıcının kendi Qlik oturumundan okunur; section access ile göremediği değer çıkmaz. Okunamazsa örnek değer yazılmaz. Alan adları ve tanımları ortaktır (OMIT desteklenmez).

**Karma soru** ("ciro ne demek ve 2026'da ne kadar") veri sorusu olarak cevaplanır.

**Ayarlar** (`assistant.info`): `sampleValues` (5, alan başına örnek değer), `maxSampleFields` (30, örnek okunacak alan sayısı), `listRows` (20; daha uzun listede tabloyu LLM değil kod yazar), `timeZone` (`Europe/Istanbul`).

---

## v2: kısa cümlelere ayırma ve kodla doğrulama

Karmaşık sorularda ("2026'da düşük öncelikli talep sayısı 2025'teki yüksek öncelikli talep sayısından fazla olan çalışanların bölgeleri") tek bir LLM çağrısı hangi dönemin ve filtrenin hangi ölçüye ait olduğunu karıştırabiliyordu. v2 işi küçük ve denetlenebilir adımlara böler:

```
POST /ask
  ├─ get_metadata
  ├─ LLM 1: ayrıştırıcı      (config/prompts/ayristirici.txt)  → kısa düz cümleler (m1, m2, s1, c1, r, k1)
  │     ├─ smalltalk / out_of_scope
  │     └─ reject (why | forecast | scenario | sequence | unsupported | no_data) → status "rejected"
  ├─ olay: understood ("Şöyle anladım" satırları; chat'te ve debug'da görünür)
  ├─ LLM 2: yapılandırıcı    (config/prompts/yapilandirici.txt) → her cümlenin alanı, değerleri, dönemi, ilişkisi
  ├─ KOD: doğrulama  ── sorun varsa ilgili LLM'e "ÖNCEKİ HATA" ile bir kez geri (assistant.maxStructureRetries)
  │                  ├─ yalnız yumuşak uyarı kaldıysa (cümle başka kelimeyle yazılmış vb.) → soru sorulmaz, devam
  │                  ├─ ayrıştırma hatası (sonuç cümlesi yok, tanımsız başvuru, yıl kayboldu) → "Şöyle anladım, doğru mu?"
  │                  │     (clarify, seçenek "Evet, doğru anladın"; onay gelirse aynı ayrıştırmayla devam, LLM'ler tekrar çalışmaz)
  │                  └─ yapı hatası (yanlış bağlama, bilinmeyen alan…) → rejected NOT_SUPPORTED_YET/STRUCTURE_FAILED
  ├─ match_values (değerler cümle sahibiyle birlikte)
  ├─ KOD: plan kurucu  ── belirsiz değer / ortalama seviyesi / boş alan → clarify
  ├─ compile_and_run   ── PIVOT_SELECTION_REQUIRED → clarify · sınır aşımı → rejected · diğer hata → yapılandırıcıya bir kez geri
  └─ LLM 3: özetleyici
```

**Cümle türleri** (ayrıştırıcının çıktısı):

| id | Tür | Örnek |
|---|---|---|
| `m1`, `m2` … | Ölçü: kendi dönemi ve kendi filtreleriyle | "2026 yılında düşük öncelikli talep sayısı" |
| `s1` … | Küme (varlık listesi), kural ölçü kimlikleriyle | "m1 > m2 olan çalışanlar" |
| `c1` … | Hesap | "m1 / m2", "m1'in m2'ye göre değişim yüzdesi" |
| `r` | Sonuç (zorunlu): kırılım, ortak filtre ve dönem | "s1'deki çalışanların bölgeleri" |
| `k1` | Evet/hayır | "m1 > m2 mi?" |

**Kapalı ilişki sözlüğü:** filtre, koşul (ölçü eşik), kıyas (ölçü ölçüye), ilk N, grup içi kıyas (kendi takımının / bölgesinin / şirket ortalaması → `TOTAL <grup>` + `Aggr`), küme farkı/kesişimi, oran / fark / değişim yüzdesi / pay / toplam, kırılım, evet/hayır, dönem sırası (kümülatif, hareketli ortalama, önceki döneme göre, art arda artış/azalış), medyan / standart sapma / yüzdelik, ilk N + "Diğerleri", grup içinde ilk N, sıra, iki tarih arası süre, ölçüye göre dağılım (aralık, histogram, birebir değer, eşit grup, ortalamanın üstü/altı), yüzdelik dilim, dönem başına koşul, ilk/son kaydın değeri, Pareto, değişime katkı, alanlar arası veya, haftanın günü / saat. Sözlük dışı ilişki ve tek tek kayıtların sırasına dayalı sorular ("ilk talebinden sonraki talebi") reddedilir; neden, tahmin ve senaryo soruları kesin olarak reddedilir. 

**Kıyasta varsayılanlar** (kullanıcıya soru sorulmaz):
- **Boyut:** Ortalama, toplam vb. ile kıyasta hesaplama boyutu yalnızca soruda açıkça yazılmışsa kullanılır ("kendi takımının ortalaması" → `TOTAL <Takim>`). Yazılmamışsa ("ortalamanın üzerinde olan çalışanlar") boyutsuz, yani tüm veri üzerinden hesaplanır: `m1 > Avg(TOTAL Aggr(m1, CalisanNo))`. Ortalama, kıyaslanan ölçüyle aynı filtre ve dönemi kullanır.
- **Filtre:** "A, B'den fazla" kıyasında B'nin filtreleri ve dönemi, aksi belirtilmedikçe A ile aynıdır. Kod, A'nın filtrelerini B'ye aktarır; B'de açıkça yazılan alan (ör. başka bir öncelik ya da yıl) A'nınkini ezer. B farklı bir fact'in ölçüsüyse A'nın fact'ine özgü filtreler (yalnızca A'nın tablosunda olan alanlar, ör. talep önceliği) aktarılmaz; ortak boyut filtreleri (takım, bölge) aktarılır.
- **Türev ölçü:** B'de ölçü tekrar edilmemişse ("2025'tekinden fazla") ayrıştırıcı "m2: m1'in 2025 yılındaki değeri" yazar; yapılandırıcı `base: "m1"` verir ve alan, toplama ve filtreler m1'den gelir.

**Bağlam zinciri** (`src/core/structure/context-chain.ts`; kullanıcıya soru sorulmaz): İlişkili parçacıklar, aksi söylenmedikçe dayandıkları ölçünün filtresini, dönemini ve kırılımını alır; parçacık yalnızca kendi söylediğini değiştirir.
- **Kademeli dönem:** Söylenen dönem yalnızca kendi seviyesini değiştirir. "2026 1. çeyrekte … 2. çeyreğe göre" → m2 = 2026 Ç2 (yıl m1'den). "2025 yılındakinden" → m2 = 2025 Ç1 (çeyrek m1'den).
- **Sonuç ölçüsü:** Sonuçta yeniden anılan ölçü ("… takımların talep sayıları") ya doğrudan m1'dir ya da aynı alan ve toplamayla yeni bir ölçüdür; ikincisinde kod m1'in filtre ve dönemini aktarır (sonuçta kendi dönemi/filtresi yazılmışsa o alanlar aktarılmaz).
- **Kıyas sütunları:** Sonuç bir kıyas kümesine (`m1 > m2`) bağlıysa tabloya kıyasın diğer tarafı ve `Fark` da eklenir; kullanıcı neye göre seçildiğini görür.
- **Kırılım:** Sonuçta kırılım yoksa ve sonuç cümlesi kümenin varlığını anıyorsa ("takımların …") kırılım o kümenin alanı olur.
- **Mirası bozan ifadeler:** "tüm/bütün/her <alan>", "<alan> fark etmeksizin" o alanın filtresini (yalnızca "tüm"ün hemen ardından alan kelimesi geliyorsa; "tüm mobil kanallar" mirası kesmez, içinde "Mobil" geçen bütün kanallar demektir: `family` → `like '*Mobil*'`); "toplamda", "genel olarak", "filtresiz" bütün filtreleri; "tüm zamanlar", "dönem fark etmeksizin" dönemi aktarmaz.
- **Gösterim:** Miras alınan kısımlar "Şöyle anladım"da ilgili satırın altında `↳ m1 ile aynı koşullar: Talep Kanalı: Mobil Uygulama · dönem: …` biçiminde, aktarılmayanlar `↳ m1'den aktarılmadı: …` olarak görünür (`/tools/build_plan` yanıtında da `understood` ve `inherits`). Yanlışsa kullanıcı durdurup düzeltir.

**Kodla doğrulama** (`src/core/structure/structure.ts`, LLM'siz):

| Kod | Kontrol |
|---|---|
| `NO_RESULT`, `YEAR_LOST`, `NUMBER_LOST`, `UNKNOWN_REF` | Ayrıştırıcı: sonuç cümlesi var mı, sorudaki her yıl ve sayı bir cümlede mi, kimlikler tanımlı mı |
| `ITEM_MISSING`, `ITEM_EXTRA` | Her m/s/c cümlesi tam bir kez yapılandırıldı mı |
| `UNUSED`, `BAD_REF`, `EMPTY_RESULT` | Her ölçü/küme/hesap bir yere bağlı mı, başvurular geçerli mi |
| `VALUE_MISPLACED`, `VALUE_TWICE` | Her değer kendi cümlesinde geçiyor mu, iki yere bağlanmış mı |
| `TIME_MISPLACED`, `TIME_MISSING` | Her dönem kendi cümlesinde mi, cümledeki yıl o kaydın dönemine yazılmış mı |
| `DIRECTION`, `NUMBER_MISMATCH` | "m1 > m2" cümlesi ile yapı aynı yönde mi, eşik sayısı aynı mı |
| `UNKNOWN_FIELD`, `BAD_OP`, `TOP_N`, `BAD_CALC` | Alan adları uygulamada var mı, operatör ve hesap türleri geçerli mi |

**Yanıtta:** `understood` (cümleler), debug ile `trace.decomposition`, `trace.structure`, `trace.validation` (her denemenin sorunları), `trace.build`.

**İş akışı aracı için:** `POST /tools/build_plan {appId, question, decomposition, structure}` → `action`:
- `run` → `plan` doğrudan `compile_and_run`'a verilir.
- `retry` → `issuesText` ilgili LLM'e (`retryStage`: `decompose` veya `structure`) "ÖNCEKİ HATA" olarak verilir.
- `clarify` → `question`, `options`.
- `reject` → `code`, `reason`, `answer` (kayıt da yazılır). `run` yanıtında `partial` varsa sorunun bir kısmı reddedilmiştir; `partial.note` cevabın sonuna eklenir.
- `info` (`info: {kinds, terms, fields}` ile; cevabı `/ask` üretir), `smalltalk`, `out_of_scope`.

`POST /tools/log_rejection {appId, question, code, reason, detail, understood?, plan?}` iş akışında `compile_and_run` sınır hatası döndüğünde kayıt için kullanılır.

**Reddedilen sorular.** Her soruya sırayla üç test uygulanır; ilk "hayır" sınıfı belirler:

| Sıra | Test | "Hayır" ise | Örnek | Kim çözer |
|---|---|---|---|---|
| 1 | Model ne olursa olsun soru bir sayıyla cevaplanabilir mi? | `OUT_OF_SCOPE` (`why`, `forecast`, `scenario`) | neden arttı, 2027'de kaç olur, 5 kişi eklesek | Kalıcı ret |
| 2 | Gereken alan, değer, tablolar arası ilişki ve tanecik modelde var mı? | `NEEDS_MODEL_CHANGE` (`MISSING_FIELD`) | memnuniyet puanı yok, saatlik veri yok, geçmiş takım bilgisi tutulmuyor | Qlik modeli |
| 3 | Bir Qlik geliştiricisi bunu bu modelde tek ifadeyle yazabilir mi? Evet ama biz yazamıyorsak | `NOT_SUPPORTED_YET`: kalıp yok (`ROW_SEQUENCE`, `UNSUPPORTED_RELATION`) veya sınır aşımı (`TOO_MANY_STEPS`, `SCORE_EXCEEDED`, `INNER_VALUES_EXCEEDED`, `EXPRESSION_TOO_LONG`, `ENGINE_TIMEOUT`, `AGGR_TOO_LARGE`) | art arda 3 ay artan, çok büyük Aggr | Servis |

- Ret sayılmayanlar (kullanıcıya sorulur ya da boş sonuç döner): bulunamayan değer, crosstable sabit kolonunun seçilmemesi, o dönemde verisi olmayan alan.
- **Yakın alan kontrolü:** Ayrıştırıcı "alan yok" (`no_data`) derse eksik kavram (`rejectWhy`) kodla alan adı, etiket ve eş anlamlılarda aranır; yakın alan varsa ret yerine "Şunlardan birini mi kastettiniz?" diye sorulur (`assistant.nearFieldQuestion`).
- **Kısmi sorular:** "2026'da kaç talep geldi ve neden arttı?" → cevaplanabilen kısım cevaplanır, cevabın sonuna `assistant.partialNote` notu eklenir, kayıt `partial: true` ile yazılır, yanıtta `rejection.partial: true` olur.
- **Konu dışı** (`out_of_scope`, ör. hava durumu) ve sohbet kaydedilmez.
- Kullanıcı yalnızca sade mesajı görür (`assistant.rejectAnswers`, sınır aşımında `assistant.tooComplex`); kod ve neden yanıtın `rejection` / `error` alanında, debug panelinde ("RET" satırı) ve kayıttadır.

**Kayıt:** `rejections.enabled`, `rejections.path` (`./logs/rejections.jsonl`; ortam değişkeni `REJECTION_LOG_PATH`, boş = kapalı). Her ret bir satır: `at, appId, conversationId, message, question, code, reason, detail, pipeline, partial, understood, decomposition, structure, plan, details`. Listelemek için `GET /rejections?limit=100&code=NOT_SUPPORTED_YET&appId=…` (en yeni önce, kod bazında sayılar).

**Ayarlar** (`config/default.json` → `assistant`): `pipeline` (`auto`|`v2`|`v1`), `prompts.decomposer`, `prompts.structurer`, `maxStructureRetries` (1), `rejectAnswers` (`why`, `forecast`, `scenario`, `sequence`, `unsupported`, `no_data` için kullanıcı mesajları), `partialNote`, `nearFieldQuestion`; `steps.maxAggrRows`.

> v2 sahte LLM ve mock Qlik ile test edildi; gerçek qwen3nextinstruct ve gerçek Engine ile henüz denenmedi.

---

## Chat ekranı (/ui)

**Ajanla kullanım (qlik-ai-agent).** `config/local.json`'a `"ui": { "agentUrl": "http://ajan-sunucu:3100" }` (ya da ortam
değişkeni `AGENT_URL`) yazılırsa stream listesinin başında **Otomatik (ajan seçer)** çıkar. Bu seçiliyken uygulama
seçilmez; soru tarayıcıdan ajanın `POST /agent/ask/stream` ucuna gider, ajan uygulamayı seçip soruyu bu servise iletir.
Cevabın üstünde hangi uygulamada cevaplandığı görünür. Ajan "hangi uygulama?" diye sorarsa seçenekler düğme olarak
çıkar. Debug panelinde ajan adımları **AJAN** etiketiyle (find_app, uygulama seçimi, ask), resolver adımları her zamanki
gibi görünür. Grafik ve çapraz tablo cevaptaki uygulamayla çalışır. Tarayıcı ajana doğrudan bağlanır (ajanda CORS açık);
adres kullanıcının tarayıcısından erişilebilir olmalı.


**"Şöyle anladım" iki sekme:** Yanıtta `explain: { natural, technical }` döner. Kod üretir, LLM kullanılmaz. Chat ekranında iki sekme olarak gösterilir; son seçilen sekme hatırlanır.
- **İş dili:** v2'de ayrıştırma cümleleri kimliksiz ve sözle yazılır. Önceden tanımlanmış bir ölçü ya da hesap sonraki cümlede anılınca tanımı yazılır, adı parantez içinde: "Grup 1: 2026 yılında kritik olay sayısı (Ölçü 1), 2025 yılında yüksek olay sayısından (Ölçü 2) fazla olan takımlar". Ek, tanımın son kelimesine ünlü uyumuyla taşınır. Gruplar ("Grup 1'deki takımlar") açılmaz. v1'de plandan üretilir: ölçü, filtre, dönem, kırılım, sıralama.
- **Teknik dil:** üst seviye özet: akış (v1/v2), kimlikli ayrıştırma (m1, s1…; önceki tanımlar "tanım (m1)" biçiminde), step, measure, filter, time, dimension satırları. Qlik ifadeleri burada gösterilmez (debug panelinde var).
- **Sıra:** Satırlar tanım sırasındadır: ölçüler, sonra kümeler ve hesaplar başvurdukları satırdan sonra (ör. "c1'e göre en çok artan 5 takım" kümesi c1 hesabından sonra), en sonda sonuç.
- **Tamamlanan soru:** Soru önceki konuşmayla tamamlanırsa (soru tamamlayıcı) `/ask/stream` içindeki `question` olayıyla bildirilir ve debug panelinde SORU satırı olarak görünür (sohbette ayrı satır gösterilmez).

Kutu yanıt akarken de iki sekmeyle gösterilir. `/ask/stream` içindeki `understood` olayı `natural` ve `technical` alanlarını taşır. v2'de önce ayrıştırma görünür, plan hazır olunca teknik dil plan satırlarıyla güncellenir. v1'de kutu, plan çıktıktan sonra ve sorgudan önce gelir. Plandaki boş bloklar (`""`, `0`, `[]`) kutuda gösterilmez.

"Şöyle anladım, doğru mu?" netleştirmesinde `prompt` alanı listesiz kısa soruyu taşır.

Servis çalışırken tarayıcıda `http://<sunucu>:3000/ui` adresini açın (kök adres `/` buraya yönlenir). Ekran tek bir HTML dosyasıdır (`public/chat.html`), ek kurulum veya build gerektirmez.

- **Stream ve uygulama seçimi:** Liste `GET /apps` ile Qlik'ten gelir. Yayınlanmamış uygulamalar "Yayınlanmamış (kişisel)" grubunda görünür. Son seçim tarayıcıda hatırlanır. Uygulama değişince konuşma sıfırlanır.
- **Soru sorma:** Enter gönderir, Shift+Enter yeni satır açar. Yanıtta önce cümle, kapsam ve veri yükleme zamanı görünür; tablo, grafik ve "Şöyle anladım" altta açılıp kapanır. Sonuçta 2 ya da daha çok boyut varsa tablo **çapraz tablo** olarak gösterilir (`public/pivot.js`, ek sorgu yok): varsayılan olarak zaman boyutu (yoksa en az farklı değeri olan boyut) sütunlarda, diğerleri satırlardadır. Üstteki "Satırlar" ve "Sütunlar" kutularındaki boyutlar sürüklenerek taşınır ve sıralanır; çift tıklama boyutu diğer tarafa geçirir, ⇄ satırlarla sütunları değiştirir, "Düz tablo" özetleyicinin tablosunu gösterir. Zaman değerleri eskiden yeniye, diğerleri sorgu sırasındadır. Toplanabilir ölçülerde (Sum/Count) satır ve sütun toplamları eklenir; oran, ortalama ve yüzdelerde toplam yoktur. Çok büyük sonuçta en çok 60 sütun ve 20.000 hücre gösterilir. "Kullanılan ifadeler ve plan" altında Qlik ifadeleri ve plan görülebilir.
- **Bekleme:** Sorunun altında dönen bir yükleme simgesi, o anki aşama ("Sorgu planı hazırlanıyor … 2,0 sn") ve tamamlanan aşamalar görünür. Aşamalar `POST /ask/stream` ile canlı gelir.
- **Durdurma ve devam:** Beklerken "Gönder" düğmesi "Durdur" olur ve soru kutusu açık kalır. "Durdur" isteği keser; mesajda "Durduruldu (… aşamasında)" yazar. Beklerken yeni bir soru yazıp Enter'a basmak da mevcut isteği durdurur ve yeni soruyu hemen gönderir. "Yeni konuşma" da süren isteği durdurur. Sunucu tarafında bağlantı kapanınca (`/ask/stream` ve `/ask`) süren LLM HTTP çağrısı kesilir, sonraki adımlar (match, plan, Qlik sorgusu, özet) başlamaz. Durdurulan soru geçmişe `stopped` olarak, durdurulduğu aşama ve o ana kadar gösterilen "Şöyle anladım" satırlarıyla yazılır; sonraki mesaj bir düzeltmeyse ("hayır, tüm kanallarda") soru tamamlayıcı onu durdurulan soruyla birleştirir, bambaşka bir soruysa durdurulan turu yok sayar. Chat ekranı konuşma kimliğini ilk sorudan önce kendisi üretir. O an Engine'de çalışan bir hiperküp hesabı yarıda kesilmez; bitince sonucu atılır (oturum paylaşıldığı için `AbortAll` kullanılmaz).
- **Clarify:** Asistan soru sorarsa seçenekler buton olarak gelir. Butona basmak ya da cevabı yazmak aynı konuşmada devam eder (tamamlanan soru debug panelinde SORU satırında görünür). "Yeni konuşma" geçmişi siler.
- **Kademeli netleştirme:** Seçenekler, soruda ve önceki netleştirmelerde kesinleşen seçimlere göre daraltılır: Bölge = Akdeniz ise il sorusunda yalnız Akdeniz illeri çıkar. Uyan tek değer kalırsa sorulmadan alınır ve "Şöyle anladım"da belirtilir. Uyan değerler her seferinde isteği yapanın Qlik oturumunda `Count({1<[Bölge]={'Akdeniz'}>} DISTINCT [İl])` ile okunur, önbelleğe alınmaz; bu yüzden section access kullanıcının oturumuyla kendiliğinden uygulanır (tek servis kullanıcısıyla çalışan kurulumda servis kullanıcısının yetkisi geçerlidir). Okunamazsa doğrulanmamış seçenek gösterilmez, değerin yazılması istenir. Ayarlar `assistant.clarifyOptions`: `narrow` (kapatmak için `false`), `maxOptions` (20; uyan değer daha çoksa liste yerine yazılması istenir), `candidateLimit` (200). v2'de bir ölçünün değerleri yalnız kendi filtreleriyle ve sonuç cümlesinin filtreleriyle daralır. Dönem filtresi seçenekleri daraltmaz.
- **Ayarlar:** "Yanıt uzunluğu" Kısa (ayrıntılar kapalı), Standart (tablo ve dipnot açık) ya da Ayrıntılı (tablo, grafik, "Şöyle anladım", alan açıklamaları ve dipnot açık) seçilir; hepsi tek tek de işaretlenebilir. Devam önerileri de buradan açılıp kapanır. Seçimler tarayıcıda saklanır (`qa.view`, `qa.suggest`) ve ekrandaki yanıtlara hemen uygulanır (grafik yalnız yeni yanıtlarda kendiliğinden açılır). Başlangıç değeri sunucudaki `ui.view` ayarıdır.
- **Devam önerileri:** Yanıtın altındaki düğmeler; üstteki **Ayarlar** panelinden gizlenir ve tercih tarayıcıda hatırlanır (bkz. [Devam önerileri](#devam-önerileri)). Yeni konuşma başlayınca ya da uygulama değişince eski düğmeler kalkar.
- **Debug paneli** (sağda, "Debug" ile açılıp kapanır): Her soru için toplam süre, LLM toplamı ve endpoint toplamı. Altında zaman sırasıyla aşamalar ve çağrılar yer alır:
  - **LLM** (`rewriter`, `splitter`, `planner`, `summarizer`): süre, gönderilen kullanıcı mesajı, system prompt uzunluğu ve LLM'in yanıtı
  - **ENDPOINT** (`get_metadata`, `match_values`, `compile_and_run`): süre, istek ve yanıt
  - **UI**: tarayıcıdan ölçülen `GET /apps` ve `POST /ask/stream` süreleri (ilk olaya kadar geçen süre dahil)
  - Grafiğin LLM çağrıları (başlık ve seri adları `POST /chart/names`, yazarak düzenleme `POST /chart/edit`) ilgili sorunun kaydına eklenir: gönderilen mesajlar ve LLM yanıtı (önbellekten gelirse yalnız sonuç)
  
  Kayıtlar aşamalar sürerken dolar. Satıra tıklayınca istek ve yanıt açılır.

### Grafik

Yanıtın altındaki **Grafik** düğmesi sonucu ECharts ile çizer. Yanıttaki satırlar kullanılır; ek sorgu yalnızca kutu grafiğinde ve ilk N'li şelalede yapılır (`POST /chart/data`, aşağıda).

- **Uygun grafikler:** Grafik türünü LLM değil kod seçer (`public/charts.js`). Önce verinin profili çıkarılır:
  - Boyut zaman mı (sıralı) yoksa nominal mi (ayrık), kaç farklı değeri var, etiketleri uzun mu?
  - Ölçü toplanabilir mi (Sum/Count; Avg/Min/Max ve yüzdeler toplanamaz)? Negatif değer var mı? Yüzde mi?
  - Sonuç bütünü gösteriyor mu, yoksa ilk N ya da kesilmiş satırlar mı?

  3 ya da daha çok boyutlu sonuçta grafik önerilmez ("Grafik" düğmesi çıkmaz): grafik en çok iki boyut taşır (eksen ve seri), boyut düşürülüp toplanarak gösterilmez; böyle sonuçlar çapraz tabloda incelenir.

  Uygun türler bu profile göre puanlanır. İlki varsayılandır, diğerleri düğme olarak sunulur; düğmenin üzerinde gerekçe görünür. Bazı kurallar:
  - Sonucun kırılımı sayısal aralıksa (`dimensions[].histogram`) varsayılan tür **histogram**dır: sütunlar bitişik, dikey ve aralık sırasındadır, kaydı olmayan aralık 0 ile yerinde durur.
  - Halka yalnızca bütünün parçalarında kullanılır: toplanabilir ölçü, en çok 8 dilim, negatif değer yok; topN ve dönem kıyasında kullanılmaz.
  - Yığma yalnızca toplanabilir ölçüde kullanılır.
  - Toplanamayan ölçüde iki boyut için ısı haritası ya da gruplu çubuk kullanılır.
  - Zaman × nominal için çoklu çizgi kullanılır.
  - İki sürekli ölçü ve en az 5 nokta varsa dağılım, üç ölçü varsa kabarcık sunulur.
  - **Çubuk + çizgi (combo):** tek kırılım ve en az iki ölçü. Adet ve tutar çubuk, yüzde / ortalama / ölçeği çok farklı olan çizgi olur; yüzde ve ortalama sağ eksendedir. Pareto sorusunda (birikimli pay) ve zaman dışı kırılımda "sayı ile ortalama birlikte" sorusunda varsayılandır. Dönem kıyasında iki dönem çubuk, % değişim çizgidir.
  - **Şelale (waterfall):** yanıtta fark varsa ("Artış hangi takımlardan geldi?"), zaman dışı tek kırılım ve en çok 25 kalemde varsayılandır. Önceki toplamdan yeni toplama, her kalemin farkı adım adım gösterilir; yalnızca fark sorulduysa 0'dan toplam farka gider. Kalemlerin farkları Qlik'in verdiği toplam değişime eşit çıkmıyorsa (ör. bir kayıt birden çok kalemde sayılıyorsa) şelale çizilmez.
  - **Kutu grafiği:** ölçü medyan, yüzdelik ya da standart sapmaysa varsayılan; ortalama, en düşük ve en yüksekte seçenektir. En çok bir kırılım. Kutu alt ve üst çeyrek, çizgi medyandır; bıyıklar çeyrekler açıklığının 1,5 katını aşmaz (Qlik kutu grafiğinin varsayılan kuralı), dışarıda kalan en düşük / en yüksek değer nokta olarak görünür.
  - **Ağaç haritası (treemap):** toplanabilir, eksi değeri olmayan tek ölçü ve bütünü gösteren sonuç. 8'den çok kalemli pay sorusunda varsayılandır; iki kırılımda ikinci boyut birincinin içinde gösterilir.
- **Grafiğin ek verisi:** `POST /chart/data {appId, plan, type: "boxplot" | "waterfall"}`. LLM çağrılmaz, plan yeniden derlenir. Kutu grafiğinde çeyrekler, medyan, bıyıklar, en düşük, en yüksek ve değer sayısı; ilk N'li şelalede listede olmayanların toplam katkısı ("Diğerleri") Qlik ifadesiyle hesaplanır. Tarayıcı yalnızca çubuğun başladığı yeri bulur, gösterilen sayıların hepsi Qlik'ten gelir. En çok 40 kutu çizilir.
- **Varsayılanlar:** Başlık, LLM'in ürettiği rapor tarzı grafik başlığıdır (ör. "2026 Olay Sayısının Takım Dağılımı", "Takımların 2025/2026 Olay Sayısı Kıyaslaması"). LLM'e soru, "Şöyle anladım" satırları (iş dili ve teknik dil), sonuç kolonları ve plandaki alanların metadata'sı (etiket, rol, eş anlamlılar, açıklama) gider; veri satırı gitmez; LLM yanıt verene ya da yanıt veremezse soru metni gösterilir. Başlıkta her kelimenin ilk harfi büyütülür (kodla; ve/ile/veya/da/de/ki küçük kalır, KPI gibi büyük harfler korunur). Eksen adları da aynı LLM isteğinden gelir (x: boyut, y: ölçü/birim; başlıkla aynı terimler); LLM vermezse boyut ve (tek ölçüde) ölçü adı kullanılır. Lejant tek seride de görünür. Veri etiketleri açıktır; 40'tan çok noktalı grafikte kapalı başlar. Çakışan veri etiketleri gizlenir.
- **Seri adları:** Seri adı yanıttaki tablonun kolon başlığından alınır. Bunun için kolon sayısı ve ilk satırın boyut değerleri sonuçla aynı olmalıdır; değilse sorgudaki ad kullanılır. Başlık, seri adları, eksen adları ve uzun kategori değerlerinin kısa halleri **tek** LLM isteğinde üretilir (`POST /chart/names`, istem `config/prompts/grafik-seri-adlari.txt`). Seri adları başlıkla uyumludur: başlıkta geçen ve tüm serilerde aynı olan dönem (yıl, ay), tek değerli filtre (değer ve alan adı) ya da boyut adı seri adına yazılmaz; tek seride yalnız ölçü adı kalır ("2026 Temmuz İşlem Adedi" → "İşlem Adedi"), serileri ayıran kısım kalır. Bu kural LLM'den sonra kodla da uygulanır. Ölçü serilerine ayırt edici kısa ad üretilir: serilerde tekrar eden kısım (aynı ölçü adı, dönem, filtre) atılır, en çok `charts.shortNameLength` (varsayılan 30) karakter. İki seri aynı ada düşerse kısa adlar kullanılmaz. Kategori değerleri (takım, bölge …) yalnızca bu sınırı aşıyorsa kısaltılır, anlamı değiştirilmez. Sonuç sunucuda ve tarayıcıda önbelleğe alınır. Kullanıcı panelde "Seri adları" grubundan her seriyi yeniden adlandırabilir. LLM çalışırken başlık, seri adı alanları ve "Yazarak düzenle" kilitlidir; LLM hata verirse alanlar açılır ve "LLM kısa ad üretemedi" notu görünür (hata önbelleğe alınmaz). Öncelik sırası: kullanıcının verdiği ad, kısa ad, tablodaki ad, sorgudaki ad. Renk ve diğer ayarlar sorgudaki ada bağlı kalır.
- **Taşma ve çakışma:** Lejantta ve halka etiketlerinde uzun adlar kısaltılır; tam ad üzerine gelince görünür. Başlık grafik genişliğine kısaltılır. Eksen etiketleri çakışıyorsa gizlenir. Düz yazılan kategori etiketi önce kendi genişliğine kısaltılır, yine sığmazsa gizlenir. Grafik her yeniden boyutlandırıldığında (pencere, yükseklik ayarı, büyütme) bu hesap yeniden yapılır. Izgara eksen etiketlerini ve eksen adlarını kapsar (ECharts 6 `outerBounds`).
- **Görünürlük:** Grafik açılınca alt kısmı ekranın altında kalıyorsa mesaj alanı grafiğin tamamı görünecek kadar kaydırılır.
- **Ayarlar (⚙):** Grafiğin sağ üstündeki çark simgesi taşınabilir bir ayar paneli açar. Paneli başlık çubuğundan sürükleyebilirsiniz; konumu tarayıcıda hatırlanır. Her değişiklik yanıttaki grafiğe anında uygulanır, düzenlenen grafik mavi çerçeveyle gösterilir. Ayar grupları:
  - Yazarak düzenle
  - Başlık: göster/gizle, başlık (boşsa soru), alt başlık, hizalama
  - Veri: kategori ekseni sırası, seri / 2. eksen sırası (iki boyutta), en fazla kalem, çubuk yönü. Sıralar ayrı ayrı seçilir: otomatik, sorgu sırası, ada göre artan/azalan (zaman boyutunda eskiden yeniye / yeniden eskiye), değere (seride toplama) göre büyükten küçüğe / küçükten büyüğe. Otomatikte zaman ekseni (ve zaman serileri) her zaman eskiden yeniye, diğerleri sorgu sırasındadır. Zaman değerleri "Tem 2026", "2026-07", "07.2026", "15.07.2026", "2026-Q3", "3. Çeyrek 2026" gibi biçimlerden anlaşılır.
  - Etiketler ve lejant: veri etiketleri, etiket konumu (dışında, içinde uçta, içinde ortada, içinde tabanda, altında/solunda), etiket açısı, etiket yazı boyu, lejant ve konumu
  - Eksenler: eksen adlarını göster, X (kategori) ve Y (değer) ekseni adı, eksen adı yazısı (kalın/normal), etiket açısı, ızgara, 0'dan başlama (şelalede kapatılırsa küçük katkılar büyür), logaritmik
  - Seri adları: her seri için yeni ad (boşsa tablodaki ad ya da kısa ad)
  - Sayı biçimi: ondalık, B/Mn/Mr kısaltması, önek/sonek
  - Renkler: palet (varsayılan, kurum teması, pastel, yüksek kontrast, gri, tek renk) ve seri renkleri
  - Çizgi ve çubuk: yumuşak çizgi, alan, noktalar, çubuk genişliği
  - Boyut: yükseklik

  ↺ düğmesi ayarları varsayılana döndürür. Seçilen grafik türü tarayıcıda hatırlanır.
- **Yazarak düzenleme:** `POST /chart/edit` isteği LLM ile (`config/prompts/grafik-duzenleyici.txt`) bir JSON yamasına çevrilir. Kod yalnızca izinli alanları uygular: tür (yalnızca uygun türler), başlık, alt başlık, etiket, konumu, açısı ve boyu, seri adı değiştirme, eksen adı yazısı (kalın/normal), lejant ve konumu, yön, sıralama, ilk N kalem, eksen adları, ızgara, logaritmik eksen, ondalık, kısaltma, önek/sonek, palet, yumuşak çizgi ve `#RRGGBB` renkler. JavaScript ya da serbest ECharts option kabul edilmez. Veri isteği gelirse not döner.
- **Tema:** `charts.theme` (ECharts tema nesnesi) ya da `charts.themeFile` / `CHART_THEME_FILE` ile ayarlanır. Örnek dosya: `config/chart-theme.example.json`.
- **Büyüt:** Grafik büyük pencerede açılır. Boyut genişlik/yükseklik yazarak ya da çerçeveyi sürükleyerek ayarlanır; her boyutta grafik yeniden çizilir. PNG indirme vardır.
- **Kütüphane:** npm paketi `echarts`. `GET /ui/echarts.js` olarak sunulur ve grafik ilk açılınca yüklenir.

**Birimli ölçüler.** Bütün satırların birimi ve ölçeği aynıysa grafik ölçeklenmiş değerleri çizer, birim eksen ve seri adında yazar ("Gerçekleşen (milyon TL)"). Çapraz tabloda birim aynıysa ölçü adında, farklıysa hücrededir. Birimler farklıysa grafik önerilmez, tablo gösterilir. Qlik'e gönderirken aynı kural geçerlidir: birim aynıysa ifade ölçeğe bölünür; farklıysa yalnızca tablo gönderilir ve hücre `Dual` ile birimiyle yazılır.

### Qlik'e gönder

Grafik araç çubuğundaki **Qlik'e gönder** düğmesi (çapraz tabloda tablo çubuğunda) yanıtı Qlik Sense'e **yerel bir Qlik nesnesi** olarak ekler. Master item ve uzantı kullanılmaz.

- **Nereye:** Bağlanan kullanıcının uygulamadaki **kişisel (yayınlanmamış) "AI Yanıtları" sayfasına** eklenir. Sayfayı yalnızca o kullanıcı görür; isterse Qlik'te sayfayı topluluğa yayınlar. Sayfa yoksa açılır. Bir grafik 24×12 ızgarada 12×6 hücre kaplar, yani sayfa başına 4 grafik sığar. Sayfa dolunca "AI Yanıtları 2", "AI Yanıtları 3" … açılır. Kullanıcının taşıdığı ya da büyüttüğü nesneler dolu sayılır.
- **Kimlik:** Şimdilik `qlik.auth`'taki sabit kullanıcıdır; grafik o kullanıcının kişisel sayfasına düşer. Kullanıcı kimliği geldiğinde (section access planı) her kullanıcı kendi sayfasına gönderir ve section access Engine'de kendiliğinden uygulanır. Servis kullanıcısı yöneticiyse başkasının kişisel sayfası kullanılmasın diye sayfa sahibi (`qMeta.owner`, varsa) kontrol edilir.
- **Veri:** LLM çağrılmaz. Yanıtın planı aynı derleyiciyle yeniden derlenir, yalnız set ifadeleri `{$<…>}` olur: Qlik'teki seçimler grafiği süzer, yanıttaki filtreler sabit kalır. Tek adımlı **ilk N** Qlik'in boyut sınırıyla canlı kalır. Değer listesine çevrilen ara adımlar (çok adımlı sorular) gönderim günündeki değerlerle sabit yazılır; bu durumda uyarı çıkar. Alt bilgiye "AI yanıtı, tarih · Soru: …" yazılır.
- **Tekrar gönderme:** Aynı yanıt tekrar gönderilirse yeni nesne açılmaz, Qlik'teki nesne güncellenir (nesnede `qaKey` olarak saklanan yanıt anahtarıyla bulunur). Tür değiştiyse aynı hücrede yeni türle yeniden oluşturulur.
- **Tür eşlemesi:**

  | Grafik | Qlik nesnesi |
  |---|---|
  | Gösterge (en çok 2 ölçü) | kpi (2'den çok ölçü tek satırlık tablo olur) |
  | Çubuk, yatay çubuk, gruplu, yığılmış | barchart (yön ve gruplama ayarıyla) |
  | %100 yığılmış | yığılmış barchart, ölçü `(ifade) / Sum(TOTAL <Boyut1> Aggr(ifade, Boyut1, Boyut2))` (hesaplanmış boyutta düz yığılmış) |
  | Histogram | barchart; aralıklar gönderildiği andaki sınırlarla sabittir, kaydı olmayan aralık Qlik'te görünmez (yanıtta not düşülür) |
  | Önceki / bu dönem | iki ölçülü gruplu barchart |
  | Fark | barchart, renk ifadesi (eksi kırmızı, artı yeşil) |
  | Çizgi, alan, çoklu çizgi | linechart |
  | Halka | piechart (donut) |
  | Dağılım, kabarcık | scatterplot (tek boyut; ikinci boyut gönderilmez). Kümelemede nokta rengi küme ifadesinden gelir |
  | Çubuk + çizgi | combochart (çubuklar sol eksende, çizgi ekrandaki eksende) |
  | Şelale | waterfallchart. Qlik nesnesinde boyut yoktur, her çubuk ayrı ölçüdür: uçlar ara toplam (`SUBTOTAL`), kalemler `Sum({1} Aggr(If(Match(Only({1} [Boyut]), 'değer') > 0, fark), [Boyut]))`. Sayılar canlı, kalem listesi yanıttaki haliyle sabittir. En çok 15 çubuk; fazlası "Diğerleri" olur. Hesaplanmış boyutta fark çubuğu gönderilir |
  | Kutu grafiği | boxplot: iç boyut kayıt anahtarı ("… başına" sorusunda o alan), dış boyut kırılım, tek ölçü. Çeyrekleri nesne kendisi hesaplar. Ölçünün tablosunda kayıtları tek tek ayıran bir alan (`role=key` ya da `agg=countDistinct`, ör. olay numarası) yoksa nedeni yazılarak gönderilmez. İlk N listesi yanıttaki haliyle sabit yazılır |
  | Ağaç haritası | treemap (en çok iki boyut) |
  | Isı haritası | pivot-table, hücre rengi değere göre koyulaşır (ölçek yanıttaki en büyük değer) |
  | Çapraz tablo / düz tablo | pivot-table (ekrandaki satır/sütun yerleşimi) / table |

- **Taşınan ayarlar:** başlık, alt başlık, görünen boyut ve seri adları (Qlik'te eksen başlığı boyut/ölçü adıdır; tek ölçüde ekrandaki değer ekseni adı ölçü adı olur), yön, veri etiketleri, lejant ve konumu, kategori sırası (ada / değere göre), en fazla kalem, ondalık ve önek/sonek (uygulamanın ayırıcılarıyla), tek renk (tek seride). Değere özel renkler, etiket kısaltma/çakışma ve zoom Qlik temasına bırakılır.
- **Kontrol:** Nesne oluşturulunca ilk veri sayfası okunur ve boyut değerlerine göre yanıttaki sayılarla karşılaştırılır. Qlik'te seçim varsa fark normaldir (grafik seçimlere duyarlı). Çapraz tablo, ağaç haritası, şelale ve kutu grafiğinde bu karşılaştırma yapılmaz.
- **Bağlantılar:** "Qlik'te aç" `<hubUrl>/sense/app/<appId>/sheet/<sheetId>/state/analysis`, "Yalnızca grafik" `<hubUrl>/single/?appid=…&obj=…`. `qlikExport.hubUrl` (ortam `QLIK_HUB_URL`) sanal proxy varsa önekiyle yazılır; boşsa `engineUrl`'deki sunucu adı + https kullanılır.
- **Uç nokta:** `POST /chart/qlik {appId, key, question?, plan, chart:{type, title, subtitle, showTitle, horizontal, labels, legend, legendPos, catSort, maxItems, decimals, prefix, suffix, singleColor, dimLabels, measureLabels, pivot?, combo?: [{measure, kind: bar|line, axis: 0|1}], bridge?: {start?, end?, diff}}, rows?}` → `{ok, mode: created|updated|replaced, qType, sheetId, sheetTitle, objectId, links{sheet,object}, notes[], warnings[], check?, user}`. Çağrı, sorunun hata ayıklama kaydına da eklenir.
- **Ayarlar** (`config/default.json` → `qlikExport`): `enabled`, `hubUrl`, `sheetTitle`, `sheetDescription`, `grid {columns, rows, colspan, rowspan}`, `doSave` (değişiklikten sonra DoSave; hata verirse uyarı döner), `verify`.
- **Qlik tarafında gereken:** Kullanıcının yayınlanmış uygulamada kişisel sayfa oluşturma hakkı (QMC'deki varsayılan Stream kuralı bunu verir; kısıtlandıysa güvenlik kuralına bakın).

### /ask/stream olay biçimi

Yanıt `text/event-stream`'dir. Her olay `data: {json}` satırıdır:

```
data: {"type":"stage","stage":"plan","label":"Sorgu planı hazırlanıyor","at":1421}
data: {"type":"call","kind":"llm","name":"planner","ms":1805,"ok":true,"request":{…},"response":{…},"at":3226}
data: {"type":"call","kind":"endpoint","name":"compile_and_run","ms":42,"ok":true,"request":{…},"response":{…},"at":3270}
data: {"type":"result","at":4449,"data":{"ok":true,"status":"answered", … /ask yanıtı …}}
data: {"type":"error","at":12,"error":{"code":"MISSING_PARAM","message":"…"}}
```

`stage` değerleri: `rewrite`, `metadata`, `split`, `match`, `plan`, `query`, `summarize`. `at`, isteğin başından itibaren geçen milisaniyedir.

> **Not:** Uygulama listesi servis kullanıcısının (`qlik.auth.userId`) görebildiği uygulamalardır. Kullanıcı bazlı yetki (section access) `IdentityResolver` değiştirildiğinde listeye de yansır. Arada bir reverse proxy varsa `/ask/stream` için yanıt tamponlamayı kapatın (nginx: `proxy_buffering off;`); servis zaten `X-Accel-Buffering: no` başlığını gönderir.

---

## Yanlış cevap bildirme (/bildirimler)

**Kullanıcı.** Her yanıtın altında **Yanlış cevap bildir**, üstte **Dışa aktar** düğmesi vardır. İkisi de aynı pencereyi açar: ekrandaki sorular işaret kutularıyla listelenir, işaretlenen her soruya "Ne yanlış?" ve "Beklediğiniz cevap" yazılabilir. **Gönder** sunucuya kaydeder, **Dosya olarak indir** aynı içeriği JSON dosyası olarak verir. Hata veren, durdurulan ve "Otomatik (ajan)" ile sorulan sorular da bildirilebilir. "Yeni konuşma" listeyi boşaltır.

**Dosyada ne var?** Soru, "Şöyle anladım", cevap, plan, Qlik ifadeleri, debug kaydı (LLM adımları ve çağrılar), uygulama, servis sürümü, model, kullanıcı adı ve notlar. İki seçenek:

| Seçenek | Varsayılan | Kapalıyken |
|---|---|---|
| Önceki mesajları da ekle | açık | Aynı konuşmadaki önceki mesajlar dosyaya girmez (soru tamamlayıcının isteği dahil) |
| Sonuç satırlarını ekle | kapalı | Sonuç satırları, toplamlar, cevaptaki tablolar, alanların örnek değerleri ve ifadelere yazılmış ara küme değerleri çıkarılır. Özetleyici gibi satır alan adımların isteği ve tanınmayan adımların içeriği de çıkarılır |

Soruda, eşleşen değerlerde, netleştirme seçeneklerinde ve cevap **cümlesinde** geçen değerler her durumda kalır.

**Yönetici.** `/bildirimler` ekranında sunucudaki bildirimler listelenir ya da kullanıcının dosyası açılır (düğmeyle veya sürükleyip bırakarak). Soru, kullanıcının gördüğü haliyle ve debug kaydıyla görünür.

- **Yeniden çalıştır:** Soruyu güncel sürümde çalıştırır, eski ve yeni planı yan yana, farklar renkli gösterir. Boş bloklar, anahtar ve filtre sırası fark sayılmaz; yalnız ölçü adı değiştiyse plan aynı sayılır. Soru önceki mesajlarla, kullanıcının yazdığı haliyle ya da tamamlanmış haliyle gönderilebilir. Uygulama önce kimliğiyle, bulunamazsa adıyla seçilir; elle değiştirilebilir. Sorgu yöneticinin yetkisiyle çalışır, sayılar kullanıcınınkinden farklı olabilir.
- **Test sorusu olarak kaydet:** Güncel sonucun durumu ve planı "beklenen" olarak kaydedilir. **Test soruları** sekmesindeki **Tümünü çalıştır** hepsini sırayla çalıştırır ve planı değişenleri işaretler. **İndir** seti JSON olarak verir.
- Önceki mesajlar metin olarak gönderilir; seçenek düğmesiyle verilen cevap ya da "tüm listeyi göster" gibi komutlar canlı sohbetteki kısa yolla değil, soru tamamlayıcı LLM ile işlenir.

**Kim görebilir?** Bildirim göndermek herkese açıktır. Sunucudaki bildirimleri ve test sorularını yalnız yönetici görür:

```json
"feedback": { "admins": ["SIRKET\\serhan"], "adminKey": "" }
```

- `identity.mode` `qps` ya da `header` ise `admins` listesindeki kullanıcı. Sohbet ekranında ona **Bildirimler** bağlantısı çıkar.
- `static` modda herkes servis kullanıcısı olarak göründüğü için `admins` geçerli değildir. `adminKey` (ya da `FEEDBACK_ADMIN_KEY`) tanımlayın; ekran anahtarı sorar ve sekme kapanana kadar hatırlar. Anahtar her modda kullanılabilir.
- İkisi de boşsa sunucudaki bildirimleri kimse göremez. Dosya açma ve yeniden çalıştırma herkese açıktır; ikisi de açan kişinin kendi yetkisiyle çalışır.

Kayıtlar `feedback.dir` (varsayılan `./data/feedback`) altında kayıt başına bir JSON dosyasıdır; kalıcı bir diske yönlendirin. Bildirimler kendiliğinden silinmez, ekrandan silinir. Sınır: `maxReports` (2000), `maxMb` (20). Kapatmak için `feedback.enabled: false`.

**Güvenlik.** İçe alınan dosya güvenilmeyen girdidir: yalnız bilinen alanlar beklenen türleriyle okunur, ekrana kaçışlı yazılır. Dosyadaki plan hiçbir zaman çalıştırılmaz ya da Qlik'e gönderilmez; yeniden çalıştırmada yalnız soru metni ve önceki mesajlar gider. Sunucuda kullanıcı adı dosyadan değil doğrulanmış oturumdan yazılır; dosyadan açılan bildirimde görünen ad doğrulanmamıştır.

## Plan şeması (compile_and_run)

```jsonc
{
  "queryType":  ["grouped", "topN"],                                            // kpi|grouped|topN|timeCompare|ratio|nested (bkz. Sorgu tipleri)
  "measures":   [{ "field": "Satış Tutarı", "agg": "sum", "label": "Ciro" }],   // agg yoksa alanın varsayılanı
  // isimli ölçü: kendi filtresi ve dönemi ana filtre/döneme eklenir (ölçünün time'ı ana time'ın yerine geçer)
  //   { "id": "m1", "field": "TalepNo", "agg": "countDistinct", "filters": [{ "field": "TalepOnceligi", "op": "in", "values": ["Düşük"] }], "time": { "type": "year", "year": 2026 } }
  "calcs": [{ "id": "c1", "kind": "pct", "left": "m1", "right": "m2", "label": "Değişim %" }],  // ratio|diff|pct|share|sum|contrib|rank + dönem sırası (bkz. Sorgu tipleri 8-9)
  "show":  ["c1"],                                                                // gösterilecek ölçü/hesap id'leri (adımda/hesapta kullanılan ölçüler varsayılan gizli)
  "dimensions": [{ "field": "Bölge" }],                                          // "Bölge" kısa yazımı da olur; trend: {"field":"Tarih","timeGrain":"month"}
  "filters": [
    { "field": "Şehir", "op": "in",      "values": ["İstanbul", "İzmir"] },
    { "field": "Kanal", "op": "not_in",  "values": ["Online"] },
    { "field": "Adet",  "op": ">=",      "values": [10] },
    { "field": "Tarih", "op": "between", "values": ["2025-01-01", "2025-03-31"] },
    { "field": "Müşteri Adı", "op": "like", "values": ["Yıldız"] }               // *Yıldız*
    // aynı "or" etiketli filtreler VEYA ile bağlanır: { "field": "Kanal", …, "or": "g1" }, { "field": "Şehir", …, "or": "g1" }
  ],
  "time": { "type": "YTD", "field": "Tarih", "anchor": "max" },                  // field yoksa en öncelikli tarih alanı
  "sort": { "by": "measure", "index": 0, "direction": "desc", "on": "value" },   // on: value|previous|diff|pct|ratio
  "topN": 10,                                                                     // grup içinde: "topNPer": "Bölge"
  "ignoreSelections": true,                                                       // {1}: seçimleri yok say (varsayılan)
  "rawExpression": "Sum($(SET) [Satış Tutarı]) / Sum($(SET) [Adet])",             // deneysel
  "rawLabel": "Ortalama birim fiyat",
  "compare": { "shift": { "unit": "year", "n": 1 } },                            // timeCompare
  "ratio":   { "kind": "share", "of": 0, "excludeFilterFields": [] },            // ratio
  "nested":  { "inner": { "field": "…", "agg": "sum", "by": ["…"] },            // nested
               "outerAgg": "avg", "condition": { "op": ">", "value": 1 } },
  "check":   { "kind": "compare", "op": ">", "subject": "Nolimit", "measureIndex": 0 }, // evet/hayır, kıyaslama
                                                                                  // iki ölçü: { "kind": "compare", "op": ">", "left": "m1", "right": "m2" }
  "steps":   [{ "id": "s1", "field": "Takım", "measure": { "field": "Olay No", "agg": "countDistinct" },
                "condition": { "op": ">", "value": 30 }, "filterFrom": [] }],          // çok adımlı (bkz. Sorgu tipleri 7)
  // adımda isimli ölçü: { "id": "s1", "field": "CalisanNo", "measureRef": "m1", "condition": { "op": ">", "right": "m2" } }   (m1 > m2)
  //                     { …, "measureRef": "m1", "condition": { "op": ">", "group": { "field": "Takim", "agg": "avg" } } } (takım ortalamasından büyük; field "*" = tüm şirket)
  //                     { …, "measureRef": "c1", "topN": 5 }   (hesap da olur: c1 = m1 - m2 → önceki aya göre en çok artan 5)
  // sıralama isimli ölçüye göre: "sort": { "by": "measure", "ref": "m1", "direction": "desc" }
  "filterFrom": [{ "step": "s1", "op": "in" }]
}
```

### Evet/hayır ve kıyaslama (`check` → `verdict`)

Evet/hayır ve kıyaslama soruları ayrı bir sorgu tipi değildir. Veri normal tiplerle (kpi, grouped, timeCompare) çekilir, `check` alanı da kararın **servis tarafında deterministik** hesaplanmasını sağlar. LLM sayı karşılaştırmaz, yalnızca `verdict`'i cümleye döker. Bu yaklaşım yeni bir derleme yolu eklemediği için her mevcut tiple birlikte çalışır ve "hangisi büyük" hatasına yer bırakmaz.

| Soru | Plan | `verdict` |
|---|---|---|
| "2026'da 1000'den fazla olay var mı?" | kpi + `check: {kind:"threshold", op:">", value:1000}` | `answer: yes/no`, değer ve eşik |
| "Nolimit'te kritik olay var mı?" | kpi + `check: {kind:"threshold", op:">", value:0}` | sonuç boşsa değer 0 kabul edilir → `no` |
| "Takımların hepsi 50'yi geçti mi?" | grouped + threshold | satır bazında `pass`; hepsi → `yes`, bazısı → `partial` |
| "Nolimit'in talebi Faturalama'dan fazla mı?" | grouped (Takim) + `filters: Takim in [Nolimit, Faturalama]` + `check: {kind:"compare", op:">", subject:"Nolimit"}` | özne, diğerleri, `diff`, `pct`, sıralama |
| "Bu yıl izin geçen yıldan az mı?" | kpi + `compare.shift` + `check: {kind:"compare", op:"<"}` | güncel ve önceki dönem |

`answer`: `yes` / `no` / `partial` / `unknown` (`reason` ile). `check.kind: ""` ise karar üretilmez.

### Boş ve sıfır değerli satırlar

- **Ölçülü sorgularda** tüm ölçüleri 0 olan satırlar gösterilmez (`query.suppressZero`). Boyut değeri boş (null) olup ölçüsü 0'dan büyük satırlar ise gösterilir. Özetleyici bunları "(boş)" olarak yazar.
- **Ölçüsüz sorgularda** boş boyut değerleri gizlenir (`query.suppressMissing`).

### Sadece boyut (ölçüsüz) sorgular

"Nolimit takımındaki çalışanlar kimler?" gibi sorularda ölçü yoktur. Qlik'te filtreler set ifadesiyle yalnızca ölçü içinde uygulanabildiği için derleyici gizli bir yardımcı ölçü ekler: `Count({<filtreler, zaman>} DISTINCT Hash256([ilk boyut]))` (Hash256: alan değeri null veya 0 olan kayıtlar da sayılsın diye). Sıfır olan satırlar bastırıldığı için yalnızca filtreye uyan boyut değerleri (ve kombinasyonları) kalır. Yardımcı ölçü sonuçtaki `columns`/`rows` içinde yer almaz, ifadesi `helperMeasure` alanında görülür. Varsayılan sıralama boyuta göre alfabetiktir.

| `time.type` | Anlamı | Ek alanlar |
|---|---|---|
| `YTD`, `QTD`, `MTD` | Yıl, çeyrek veya ay başından anchor gününe kadar | |
| `CY` | Anchor'ın içinde bulunduğu tam yıl | |
| `PY` | Önceki tam yıl | |
| `PYTD` | Geçen yılın aynı dönemi (YTD karşılaştırması için) | |
| `PM` | Önceki tam ay | |
| `R12` | Son 12 ay (rolling) | |
| `last_n` | Son n gün, hafta, ay veya yıl | `n`, `unit`: `day`/`week`/`month`/`year` |
| `year` | Belirli bir yıl | `year` |
| `month` | Belirli bir ay | `year`, `month` |
| `range` | Tarih aralığı | `from`, `to` (`YYYY-MM-DD`) |

`anchor` değeri `max` (varsayılan) ise referans gün veride bulunan en büyük tarihtir, yani `Max({1} [Tarih])`. `today` ise `Today()` kullanılır. Gece yüklenen uygulamalarda `max` daha doğru sonuç verir.

**Op takma adları:** `=`, `eq` → `in`; `!=`, `<>`, `ne` → `not_in`; `contains` → `like`; `gt`, `gte`, `lt`, `lte` sırasıyla `>`, `>=`, `<`, `<=` olarak yorumlanır.

**Güvenlik:** Değerler tek tırnak içinde literal olarak yazılır (`'` karakteri `''` olarak kaçışlanır). Arama ifadeleri çift tırnak içindedir (`"` karakteri `""` olarak kaçışlanır). Karşılaştırma değerlerinde `"` ve `$` karakterleri reddedilir. Alan adları `[...]` içine alınır ve `]` karakteri `]]` olarak kaçışlanır. Tüm alanlar metadata listesine karşı doğrulanır. `rawExpression` içindeki alanlar da beyaz listeye karşı kontrol edilir ve ifade `CheckExpression` ile doğrulanır.

---

## Sorgu tipleri (queryType)

Planlayıcı LLM önce sorunun **şeklini** seçer: `queryType`. Değer filtreleri (`filters`, `time`) bütün tiplerde aynı şekilde derlenir ve her ölçünün set ifadesine eklenir. `topN`, `timeCompare` ve `ratio` tipleri `grouped` (veya `kpi`) üzerine eklenen değiştiricilerdir, bu yüzden birlikte kullanılabilirler: `"queryType": ["grouped","topN","timeCompare"]`. `queryType` verilmezse plan içeriğinden çıkarılır. Yanıttaki `queryTypes` alanı fiilen uygulanan tipleri gösterir.

| Tip | Ne zaman | Plan'da gereken |
|---|---|---|
| `kpi` | Tek sayı: "Nolimit için 2026 talep sayısı" | `measures`, boyut yok |
| `grouped` | Kırılım: "takım bazında izin ve çalışma süresi", trend: "aylık talep" | `dimensions` (+ trend için `timeGrain`) |
| `topN` | "En çok izin alan 5 takım" | `topN` (+ isteğe bağlı `sort`) |
| `timeCompare` | "Geçen yıla göre artış" | `time` + `compare` |
| `ratio` | "Takımların toplam izindeki payı", "izin / çalışma oranı" | `ratio` |
| `nested` | "Aylık ortalama izni 1 günden fazla olan çalışan sayısı" | `nested` |
| `steps` | "30'dan fazla olayı olan takımların talep sayısı" (ara sonuç başka sorguda filtre) | `steps` + `filterFrom` |

### 1) kpi

```json
{ "queryType": "kpi", "measures": [{ "field": "TalepNo", "agg": "countDistinct" }],
  "filters": [{ "field": "Takim", "op": "in", "values": ["Nolimit"] }], "time": { "type": "year", "year": 2026 } }
```
```
Count({1<[Takim]={'Nolimit'}, [Tarih]={">=$(=Date(MakeDate(2026)))<=$(=Date(YearEnd(MakeDate(2026))))"}>} DISTINCT [TalepNo])
```

### 2) grouped (ve trend)

```json
{ "queryType": "grouped", "measures": ["IzinGun", "CalismaSaat"], "dimensions": ["Takim"] }
```

Trend için tarih alanı periyoda çevrilir. `timeGrain` değerleri `year`, `quarter`, `month`, `week` ve `day` olabilir. Örneğin `month` hesaplanmış boyut olarak `=MonthName([Tarih])` üretir. Trendde sıralama varsayılan olarak zamana göre artan yapılır.

```json
{ "queryType": "grouped", "measures": ["TalepNo"], "dimensions": [{ "field": "Tarih", "timeGrain": "month" }], "time": { "type": "R12" } }
```

### 3) topN

```json
{ "queryType": ["grouped", "topN"], "measures": ["IzinGun"], "dimensions": ["Takim"], "topN": 5 }
```

Sıralama ve limit ifadeye `Rank()` yazılmadan hiperküpün sıralama ayarıyla yapılır. Sıralama varsayılan olarak ilk ölçüye göre azalandır. `"sort": {"by":"measure","direction":"asc"}` ile "en az" sorulabilir. `topN` tipi seçilip sayı verilmezse 10 kullanılır. Kırılıma göre: `"sort": {"by":"dimension","index":0,"direction":"asc"}`; sonuç kolonunun adıyla: `{"by":"measure","column":"Olay Sayısı – fark","direction":"asc"}`. `order` aynı biçimdedir ve yalnızca `topN` ile gelen satırların gösterim sırasını belirler.

### 4) timeCompare

```json
{ "queryType": "timeCompare", "measures": ["TalepNo"], "time": { "type": "year", "year": 2026 },
  "compare": { "shift": { "unit": "year", "n": 1 }, "outputs": ["current", "previous", "diff", "pct"] } }
```

Her ölçü için 4 kolon üretilir: değer, önceki dönem, fark ve % değişim. Önceki dönem `plan.time` sınırlarının kaydırılmasıyla bulunur:

```
güncel : [Tarih]={">=$(=Date(MakeDate(2026)))<=$(=Date(YearEnd(MakeDate(2026))))"}
önceki : [Tarih]={">=$(=Date(AddYears(MakeDate(2026), -1)))<=$(=Date(AddYears(YearEnd(MakeDate(2026)), -1)))"}
fark   : (güncel) - (önceki)
% değ. : ((güncel) - (önceki)) / (önceki)      ← yüzde formatlı
```

Karşılaştırma ayarları:
- `compare.shift`: `{unit:"year"|"month", n}`. Varsayılan 1 yıl geri.
- `compare.time`: Kaydırma yerine karşılaştırma dönemini açıkça vermek için (ör. Şubat'a karşı Mart).
- `compare.outputs`: Hangi kolonların üretileceği.
- `plan.time` yoksa yılbaşından bugüne (YTD) ile geçen yılın aynı dönemi karşılaştırılır.
- "En çok artan 5 takım" için `"sort": {"by":"measure","on":"diff"}` (veya `"pct"`) ve `topN` kullanılır.

### 5) ratio

Payın hesaplanması (`share`):

```json
{ "queryType": "ratio", "measures": ["IzinGun"], "dimensions": ["Takim"] }
```
```
(Sum({1} [IzinGun])) / (Sum({1} TOTAL [IzinGun]))
```

Tek bir değerin toplam içindeki payı için ("Nolimit'in toplam izindeki payı") paydada o filtre kaldırılır:

```json
{ "measures": ["IzinGun"], "filters": [{ "field": "Takim", "values": ["Nolimit"] }],
  "ratio": { "kind": "share", "excludeFilterFields": ["Takim"] } }
```

İki ölçünün bölümü (`divide`):

```json
{ "measures": ["IzinGun", "CalismaSaat"], "dimensions": ["Takim"],
  "ratio": { "kind": "divide", "numerator": 0, "denominator": 1, "label": "İzin / Çalışma", "keepParts": false } }
```

Ratio ayarları:
- `of`, `numerator` ve `denominator`, `measures` dizisindeki indekslerdir.
- `keepParts:false` verilirse bileşen ölçüler sonuçtan çıkarılır.
- Pay kolonları yüzde formatlı döner.

### 6) nested (ölçüye göre varlık filtreleme)

"Aylık ortalama izni 1 günden fazla olan çalışan sayısı":

```json
{ "queryType": "nested",
  "nested": { "inner": { "field": "IzinGun", "agg": "sum", "by": ["CalisanNo", "Ay"] },
              "outerAgg": "avg", "condition": { "op": ">", "value": 1 },
              "result": { "field": "CalisanNo", "agg": "countDistinct" } } }
```
```
Count({1<[CalisanNo]={`=(Sum({1} Aggr(Sum({1} [IzinGun]), [CalisanNo], [Ay]))
   / If(Count({1} Aggr(Sum({1} [IzinGun]), [CalisanNo], [Ay])) > 0, Count({1<[IzinGun]={"*"}>} DISTINCT TOTAL [Ay]))) > 1`}>} DISTINCT [CalisanNo])
```

Aylık ortalamada kaydı olmayan ay 0 sayılır (9. bölüm); bölen, kapsamda verisi olan ay sayısıdır.

Alanların anlamı:
- `inner.by[0]` sayılacak/filtrelenecek **varlıktır** (CalisanNo). Diğer `by` alanları ara kırılımdır (Ay).
- `by` birden fazla alansa `outerAgg` ara sonucu varlık düzeyine indirir. Varsayılan `avg`'dir.
- `result` verilmezse varlık sayısı (`countDistinct`) döner. Başka bir ölçü de verilebilir, ör. "bu çalışanların toplam izni" için `{"field":"IzinGun","agg":"sum"}`.
- **Filtreler ve zaman hem iç hesaba hem dış sayıma uygulanır.** Gelişmiş arama koşulu varsayılan olarak mevcut seçimlerde değerlendirildiğinden, servis iç ifadelere de aynı set ifadesini ekler.

İki derleme yöntemi var:

| Yöntem | Ne üretir | Not |
|---|---|---|
| `"method": "set"` (varsayılan) | Varlık alanında gelişmiş arama: ``[CalisanNo]={`=koşul`}`` | Her sonuç ölçüsüyle çalışır. Koşul `` ` `` ile sınırlandığından içerideki `"` ve `'` içeren set ifadeleri sorun çıkarmaz ([Qlik: gelişmiş arama](https://help.qlik.com/en-US/cloud-services/Subsystems/Hub/Content/Sense_Hub/ChartFunctions/SetAnalysis/set-modifiers-advanced-searches.htm)) |
| `"method": "aggr"` | `Sum(Aggr(If(koşul, 1, 0), [CalisanNo], <boyutlar>))` | Yalnızca varlık sayımı için. Periyot (`timeGrain`) boyutuyla kullanılamaz |

Benzer sorular:
- "10'dan fazla talep açan takımlar": `inner: {field:"TalepNo", agg:"countDistinct", by:["Takim"]}`, `condition: {op:">", value:10}`.
- "Çalışan başına ortalama izin": bu soru nested değil, `per` ile yazılır (9. bölüm).

### 7) steps (çok adımlı / n seviyeli sorgular)

`nested` tek seviyelidir. Daha derin sorular ("en çok olay açan 3 takımın çalışanlarından 2026'da 5 günden fazla izin kullananların sayısı") iç içe bir ağaç olarak değil, **düz bir adım listesi** olarak planlanır. Her adım bir alanın değer kümesini üretir; sonraki adımlar ve ana plan bu kümeyi `filterFrom` ile filtre olarak kullanır. LLM her seferinde kısa ve düz bir parça üretir; şemada özyineleme (`$ref`) gerekmez.

```json
{ "queryType": ["kpi", "steps"],
  "measures": [{ "field": "CalisanNo", "agg": "countDistinct" }],
  "time": { "type": "year", "year": 2026 },
  "steps": [
    { "id": "s1", "field": "Takim", "measure": { "field": "OlayNo", "agg": "countDistinct" }, "topN": 3, "direction": "desc", "filterFrom": [] },
    { "id": "s2", "field": "CalisanNo", "measure": { "field": "IzinGun", "agg": "sum" }, "condition": { "op": ">", "value": 5 },
      "filterFrom": [{ "step": "s1", "op": "in" }] } ],
  "filterFrom": [{ "step": "s2", "op": "in" }] }
```

| Adım alanı | Anlamı |
|---|---|
| `field` | Değerleri toplanan alan (adımın çıktısı) |
| `filters`, `time` | Adımın kendi filtreleri ve dönemi. **Ana planın zamanı**, kendi `time`'ı olmayan adıma otomatik aktarılır (`steps.inheritTime`). **Ana filtreler aktarılmaz** (`steps.inheritFilters: false`): "yüksek öncelikli talepler" gibi ana filtreler son sorgunun nesnesini niteler, izin adımına aktarılırsa kümeyi boşaltır. Adıma ait değerleri terim ayırıcı `values[].step` ile adıma yazar. `independent: true` zaman aktarımını da kapatır |
| `measure` + `condition` | Koşul: "30'dan fazla olayı olan" → `Count(DISTINCT OlayNo) > 30` |
| `measure` + `topN` + `direction` | "En çok olay açan 3" |
| `measure` / `measureRef` + `sequence` | "Talebi art arda 3 ay artan" (bkz. 8. başlık) |
| (yalnız `filters`) | "Kritik olayı olan takımlar" (veride geçen değerler) |
| `filterFrom` | Önceki adımların kümeleri: `in` veya `not_in` ("… olmayan takımlar") |

**Nasıl çalıştırılır (karar kodda, LLM'de değil):**

- **inline** (tek ifade, Engine'e tek çağrı): koşulsuz adım `P({set} [Alan])`, koşullu adım ``({`=koşul`}*P({set} [Alan]))`` olarak sonraki set ifadesine gömülür. Karmaşıklık puanı `inlineMaxScore`'un altındaysa ve adım uygunsa kullanılır.
- **values** (değerler tek tek): adım ayrı bir hiperküple çalıştırılır ve dönen değerler `{'Nolimit', 'Turbo'}` olarak yazılır. `topN` adımları, iç içe gelişmiş arama gerektiren adımlar ve puanı `inlineMaxScore`'u aşan planlar bu modda çalışır. Önce **1 satırlık bir deneme** ile değer sayısı (hiperküp `qSize`) ölçülür; `maxInnerValues` aşılırsa değerler hiç çekilmez. Hiç değer dönmezse küme `{"=0"}` (boş) yazılır.
- Yanıttaki `steps` alanı her adımın modunu, ifadesini, değer sayısını ve ilk 20 değerini, puan dökümünü gösterir (chat ekranında "Kullanılan ifadeler ve plan" altında).

**Sınırlar ve karmaşıklık puanı** (`config/default.json` → `steps`):

| Ayar | Varsayılan | Aşılırsa (`reason`) |
|---|---|---|
| `maxSteps` | 4 ara adım (ana sorgu hariç) | `TOO_MANY_STEPS` |
| `maxDepth` | 4 seviye bağımlılık zinciri | `TOO_DEEP` |
| `maxInnerValues` | 500 değer / adım | `INNER_VALUES_EXCEEDED` |
| `maxExpressionLength` | 4196 karakter (her üretilen ifade) | `EXPRESSION_TOO_LONG` |
| `engineTimeoutMs` | 10000 ms (ara sorgular ve adımlı ana sorgu) | `ENGINE_TIMEOUT` |
| `maxScore` | 20 | `SCORE_EXCEEDED` |
| `maxAggrRows` | 1.000.000: her `Aggr(…)` için boyutların tekil değer sayıları (`qnTotalDistinctValues`) çarpımı, yani Engine'in çalışma anında kuracağı ara tablonun en kötü durumdaki satır sayısı (0 = kontrol yok) | `AGGR_TOO_LARGE` |
| `inlineMaxScore` | 10 (bu puana kadar tek ifade, üstünde değer listesi) | – |
| `mode` | `auto` (`inline`: mümkünse hep tek ifade, `values`: hep değer listesi) | – |
| `inheritTime` / `inheritFilters` | `true` / `false` (ana zaman / ana filtreler adımlara aktarılsın mı) | – |

Puan her adım ve ana sorgu için toplanır (`score.*`): temel (kpi/grouped) **1**, ölçü koşulu **+2**, topN **+3**, her bağımlılık (`filterFrom`) **+1**, her boyut **+1** (adımın çıktı alanı da bir boyut sayılır). Örnekler: "30'dan fazla olayı olan takımların talep sayısı" = 6 (tek ifade); "en çok olay açan 3 takımın … 5 günden fazla izin kullanan çalışan sayısı" = 12 (değer listesi); 4 koşullu adım + gruplu ana sorgu ≈ 22 (yanıtlanmaz).

**Hata biçimi:** `compile_and_run` → `{ok:false, error:{code:"NOT_SUPPORTED_YET", reason:"INNER_VALUES_EXCEEDED", message, hint, details:{step:"s2", values:3812, limit:500}}}`. `/ask` bu durumda planlayıcıya geri dönmez; `status:"rejected"` ile yalnızca sade bir Türkçe mesaj (`assistant.tooComplex.answer` + nedene göre öneri) döner, teknik ayrıntı yanıtın `error` alanında ve debug ekranında görünür.

> Gerçek Engine'de doğrulanmadı: `P()` ve gelişmiş aramanın parantezli öğe kümesi içinde (``({`=…`}*P(…))``) birlikte kullanımı Qlik belgelerindeki sözdizimine göre yazıldı. İlk gerçek testte `EXPRESSION_INVALID` alırsanız `steps.mode: "values"` ile değer listesi moduna geçebilirsiniz.

---

### 8) calcs: dönem sırası hesapları (kümülatif, hareketli ortalama, art arda)

Hesapların tamamı Qlik ifadesidir (`src/core/compiler/window.ts`); servis sonuç satırları üzerinde hesap yapmaz. Bu yüzden bu kolonlar sıralanabilir, ilk N ile kullanılabilir ve "Qlik'e gönder" ile grafik olarak gönderilebilir.

```json
{ "measures": [{ "id": "m1", "field": "TalepNo", "agg": "countDistinct" }],
  "calcs": [{ "id": "c1", "kind": "cumulative", "left": "m1" }, { "id": "c2", "kind": "movingAvg", "left": "m1", "n": 3 }],
  "dimensions": [{ "field": "YilAy" }], "time": { "type": "year", "year": 2026 }, "show": ["m1", "c1", "c2"] }
```

| `kind` | Sonuç |
|---|---|
| `cumulative` / `cumulativePct` | Baştan bu döneme kadar toplam / toplamın yüzdesi. Dönem kırılımı yoksa ve tek boyut varsa büyükten küçüğe birikir (Pareto). `limit: 80` yalnızca toplamın %80'ini oluşturan değerleri gösterir |
| `movingAvg` | Son `n` dönemin ortalaması (varsayılan 3). İlk `n-1` dönem boştur |
| `change` / `changePct` | Bir önceki döneme göre fark / yüzde değişim |
| `streakUp` / `streakDown` | O dönemde `n` kez üst üste artış / azalış tamamlandıysa 1. `check` varsa `n` eşikten alınır |

**Nasıl çalışır:** `Only(Aggr(…Above(ölçü)…, [Takim], ([YilAy], (NUMERIC, ASCENDING))))`. Sıra `Aggr` içinde sabitlenir, tablonun sıralaması sonucu değiştirmez. Kaydı olmayan ay `Aggr` tablosunda bulunmaz ve düz `Above()` bir ay kayar. Bu yüzden her satırın dönem numarası (`12*Year([Tarih])+Month([Tarih])`) da hesaplanır; `Above()` değeri ancak numara gerçekten bir önceki dönemse kullanılır, değilse toplam ve adette 0, ortalama gibi ölçülerde boş sayılır. Hiç kaydı olmayan dönem tabloda satır olarak görünmeyebilir.

**Denetim:** İfadenin dayandığı varsayımlar ana sorgudan önce Qlik'te ayrı bir sorguyla (`__denetim…`) denetlenir. Sağlanmıyorsa kaymış sayı dönmek yerine soru reddedilir.

| Ret nedeni | Ne zaman |
|---|---|
| `WINDOW_PERIOD_FIELD` | Dönem alanı tek tek dönemlere karşılık gelmiyor (ör. birden fazla yıl varken yılı olmayan `Ay`) ya da tarih alanıyla aynı tabloda değil |
| `WINDOW_NEEDS_PERIOD_FIELD` | Uygulamada hazır ay/çeyrek/hafta alanı yok, yalnızca tarih var. `timeGrain: month` istenirse hazır alana kendiliğinden geçilir; gün için tarih alanı yeter |
| `CUMULATIVE_DISTINCT` | Tekil sayımda aynı kayıt birden fazla dönemde sayılıyor (her ay talep açan aynı çalışan) |
| `CUMULATIVE_NON_ADDITIVE` | Ortalama, medyan ya da oranın kümülatifi |
| `WINDOW_STREAK_LENGTH` | "En uzun artış serisi kaç ay": uzunluk sayılamaz, belirli bir uzunluk aranır |
| `WINDOW_ZERO_LEVEL` | Kaydı olmayan dönemin de sağladığı düzey koşulu ("art arda 3 ay 5'ten az") |
| `WINDOW_NEGATIVE` | Eksi değer alan toplamda art arda artış / azalış |
| `WINDOW_TOO_LONG` | 12 dönemden uzun hareketli ortalama ya da seri |

Gereken ayar: uygulamada yılı da içeren bir ay alanı (ör. `Date(MonthStart(Tarih), 'MMM YYYY') as YilAy`) tarih alanıyla aynı takvim tablosunda olmalıdır.

**"Art arda 3 ay artan çalışanlar"** bir adımdır: çalışan başına 1 ya da 0 dönen tek bir ifade çalıştırılır, 1 dönenler sonraki sorguya liste olarak yazılır.

```json
{ "id": "s1", "field": "CalisanNo", "measureRef": "m1", "sequence": { "per": { "field": "YilAy" }, "length": 3, "direction": "up", "at": "any" } }
```

"Art arda 3 ay artan" = üst üste **3 artış**, yani 4 ay boyunca her ay bir öncekinden yüksek. Kapsamdaki ay sayısı baştan belliyse ("son 3 ayda") ve yetmiyorsa bir eksik artış aranır, bu `warnings` ile söylenir. `at: "last"` seriyi verideki son döneme bağlar ("son 3 aydır artan"). `direction` yerine `op` + `value` yazılırsa düzey koşulu olur ("art arda 3 ay 100'ün üzerinde").

### 9) Medyan, standart sapma, yüzdelik ve "… başına"

`agg`: `median` → `Median()`, `stdev` → `Stdev()`, `p90` → `Fractile(…, 0.9)` (p + 0-100 arası sayı). COMMENT'te, planda, adımda ve koşulda aynı yazılır; `medyan`, `standart sapma`, `90. yüzdelik` de tanınır.

`per` = "… başına". "Çalışan başına medyan talep sayısı" → `{"field":"TalepNo","agg":"median","per":"CalisanNo"}` → `Median({set} Aggr(If(Count(…) > 0, Count(…)), [CalisanNo]))`. Medyan, standart sapma ve yüzdelikte kaydı olmayan çalışan hesaba katılmaz; ortalamada katılır (aşağıda). Sayılan bir alanda (TalepNo) `per` olmadan medyan istenirse `PER_REQUIRED` döner, chat "neyin başına?" diye sorar. "Aylık ortalama talep" → `per: "YilAy"`. `per`, `timeGrain` boyutuyla birlikte kullanılamaz; hazır dönem alanı (YilAy) varsa ona kendiliğinden geçilir.

**Ortalamada kaydı olmayanlar 0 sayılır.** Toplam ve adet ölçülerinde `per` ile alınan ortalama (ve en düşük), izin kullanılmayan ayı ya da satışı olmayan ili de 0 olarak katar: `Sum(Aggr(…)) / Count(DISTINCT TOTAL [Il])`. Kaça bölündüğü yanıtın notunda yazar.

| Bölen | Nasıl bulunur |
|---|---|
| Dönem (ay, hafta, çeyrek) | Sorunun kapsamında bu ölçünün en az bir kaydı bulunan dönemler. Henüz verisi olmayan gelecek aylar girmez |
| Varlık (il, çalışan, takım) | Varlığın boyut tablosundaki bütün değerleri. Varlığı niteleyen filtre (Bölge = Ege) böleni daraltır; kaydı niteleyen filtre (dönem, kanal) daraltmaz: Ege'de online satışı olmayan il de 0 ile girer |

- `perOnly: true` yalnızca kaydı olanların ortalamasını alır. Chat'te "yalnızca izin kullandığı aylara göre", "yalnızca satışı olan iller" denince yazılır; önceki sorunun devamı olarak da söylenebilir.
- "Ortalamanın üstünde / altında" sınırı ile küme koşulundaki `group` ortalaması da aynı kuralı kullanır.
- Model yalnızca boyut tablosundaki değerleri bilir. İl yalnızca satış tablosundaysa, o tabloda hiç geçmeyen il sayılamaz.
- Filtrenin varlığı mı kaydı mı nitelediği ayrılamıyorsa (il yalnızca satış tablosunda ve başka bir filtre var; ya da "Ege **veya** online" gibi karışık bir "veya") kaydı olanlarla yetinilir ve bu yanıtta söylenir.
- Varlık kaydın kendisiyse ("olay başına ortalama süre") kaydı olmayan üye yoktur; düz ortalama alınır.

### 10) "Diğerleri" satırı

`topN` ile birlikte `"others": true`: ilk N dışında kalanlar tablonun sonunda tek "Diğerleri" satırında gelir. Satırı Engine hesaplar (`qOtherTotalSpec`); bu yüzden ortalama, oran ve tekil sayımda da satırlar toplanmaz, ifade kalanlar için yeniden hesaplanır. En fazla iki kırılımda çalışır; kırılımlardan biri dönemse N diğerine uygulanır.

### 11) Diğer soru türleri

| Soru | Planda | Qlik ifadesi |
|---|---|---|
| "Her bölgede en çok talep açan 3 takım" | `topN: 3, topNPer: "Bolge"` | Boyut: `=Aggr(If(Rank(…, 1) <= 3, [Takim]), [Bolge], [Takim])`. Eşitlikte grupta 3'ten fazla satır olabilir |
| "Nolimit olay sayısında kaçıncı?" | `calcs: [{kind: "rank", left: "m1", over: "Takim"}]` | `Max(Aggr(If(…, Rank(…, 1)), [Takim]))`. Sıra için takım filtresi kaldırılır; kaç takım arasında olduğu ek kolondur |
| "Kritik öncelikli veya Nolimit'e ait olaylar" | Filtrelerde aynı `or` etiketi | `{1<[Oncelik]={'Kritik'}>+1<[Takim]={'Nolimit'}>}`. En fazla 8 birleşim (`OR_TOO_MANY`) |
| "s1'de veya s2'de olan çalışanlar" | `filterFrom[].op: "or"` | `[CalisanNo]=(P(…)+P(…))` |
| "Açılıştan kapanışa ortalama kaç gün" | `measures: [{field: "Kapanis", since: "Acilis", unit: "day", agg: "avg"}]` | `Avg([Kapanis] - [Acilis])`. İki tarih aynı tabloda olmalı (`DURATION_TABLES`); biri boş olan kayıt hesaba girmez |
| "En çok hangi gün / saatte" | `timeGrain: "weekday"`, `"hour"`, `"monthOfYear"` | `WeekDay()`, `Hour()`, `Month()`. Saat için alanda saat bilgisi gerekir (`NO_TIME_OF_DAY`) |
| "0-5, 6-10, 10+ gün izin kullananlar" | `dimensions: [{field: "CalisanNo", bins: {measure: "m1", edges: [5, 10]}}]` | `=Aggr(If(Sum(…) <= 5, Dual('≤ 5', 1), …), [CalisanNo])`. Diğer biçimler için bkz. 12 |
| "Her müşterinin son talebinin durumu" | `agg: "last"` (ya da `first`), `by: "Tarih"` | `FirstSortedValue(DISTINCT [Statu], -[Tarih])`. Aynı tarihte iki farklı değer varsa hücre boş kalır |
| "Her müşterinin sondan ikinci talebinin durumu" | `agg: "last", nth: 2, by: "Tarih"` | `If(not IsNull(FirstSortedValue(DISTINCT [TalepNo], -[Tarih])) and …, FirstSortedValue(DISTINCT [Statu], -[Tarih], 2))`. Daha yeni bir günde birden fazla kayıt varsa sıra bilinemez, hücre boş kalır. Tabloda kayıtları tek tek ayıran bir anahtar olmalı (`NTH_NEEDS_KEY`); en fazla 10. kayıt |
| "Nolimit'in kritik olayları hariç tüm olaylar" | Filtrelerde aynı `except` etiketi | `{1<kapsam>-1<kapsam,[Takim]={'Nolimit'},[Oncelik]={'Kritik'}>}`. Yalnız ikisine birden uyan kayıtlar çıkar; önceliği boş olan Nolimit olayları kalır |
| "Kritik ya da Nolimit'e ait ama ikisi birden olmayan olaylar" | İki filtrede aynı `xor` etiketi | `{1<[Oncelik]={'Kritik'}>/1<[Takim]={'Nolimit'}>}`. Tam iki koşul (`XOR_TWO`) |
| "s1 ve s2'den yalnız birinde olan çalışanlar" | `filterFrom[].op: "xor"` (iki küme) | `[CalisanNo]=(P(…)/P(…))` |
| "Her takımda en sık görülen kategori" | `agg: "mode", by: "OlayNo"` | `FirstSortedValue([Kategori], -Aggr(Count({…} DISTINCT [OlayNo]), [Takim], [Kategori]))`. `by` yoksa `Mode([Kategori])`. Eşitlikte hücre boş kalır |
| "Adede göre ağırlıklı ortalama fiyat" | `agg: "avg", weight: "Adet"` | `Sum([Fiyat] * [Adet]) / Sum(If(not IsNull([Fiyat]), [Adet]))`. İki alan aynı tabloda olmalı (`WEIGHT_TABLES`) |
| "Her takımın çalışanlarını tek hücrede listele" | `agg: "concat"` | `Concat(DISTINCT [Calisan], ', ')`. 100'den fazla farklı değer varsa yalnızca sayısı yazılır. Koşul, sıralama ve hesapta kullanılamaz (`TEXT_MEASURE`) |
| "Taleplerin %80'i hangi ürünlerden" | `cumulativePct` + `limit: 80` | Bkz. 8 |
| "Artış en çok hangi takımlardan geldi" | `calcs: [{kind: "contrib", left: "m1", right: "m2"}]` | `(m1 - m2) / (m1 TOTAL - m2 TOTAL)` |

**`except` ve `xor` nerede hesaplanır:** küme işlemi kayıt düzeyindedir. Sayılan anahtar birden çok tabloda geçiyorsa (ör. `CalisanNo`) hangi tablonun kayıtlarının sayılacağı belirsiz kalmasın diye işlem anahtarın değerleri üzerinde kurulur: `[CalisanNo]-=P({1<kapsam,A,B>} [CalisanNo])`. Bu durumda birleşime uyan kaydı olan çalışan tümüyle çıkar. Parantezli karma birleşimler ("(A ve B) veya (C ve D)") desteklenmez.

### 12) Ölçüyü boyut yapan sorular (dağılım, histogram, grup, sınıf)

`dimensions[].bins`, bir ölçüyü kırılıma çevirir. `measure` verilirse `field`'ın her değeri için ölçü hesaplanır ve sınıfına konur; verilmezse sayısal alanın kendisi (kayıt düzeyi) bölünür. Ölçü `per` taşıyabilir: "ay başına ortalama izin günü" önce ay, sonra çalışan düzeyinde hesaplanıp bölünür (iç içe iki `Aggr`).

| Soru | `bins` | Sonuç |
|---|---|---|
| "1, 2, 3 kez talep açan kaç müşteri var?" | `{measure: "m1", mode: "exact", edges: [1, 2, 3]}` | Her değer bir satır. `more: true` → son satır "3 ve üzeri". `edges` boşsa bütün değerler |
| "0-5, 6-10, 10+ gün" | `{measure: "m1", edges: [5, 10]}` | ≤ 5, > 5 – 10, > 10 |
| "İzin günlerinin histogramı" | `{measure: "m1"}` | Eşit genişlikte aralıklar, genişlik veriye göre seçilir |
| "2'şer gün" | `{measure: "m1", width: 2}` | 2 genişliğinde aralıklar |
| "4 eşit gruba böl" | `{measure: "m1", mode: "groups", count: 4}` | 1. grup en yüksek; `labels` ile "Düşük, Orta, Yüksek" |
| "Ortalamanın üstünde ve altında olanlar" | `{measure: "m1", mode: "average"}` (ya da `median`) | İki satır |
| "5'e kadar düşük, 10'a kadar orta, üstü yüksek" | `{measure: "m1", edges: [5, 10], labels: ["Düşük", "Orta", "Yüksek"]}` | Adlı aralıklar |

- **Sınırları Qlik bulur.** Eşit grup `Fractile(Aggr(…))`, ortalama `Avg(Aggr(…))`, histogram `Min / Max / Fractile` ile tek satırlık bir ön sorguda hesaplanır; plan bu sayılarla yeniden derlenir. Servis yalnızca histogramın genişliğini yuvarlar (1, 2, 5 × 10ⁿ; %5 – %95 arası yaklaşık 8 aralık). Sayım ve toplamların hepsi Qlik ifadesidir.
- **Sınır sorulmaz.** Kullanıcı sınır vermediyse seçilen genişlik ya da sınır yanıtın notunda yazar; kullanıcı "2'şer gün yap" ya da "5 ve 10 yap" diyerek değiştirir.
- Otomatik genişlikte en çok 20, kullanıcının genişliğinde en çok 50 aralık olur; fazlası uçtaki "… ve üzeri" (gerekirse "… altı") aralığında toplanır.
- Genişlikle kurulan aralıkta alt sınır dahil, üst sınır hariçtir. `edges` ile kurulan aralıkta üst sınır dahildir.
- Tek kırılımlı dağılımda kaydı olmayan aralık satırı da gelir: sayım ve toplamda 0, ortalamada boş.
- Kaydı olmayan varlık dağılıma girmez (`Aggr` onu göremez). "0 kez" istenirse `BINS_ZERO` ile açıklanır; "hiç … olmayan" sorusu ayrıca sorulabilir.
- Eşit değerler aynı grupta kaldığı için eşit grupların sayıları tam eşit olmayabilir.

**Yüzdelik dilim:** "En iyi %25'lik dilimdeki müşteriler" bir kümedir: adımda `topPct: 25` (`direction: "asc"` en düşük). Eşik `Fractile(Aggr(…), 0.75)` ile bulunur, eşikteki eşit değerler birlikte alınır.

**Dönem başına koşul:** "Ayda 3 gün ve üstü izin kullanan kaç kişi var?" dört ayrı soru olabilir ve sonuçları çok farklıdır. Anlam yazılmamışsa chat sorar; ortalama varsayılmaz.

| Anlam | Planda | Test uygulaması, 2026 |
|---|---|---|
| En az bir ayda | ölçü `agg: "max", per: "YilAy"`, adım koşulu `>= 3` | 29 kişi |
| Aylık ortalamada | ölçü `agg: "avg", per: "YilAy"`, adım koşulu `>= 3` | 0 kişi (izin kullanılmayan ay 0 sayılır, 11 aya bölünür). `perOnly: true` ile 7 kişi |
| İstisnasız her ayda | adım koşulu `{op: ">=", value: 3, every: "YilAy"}` | 0 kişi |
| Her ay için ayrı ayrı | ölçü `having: {measure: "m1", op: ">=", value: 3}`, kırılım YilAy | Ocak 9, Şubat 3, … |

`every`, kapsamda kaydı bulunan ay sayısını ön sorguda bulur ve koşulun o kadar ayda sağlanmasını ister; kaydı olmayan ay koşulu bozar. "Her ay 3 günden az" gibi sıfırın da sağladığı koşulda ise ihlal eden ay aranır. `having` yalnızca bir kırılımda ve `countDistinct` ile çalışır; dönem karşılaştırmasıyla birlikte kullanılamaz (`HAVING_COMPARE`).

### 13) Kümeleme (benzerliğe göre gruplama)

"Takımları olay sayısı ve çalışma süresine göre 3 gruba ayır". Eşit gruptan farkı: birden fazla ölçüye birlikte bakar, grupların kalabalığı eşit olmak zorunda değildir. Hesap Qlik'in k-means fonksiyonlarıyladır; servis küme hesaplamaz.

```json
{ "measures": [{ "id": "m1", "field": "OlayNo", "agg": "countDistinct" }, { "id": "m2", "field": "CalismaSaat", "agg": "sum" }],
  "calcs": [{ "id": "c1", "kind": "cluster", "left": "m1", "right": "m2", "over": "Takim", "n": 3 }], "show": ["m1", "m2", "c1"] }
```

| Durum | İfade |
|---|---|
| 1 ya da 2 ölçü | `KMeans2D(3, m1, m2, 'zscore')` (tek ölçüde ikinci koordinat aynı ölçüdür) |
| 3 – 5 ölçü (`with: ["m3"]`) | `KMeansND(3, 20, m1/Stdev, m2/Stdev, m3/Stdev)`. ND'nin normalleştirme parametresi olmadığı için her ölçü kendi standart sapmasına bölünür |
| Küme sayısı söylenmemiş | `n: 0`: sayıyı Qlik seçer, nota yazılır. Elle 2 – 10 |

- **Sunucu sürümü:** Kullanılan biçim Qlik Sense Enterprise on Windows'ta **Şubat 2021** ve sonrasında var (fonksiyonlar Eylül 2020, otomatik sayı Kasım 2020, normalleştirme Şubat 2021). Sunucu ifadeyi kabul etmezse `KMEANS_UNAVAILABLE` ile açıklama döner ve eşit grup önerilir.
- **Kaydı olmayan varlık** kümelere girmez; hepsi 0 olan noktalar kümeleri kaydırırdı. Yanıtta yazar.
- **Küme adları:** Qlik yalnızca numara verir. "Küme 1", ilk ölçünün ortalaması en yüksek kümedir. Küme ortalamaları ikinci bir Qlik sorgusudur ve yanıtın başındaki küme tablosunu kod yazar; LLM yalnızca kümeleri bu ortalamalarla anlatır.
- **Ortalamalar yazılmazsa:** satırlar `query.maxRows` sınırında kesildiyse ya da üye listesi `steps.maxExpressionLength` sınırını aştıysa kümeler yine gösterilir, neden nota yazılır.
- **Grafik:** kümeye göre renklenen dağılım (500 noktaya kadar), üç ölçüde kabarcık da sunulur. Qlik'e gönderimde renk ifadeyle verilir.
- K-means başlangıç noktalarına duyarlıdır: birbirine yakın kümelerde sınırdaki birkaç varlık veri yenilenince yer değiştirebilir.
- Ölçü söylenmemişse ("müşterileri kümele") chat hangi ölçülere göre olduğunu sorar. Dönem karşılaştırması, sıra, kümülatif, aralık ve "Diğerleri" ile aynı soruda yapılamaz (`CLUSTER_WITH_OTHER_CALC`); tek kırılım gerekir (`CLUSTER_DIMS`).

---

## Dinamik Tool tanımları (Admin UI)

Her araç **Tip: `http_request`** olarak tanımlanır. Base URL örneği: `http://qlik-ai-resolver:3000`. Parametre şeması düz (flat) olmalıdır. İç içe yapılar (`plan`, `fieldHints`) **string (JSON)** tipinde tanımlanır, servis bunları kendisi ayrıştırır.

> `appId` normalde akışın State'inden (ör. kullanıcının seçtiği dashboard) gelir. LLM'in bu değeri uydurmaması için mümkünse AssignValue veya State ile sabit doldurun.

### 1) `qlik_get_metadata`

- **Method/URL:** `POST {BASE}/tools/get_metadata`
- **Açıklama (LLM'e görünen):** *"Qlik uygulamasındaki kullanılabilir alanları (ölçüler, boyutlar, tarih alanları) etiket, eş anlamlı ve açıklamalarıyla listeler. Bir soruya cevap planlamadan önce mutlaka çağır. Plan'da alan adı olarak 'name' değerini birebir kullan."*

| Parametre | Tip | Zorunlu | Açıklama |
|---|---|---|---|
| `appId` | string | evet | Qlik uygulama ID'si |
| `format` | string | hayır | `compact` (önerilen, kısa metin) veya `json` |
| `roles` | string | hayır | Virgülle ayrılmış filtre: `measure,dimension,date` |
| `includeSamples` | boolean | hayır | Boyutlar için örnek değerler (varsayılan true) |

### 2) `qlik_match_values`

- **Method/URL:** `POST {BASE}/tools/match_values`
- **Açıklama:** *"Kullanıcının sorusundaki filtre değerlerini (şehir, ürün, müşteri, bölge adları vb.) uygulamadaki gerçek değerlerle eşleştirir. Yazım hatalarını ve Türkçe karakter farklarını tolere eder. Her terim için status döner: matched, fuzzy, ambiguous veya not_found. ambiguous ya da not_found varsa kullanıcıya sor."*

| Parametre | Tip | Zorunlu | Açıklama |
|---|---|---|---|
| `appId` | string | evet | |
| `terms` | string | evet | Virgülle ayrılmış terimler (`istanbul, beyaz eşya`), JSON dizi ya da terim ayırıcının `values` çıktısı: `[{"text":"tamamlanmış","variants":["tamamlandı"],"fieldHint":"Statü","negate":false}]`. Nesnelerde `variants` sırayla denenir, `fieldHint`/`fieldWord` alana fuzzy eşlenir, `negate` sonuca aynen yansır |
| `fieldHints` | string | hayır | Aranacak alanlar: `Şehir,Bölge`, ya da terim bazında JSON: `{"anadolu":["Bölge"]}` |
| `limit` | integer | hayır | Terim başına en fazla eşleşme sayısı (varsayılan 10) |

### 3) `qlik_compile_and_run`

- **Method/URL:** `POST {BASE}/tools/compile_and_run`
- **Açıklama:** *"Yapılandırılmış sorgu planını Qlik set expression'a derler, doğrular ve çalıştırır. Plan JSON string olarak verilir: measures [{field, agg}], dimensions [{field}], filters [{field, op, values}], time {type,...}, sort, topN. Alan adlarını get_metadata'dan, filtre değerlerini match_values'tan al. ok:false dönerse error.message ve hint'e göre planı düzeltip tekrar dene."*

| Parametre | Tip | Zorunlu | Açıklama |
|---|---|---|---|
| `appId` | string | evet | |
| `plan` | string | evet | Plan JSON'u (yukarıdaki şema) |
| `dryRun` | boolean | hayır | `true` ise sadece derler ve doğrular, çalıştırmaz |
| `maxRows` | integer | hayır | Dönen satır sınırı (topN yoksa) |

### (Opsiyonel) `qlik_refresh_cache`

`POST {BASE}/cache/refresh`. Parametreleri `appId` (string, opsiyonel) ve `closeSessions` (boolean, opsiyonel). LLM'e değil, yönetim akışlarına açılması önerilir.

---

## Örnek akış (workflow) kurgusu

Deterministik ve adım adım bir akış önerilir. Ajanın serbestçe araç seçmesine göre lokal modelde çok daha kararlı çalışır. Her blok bir **Subgraph** olarak paketlenebilir.

```
Start
  │  (State: appId, question, history)
  ▼
Guardrail ── konu dışı / zararlı ──► Result("Bu soruya yardımcı olamıyorum")
  ▼
Tool: qlik_get_metadata  {appId, format:"compact"}          → State.metadata
  ▼
LLM: Terim ayırıcı (structured output)                        → State.terms
  ▼
Condition: terms.values boş mu? ── evet ──► (match atla)
  ▼
Tool: qlik_match_values  {appId, terms: terms.values}        → State.matches
  ▼
Condition: matches.needsClarification ?
  ├─ evet ─► HumanInput("'anadolu' için hangisi: İç Anadolu / Doğu Anadolu?") ─► (seçimi State'e yaz) ─┐
  ▼                                                                                                   │
LLM: Planlayıcı (structured output: plan JSON)  ◄──────────────────────────────────────────────────────┘
  ▼                                                                         → State.plan
Tool: qlik_compile_and_run  {appId, plan}                                   → State.result
  ▼
Condition: result.ok == false && State.retry < 2 ?
  ├─ evet ─► AssignValue(retry+1) ─► LLM Planlayıcı (hata mesajı + hint bağlama eklenir) ─► Tool ...
  ▼
LLM: Özetleyici (rows + grandTotals + warnings + fuzzy notları → Türkçe cevap)
  ▼
Result
```

### Terim ayırıcı LLM, sistem istemi (örnek)

> Ayrıntılı ve güncel sürüm: [`terim-ayirici-prompt.md`](terim-ayirici-prompt.md) (repo kökünde, bundle dışında) (alan eşleme kuralları, sorgu tipleri, çok adımlı sorular (ara küme ayırma yöntemi), null içermeyen JSON şeması ve 32 örnek). Aşağıdaki kısa sürüm yalnızca genel fikir içindir.

```
Kullanıcının sorusunu Qlik sorgusu için parçalara ayır. Sadece JSON döndür.
- "values": filtre olarak kullanılacak somut değerler (şehir, bölge, müşteri, ürün, marka, kanal adları ...).
  Ölçü/alan adlarını (ciro, satış, adet ...) ve zaman ifadelerini (bu yıl, geçen ay ...) BURAYA KOYMA.
- "fieldTerms": ölçü veya boyut olarak geçen kelimeler (ciro, bölge bazında ...).
- "timeText": zaman ifadesi varsa olduğu gibi.
Alan listesi:
{{metadata.fieldsText}}
```

Structured output şeması:

```json
{ "type": "object", "properties": {
    "values":     { "type": "array", "items": { "type": "string" } },
    "fieldTerms": { "type": "array", "items": { "type": "string" } },
    "timeText":   { "type": "string" } },
  "required": ["values"] }
```

### Planlayıcı LLM, sistem istemi (örnek)

> Ayrıntılı ve güncel sürüm: [`planlayici-prompt.md`](planlayici-prompt.md) (repo kökünde, bundle dışında): match_values bağlantısı, clarify kararı, null içermeyen şema ve doğrulanmış 21 örnek (5'i çok adımlı). Aşağıdaki kısa sürüm yalnızca genel fikir içindir.

```
Bir Qlik sorgu planı üret. Sadece şemaya uygun JSON döndür, Qlik ifadesi YAZMA.
Kurallar:
- Alan adı olarak yalnızca aşağıdaki listedeki "name" değerlerini birebir kullan.
- Ölçüler için role=measure alanları ve agg (sum, avg, min, max, count, countDistinct, only, median, stdev, pNN) kullan; only yalnızca alanın agg'ı only ise; agg belirtilmemişse alanın agg'ı.
- Filtre değerlerini SADECE eşleştirme sonucundaki "value" değerlerinden al, kendin uydurma.
- Eşleştirme sonucunda "suggestedFilter" varsa ve kullanıcı o ailenin tamamını kastediyorsa (ör. "nolimit paketleri") onu filters içine aynen koy.
- "bu yıl" → time.type=YTD, "geçen yıl" → PY, "geçen yılın aynı dönemi" → PYTD, "bu ay" → MTD,
  "son 3 ay" → last_n (n=3, unit=month), "son 12 ay" → R12, "2024" → year, "Mart 2024" → month.
- "en çok / ilk 10" → sort desc + topN. "en az" → sort asc.
- null yazma: kullanılmayan blokları boş bırak (metin "", sayı 0, dizi []). Örn. zaman yoksa time.type = "", sıralama yoksa topN = 0.
- Önce queryType seç (birden fazla olabilir): tek sayı → kpi; "… bazında/göre", "aylık trend" → grouped (trendde tarih alanı + timeGrain);
  "en çok/ilk N" → topN; "geçen yıla göre, artış, değişim" → timeCompare (compare); "payı, oranı, yüzdesi" → ratio;
  "… olan X sayısı" gibi bir ölçü sonucuna göre varlık sayma → nested.
Alanlar:
{{metadata.fieldsText}}
Eşleşen değerler:
{{matches.results}}
Önceki hata (varsa): {{result.error}}
```

Planlayıcı structured output şeması. Yalnızca `string`, `number`, `integer`, `boolean`, `object`, `array[string]`, `array[number]`, `array[object]` kullanır; `null`, birleşik tip, `anyOf` ve `$ref` yoktur. İzin verilen değerler `description` içinde yazılıdır (aracınız `enum` destekliyorsa ekleyebilirsiniz).

**Boş değer kuralı:** Kullanılmayan bir blok "boş" haliyle gönderilir: metin `""`, sayı `0`, dizi `[]`. Servis bunları "verilmedi" sayar: `time.type: ""` → zaman yok, `topN: 0` → sınır yok, `sort.direction: ""` → varsayılan sıralama, `compare` içindeki tüm alanlar boşsa → karşılaştırma yok, `ratio.kind: ""` → oran yok, `nested.inner.field: ""` → nested yok, `check.kind: ""` → karar yok, `field: ""` olan measure/dimension/filter satırları atlanır. Sayısal alanlara metin olarak gelen filtre değerleri (`"2026"`) sayı olarak derlenir.

```json
{
  "type": "object",
  "required": ["queryType", "measures", "dimensions", "filters", "time", "sort", "topN", "compare", "ratio", "nested", "check"],
  "properties": {
    "queryType": {"type": "array", "items": {"type": "string"}, "description": "kpi|grouped|topN|timeCompare|ratio|nested"},
    "measures": {"type": "array", "items": {"type": "object", "properties": {"field": {"type": "string"}, "agg": {"type": "string", "description": "sum|avg|min|max|count|countDistinct|only|median|stdev|pNN"}, "label": {"type": "string", "description": "yoksa \"\""}}, "required": ["field", "agg", "label"]}},
    "dimensions": {"type": "array", "items": {"type": "object", "properties": {"field": {"type": "string"}, "timeGrain": {"type": "string", "description": "year|quarter|month|week|day; yoksa \"\""}}, "required": ["field", "timeGrain"]}},
    "filters": {"type": "array", "items": {"type": "object", "properties": {"field": {"type": "string"}, "op": {"type": "string", "description": "in|not_in|>|>=|<|<=|between|like"}, "values": {"type": "array", "items": {"type": "string"}, "description": "sayılar da metin olarak yazılır: [\"100\"]"}}, "required": ["field", "op", "values"]}},
    "time": {"type": "object", "properties": {"type": {"type": "string", "description": "YTD|QTD|MTD|CY|PY|PYTD|PM|last_n|R12|year|month|range; zaman yoksa \"\""}, "field": {"type": "string", "description": "yoksa \"\""}, "n": {"type": "integer", "description": "yoksa 0"}, "unit": {"type": "string", "description": "day|week|month|year; yoksa \"\""}, "year": {"type": "integer", "description": "yoksa 0"}, "month": {"type": "integer", "description": "yoksa 0"}, "from": {"type": "string", "description": "YYYY-MM-DD; yoksa \"\""}, "to": {"type": "string", "description": "YYYY-MM-DD; yoksa \"\""}}, "required": ["type", "field", "n", "unit", "year", "month", "from", "to"]},
    "sort": {"type": "object", "properties": {"by": {"type": "string", "description": "measure|dimension; yoksa \"\""}, "index": {"type": "integer"}, "direction": {"type": "string", "description": "asc|desc; yoksa \"\""}, "on": {"type": "string", "description": "value|previous|diff|pct|ratio; yoksa \"\""}}, "required": ["by", "index", "direction", "on"]},
    "topN": {"type": "integer", "description": "yoksa 0"},
    "compare": {"type": "object", "properties": {"shift": {"type": "object", "properties": {"unit": {"type": "string", "description": "year|month; yoksa \"\""}, "n": {"type": "integer", "description": "yoksa 0"}}, "required": ["unit", "n"]}, "time": {"type": "object", "properties": {"type": {"type": "string", "description": "YTD|QTD|MTD|CY|PY|PYTD|PM|last_n|R12|year|month|range; zaman yoksa \"\""}, "field": {"type": "string", "description": "yoksa \"\""}, "n": {"type": "integer", "description": "yoksa 0"}, "unit": {"type": "string", "description": "day|week|month|year; yoksa \"\""}, "year": {"type": "integer", "description": "yoksa 0"}, "month": {"type": "integer", "description": "yoksa 0"}, "from": {"type": "string", "description": "YYYY-MM-DD; yoksa \"\""}, "to": {"type": "string", "description": "YYYY-MM-DD; yoksa \"\""}}, "required": ["type", "field", "n", "unit", "year", "month", "from", "to"]}, "outputs": {"type": "array", "items": {"type": "string"}, "description": "current|previous|diff|pct; boşsa hepsi"}}, "required": ["shift", "time", "outputs"]},
    "ratio": {"type": "object", "properties": {"kind": {"type": "string", "description": "share|divide; oran yoksa \"\""}, "of": {"type": "integer"}, "numerator": {"type": "integer"}, "denominator": {"type": "integer"}, "excludeFilterFields": {"type": "array", "items": {"type": "string"}}, "keepParts": {"type": "boolean"}}, "required": ["kind", "of", "numerator", "denominator", "excludeFilterFields", "keepParts"]},
    "nested": {"type": "object", "properties": {"inner": {"type": "object", "properties": {"field": {"type": "string", "description": "nested yoksa \"\""}, "agg": {"type": "string"}, "by": {"type": "array", "items": {"type": "string"}}}, "required": ["field", "agg", "by"]}, "outerAgg": {"type": "string", "description": "sum|avg|min|max|count; yoksa \"\""}, "condition": {"type": "object", "properties": {"op": {"type": "string", "description": "> | >= | < | <= | = | !="}, "value": {"type": "number"}}, "required": ["op", "value"]}, "result": {"type": "object", "properties": {"field": {"type": "string", "description": "yoksa \"\""}, "agg": {"type": "string", "description": "yoksa \"\""}}, "required": ["field", "agg"]}}, "required": ["inner", "outerAgg", "condition", "result"]},
    "check": {"type": "object", "properties": {"kind": {"type": "string", "description": "threshold|compare; yoksa \"\""}, "measureIndex": {"type": "integer"}, "op": {"type": "string", "description": ">|>=|<|<=|=|!=; yoksa \"\""}, "value": {"type": "number", "description": "yoksa 0"}, "subject": {"type": "string", "description": "compare öznesi (gerçek değer); yoksa \"\""}}, "required": ["kind", "measureIndex", "op", "value", "subject"]}
  }
}
```

Planı Tool'a verirken `JSON.stringify(plan)` ile string'e çevirin (`plan` parametresi string tipindedir). Servis nesne olarak gelen planı da kabul eder.

### Özetleyici LLM, ipuçları

> Ayrıntılı ve güncel sürüm: [`ozetleyici-prompt.md`](ozetleyici-prompt.md) (repo kökünde, bundle dışında): sonucu kısa bir cevap ve Türkçe biçimli Markdown tablo olarak gösteren prompt ve 7 örnek (evet/hayır ve liste dahil).

- `rows`, `grandTotals` ve `truncated` değerlerini kullanarak cevap ver. Sayıları yuvarla ve binlik ayraç kullan.
- `fuzzy` eşleşme olduysa belirt: *"'arcelk' için Arçelik kullanıldı."*
- `warnings` doluysa kısaca değin.
- İstenirse `measures[].expression` cevabın sonunda "Kullanılan ifade" olarak gösterilebilir (şeffaflık).

---

## Eşleştirme mantığı ve eşikler

1. **Normalizasyon:** Türkçe küçük harf dönüşümü yapılır (`İ→i`, `I→ı`), ardından ASCII katlama (`ı→i ş→s ğ→g ü→u ö→o ç→c`) uygulanır. Kesme işaretinden sonraki ekler atılır, noktalama temizlenir. Her değerin bir de **boşluksuz** hali tutulur: `no limit` = `nolimit`, `BE1001` = `BE-1001`.
2. **Sıra:** alias, sonra birebir veya boşluksuz eşitlik, sonra kök eşitliği (`Marmarada` → `Marmara`), en son fuzzy. Birebir eşleşme bulunursa fuzzy'ye geçilmez.
3. **Kelime bazlı fuzzy skor (0-100):**
   - Terimdeki her kelime, değerdeki en benzer kelimeyle (veya yan yana iki kelimenin birleşimiyle) eşleştirilir. Böylece uzun isimlerin içindeki kelimeler de bulunur: `nolmiit` → `Nolimit 20GB Faturalı Tarife`.
   - Kelime benzerliği **ağırlıklı Damerau-Levenshtein** ile hesaplanır. Yer değiştirmenin maliyeti 0.6, eksik veya fazla harfin 0.75, harf değişiminin 1.0'dır. Tipik klavye hataları (`nolmiit`, `nolimt`, `noolimit`) kabul bandına girer. Gerçekten farklı kelimeler (`antakya` ≠ `Antalya`) ise otomatik kabul edilmez.
   - Jaro-Winkler yalnızca baştaki harfleri doğru, sonu bozuk yazımları (`nolimoty`) "fuzzy" bandına taşıyabilir. Hiçbir zaman tek başına otomatik kabul sağlamaz.
   - Kelimeler **IDF** ile ağırlıklanır: alanda çok geçen "Ltd, Şti, Paket, Tarife" gibi kelimeler az, nadir kelimeler çok sayılır.
4. **Kısa kodlar** (≤3 karakter ya da `BE-1001` gibi rakamlı kodlar) sadece birebir veya boşluksuz eşleşir.
5. **Aday üretimi:** Her alan için bellekte bir ters trigram indeksi tutulur. 200 bin değerli bir alanda bir sorgu 0,5 saniyenin altında yanıtlanır. İndeksin ilk kurulumu yaklaşık 3,5 saniye sürer (ölçülen: 200 bin değer, ~220 MB), sonrasında cache'ten kullanılır. `localMaxCardinality` (varsayılan 100 bin) değerini aşan alanlarda Qlik araması kullanılır. Bu durumda yazım hatalarına karşı terimin kendisi, boşluksuz hali, 3 harflik önek ve 3 harflik sonek varyantlarıyla aranır ve sonuçlar yerelde yeniden sıralanır.
6. **Kapsam:** Varsayılan olarak yalnızca `dimension` alanlarında arama yapılır. `fieldHints` ile kapsam daraltılabilir; ipucu verilen alanlarda sonuç yoksa diğer alanlara düşülür.
7. **Ortak kelime önerisi:** Birbirine yakın adaylar aynı kelimeyi paylaşıyorsa (`Nolimit 20GB…` ve `Nolimit Gençlik…` gibi) sonuçta `suggestedFilter: {field, op:"like", values:["*Nolimit*"]}` döner. Kullanıcı ailenin tamamını kastediyorsa planlayıcı bu filtreyi doğrudan kullanabilir.
8. **Değer birden çok alanda (fieldHint kontrolü):** LLM'in tahmin ettiği `fieldHint` alanında bulunan değer diğer boyut alanlarında da aranır (`matching.crossFieldCheck`, varsayılan açık). Bellekteki alanlar için ters dizin (değer → alanlar), `localMaxCardinality` üstündeki alanlar için tüm yüksek kardinaliteli boyutları kapsayan **tek** Engine araması kullanılır. İkisi paralel çalışır, süre `alsoInMs` alanında görünür. Değer başka alanda da varsa ölçünün tablosuna anahtarlar üzerinden en yakın alan seçilir. Başka bir fact tablosunun alanları sona kalır. En yakın birden çok alan varsa sonuç `ambiguous` olur, ölçü bilgisi yoksa ipucu korunur. Seçilen alan ipucundan farklıysa `hintReplaced` döner ve "Şöyle anladım" altına ↳ satırı eklenir. Kullanıcının kendi alan kelimesi ("ekibinin", "olay önceliği") tek bir alanı gösteriyorsa (`hintSource: "user"`) bu kontrol yapılmaz ve hızlı yol aynen çalışır. `match_values` çağıranlar `measureFields` gönderebilir. Belirsizlikte seçenekler `Değer (Alan etiketi)` biçimindedir. Kullanıcı birini seçince bu biçim (terim metninde ya da `/ask` mesajında) ya da `pins: [{value, field}]` parametresi değeri yalnız o alanda arar ve kontrolü atlar. `/ask` seçimi konuşma boyunca (takip sorularında) taşır.
   - **Kullanıcının alan kelimesi LLM'in tahmininden önce gelir** (`matching.fieldWordPriority`, varsayılan açık): "tahsilat hacimleri kpi" dendiğinde "kpi" yalnızca `KPI_ADI`'nın adı/etiketi/eş anlamlısıysa ve değer orada birebir varsa, LLM `KPI_GRUBU` ya da başka bir alan tahmin etse de `KPI_ADI` alınır. Kelime önce soru metninde değerin hemen yanında (sağ, sonra sol) aranır, orada yoksa LLM'in `fieldWord`'üne bakılır. En uzun ad kazanır: "kpi grubu" → `KPI_GRUBU`. Yanıtta `decidedByWord` (kelime), alan değiştiyse `hintReplaced` döner. `priority` bu seçimi etkilemez.
   - Bu kural şu durumlarda çalışmaz, yukarıdaki alan kontrolü sürer: kelime birden çok alanın eş anlamlısı, değer o alanda birebir yok, kelime çoğul ("kpi'ları": grubun üyeleri de olabilir), kırılım ("kpi bazında"), yazım hatası ("kpi gurubu"), niceleyicili terim ("tüm …"). `pins` ve `fieldHints` her zaman önceliklidir.
   - `match_values` çağıranlar `question` (soru metni) gönderebilir; göndermezlerse yalnızca `fieldWord` kullanılır.

| Ayar | Varsayılan | Etki |
|---|---|---|
| `accept` | 88 | Bu skorun üstü ve 2. adayla fark ≥ `ambiguityGap` ise `matched` |
| `review` | 75 | 75-88 arası `fuzzy` (eşleşme döner, cevapta belirtilmesi için not düşülür) |
| `ambiguityGap` | 4 | İlk iki aday arası fark bundan küçükse `ambiguous` |
| `suggestionMin` | 65 | Öneri listesine girmek için alt sınır |
| `shortCodeMaxLen` | 3 | Bu uzunluğa kadar terimler sadece birebir eşleşir |
| `localMaxCardinality` | 100000 | Bu sayıya kadar değeri olan alanlar bellekte indekslenir (değer başına ~1,1 KB) |
| `cache.maxCachedValues` | 1000000 | Tüm alanlarda bellekte tutulacak toplam değer (~1,1 GB). Sunucu belleğine göre ayarlayın |

**Altın test seti:** `test/golden-match.spec.ts` dosyası gerçek yazım hatalarını ve beklenen eşleşmeleri içerir (örn. `nolimt`, `nolmiit`, `nolimti`, `no limit`, `noolimit`, `nolimoty` → `Nolimit`). Kötü çalışan her yeni örneği buraya eklemeniz önerilir; algoritma ve eşik değişiklikleri bu setle ölçülür.

Aynı değer birden fazla alanda birebir bulunursa (ör. "Ege" hem Bölge'de hem Okul adında geçiyorsa) sonuç `ambiguous` olur ve `note` alanında hangi alanlarda bulunduğu yazar.

---

## Disk indeksi (match_values ve metadata)

Çok büyük uygulamalarda (1500-2000 alan, 5-10 GB) `match_values` tüm değerleri Engine'den okuyup bellekte indekslediği için 30-40 saniye sürüyordu, metadata da örnek değerlerle 10 saniye civarındaydı. Disk indeksi bu işi bir kez yapıp servis klasörüne yazar, sorgular dosyadan yalnız gereken parçaları okur.

**Ne indekslenir:** `localMaxCardinality` altındaki boyut alanlarının tüm değerleri, değer başına anahtarlar (birebir, boşluksuz, kök, çok kelimelilerde ilk kelime), trigram ters dizini ve metadata (örnek değerlerle). Yüksek kardinaliteli alanlar eskisi gibi Engine aramasıyla bulunur.

**Klasör yapısı:** `index.dir` (varsayılan `./data/index`) altında uygulama başına sabit adlı bir klasör: `<appId>/meta.json`, `metadata.json` ve veri dosyaları. Dosya adları reload zamanına göre değişmez.

**Tazelik:** `meta.json` içindeki `reloadTime` uygulamanın `lastReloadTime` değeriyle aynı değilse indeks kullanılmaz, istek eski yoldan (Engine + bellek) yanıtlanır. `autoBuild` açıksa ilk ihtiyaçta indeks arka planda yeniden oluşturulur, istek beklemez. Kendi reload sonrası işinizden `POST /index/rebuild` da çağırabilirsiniz.

**Güncelleme sırasında istekler:** Yeni indeks `<appId>.yeni` klasörüne yazılır (aynı anda tek oluşturma; `<appId>.kilit` kilidi). Bitince takas yapılır: takas anında gelen istekler birkaç milisaniye bekler, süren okumalar bitirilir (en çok 15 sn), sonra klasör değiştirilir. Hiçbir istek yarım yazılmış dosya görmez. Takas tek Node süreci içindir.

**Depo seçimi (`index.engine`):**

| engine | Gereken | Açıklama |
|---|---|---|
| `file` (varsayılan) | Node 20+ | Düz JS. Küçük dizinler (blok indeksi, trigram sözlüğü, değer konumları) belleğe alınır, değerler ve postingler konumlu okuma ile dosyadan okunur. |
| `sqlite` | Node 22.13+ (`node:sqlite`) | Aynı yapı tek SQLite dosyasında. Harici kurulum yok. İleride birden çok süreç desteği (WAL ile yerinde güncelleme) için uygun zemin. |

İki depo aynı arayüzü uygular (`src/core/index/types.ts`: `IndexStore`, `IndexWriter`, `IndexReader`); eşleştirme mantığı ortaktır (`src/core/index/value-index.ts`). Geçiş için `config/default.json` içinde `"source": "sqlite"` yapıp `POST /index/rebuild` çağırmak yeterli (ya da ortam değişkeni `INDEX_SOURCE=sqlite`). Tek bir uygulama için `index.apps.<appId>.source` kullanılır; `"qlik"` o uygulamada indeksi kapatır (değerler Engine'den).

**Ölçüm** (sahte uygulama: 2000 alan, 2,45 milyon değer; `node -r ts-node/register/transpile-only tools/index-bench/bench.ts 2000 1000`):

| | Oluşturma | Boyut | Terim başına (ortanca / p90) | 5 terimlik soru |
|---|---|---|---|---|
| İndekssiz | | | ilk terim 38 s (tüm değerler yükleniyor) | 196 s (değerler bellekteyken bile) |
| file | 40 s | 128 MB | 91 / 143 ms | 0,46 s |
| sqlite | 47 s | 151 MB | 108 / 149 ms | 0,61 s |

**Doğruluk:** İndeksli eşleştirme bellekteki eşleştiriciyle aynı puanlamayı kullanır (`test/value-index.spec.ts` iki depo için sonuçları karşılaştırır). Tek fark: terimle hiç trigram paylaşmayan ya da aday sınırını (`maxCandidates`) aşan düşük örtüşmeli değerler skorlanmaz. Bu yalnız düşük puanlı öneri kuyruğunu etkiler; eşleşme, durum ve önerilen filtre aynı kalır.

| Ayar (`index.*`) | Varsayılan | Açıklama |
|---|---|---|
| `source` | custom | **İndeks kaynağı:** `qlik` (indeks yok; değerler ve metadata Qlik Engine'den, bellekte), `custom` (düz JS dosya indeksi), `sqlite` (node:sqlite, Node 22.13+). Ortam: `INDEX_SOURCE`. `enabled`/`engine` yerine bu tek ayar kullanılabilir |
| `enabled` | true | (eski biçim) false = `qlik` (ortam: `INDEX_ENABLED`) |
| `engine` | file | (eski biçim) `file` = `custom`, `sqlite` (ortam: `INDEX_ENGINE`) |
| `dir` | ./data/index | İndeks klasörü (ortam: `INDEX_DIR`) |
| `autoBuild` | true | Eski ya da eksik indeksi ilk ihtiyaçta arka planda oluştur |
| `metadata` | true | Metadata'yı da indekse yaz ve oradan oku |
| `buildConcurrency` | 4 | Oluştururken aynı anda okunan alan sayısı |
| `maxCandidates` | 1500 | Terim başına skorlanan en çok aday (artırmak öneri kuyruğunu uzatır, yavaşlatır) |
| `maxPostings` | 400000 | Terim başına okunan en çok posting |
| `maxOpenApps` | 20 | Aynı anda açık tutulan indeks sayısı (LRU) |
| `lockStaleMs` | 3600000 | Bu süreden eski kilit bırakılmış sayılır |
| `apps` | {} | Uygulama bazında ayar: `"apps": { "<appA>": { "source": "qlik" }, "<appB>": { "source": "sqlite", "dir": "...", "maxCandidates": 3000 } }`. Değiştirilebilen: `source`, `enabled`, `engine`, `dir`, `autoBuild`, `metadata`, `buildConcurrency`, `runPostings`, `maxPhraseWords`, `maxCandidates`, `maxPostings`. Genel ayar kapalıyken tek uygulamada açılabilir (ya da tersi). Motor veya klasör değişirse o uygulamanın indeksi yeniden oluşturulur. `GET /index/status` geçerli ayarı ve `appOverrides` listesini döner. |

---

## Kullanıcı kimliği ve section access

Servis Engine oturumlarını **son kullanıcının kimliğiyle** açabilir. Bu durumda QMC güvenlik kuralları (hangi uygulamalar) ve section access (REDUCE) o kullanıcıya göre uygulanır. Varsayılan `identity.mode = static` eski davranıştır: herkes servis kullanıcısıyla çalışır.

### Kimlik modları (`identity`)

| mode | Kimlik nereden gelir | Ne zaman |
|---|---|---|
| `static` | `qlik.auth.userDirectory/userId` (servis kullanıcısı) | Dev, section access yok |
| `qps` | Tarayıcının Qlik virtual proxy oturum çerezi (`qps.cookieName`), QPS API'sinde (`qps.url`, 4243) doğrulanır | Üretim (önerilen) |
| `header` | Güvenilen başlık `X-Ai-User: DOMAIN\kullanici` + `X-Ai-Secret: <sharedSecret>` | Ajan, iş akışı aracı, test |

`qps` modunda `sharedSecret` doluysa gizli başlıklı istekler de kabul edilir. İş akışı aracı (Dinamik Tool) ve ajanın katalog toplaması bu yolla gelir. Başlık servis kullanıcısını gösteriyorsa istek servis bağlamında çalışır. Kimliği çözülemeyen istek **HTTP 401** `AUTH_REQUIRED` ile döner ve gövdesinde `details.loginUrl` bulunur. Chat ekranı bu durumda tarayıcıyı Qlik girişine yönlendirir.

### Qlik virtual proxy kurulumu (qps modu)

1. QMC > Virtual proxies > yeni proxy oluşturun: **Prefix** `ai`, **Session cookie header name** `X-Qlik-Session-ai`. Kimlik doğrulama hub'la aynı kalır (Windows SSO ya da AD kullanıcı/şifre formu). Proxy'yi ilgili Proxy servisine bağlayın ve **Load balancing** düğümlerini ekleyin.
2. **Session cookie domain** alanına sohbet ekranıyla Qlik'in ortak üst alan adını yazın, ör. `sirket.local`. Sohbet ekranı `https://ai-asistan.sirket.local` gibi bu alan adının altında ve **https** ile açılmalıdır. Çerez Secure olduğu için servisi `server.https` (ya da önündeki ters vekil) ile https'ten sunun.
3. `qlik-giris/` klasöründeki `giris.html` ve `ai-giris.qext` dosyalarını zip'leyip QMC > Extensions'tan yükleyin. `giris.html` içindeki `IZINLI` listesine sohbet ekranının adresini yazın (açık yönlendirme olmasın).
4. Resolver'da `config/local.json`:

```json
{
  "identity": {
    "mode": "qps",
    "sharedSecret": "<uzun-rastgele>",
    "qps": {
      "url": "https://qlik-server.sirket.local:4243",
      "prefix": "ai",
      "cookieName": "X-Qlik-Session-ai",
      "loginUrl": "https://qlik-server.sirket.local/ai/extensions/ai-giris/giris.html?geri={geri}"
    }
  },
  "server": { "https": { "certFile": "./certs/ai-asistan.pem", "keyFile": "./certs/ai-asistan_key.pem" } }
}
```

QPS API çağrısı `qlik.auth` sertifikalarını (`client.pem`, `client_key.pem`, `root.pem`) kullanır. Doğrulanan oturum `qps.cacheTtlMs` (60 sn) boyunca önbellekte kalır.

5. Ajan (`qlik-ai-agent`) kullanılıyorsa ajanın config'inde `resolver.forwardHeaders: ["cookie"]`, `server.corsOrigins: ["https://ai-asistan.sirket.local"]` ve `resolver.serviceHeaders: {"X-Ai-User": "INTERNAL\\sa_engine", "X-Ai-Secret": "<sharedSecret>"}` ayarlarını yapın.

### Engine oturumları

- Oturum **kullanıcı + uygulama** başına açılır ve havuzda tekrar kullanılır. Kullanıcının hub'daki varsayılan oturumundan **ayrıdır**: adrese `/identity/<qlik.sessionPrefix>` (varsayılan `ai-resolver`) eklenir. Hub'da yapılan seçimler sohbeti etkilemez, Engine oturum listesinde bu önekle görünür.
- `qlik.engineSessionTtlSec` (varsayılan 300 sn) adrese `/ttl/300` olarak eklenir. Bağlantı koparsa Engine oturumu bu süre canlı tutar ve yeniden bağlanınca aynı oturum kullanılır (uygulama zaten açıksa `GetActiveDoc`).
- Servis tarafında boşta kalan son kullanıcı oturumu `qlik.userSessionIdleMs` (5 dk) sonra kapanır. Kullanıcı başına en fazla `qlik.maxSessionsPerUser` (3) oturum açılabilir, toplam sınır `qlik.maxOpenApps`'tir. 300-500 eşzamanlı kullanıcı için `maxOpenApps` değerini kullanıcı sayısı × ortalama uygulama kadar ayarlayın. Servis kullanıcısının ısıttığı oturumlar `sessionIdleMs` ile açık kalır; havuz dolunca önce kullanıcı oturumları kapanır.
- `/cache/stats` çıktısı `userSessions`, `users` ve `abortedRequests` sayılarını da gösterir.

### Section access (`security`)

- Disk indeksi ve paylaşımlı metadata (alanlar, COMMENT'ler, örnek değerler) **servis kullanıcısıyla** (tüm değerler) kurulur. Böylece yüzlerce kullanıcı için tekrar kurulmaz.
- Kullanıcıya dönmeden önce indeksten gelen adaylar ve örnek değerler **kullanıcının kendi oturumunda doğrulanır**. Tek hiperküp kurulur ve her alan bir ölçü olur: `Concat({1<[Alan]={'a','b'}>} DISTINCT [Alan], Chr(31))`. Kullanıcının görmediği değer eşleşmelerde, alternatiflerde, önerilerde, `alsoIn`'de, örneklerde ve netleştirme seçeneklerinde hiç çıkmaz. Sonuçlar kullanıcı|uygulama|reload|alan|değer anahtarıyla önbelleğe alınır.
- Kullanıcı oturumundan gelen değerler (bellekteki listeler, Engine araması, sorgu sonuçları) zaten indirgenmiş olduğu için ayrıca doğrulanmaz. Section access varken **disk indeksini açık tutun**, yoksa her kullanıcı alan değerlerini kendi oturumundan yükler.
- `security.verifyValues`: `auto` değerinde (varsayılan) kimlik modu static değilse açıktır. `security.apps.<appId>.verifyValues: "off"` section access olmayan uygulamada doğrulamayı atlar.
- Doğrulama hata verirse istek `ACCESS_CHECK_FAILED` ile döner ve değer gösterilmez.
- **OMIT** şu an desteklenmez: paylaşımlı alan listesinde gizli alan adları görünebilir.

### Kullanıcı başına ayrılanlar

- Konuşma geçmişi `kullanıcı|conversationId` anahtarıyla tutulur. Başka kullanıcının conversationId'si gönderilirse boş geçmiş görülür.
- `GET /apps` kullanıcının kimliğiyle `GetDocList` çağırır (QMC kuralları) ve sonucu `apps.cacheTtlMs` (5 dk) boyunca önbellekte tutar. Yetkisiz uygulamaya gelen istek `APP_NOT_FOUND` ile döner.
- Ret kayıtlarına (`rejections.jsonl`) `user` alanı eklenir.
- `GET /auth/me` oturumdaki kullanıcıyı döner. Chat ekranı kullanıcı adını başlıkta gösterir.

### Durdur

Chat'te Durdur'a basılınca (ya da bağlantı kapanınca) istek sinyali Engine katmanına iletilir. O isteğin gönderdiği ve henüz yanıtlanmamış Engine çağrıları `Global.AbortRequest(requestId)` ile kesilir. Aynı oturumdaki diğer istekler etkilenmez.

## Mimari

```
src/
├── core/                 # Framework'ten bağımsız saf mantık (MCP sarmalayıcı da bunu kullanacak)
│   ├── text/             # normalize.ts (Türkçe), fuzzy.ts (ratio, token-set, JW, trigram)
│   ├── metadata/         # comment-parser.ts, field-classifier.ts, types.ts
│   ├── matching/         # value-matcher.ts (karar mantığı, alias, alan adı eşleştirme)
│   ├── compiler/         # plan-parser.ts (hoşgörülü giriş), plan-compiler.ts (set expression)
│   ├── cache/            # lru-cache.ts
│   └── util/             # coerce.ts (string→dizi/JSON), errors.ts (ToolError)
├── qlik/
│   ├── qlik-gateway.ts   # Engine arayüzü
│   ├── enigma-gateway.ts # enigma.js + WebSocket oturum havuzu (LRU, idle timeout)
│   ├── mock-gateway.ts   # Qlik'siz geliştirme/test
│   └── identity.ts       # Kimlik çözümleyici (şimdilik sabit servis kullanıcısı)
├── llm/                  # llm-client.ts (HTTP, openai/template biçimi), json-extract.ts
├── services/             # MetadataService, MatchService, QueryService, AssistantService (/ask akışı), ConversationStore
├── api/                  # ToolsController (araç uçları), AssistantController (/ask, /ask/stream, /apps), UiController (/ui), AdminController
├── common/               # ToolErrorFilter (ok:false yanıtları)
└── config/               # app-config.ts (default.json + local.json + env)
```

**Engine çağrıları:**

| İş | Engine çağrısı |
|---|---|
| Uygulama bilgisi ve reload zamanı | `Doc.GetAppLayout` (`qLastReloadTime`) |
| Alan listesi, yorum, etiket, kardinalite | `Doc.GetTablesAndKeys` (`FieldInTableData.qComment/qTags/qnTotalDistinctValues`) |
| Tekil değerler ve örnekler | session ListObject + `GetListObjectData` (10.000 hücrelik sayfalar) |
| Yüksek kardinalite araması | `Doc.SearchResults` (`qContext: Cleared`) |
| Doğrulama | `Doc.CheckExpression`, `Doc.GetFieldsFromExpression` (yoksa regex yedeği) |
| Sonuç | session HyperCube + `GetHyperCubeData` (iş bitince `DestroySessionObject`) |

**Section access için hazırlık:** `IdentityResolver` arayüzü gelen isteğin header'larından bir `QlikContext` üretir. Şimdilik tüm istekler sabit servis kullanıcısıyla çalışır. İleride kullanıcının JWT'sini veya ticket'ını çözen bir resolver yazıldığında `identityKey` kullanıcıya özel olur. Böylece oturum havuzu da cache anahtarları da kullanıcı bazında ayrışır ve geri kalan kod değişmez.

**MCP sarmalayıcı (sonraki adım):** `core/` ve `services/` katmanları controller'dan bağımsızdır. MCP sunucusu aynı `MetadataService`, `MatchService` ve `QueryService` sınıflarını `get_metadata`, `match_values` ve `compile_and_run` araçları olarak açan ince bir katman olacak.

---

## Test uygulaması (Qlik script)

`test-app/qlik-test-app.qvs`, servisin bütün özelliklerini tek bir Qlik Sense uygulamasında denemek için hazırlanmış bir load script'idir. Dış veri kaynağı gerektirmez: boyutlar INLINE, fact'ler AUTOGENERATE ile ve deterministik olarak üretilir, yani her reload aynı veriyi verir.

- **Boyutlar:** Takim (Bolge), Calisan (Sicil, Unvan, İşe Giriş Tarihi), Statu (StatuGrubu), Oncelik ("Olay Önceliği"), Tarife (TarifeTipi), Takvim (Yil, Ceyrek, Ay, YilAy, Gun).
- **Fact'ler:** Olaylar (OlayNo, Çözüm Süresi), Talepler (TalepNo, Talep Kanalı, TalepTipi, TalepOnceligi), Izinler (IzinNo, IzinTuru, IzinGun), Calisma (CalismaSaat). Ortak boyutlara tek bir Link tablosuyla bağlanır; sentetik anahtar ve döngü yoktur. TalepOnceligi, olay önceliğiyle aynı değerleri taşır (alan ipucu testi).
- **KpiKarne:** KPI gerçekleşenleri ve hedefleri tek tabloda; modele takım üzerinden bağlanır. KPI'ların bir kısmı takım, bir kısmı bölge bazındadır (bölge satırları `Takim` tablosunda takımı boş kayıtlara bağlanır). Birim ve ölçek ayrı kolonlardadır (`unit=[KpiBirim]; scale=[KpiOlcek]`); `KpiGerceklesen` ham, `KpiHedef` bölünmüş (`scaled=evet`) saklanır. Biçim ve yön de kolondadır (`fmt=[KpiFormat]; yon=[KpiYon]`); `KpiVersiyon` için `varsayilan=Kesin`. `KpiHedef` yorumundaki `pivot=KpiAdi,Senaryo`, KPI ve senaryo seçilmeden hedefin toplanmasını engeller. Takvime bağlı değildir.
- **Yorumlar:** merkezi sözlük taklidi (`MAPPING INLINE` + `COMMENT FIELDS USING`), tek alan için `COMMENT FIELD ... WITH`, bilerek yorumsuz ve serbest metin yorumlu alanlar, `HidePrefix='%'` ile gizli anahtarlar. Tarih gösterim biçimi `fmt=` ile: `İşe Giriş Tarihi` (`DD MMMM YYYY`) ve `Tarih` (`DD.MM.YYYY`).
- **Eşleştirme vakaları:** Türkçe karakterler, `Nolimit` yazım hataları, `BE-1001` kodları, birden fazla alanda aynı değer (`Çağrı Merkezi`, `Açık`), ortak kelime önerisi (`*Anadolu*`, `*Nolimit*`).

`test-app/test-sorulari.md` test sorularını konuya göre gruplar: reload kontrol değerleri, `get_metadata` ve `match_values` beklentileri, her soru için **beklenen cevap** ya da kontrol, kapalı duran plan ve "Şöyle anladım" ayrıntıları, ret örnekleri, `pipeline: auto` yönlendirme tablosu ve `fmt` örnekleri (5.5 ve 5.7). Soru numaraları "bölüm.sıra" biçimindedir; gerçek uygulamada henüz doğrulanmamış sorular ⏳ ile işaretlidir.

---

## Bilinen sınırlar ve sonraki adımlar

- **Kimlik:** varsayılan `identity.mode = static`. Bu modda section access tanımlı uygulamalarda servis kullanıcısının gördüğü veri döner. Üretimde `qps` kullanın (bkz. [Kullanıcı kimliği ve section access](#kullanıcı-kimliği-ve-section-access)). QPS oturum sorgusu, `AbortRequest` ve `Concat` doğrulama ifadesi gerçek Engine'de henüz denenmedi (sahte Engine ve mock ile test edildi).
- **Tarih karşılaştırmaları** `$(=Date(...))` genişletmesi kullanır ve uygulamanın `DateFormat` değişkenine dayanır. Standart tarih alanlarında sorun çıkmaz. Tarih alanı metin olarak yüklendiyse (dual değilse) `range` filtreleri çalışmaz. Bu durumda alanı `Date#()` ile dual yükleyin.
- **Tek tırnaklı değerlerde** `*` veya `?` varsa Qlik bunları joker karakter olarak yorumlayabilir. Bu tür değerler nadirdir.
- **Engine araması fuzzy değildir.** `localMaxCardinality` değerini aşan alanlarda önek/sonek varyantlarıyla aranır; çok ağır yazım hataları kaçabilir. Gerekirse `localMaxCardinality` artırılabilir (değer başına yaklaşık 1,1 KB bellek).
- **Kayıt sırası soruları** ("bir önceki kayda göre", "ilk talebinden sonraki") henüz desteklenmez (`NOT_SUPPORTED_YET / ROW_SEQUENCE`). Dönem sırası (kümülatif, hareketli ortalama, art arda) desteklenir.
- **Bilgi soruları** gerçek LLM ve gerçek Engine ile henüz denenmedi; `test-app/test-sorulari.md` 19. bölümdeki sorularla kontrol edin.
- **Ölçüyü boyut yapan sorular** gerçek LLM ve gerçek Engine ile henüz denenmedi; `test-app/test-sorulari.md` 15. ve 16. bölümlerdeki sorularla ve 4.12 ile kontrol edin.
- **Birim, ölçek, biçim, yön ve varsayılan** (`unit`, `scale`, `scaled`, `fmt`, `yon`, `varsayilan`) gerçek LLM ve gerçek Engine ile henüz denenmedi; `test-app/test-sorulari.md` 23. bölümdeki sorularla kontrol edin. Mock uygulama: `demo-kpi`.
- **Açıklama ve dipnot** (`desc=[Alan]`, `dipnot`, LLM yorumu) gerçek LLM ve gerçek Engine ile henüz denenmedi; `test-app/test-sorulari.md` 24. bölümdeki sorularla kontrol edin. Mock uygulama: `demo-kpi`.
- **v2** gerçek LLM ve gerçek Engine ile henüz denenmedi; inline gelişmiş arama içinde iki isimli ölçü kıyası ve `TOTAL <grup> Aggr(…)` ifadesi Qlik belgelerine göre yazıldı.
- Sonraki adımlar: MCP sarmalayıcı, OMIT desteği, Prometheus metrikleri.
