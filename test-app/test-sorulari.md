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
Takim ── Calisan ──┐ CalisanNo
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
| `kritk` | **fuzzy** → Oncelik = Kritik (88) | sınırda skor |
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

Not: Her çalışanın her ay `Calisma` kaydı olduğundan 2026'da her çalışan için 11 (çalışan, ay) kombinasyonu vardır. Ortalama = 2026 toplam izni / 11. Set ifadesi iç ve dış toplamaya birlikte uygulandığı için Aggr kombinasyonları 2026 ile sınırlanır. 19 yerine farklı bir sayı gelirse ilk bakılacak yer burasıdır (ör. Aggr kombinasyonları dış set ifadesiyle sınırlanmaz ve 35 aya yayılırsa ortalama = 2026 izni / 35 olur ve sonuç **0** çıkar).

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
- **Veri modeli notu:** Bu test uygulamasında `Oncelik` yalnızca **olaylarda** var; taleplerin önceliği yok. Bu yüzden soru bu uygulamada **boş** sonuç döner (Qlik önceliği talebe Link tablosu üzerinden bağlamaya çalışır ve eşleşen talep yoktur). Ayrım ve plan doğrudur; sayı kontrolü için S22'yi kullanın.
- Öncelik filtresi olmadan ("… 2026 talepleri aylara göre") → toplam **17**: Oca 1, Şub 1, Mar 3, Nis 2, Haz 3, Tem 1, Ağu 1, Eyl 2, Eki 2, Kas 1.

**S22. "2025'te 10 günden fazla hastalık izni kullanan çalışanların 2026'daki yüksek öncelikli olaylarının aylara göre dağılımı"** (S21'in veri modeline uyan hâli: ölçü `OlayNo`)
→ toplam **7**: Oca 2026 1, Nis 2026 1, May 2026 1, Ağu 2026 1, Eyl 2026 2, Kas 2026 1.
Koşul "5 günden fazla" ile → 8 çalışan (1001, 1003, 1004, 1005, 1008, 1020, 1025, 1029), toplam **52**: Oca 7, Şub 5, Mar 4, Nis 5, May 4, Haz 1, Tem 4, Ağu 5, Eyl 6, Eki 5, Kas 6.

### Karışık / uçtan uca

**S20. "Çağrı merkezi kanalından gelen 2026 talepleri kaç?"** → önce `ambiguous` (Takim mı, Talep Kanalı mı). Kullanıcı "kanal" derse `Talep Kanalı = Çağrı Merkezi` → **137** (statüye göre: Tamamlandı 81, Açık 12, İşlemde 16, Beklemede 15, İptal Edildi 13).
