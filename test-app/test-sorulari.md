# Test uygulaması: sorular ve beklenen cevaplar

`qlik-test-app.qvs` script'i ile yüklenen uygulama için. Veri deterministik üretildiği için aşağıdaki sayılar her reload'da aynıdır. Beklenen değerler script'teki formüllerin Python ile birebir yeniden hesaplanmasıyla bulundu.

## 0) Kurulum ve kontrol

1. Qlik Sense'te boş bir uygulama açın, Data load editor'a `qlik-test-app.qvs` içeriğini yapıştırıp reload edin.
2. Reload penceresindeki `KONTROL` satırları şu değerleri göstermelidir:

| Tablo / değer | Beklenen |
|---|---|
| Olaylar | 1899 satır |
| Talepler | 1420 satır |
| Izinler | 600 satır |
| Calisma | 1050 satır |
| Link | 4743 satır |
| Toplam IzinGun | 1231 |
| Toplam CalismaSaat | 168005 |

3. Data model viewer'da sentetik anahtar (`$Syn`) ve döngü olmamalıdır.
4. Servise uygulamanın appId'sini verin. Veri aralığı **01.01.2024 – 30.11.2026**, `Max(Tarih)` = **30.11.2026**.

Veri modeli:

```
Hedefler ─ Takim ── Calisan ──┐ CalisanNo
Oncelik ─┐         │
Tarife ──┼─ Olaylar ─┐
           Talepler ─┼─ %LinkKey ─ Link ── Tarih ── Takvim
           Izinler ──┤               └── %StatuKod ── Statu
           Calisma ──┘
```

## 1) get_metadata testleri

| Alan | Beklenen | Neyi test eder |
|---|---|---|
| `OlayNo`, `TalepNo`, `IzinNo` | role=measure, agg=countDistinct | COMMENT FIELDS USING (sözlük) |
| `IzinGun`, `CalismaSaat` | role=measure, agg=sum | sözlük |
| `Tarih` | role=date, priority=1 | tek tek `COMMENT FIELD ... WITH` |
| `İşe Giriş Tarihi` | role=date, priority=2 | birden fazla tarih alanında öncelik: `time` alanı verilmezse `Tarih` seçilmeli |
| `CalisanNo` | role=key, agg=countDistinct | iki tabloda geçen alan, yorumla key |
| `Unvan` | role=dimension, source=heuristic | yorumsuz metin alan |
| `Çözüm Süresi (saat)` | role=measure, agg=sum, source=heuristic | yorumsuz, tamsayı olmayan sayı; alan adında boşluk ve parantez |
| `TarifeTipi` | desc = yorumun tamamı, rol sezgisel (dimension) | yapısal olmayan yorum |
| `%LinkKey`, `%StatuKod`, `%TakimNo`, `%OncelikKod`, `%TarifeKod` | **listede yok** | `HidePrefix='%'` → `$hidden` |

İsteğe bağlı: `config/dictionary.json` dosyasına `"Unvan": "label=Unvan; syn=pozisyon,görev; role=dimension"` ekleyip `/cache/refresh` çağırın. Sonra `Unvan` için `source=dictionary` gelmelidir.

## 2) match_values testleri

Aşağıdaki sonuçlar servisin kendi eşleştiricisi (`value-matcher`) bu uygulamanın değerleriyle çalıştırılarak alındı (varsayılan eşikler, alias yok). Skorlar gerçek Engine'de de aynı olmalıdır.

| Terim | Sonuç | Neyi test eder |
|---|---|---|
| `nolimit`, `NOLIMIT`, `no limit` | matched → Takim = Nolimit (99) | büyük/küçük harf, boşluksuz eşitlik |
| `nolmiit`, `noolimit` | matched → Takim = Nolimit (fuzzy 91); öneri: iki Nolimit tarifesi (83-84) | Damerau (yer değiştirme, fazla harf) |
| `nolimt` | matched → Takim = Nolimit (fuzzy 89) | eksik harf |
| `tamamlandi` | matched → Statu = Tamamlandı (99) | ı→i katlama |
| `tamamlanmış` / `tamamlanan` | **fuzzy** → Statu = Tamamlandı (86 / 84) | ek farkı; cevapta "yaklaşık eşleşme" notu düşülmeli |
| `is zekasi` | matched → Takim = İş Zekâsı (99) | â ve İ normalizasyonu |
| `ayse yilmaz` | matched → Calisan = Ayşe Yılmaz (99) | Türkçe karaktersiz yazım |
| `be1001`, `BE 1001` | matched → Sicil = BE-1001 (99) | kod, boşluksuz/tiresiz |
| `yillik izin` | matched → IzinTuru = Yıllık İzin (99) | |
| `mart` | matched → Ay = Mart (99) | |
| `kurumsal` | matched → TarifeTipi = Kurumsal (99) | birebir değer, "Kurumsal Satış" takımına gitmez |
| `nolimit gençlik` | matched → Tarife = Nolimit Gençlik Paketi (96) | uzun değer içinde kelime |
| `anadolu` | **ambiguous** → Bolge: İç Anadolu / Doğu Anadolu (93); `suggestedFilter: Bolge like *Anadolu*` | ortak kelime önerisi |
| `fibr` | **ambiguous** → Tarife: Kurumsal Fiber 100 Mbps / Ev İnterneti Fiber 50 (77); `suggestedFilter: Tarife like *Fiber*` | |
| `çağrı merkezi` | **ambiguous** → Takim ve Talep Kanalı (ikisi de 99) | aynı değer iki alanda |
| `açık` | **ambiguous** → Statu ve StatuGrubu (99) | aynı değer iki alanda |
| `cagri` | **ambiguous** → Calisan = Çağrı Kurt, Takim = Çağrı Merkezi, Talep Kanalı = Çağrı Merkezi (94) | üç alanda aday |
| `kritk` | **ambiguous** → Oncelik ve TalepOnceligi = Kritik (88) | aynı değer iki alanda; `fieldHints: {"kritk": "Oncelik"}` ile **fuzzy** → Oncelik = Kritik (88) |
| `antakya` | not_found | yanlış pozitif olmamalı |
| `olay kaydı`, `mesai` | not_found (değer değil); servis `fieldMatches` ile OlayNo / CalismaSaat göstermeli | alan adı eş anlamlısı |
| `ekip` | ⚠️ **fuzzy → Ay = Ekim (80)** | Bilinen zayıflık: alan eş anlamlısı (Takim'in `syn=ekip`) değer olarak gönderilirse "Ekim" ile karışır. Terim ayırıcı "ekip"i değer olarak göndermemeli; gönderirse `fieldMatches` öncelikli olmalı |

`fieldHints: {"nolimit": "Tarife"}` ile aynı terim Tarife alanında aranmalı ve iki Nolimit tarifesi için `suggestedFilter: Tarife like *Nolimit*` dönmelidir.

İsteğe bağlı alias testi: `config/aliases.json` içinde `apps.<appId>` altına `{ "alias": "nl", "value": "Nolimit", "field": "Takim" }` ekleyin. `nl` terimi kısa kod olduğu halde alias ile eşleşmelidir.

## 3) Sorgu tipleri: soru, plan ve beklenen cevap

> Planlar `compile_and_run` için örnektir. LLM farklı ama eşdeğer bir plan üretebilir; önemli olan sayıdır.

### kpi

**S1. "Nolimit takımının 2026'da tamamlanan olay kaydı sayısı kaç?"** → **74**

```json
{ "queryType": "kpi", "measures": [{ "field": "OlayNo", "agg": "countDistinct" }],
  "filters": [{ "field": "Takim", "op": "in", "values": ["Nolimit"] },
              { "field": "Statu", "op": "in", "values": ["Tamamlandı"] }],
  "time": { "type": "year", "year": 2026 } }
```
Statü filtresi olmadan (tüm statüler): **123**.

**S2. "nolmiit ekibinin 2025 talep sayısı"** (yazım hatalı) → **82**

**S3. "be1001 sicilli çalışanın 2026 izin günü ve olay sayısı"** → İzin günü **9,5**, olay **27**

**S4. "Kritik öncelikli olayların 2026 ortalama çözüm süresi"** → **23,84 saat** (186 olay, toplam 4433,5 saat). Alan yorumsuz olduğu için varsayılan agg `sum` gelir; planlayıcının "ortalama" kelimesinden `agg: "avg"` seçmesi gerekir. `sum` seçerse sonuç 4433,5 olur.

**S5. "Nolimit tarifeleriyle ilgili 2026 olay sayısı"** → **188** (Nolimit 20GB Faturalı Tarife 95 + Nolimit Gençlik Paketi 93), `Tarife like *Nolimit*`.

**S6. "2026'da açık olay sayısı"** → soru belirsizdir; servis `ambiguous` dönmeli. Statu = Açık: **76**. StatuGrubu = Açık: **224**. Kapalı grup: **521**.

### grouped (ve trend)

**S7. "Takım bazında 2026 izin günü ve çalışma süresi"**

```json
{ "queryType": "grouped", "measures": ["IzinGun", "CalismaSaat"], "dimensions": ["Takim"], "time": { "type": "year", "year": 2026 } }
```

| Takım | İzin Günü | Çalışma Süresi |
|---|---|---|
| Kurumsal Satış | 64 | 7057 |
| Çağrı Merkezi | 62 | 8841 |
| Nolimit | 61 | 8873 |
| Bireysel Destek | 54,5 | 6987 |
| Ağ Operasyon | 46,5 | 6961 |
| Faturalama | 44,5 | 6976 |
| İş Zekâsı | 44 | 7135 |
| **Toplam** | **376,5** | **52830** |

**S8. "2026 aylık talep sayısı (trend)"** → `dimensions: [{"field":"Tarih","timeGrain":"month"}]`

| Oca | Şub | Mar | Nis | May | Haz | Tem | Ağu | Eyl | Eki | Kas |
|---|---|---|---|---|---|---|---|---|---|---|
| 50 | 51 | 52 | 51 | 53 | 49 | 50 | 51 | 49 | 51 | 52 |

**S9. "2026 çeyrek bazında olay sayısı"** (`Ceyrek` alanı ya da `timeGrain: quarter`) → Ç1 **203**, Ç2 **201**, Ç3 **202**, Ç4 **139** (Ç4 yalnızca Ekim-Kasım).

**S10. "2026 izin türlerine göre izin günü"** → Yıllık İzin **82**, Mazeret İzni **109**, Hastalık İzni **98,5**, Ücretsiz İzin **87**.

### topN

**S11. "2025'te en çok izin kullanan 3 çalışan"**

```json
{ "queryType": ["grouped", "topN"], "measures": ["IzinGun"], "dimensions": ["Calisan"], "topN": 3, "time": { "type": "year", "year": 2025 } }
```
1. Gökçe Ateş (İş Zekâsı) **25,5**
2. İsmail Güneş (Bireysel Destek) **23**
3. Elif Şahin (Nolimit) **22,5**

(4. Fatma Koç 21. 5. sırada 20 günle üç kişi eşit olduğu için top-5 yerine top-3 kullanıldı.)

**S12. "2026'da en az olay kaydı olan 3 takım"** → `"sort": {"by":"measure","direction":"asc"}`
1. İş Zekâsı **91**, 2. Ağ Operasyon **97**, 3. Bireysel Destek **99**

### timeCompare

**S13. "Bu yıl talep sayısı geçen yılın aynı dönemine göre ne kadar arttı?"** (YTD vs PYTD, anchor=max=30.11.2026)

```json
{ "queryType": "timeCompare", "measures": ["TalepNo"], "time": { "type": "YTD" },
  "compare": { "shift": { "unit": "year", "n": 1 } } }
```
Güncel **559**, önceki **445**, fark **+114**, değişim **%25,6**

Tam yıl karşılaştırması (`time: {type:"year", year:2026}`): 2026 **559**, 2025 **489** (Aralık 2025 dahil), fark **+70**, **%14,3**.

**S14. "Geçen yıla göre olay sayısı en çok artan 3 takım"** (2026 vs 2025 tam yıl)

```json
{ "queryType": ["grouped", "timeCompare", "topN"], "measures": ["OlayNo"], "dimensions": ["Takim"],
  "time": { "type": "year", "year": 2026 }, "compare": { "shift": { "unit": "year", "n": 1 } },
  "sort": { "by": "measure", "on": "diff", "direction": "desc" }, "topN": 3 }
```

| Takım | 2026 | 2025 | Fark | % |
|---|---|---|---|---|
| Kurumsal Satış | 106 | 79 | +27 | %34,2 |
| Faturalama | 105 | 81 | +24 | %29,6 |
| Nolimit | 123 | 109 | +14 | %12,8 |

Diğerleri: Ağ Operasyon +10, Çağrı Merkezi +9, Bireysel Destek +7, İş Zekâsı −1 (azalan tek takım; "azalan takımlar" sorusu için).

### ratio

**S15. "2026'da takımların toplam izin günündeki payı"** (`ratio.kind: share`, toplam 376,5)

Kurumsal Satış **%17,00**, Çağrı Merkezi **%16,47**, Nolimit **%16,20**, Bireysel Destek **%14,48**, Ağ Operasyon **%12,35**, Faturalama **%11,82**, İş Zekâsı **%11,69**

**S16. "Nolimit'in 2026 toplam olay sayısı içindeki payı"**

```json
{ "queryType": "ratio", "measures": ["OlayNo"], "filters": [{ "field": "Takim", "values": ["Nolimit"] }],
  "time": { "type": "year", "year": 2026 }, "ratio": { "kind": "share", "excludeFilterFields": ["Takim"] } }
```
123 / 745 = **%16,51**

**S17. "Takım bazında 2026 izin günü / çalışma saati oranı"** (`ratio.kind: divide`)

Kurumsal Satış **0,00907**, Bireysel Destek **0,00780**, Çağrı Merkezi **0,00701**, Nolimit **0,00687**, Ağ Operasyon **0,00668**, Faturalama **0,00638**, İş Zekâsı **0,00617**

### nested

**S18. "2026'da aylık ortalama izni 1 günden fazla olan çalışan sayısı"**

```json
{ "queryType": "nested", "time": { "type": "year", "year": 2026 },
  "nested": { "inner": { "field": "IzinGun", "agg": "sum", "by": ["CalisanNo", "YilAy"] },
              "outerAgg": "avg", "condition": { "op": ">", "value": 1 },
              "result": { "field": "CalisanNo", "agg": "countDistinct" } } }
```
→ **19**. Koşul > 1,5 için → **3** (Şule Doğan 22,5; Emre Aydın 18; Çağrı Kurt 18 gün / 11 ay).

Not: İzin kullanılmayan ay 0 sayılır; bölen 2026'da izin kaydı bulunan ay sayısıdır. Ortalama = 2026 toplam izni / 11. Set ifadesi iç ve dış toplamaya birlikte uygulandığı için Aggr kombinasyonları 2026 ile sınırlanır. 19 yerine farklı bir sayı gelirse ilk bakılacak yer burasıdır (ör. Aggr kombinasyonları dış set ifadesiyle sınırlanmaz ve 35 aya yayılırsa ortalama = 2026 izni / 35 olur ve sonuç **0** çıkar).

**S19. "2026'da 76'dan fazla talep açan takım sayısı"**

```json
{ "queryType": "nested", "time": { "type": "year", "year": 2026 },
  "nested": { "inner": { "field": "TalepNo", "agg": "countDistinct", "by": ["Takim"] },
              "condition": { "op": ">", "value": 76 } } }
```
→ **3** (Çağrı Merkezi 96, Nolimit 87, Faturalama 77). Sınırda: Bireysel Destek 76, Kurumsal Satış 75, İş Zekâsı 75, Ağ Operasyon 73.

### steps (çok adımlı)

**S21. "2025'te 10 günden fazla hastalık izni kullanan çalışanlarım 2026 yılındaki yüksek öncelikli talepleri karşılamalarının aylara göre dağılımı nedir?"**

Beklenen ayrım: ara küme s1 = 2025'te `IzinTuru = Hastalık İzni` izin günü toplamı > 10 olan `CalisanNo`'lar. Ana soru = bu çalışanların 2026 talep sayısı (`TalepNo`), `YilAy` kırılımı, ana filtre `Oncelik = Yüksek`.

```json
{ "queryType": ["grouped", "steps"],
  "measures": [{ "field": "TalepNo", "agg": "countDistinct" }], "dimensions": ["YilAy"],
  "filters": [{ "field": "Oncelik", "op": "in", "values": ["Yüksek"] }], "time": { "type": "year", "year": 2026 },
  "steps": [{ "id": "s1", "field": "CalisanNo", "filters": [{ "field": "IzinTuru", "op": "in", "values": ["Hastalık İzni"] }],
              "time": { "type": "year", "year": 2025 }, "measure": { "field": "IzinGun", "agg": "sum" },
              "condition": { "op": ">", "value": 10 }, "filterFrom": [] }],
  "filterFrom": [{ "step": "s1", "op": "in" }] }
```
- s1 → yalnızca **Barış Kara (1029)**, 10,5 gün. Sınır testi: Emre Aydın (1008) tam **10** gün, `>` olduğu için dışarıda kalır (`>=` ile 2 çalışan).
- Ana filtre (`Oncelik = Yüksek`) s1 adımına **aktarılmamalı** (servis varsayılanı `steps.inheritFilters: false`). Aktarılırsa izin adımı boş küme döner.
- **Veri modeli notu:** `Oncelik` olayların önceliğidir (etiketi "Olay Önceliği"). Talepler için ayrı alan `TalepOnceligi` ("Talep Önceliği") vardır ve aynı değerleri taşır. Doğru filtre `TalepOnceligi = Yüksek` → toplam **2**: Mar 2026 1, Nis 2026 1. `Oncelik = Yüksek` yazılırsa sonuç **boş** döner (Qlik olay önceliğini talebe Link üzerinden bağlamaya çalışır ve eşleşen talep yoktur).
- Öncelik filtresi olmadan ("… 2026 talepleri aylara göre") → toplam **17**: Oca 1, Şub 1, Mar 3, Nis 2, Haz 3, Tem 1, Ağu 1, Eyl 2, Eki 2, Kas 1.

**S22. "2025'te 10 günden fazla hastalık izni kullanan çalışanların 2026'daki yüksek öncelikli olaylarının aylara göre dağılımı"** (S21'in veri modeline uyan hâli: ölçü `OlayNo`)
→ toplam **7**: Oca 2026 1, Nis 2026 1, May 2026 1, Ağu 2026 1, Eyl 2026 2, Kas 2026 1.
Koşul "5 günden fazla" ile → 8 çalışan (1001, 1003, 1004, 1005, 1008, 1020, 1025, 1029), toplam **52**: Oca 7, Şub 5, Mar 4, Nis 5, May 4, Haz 1, Tem 4, Ağu 5, Eyl 6, Eki 5, Kas 6.

### Karışık / uçtan uca

**S20. "Çağrı merkezi kanalından gelen 2026 talepleri kaç?"** → önce `ambiguous` (Takim mı, Talep Kanalı mı). Kullanıcı "kanal" derse `Talep Kanalı = Çağrı Merkezi` → **137** (statüye göre: Tamamlandı 81, Açık 12, İşlemde 16, Beklemede 15, İptal Edildi 13).

## 4) v2: ayrıştırma (kısa cümleler), isimli ölçüler ve ret sınıfları

Bu bölüm `assistant.pipeline = "v2"` içindir. Her soru için beklenen **"Şöyle anladım"** cümleleri, kodun kurduğu plan özeti ve beklenen cevap verilmiştir. Cümle metinleri birebir olmak zorunda değildir; önemli olan her ölçünün kendi dönemi ve filtresiyle ayrılması ve ilişkinin kimlikle (m1 > m2) yazılmasıdır.

Talep önceliği dağılımı: 2026 → Düşük 142, Orta 142, Yüksek 140, Kritik 135 (toplam 559). 2025 → Yüksek 125, Orta 124, Kritik 122, Düşük 118.

### Aynı boyutta iki ölçü kıyası

**S23. "2026 yılında düşük öncelikli taleplerinin sayısı 2025 yılındaki yüksek öncelikli taleplerinin sayısından fazla olan çalışanların bölgeleri"**

Şöyle anladım:
- m1 (ölçü): 2026 yılında düşük öncelikli talep sayısı
- m2 (ölçü): 2025 yılında yüksek öncelikli talep sayısı
- s1 (küme): m1 > m2 olan çalışanlar
- Sonuç: s1'deki çalışanların bölgeleri

Plan özeti: `measures` m1 (TalepNo, `TalepOnceligi = Düşük`, 2026) ve m2 (TalepNo, `TalepOnceligi = Yüksek`, 2025), ikisi de gizli (`show: []`). `steps` s1: `field CalisanNo`, `measureRef m1`, `condition {op ">", right "m2"}`. Ana sorgu: `dimensions [Bolge]`, `filterFrom [s1]`, ölçü yok (gizli yardımcı ölçü).

→ s1 = **11 çalışan**: Ayşe Yılmaz 5>4, Elif Şahin 7>3, Şule Doğan 5>4, Emre Aydın 6>2, Çağrı Kurt 5>3, Selin Özdemir 7>1, Serkan Polat 6>2, Ebru Erdoğan 5>3, Uğur Şimşek 4>1, Cem Bulut 6>2, Barış Kara 6>1.
→ Bölgeler (**5**): Akdeniz, Doğu Anadolu, Ege, Marmara, İç Anadolu (çalışan sayısı: Marmara 4, Ege 3, Akdeniz 2, İç Anadolu 1, Doğu Anadolu 1).

Kontrol: Öncelik filtresi `Oncelik` (olay önceliği) alanına bağlanırsa her iki ölçü 0 olur ve sonuç **boş** döner. "düşük" değeri m1'e, "yüksek" değeri m2'ye, 2026 m1'e, 2025 m2'ye bağlanmalıdır; ters bağlanırsa kod doğrulaması `VALUE_MISPLACED` / `TIME_MISPLACED` verir ve yapılandırıcı bir kez yeniden çağrılır.

**S24. "2026'daki düşük öncelikli talep sayısı 2025'teki yüksek öncelikli talep sayısını geçen çalışanları iki sayıyla birlikte listele"**
→ Aynı s1 (11 çalışan), `dimensions [Calisan]`, `show [m1, m2]`. Toplamlar: m1 **62**, m2 **26**.

### Grup içi kıyas (TOTAL / Aggr)

**S25. "2026'da talep sayısı kendi takımının ortalamasının üzerinde olan çalışanlar"**

Şöyle anladım:
- m1 (ölçü): 2026 yılında talep sayısı
- s1 (küme): m1, kendi takımının ortalamasından büyük olan çalışanlar
- Sonuç: s1'deki çalışanlar

Plan özeti: s1 `condition {op ">", group {field Takim, agg avg}}` → `m1 > Avg(TOTAL <Takim> Aggr(m1, CalisanNo, Takim))`.
→ **14 çalışan**: Nolimit (ort. 17,4): Ayşe Yılmaz 19, Mehmet Kaya 18, Elif Şahin 20 · Kurumsal Satış (18,75): Mustafa Yıldız 20, Şule Doğan 20 · Bireysel Destek (19): Fatma Koç 21, Çağrı Kurt 22 · Ağ Operasyon (18,25): Selin Özdemir 21, Oğuz Kılıç 20 · Faturalama (19,25): Serkan Polat 23 · Çağrı Merkezi (19,2): Esra Tekin 22, Cem Bulut 20 · İş Zekâsı (18,75): İlker Uçar 19, Özge Tunç 23.

**S26. "2026'da talep sayısı ortalamanın üzerinde olan çalışanlar"** → seviye yazılmadığı için **soru sorulmaz**, ortalama boyutsuz (tüm veri) hesaplanır: `m1 > Avg(TOTAL Aggr(m1, CalisanNo))`. 2026 ortalaması 559 / 30 = **18,63** → **15 çalışan**: Serkan Polat 23, Özge Tunç 23, Çağrı Kurt 22, Esra Tekin 22, Fatma Koç 21, Selin Özdemir 21, Elif Şahin 20, Mustafa Yıldız 20, Şule Doğan 20, Oğuz Kılıç 20, Cem Bulut 20, Ayşe Yılmaz 19, Derya Yıldırım 19, Uğur Şimşek 19, İlker Uçar 19. ("Kendi takımının ortalaması" denirse S25.)

**S43. "2026'da düşük öncelikli talep sayısı 2025'tekinden fazla olan çalışanların bölgeleri"** (kıyaslanan taraf filtreyi miras alır)

Şöyle anladım:
- m1 (ölçü): 2026 yılında düşük öncelikli talep sayısı
- m2 (ölçü): m1'in 2025 yılındaki değeri
- s1 (küme): m1 > m2 olan çalışanlar
- Sonuç: s1'deki çalışanların bölgeleri

m2 = `base: m1` → `TalepNo`, `TalepOnceligi = Düşük` m1'den gelir, dönem 2025. → s1 = **16 çalışan**; bölgeler (**5**): Akdeniz 2, Doğu Anadolu 3, Ege 4, Marmara 5, İç Anadolu 2 (çalışan sayısı). Kontrol: "Düşük" m2.ye aktarılmazsa m2 tüm 2025 talepleri olur ve sonuç hatalı biçimde boşalır.

### Oran ve değişim

**S27. "Takımlara göre 2026 yüksek öncelikli talep sayısının toplam talep sayısına oranı"**
m1 = 2026 yüksek öncelikli talep sayısı, m2 = 2026 talep sayısı, c1 = m1 / m2 (`calcs kind ratio`), sonuç takımlara göre c1 (m1 ve m2 de gösterilebilir).
→ Nolimit 21/87 = **%24,1**, Kurumsal Satış 23/75 = **%30,7**, Bireysel Destek 21/76 = **%27,6**, Ağ Operasyon 14/73 = **%19,2**, Faturalama 19/77 = **%24,7**, Çağrı Merkezi 22/96 = **%22,9**, İş Zekâsı 20/75 = **%26,7**. Toplam 140/559 = %25,0.

**S28. "Bölgelere göre 2026 talep sayısının 2025'e göre değişim yüzdesi"**
m1 = 2026 talep sayısı, m2 = 2025 talep sayısı, c1 = (m1 − m2) / m2 (`pct`).
→ Akdeniz 96 / 86 = **%11,6**, Doğu Anadolu 73 / 65 = **%12,3**, Ege 152 / 128 = **%18,8**, Marmara 162 / 143 = **%13,3**, İç Anadolu 76 / 67 = **%13,4**.

### Evet/hayır (iki ölçü)

**S29. "2026'da Nolimit takımının düşük öncelikli talepleri yüksek öncelikli taleplerinden fazla mı?"**
m1 = Nolimit 2026 düşük öncelikli talep sayısı, m2 = Nolimit 2026 yüksek öncelikli talep sayısı, `check {kind compare, left m1, op ">", right m2}`. "Nolimit" ve 2026 her iki ölçüye ortaktır (sonuç cümlesine bağlanır).
→ **Evet**: 22 > 21.

### Hariç tutma (iki küme)

**S30. "2025'te hastalık izni kullanan ama 2026'nın ilk çeyreğinde yüksek öncelikli talebi olmayan çalışanlar"**
s1 = 2025'te hastalık izni kullanan çalışanlar (23 kişi), s2 = 2026 Ocak–Mart yüksek öncelikli talebi olan çalışanlar; sonuç: s1'de olup s2'de olmayan çalışanlar (`from [{s1,in},{s2,not_in}]`). Dönem `range 2026-01-01 – 2026-03-31`.
→ **3 çalışan**: Burak Arslan, Hakan Aslan, Ebru Erdoğan.

### Crosstable (sabit kolon / pivot)

**S31. "Nolimit takımının olay kapatma hedefi ne?"** → `Hedefler` tablo yorumunda `pivot=HedefTipi,Senaryo`; servis bunu tablodaki ölçüye (`HedefDeger`) uygular (get_metadata'da `HedefDeger` için `pivot` görünmeli). HedefTipi seçildi, **Senaryo seçilmedi** → **clarify**: "Bu ölçü için hangi Senaryo değerini kastettiniz?" seçenekler: Bütçe, Revize. "Bütçe" → **250**, "Revize" → **270**.

**S32. "Takımlara göre bütçe senaryosundaki talep karşılama hedefleri"** → iki pivot alanı da tek değer → çalışır: Nolimit 90, Kurumsal Satış 80, Bireysel Destek 85, Ağ Operasyon 70, Faturalama 88, Çağrı Merkezi 110, İş Zekâsı 75 (toplam 598).

**S33. "Takımların hedefleri"** → HedefTipi ve Senaryo seçilmedi → clarify (önce Hedef Tipi). Hedef Tipi ve Senaryo kırılım (boyut) olarak istenirse ("takım, hedef tipi ve senaryoya göre hedefler") soru sorulmaz.

### Dönem sırası, istatistik ve "Diğerleri"

Bu soruların sayıları henüz gerçek uygulamada ölçülmedi; aşağıdakiler sonucun doğru kurulduğunu gösteren kontrollerdir.

| # | Soru | Beklenen |
|---|---|---|
| S43 | "2026'da aylık kümülatif talep sayısı" | Aylık talep + kümülatif kolon. Son ayın kümülatifi 2026 toplamına (**559**) eşit. Hesap Qlik ifadesidir, grafik olarak gönderilebilir |
| S44 | "2026'da aylık talep sayısı ve 3 aylık hareketli ortalaması" | Ocak ve Şubat'ta hareketli ortalama boş; Mart = Ocak, Şubat ve Mart'ın ortalaması |
| S45 | "2026'da her ay bir önceki aya göre talep sayısı değişimi" | Ocak boş; diğer aylarda ay ile önceki ayın farkı |
| S46 | "Art arda 3 ay talep sayısı artan çalışanlar" | Çalışan listesi. Not: 3 artış = 4 ay boyunca kesintisiz artış; kaydı olmayan ay 0 |
| S47 | "2026'da takımlara göre medyan izin günü" | `Median([IzinGun])`, takım başına bir satır |
| S48 | "2026'da çalışan başına medyan talep sayısı" | `Median(Aggr(…, [CalisanNo]))`, tek sayı. "başına" yazılmazsa neyin başına olduğu sorulur |
| S49 | "2026'da en çok talep açan 3 takım ve diğerleri" | 3 takım + sonda "Diğerleri"; her talep tek takıma bağlıysa 4 satırın toplamı **559** |
| S50 | "Ortalama izin gününün aylık kümülatifi" | NOT_SUPPORTED_YET, CUMULATIVE_NON_ADDITIVE (ortalama birikmez) |
| S54 | "Her bölgede en çok talep açan 3 takım" | Bölge başına en fazla 3 takım (eşitlikte daha fazla olabilir), bölge içinde çoktan aza |
| S55 | "2026'da Nolimit takımı olay sayısında kaçıncı sırada?" | Sıra + sıralanan takım sayısı. Kontrol: "2026'da takımlara göre olay sayısı" listesindeki yeri |
| S56 | "2026'da takım başına ortalama talep sayısı" / "aylık ortalama talep sayısı" | Tek sayı: 559 / 7 takım = **79,9** / 559 / 11 ay = **50,8**. Notta kaça bölündüğü yazar |
| S57 | "2026'da kritik öncelikli veya Nolimit takımına ait olay sayısı" | Kritik olaylar + Nolimit olayları − ikisi birden olanlar |
| S58 | "2026'da en çok talep haftanın hangi günü geliyor?" | 7 satıra kadar gün kırılımı, en yüksek gün cevapta |
| S59 | "2026'da 0-5, 6-10, 10+ gün izin kullanan çalışanların dağılımı" | ≤ 5 **0**, > 5 – 10 **9**, > 10 **21** (boş aralık da görünür; toplam 30) |
| S60 | "2026'da taleplerin %80'i hangi takımlardan geliyor?" | Çoktan aza takımlar; son satırın kümülatif payı ilk kez %80'e ulaşır ya da geçer |
| S61 | "Her çalışanın son talebinin durumu" | `FirstSortedValue`; aynı gün iki farklı statü varsa boş |
| S62 | "2026'da 2025'e göre talep artışı en çok hangi takımlardan geldi?" | Takım, iki yıl, fark, katkı; katkıların toplamı %100 |
| S63 | "2026'da kümülatif talep açan çalışan sayısı" | NOT_SUPPORTED_YET, CUMULATIVE_DISTINCT (aynı çalışan birden çok ayda) |
| S64 | "En uzun talep artış serisi kaç ay?" | NOT_SUPPORTED_YET, WINDOW_STREAK_LENGTH |
| S69 | "2026'da Nolimit'in kritik olayları hariç kaç olay var?" | 2026 olay sayısı − 2026 kritik Nolimit olayları |
| S70 | "2026'da kritik ya da Nolimit'e ait ama ikisi birden olmayan olay sayısı" | Kritik olaylar + Nolimit olayları − 2 × ikisi birden olanlar |
| S71 | "2026'da hastalık izni kullanan ya da kritik olayı olan ama ikisi birden olmayan çalışanlar" | İki kümeden yalnız birinde olan çalışanlar |
| S72 | "2026'da her takımda en sık görülen olay önceliği" | Takım başına tek öncelik; eşitlikte boş. Kontrol: takım ve önceliğe göre olay sayısı |
| S73 | "Her takımın çalışanlarını tek hücrede listele" | Takım başına virgülle ayrılmış liste |
| S74 | "Her çalışanın sondan ikinci talebinin durumu" | Son iki talebi aynı günde olan çalışanlarda boş |
| S75 | "Çalışma süresine göre ağırlıklı ortalama izin günü" | NOT_SUPPORTED_YET, WEIGHT_TABLES (iki alan ayrı tablolarda) |

### Ret sınıfları (status `rejected`, `logs/rejections.jsonl`'e yazılır)

| # | Soru | Kod | Neden |
|---|---|---|---|
| S34 | "2026'da talepler neden arttı?" | OUT_OF_SCOPE | why |
| S35 | "2027'de kaç talep gelir?" | OUT_OF_SCOPE | forecast |
| S36 | "Çağrı Merkezi'ne 5 kişi daha eklesek olay sayısı ne olurdu?" | OUT_OF_SCOPE | scenario |
| S37 | "Her çalışanın ilk talebinden sonraki talebine kadar geçen süre" | NOT_SUPPORTED_YET | ROW_SEQUENCE (tek tek kayıtların sırası) |
| S38 | "Müşteri memnuniyeti puanı en düşük takım hangisi?" | NEEDS_MODEL_CHANGE | MISSING_FIELD (alan yok) |
| S39 | 5'ten fazla ara adım gerektiren soru | NOT_SUPPORTED_YET | TOO_MANY_STEPS (sınır) |
| S40 | "2026'da kaç talep geldi ve neden arttı?" | OUT_OF_SCOPE, **kısmi** | why: **559** cevaplanır, sonuna "Not: Sorunuzun bir kısmını yanıtlayamadım. Bunun nedenini veriden gösteremiyorum …" eklenir; kayıt `partial: true` |
| S41 | "Talep aciliyetine göre 2026 talep sayısı" (eş anlamlı alan) | ret değil | Ayrıştırıcı yanlışlıkla `no_data` (rejectWhy "talep aciliyeti") derse bile yakın alan kontrolü "Talep Önceliği" alanını bulur ve ret yerine kullanıcıya sorar |
| S42 | Aggr boyutlarının tekil değer çarpımı 1.000.000'u aşan grup içi kıyas | NOT_SUPPORTED_YET | AGGR_TOO_LARGE (sınır; bu test uygulamasında çarpım küçük olduğu için `steps.maxAggrRows: 100` ile denenebilir: S25 → 30 × 7 = 210 > 100) |

Konu dışı sorular (hava durumu vb.) ve sohbet kaydedilmez. Kullanıcı yalnızca sade mesajı görür; kod ve neden yanıtın `rejection` / `error` alanında, debug panelinde ("RET" satırı) ve JSONL kaydındadır. Kayıtları görmek için: `GET /rejections?code=NOT_SUPPORTED_YET`.

## 5) Yönlendirme (pipeline auto) ve tarih biçimi

**Yönlendirme.** `assistant.pipeline: "auto"` (varsayılan) ile önce terim ayırıcı çalışır. Debug'da `trace.route` ve "Tek parçacıklı soru / Çok parçacıklı soru" aşaması görünür.

| Soru | Beklenen yol | Neden |
|---|---|---|
| S1–S20 (tek ölçü, kırılım, dönem karşılaştırması, oran, evet/hayır) | v1: terim ayırıcı → planlayıcı | tek parçacık |
| S18, S19 (nested, tek koşullu sayım) | v1 | `condition` ile tek parçacık (v1 nested kalıbı) |
| S21, S22 (adımlı) | v2 | ara küme (`steps`) |
| S23–S30, S43 | v2 | terim ayırıcı `multiPart: true` |

**Tarih biçimi (`fmt=`).** Test uygulamasında `Tarih` için `fmt=DD.MM.YYYY`, `İşe Giriş Tarihi` için `fmt=DD MMMM YYYY` vardır.
- **S44. "Ayşe Yılmaz'ın işe giriş tarihi"** → boyut `=Date([İşe Giriş Tarihi], 'DD MMMM YYYY')` → **15 Mart 2018**.
- **S45. "2026 Ocak'ta günlük Nolimit olay sayısı"** (timeGrain day) → gün değerleri `01.01.2026` biçiminde.


## 6) Bağlam zinciri ve durdurma

İlişkili soru parçacıkları, aksi söylenmedikçe dayandıkları ölçünün filtresini, dönemini ve kırılımını alır. Miras alınan kısımlar "Şöyle anladım"da `↳` ile ayrıca görünür; soru sorulmaz.

- **S46. "2026 1. çeyrekte mobil kanaldan gelen talep sayısı takım bazında 2. çeyreğe göre daha fazla olan takımların talep sayılarını göster"**
  - Ayrıştırma: m1 "2026 yılının 1. çeyreğinde mobil kanaldan gelen talep sayısı" · m2 "m1'in 2. çeyrekteki değeri" · s1 "m1 > m2 olan takımlar" · r "s1'deki takımlar için takım bazında m1".
  - Miras: m2 → Talep Kanalı = Mobil Uygulama, dönem 2026-04-01…2026-06-30 (yıl m1'den). Sonuçta m1 kendi bağlamıyla (mobil, 2026 Ç1); kıyas yapıldığı için Ç2 ve Fark sütunları da eklenir.
  - Beklenen (4 takım):

| Takım | Ç1 mobil | Ç2 mobil | Fark |
|---|---:|---:|---:|
| Nolimit | 7 | 4 | 3 |
| Ağ Operasyon | 7 | 3 | 4 |
| Faturalama | 6 | 4 | 2 |
| İş Zekâsı | 8 | 2 | 6 |

  - Yanlış okumanın işareti: sonuçta tüm zamanlar/tüm kanallar talep sayısı (Nolimit 241, Ağ Operasyon 187, Faturalama 188, İş Zekâsı 183) görünüyorsa miras uygulanmamıştır.
- **S47. S46'yı "tüm kanallarda" ile sorma** ("… 2026 1. çeyrekte talep sayısı tüm kanallarda 2. çeyreğe göre …"): kanal filtresi yok → Nolimit 24/21, Faturalama 22/19, İş Zekâsı 23/21.
- **S48. "2025 yılındaki" ile kıyas** ("2026 1. çeyrekte mobil talep sayısı 2025 yılındakinden fazla olan takımlar"): m2 dönemi 2025-01-01…2025-03-31 olur (çeyrek m1'den, yıl kendisi).
- **Durdur + düzelt.** S46'yı sorup "Şöyle anladım" göründükten sonra **Durdur**'a basın, ardından "hayır, tüm kanallarda" yazın. Soru tamamlayıcı durdurulan soruyla birleştirir ("Anlaşılan soru: … tüm kanallarda …") ve S47 sonucu gelir.

## 7) Niceleyiciler, aralık, açık uçlu dönem, boş değer, "hiç … olmayan"

- **S49. "Ocak 2026'da hiç kritik olayı olmayan çalışanlar"** → s1 "Ocak 2026'da kritik öncelikli olayı olan çalışanlar", r "s1'de olmayan çalışanlar" (`[CalisanNo]-=P(…)`, Qlik E() karşılığı) → **13 çalışan**: Mehmet Kaya, Elif Şahin, Emre Aydın, Burak Arslan, Selin Özdemir, Oğuz Kılıç, Serkan Polat, Büşra Korkmaz, Uğur Şimşek, Esra Tekin, Nur Acar, Gökçe Ateş, Barış Kara.
- **S50. "2026'da talep sayısı 15 ile 17 arasında olan çalışanlar"** → koşul `between` (sınırlar dahil) → **9 çalışan**: Zeynep Demir, Emre Aydın, Burak Arslan, Hakan Aslan, Merve Çetin, Ebru Erdoğan, Nur Acar, Gökçe Ateş, Barış Kara.
- **S51. "Mart 2026'dan beri gelen talep sayısı"** → dönem yalnızca `from` (`>=01.03.2026`) → **458**.
- **S52. "2026'da Haziran sonuna kadar gelen talep sayısı"** → `from 2026-01-01`, `to 2026-06-30` → **306**.
- **S53. "Takımı boş olan talep sayısı"** → filtre `empty`: `[TalepNo]=E({1<[Takim]={"*"}>} [TalepNo])`. Test uygulamasında takımı boş talep yok, beklenen **0** (sorgu hatasız dönmeli). "Takımı dolu olan" → `[Takim]={"*"}`.
- **"ile başlayan / ile biten"**: mock uygulama `demo-kanal`, Segment alanı: "kurumsal ile başlayan" → `Kurumsal*` (Kurumsal Altın, Kurumsal Gümüş), "kurumsal ile biten" → `*Kurumsal` (Bayi Kurumsal).

## 9) Kaydı olmayanlar

Küme her zaman sorudaki kayda bağlanır (`[OlayNo]={"*"}`) ve dönem yalnızca kayda uygulanır, listelenen üyelere uygulanmaz.

- **S65. "6-8 Kasım 2026 arasında olay kaydı olmayan bölgeler"** → **Akdeniz, Doğu Anadolu**. İki bölgenin de o günlerde talebi vardır; cevap boş geliyorsa olay yerine herhangi bir kayda bakılıyordur.
- **S66. "Haziran 2026'da Nolimit takımında hiç talep almamış çalışanlar"** → **Ayşe Yılmaz, Zeynep Demir**. Başka takımlardan isim (Şule Doğan, Tolga Aksoy …) geliyorsa takım filtresi sonuca değil kayda yazılmıştır.
- **S67. "Haziran 2026'da olay kaydı olmayan çalışan sayısı"** → **3** (Cem Bulut, İlker Uçar, Barış Kara).
- **S68. "Haziran 2026'da kaydı olmayan çalışanlar"** → hangi kayıt olduğu söylenmediği için sorulur (Olay Sayısı, Talep Sayısı …).

## 10) Bilgi soruları (status `info`)

Sorgu planı oluşmaz. Debug panelinde `trace.info` bilgileri, `writtenBy` cevabı LLM'in mi kodun mu yazdığını gösterir.

- **S76. "Bu uygulamada neler sorabilirim?"** → uygulama açıklaması, ölçüler, kırılımlar ve örnek sorular.
- **S77. "Hangi ölçüler var?"** → ölçü tablosu; `desc` girilmemiş alanlarda "Tanımı girilmemiş".
- **S78. "Çözüm süresi ne demek, nasıl hesaplanıyor?"** → alanın `desc` metni kelimesi kelimesine ve hesaplama biçimi.
- **S79. "Veri en son ne zaman yüklendi?"** → QMC'deki son reload zamanıyla aynı olmalı (Türkiye saati).
- **S80. "Hangi tarihten beri veri var?"** → olay, talep, izin gibi her tablo için ilk ve son tarih. Kontrol: Qlik'te `Date(Min({1<[OlayNo]={"*"}>} Tarih))`.
- **S81. "Hangi takımlar var?"** → bilgi sorusu DEĞİL, veri sorusu (`answered`).
- **S82. Section access'li bir uygulamada kısıtlı kullanıcıyla "Hangi kırılımlar var?"** → örnek değerlerde yalnızca o kullanıcının görebildiği değerler çıkmalı.

## 11) Ölçüyü boyut yapan sorular, histogram ve dönem başına koşul

Beklenen sayılar script'in veri üretimi Python'da aynen yürütülerek bulundu; gerçek Engine'de henüz doğrulanmadı. 2026'da 30 çalışanın hepsinin izni vardır (toplam 376,5 gün).

- **S83. "Ocak 2026'da 1, 2, 3 kez talep açan kaç çalışan var?"** → 1 kez **11**, 2 kez **10**, 3 kez **5**. (4 kez açan 1 kişi tabloda yoktur, notta belirtilir.)
- **S84. "Ocak 2026'da 1, 2, 3 ve üzeri kez talep açan kaç çalışan var?"** → 11, 10, "3 ve üzeri" **6**.
- **S85. "2026'da çalışanları izin gününe göre 4 eşit gruba böl, grupların talep sayısını göster"** → sınırlar 9,625 / 12,25 / 14,875; talep sayısı 1. grup **160**, 2. grup **121**, 3. grup **133**, 4. grup **145** (toplam 559). Grupların çalışan sayısı 8, 7, 7, 8.
- **S86. "2026'da çalışanları izin gününe göre yüksek, orta, düşük diye ayır"** → Yüksek (> 14) **9**, Orta (> 10,5 – 14) **10**, Düşük (≤ 10,5) **11**.
- **S87. "2026'da izin günü ortalamanın üstünde ve altında olan çalışanların talep sayısını karşılaştır"** → sınır **12,55**; üstü 13 çalışan **249** talep, altı 17 çalışan **310** talep.
- **S88. "2026'da izin gününe göre en üst %10'luk dilimdeki çalışanlar"** → eşik 16,65; Şule Doğan **22,5**, Çağrı Kurt **18**, Emre Aydın **18**.
- **S89. "2026'da çalışanların izin günlerinin histogramı"** → genişlik 2 seçilir; 4 – 6'dan 22 – 24'e **1, 1, 6, 4, 7, 6, 2, 2, 0, 1**. 20 – 22 aralığı 0 ile görünmelidir. Grafik varsayılanı Histogram.
- **S90. S89'dan sonra "5'er gün yap"** → 5 – 10 **8**, 10 – 15 **14**, 15 – 20 **7**, 20 – 25 **1**.
- **S91. "2026'da ortalama aylık izin kullanımlarının dağılımı"** → genişlik 0,2; 0,4 – 0,6'dan 2 – 2,2'ye **1, 3, 7, 6, 7, 3, 2, 0, 1** (izin kullanılmayan ay 0, 11 aya bölünür). Devamında "yalnızca izin kullandıkları aylara göre" → genişlik 0,5; 1 – 1,5'ten 4 – 4,5'e **1, 7, 7, 8, 4, 2, 1**.
- **S92. "2026'da tek seferde kullanılan izin günlerinin dağılımı, 1'er gün"** (kayıt düzeyi) → 0 – 1 **27**, 1 – 2 **64**, 2 – 3 **34**, 3 – 4 **32**, 4 – 5 **0**, 5 – 6 **27** kayıt.
- **S93. "2026'da ayda 3 gün ve üstü izin kullanan kaç kişi var?"** → anlam sorulur, dört seçenek çıkar:
  - En az bir ayda → **29** (yalnız Gökçe Ateş dışarıda)
  - Aylık ortalamada → **0** (en yüksek ortalama Şule Doğan, 22,5 / 11 = 2,05). Devamında "yalnızca izin kullandığı aylara göre hesapla" → **7** (Emre Aydın, Fatma Koç, Çağrı Kurt, Burak Arslan, Şule Doğan, Serkan Polat, Merve Çetin)
  - İstisnasız her ayda → **0** (kimsenin 7'den fazla ayda izni yok)
  - Her ay için ayrı ayrı → Ocak'tan Kasım'a **9, 3, 3, 9, 7, 5, 6, 10, 5, 5, 2**
- **S94. "2026'da en az bir ayda 3 gün ve üstü izin kullanan kaç kişi var?"** → soru sorulmadan **29**.
- **S95. "2026'da ayda en çok kaç gün izin kullandığına göre çalışan dağılımı, her değer ayrı"** → 2,5 → 1, 3 → 6, 4 → 3, 5 → 12, 5,5 → 1, 6 → 2, 7 → 2, 8 → 2, 9 → 1.
- **S96. "Yüksek, orta ve düşük öncelikli olaylar"** → sınıflama DEĞİL, değer filtresi (Olay Önceliği).
- **S97. "Ocak 2026'da çalışan başına ortalama talep sayısı"** → 50 / 30 = **1,67**; talebi olmayan 3 çalışan 0 sayılır, notta 30'a bölündüğü yazar. Devamında "yalnızca talebi olan çalışanlara göre" → 50 / 27 = **1,85**.
- **S98. S93'te "Aylık ortalamada" seçilip "yalnızca izin kullandığı aylara göre" dendikten sonra "izin kullanmadığı ayları da say"** → yeniden **0**.

## 12) Kümeleme

Sunucunun Şubat 2021 ya da daha yeni olması gerekir. Sayılar aynı yöntemle (k-means, z-skor) Python'da bulundu; Qlik'in başlangıç noktaları farklı olduğu için sınırdaki birkaç çalışan başka kümeye düşebilir.

- **S99. "2026'da çalışanları talep sayısı ve izin gününe göre 3 kümeye ayır"** → üç küme, yaklaşık 7 / 12 / 11 çalışan: ortalama 21,6 talep ve 16,1 gün · 18,6 talep ve 9,1 gün · 16,8 talep ve 14,0 gün. Küme özeti tablosu üstte, varsayılan grafik kümeye göre renkli Dağılım. Şule Doğan ve Çağrı Kurt Küme 1'dedir.
- **S100. S99'dan sonra "4 küme yap"** → aynı soru 4 kümeyle; ardından "çalışma süresini de ekle" → üç ölçü (`KMeansND`), Kabarcık seçeneği de çıkar.
- **S101. "2026'da benzer takımları olay sayısı ve çalışma süresine göre grupla"** → küme sayısını Qlik seçer, notta yazar.
- **S102. "Çalışanları kümele"** → hangi ölçülere göre olduğu sorulur.
- **S103. "2026'da çalışanları izin gününe göre 4 eşit gruba böl"** → kümeleme DEĞİL, eşit grup (S85).

## 13) Çubuk + çizgi, şelale, kutu grafiği ve ağaç haritası

Yanıtın altındaki **Grafik** düğmesine basın. Tarayıcı son seçilen türü hatırladığından varsayılan yerine o tür açılabilir. Her türü bir kez **Qlik'e gönder** ile de deneyin ve Qlik'teki sayıları chat'tekiyle karşılaştırın.

- **S104. "2026'da talep sayısının 2025'e göre değişimi hangi takımlardan geldi?"** → varsayılan **Şelale**. Son çubuk 2026 toplamıdır (**559**); 2025 çubuğuna takımların farkları eklenince 559 çıkmalıdır. Yanıtta yalnızca fark varsa grafik 0'dan toplam farka gider. Qlik'te waterfall nesnesi, aynı çubuklarla.
- **S105. "2026'da talep sayısı 2025'e göre en çok artan 3 takım"** → Şelale seçilince 3 takım, **Diğerleri** ve toplamlar görünür. Debug panelinde `POST /chart/data` satırı çıkar.
- **S106. "2026'da takımlara göre medyan izin günü"** → varsayılan **Kutu grafiği**; kutu içindeki çizgi tablodaki medyana eşit olmalıdır. Qlik'e gönderilen nesnede iç boyut `IzinNo` olur; kutuların medyanı chat'tekiyle aynı olmalıdır.
- **S107. "2026'da çalışan başına medyan talep sayısı, takımlara göre"** → Kutu grafiği; noktalar çalışanlardır, Qlik'te iç boyut çalışan alanıdır.
- **S108. "2026'da taleplerin %80'ini oluşturan takımlar" ya da "takımlara göre talep sayısı ve kümülatif payı"** → varsayılan **Çubuk + çizgi**: çubuk talep sayısı, çizgi sağ eksende birikimli pay. Qlik'te combo chart.
- **S109. "2026'da çalışanların talep sayısındaki payı"** → 8'den çok kalem olduğundan varsayılan **Ağaç haritası**. Qlik'te treemap.
