# Test uygulaması: sorular ve beklenen cevaplar

`qlik-test-app.qvs` script'i ile yüklenen uygulama için. Veri deterministik üretildiği için aşağıdaki sayılar her reload'da aynıdır. Beklenen değerler script'teki formüllerin Python ile birebir yeniden hesaplanmasıyla bulundu.

## Nasıl okunur

- Sorular konuya göre gruplandı. Numara sorunun kimliğidir, sırayı göstermez; bir soruyu `S57.` diye aratarak bulabilirsiniz.
- **Beklenen:** gelmesi gereken sayı, liste ya da davranış.
- **Kontrol:** kesin sonuç yazılmadı; cevabın doğru kurulduğunu nasıl anlayacağınız yazılıdır.
- ⏳ Gerçek uygulamada henüz doğrulanmadı. Doğruladığınızda işareti silin.
- Planlar ve "Şöyle anladım" ayrıntıları soruların altında kapalı durur, tıklayınca açılır. Planlar `compile_and_run` için örnektir: LLM farklı ama eşdeğer bir plan üretebilir, önemli olan sayıdır. "Şöyle anladım" cümleleri de birebir aynı olmak zorunda değildir.
- m1, m2 ölçüleri, s1, s2 ara kümeleri, c1 hesapları gösterir. Bu ayrıştırma `assistant.pipeline = "v2"` yolunda oluşur.
- Yeni soru eklerken sıradaki numarayı (**S120**) kullanın ve soruyu ilgili konuya koyun.

## İçindekiler

| Bölüm | Sorular |
|---|---|
| [1. Kurulum ve kontrol](#b1) |  |
| [2. Araç testi: get_metadata](#b2) |  |
| [3. Araç testi: match_values](#b3) |  |
| [4. Tek sayı ve filtreler](#b4) | [S1](#s1), [S2](#s2), [S3](#s3), [S4](#s4), [S5](#s5), [S6](#s6), [S20](#s20), [S51](#s51), [S52](#s52), [S53](#s53), [S118](#s118), [S96](#s96), [S57](#s57), [S69](#s69), [S70](#s70) |
| [5. Kırılım, liste ve trend](#b5) | [S7](#s7), [S8](#s8), [S9](#s9), [S10](#s10), [S45](#s45), [S58](#s58), [S44](#s44), [S61](#s61), [S74](#s74), [S73](#s73) |
| [6. Sıralama ve ilk N](#b6) | [S11](#s11), [S12](#s12), [S54](#s54), [S55](#s55), [S116](#s116) |
| [7. Dönem karşılaştırma ve dönem sırası](#b7) | [S13](#s13), [S14](#s14), [S28](#s28), [S62](#s62), [S110](#s110), [S111](#s111), [S112](#s112), [S113](#s113) |
| [8. Pay ve oran](#b8) | [S15](#s15), [S16](#s16), [S17](#s17), [S27](#s27), [S60](#s60) |
| [9. Ortalama, medyan ve en sık değer](#b9) | [S56](#s56), [S97](#s97), [S114](#s114), [S115](#s115), [S72](#s72) |
| [10. Koşullu sayım ve ara küme](#b10) | [S18](#s18), [S19](#s19), [S50](#s50), [S21](#s21), [S22](#s22), [S71](#s71) |
| [11. İki ölçüyü ya da grubu kıyaslama](#b11) | [S23](#s23), [S24](#s24), [S43](#s43), [S29](#s29), [S25](#s25), [S26](#s26) |
| [12. Bağlam zinciri ve durdurma](#b12) | [S46](#s46), [S47](#s47), [S48](#s48), [S119](#s119) |
| [13. Kaydı olmayanlar ve hariç tutma](#b13) | [S30](#s30), [S49](#s49), [S65](#s65), [S66](#s66), [S67](#s67), [S68](#s68) |
| [14. Hedefler (pivot alanlı tablo)](#b14) | [S31](#s31), [S32](#s32), [S33](#s33) |
| [15. Aralıklar, gruplar ve histogram](#b15) | [S59](#s59), [S83](#s83), [S84](#s84), [S85](#s85), [S86](#s86), [S87](#s87), [S88](#s88), [S89](#s89), [S90](#s90), [S91](#s91), [S92](#s92) |
| [16. "Ayda N" koşulu](#b16) | [S93](#s93), [S98](#s98), [S94](#s94), [S95](#s95) |
| [17. Kümeleme](#b17) | [S99](#s99), [S100](#s100), [S101](#s101), [S102](#s102), [S103](#s103) |
| [18. Grafikler](#b18) | [S104](#s104), [S105](#s105), [S106](#s106), [S107](#s107), [S108](#s108), [S109](#s109) |
| [19. Bilgi soruları](#b19) | [S76](#s76), [S77](#s77), [S78](#s78), [S79](#s79), [S80](#s80), [S81](#s81), [S82](#s82) |
| [20. Ret ve sınır soruları](#b20) | [S34](#s34), [S35](#s35), [S36](#s36), [S37](#s37), [S38](#s38), [S39](#s39), [S40](#s40), [S41](#s41), [S42](#s42), [S117](#s117), [S63](#s63), [S64](#s64), [S75](#s75) |
| [21. Yönlendirme ve tarih biçimi](#b21) |  |
| [22. Numarası değişen sorular](#b22) |  |

<a id="b1"></a>
## 1. Kurulum ve kontrol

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

<a id="b2"></a>
## 2. Araç testi: get_metadata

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

<a id="b3"></a>
## 3. Araç testi: match_values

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

<a id="b4"></a>
## 4. Tek sayı ve filtreler

Plan tipi `kpi`. Değer eşleştirme, yazım hatası, belirsiz değer, dönem ve filtre birleşimleri.

<a id="s1"></a>
### S1. Nolimit takımının 2026'da tamamlanan olay kaydı sayısı kaç?

**Beklenen:** **74**

Statü filtresi olmadan (tüm statüler): **123**.

<details>
<summary>Beklenen plan</summary>

```json
{ "queryType": "kpi", "measures": [{ "field": "OlayNo", "agg": "countDistinct" }],
  "filters": [{ "field": "Takim", "op": "in", "values": ["Nolimit"] },
              { "field": "Statu", "op": "in", "values": ["Tamamlandı"] }],
  "time": { "type": "year", "year": 2026 } }
```

</details>

<a id="s2"></a>
### S2. nolmiit ekibinin 2025 talep sayısı

**Beklenen:** **82**

Not: yazım hatalı

<a id="s3"></a>
### S3. be1001 sicilli çalışanın 2026 izin günü ve olay sayısı

**Beklenen:** İzin günü **9,5**, olay **27**

<a id="s4"></a>
### S4. Kritik öncelikli olayların 2026 ortalama çözüm süresi

**Beklenen:** **23,84 saat** (186 olay, toplam 4433,5 saat). Alan yorumsuz olduğu için varsayılan agg `sum` gelir; planlayıcının "ortalama" kelimesinden `agg: "avg"` seçmesi gerekir. `sum` seçerse sonuç 4433,5 olur.

<a id="s5"></a>
### S5. Nolimit tarifeleriyle ilgili 2026 olay sayısı

**Beklenen:** **188** (Nolimit 20GB Faturalı Tarife 95 + Nolimit Gençlik Paketi 93), `Tarife like *Nolimit*`.

<a id="s6"></a>
### S6. 2026'da açık olay sayısı

**Beklenen:** soru belirsizdir; servis `ambiguous` dönmeli. Statu = Açık: **76**. StatuGrubu = Açık: **224**. Kapalı grup: **521**.

<a id="s20"></a>
### S20. Çağrı merkezi kanalından gelen 2026 talepleri kaç?

**Beklenen:** önce `ambiguous` (Takim mı, Talep Kanalı mı). Kullanıcı "kanal" derse `Talep Kanalı = Çağrı Merkezi` → **137** (statüye göre: Tamamlandı 81, Açık 12, İşlemde 16, Beklemede 15, İptal Edildi 13).

<a id="s51"></a>
### S51. Mart 2026'dan beri gelen talep sayısı

**Beklenen:** dönem yalnızca `from` (`>=01.03.2026`) → **458**.

<a id="s52"></a>
### S52. 2026'da Haziran sonuna kadar gelen talep sayısı

**Beklenen:** `from 2026-01-01`, `to 2026-06-30` → **306**.

<a id="s53"></a>
### S53. Takımı boş olan talep sayısı

**Beklenen:** filtre `empty`: `[TalepNo]=E({1<[Takim]={"*"}>} [TalepNo])`. Test uygulamasında takımı boş talep yok, beklenen **0** (sorgu hatasız dönmeli). "Takımı dolu olan" → `[Takim]={"*"}`.

<a id="s118"></a>
### S118. Kurumsal ile başlayan / kurumsal ile biten segmentler

**Beklenen:** mock uygulama `demo-kanal`, Segment alanı: "kurumsal ile başlayan" → `Kurumsal*` (Kurumsal Altın, Kurumsal Gümüş), "kurumsal ile biten" → `*Kurumsal` (Bayi Kurumsal).

<a id="s96"></a>
### S96. Yüksek, orta ve düşük öncelikli olaylar ⏳

**Beklenen:** sınıflama DEĞİL, değer filtresi (Olay Önceliği).

<a id="s57"></a>
### S57. 2026'da kritik öncelikli veya Nolimit takımına ait olay sayısı ⏳

**Kontrol:** Kritik olaylar + Nolimit olayları − ikisi birden olanlar

<a id="s69"></a>
### S69. 2026'da Nolimit'in kritik olayları hariç kaç olay var? ⏳

**Kontrol:** 2026 olay sayısı − 2026 kritik Nolimit olayları

<a id="s70"></a>
### S70. 2026'da kritik ya da Nolimit'e ait ama ikisi birden olmayan olay sayısı ⏳

**Kontrol:** Kritik olaylar + Nolimit olayları − 2 × ikisi birden olanlar

<a id="b5"></a>
## 5. Kırılım, liste ve trend

Plan tipi `grouped`.

<a id="s7"></a>
### S7. Takım bazında 2026 izin günü ve çalışma süresi

**Beklenen:**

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

<details>
<summary>Beklenen plan</summary>

```json
{ "queryType": "grouped", "measures": ["IzinGun", "CalismaSaat"], "dimensions": ["Takim"], "time": { "type": "year", "year": 2026 } }
```

</details>

<a id="s8"></a>
### S8. 2026 aylık talep sayısı (trend)

**Beklenen:**

| Oca | Şub | Mar | Nis | May | Haz | Tem | Ağu | Eyl | Eki | Kas |
|---|---|---|---|---|---|---|---|---|---|---|
| 50 | 51 | 52 | 51 | 53 | 49 | 50 | 51 | 49 | 51 | 52 |

<details>
<summary>Beklenen plan</summary>

`dimensions: [{"field":"Tarih","timeGrain":"month"}]`

</details>

<a id="s9"></a>
### S9. 2026 çeyrek bazında olay sayısı

**Beklenen:** Ç1 **203**, Ç2 **201**, Ç3 **202**, Ç4 **139** (Ç4 yalnızca Ekim-Kasım).

Not: `Ceyrek` alanı ya da `timeGrain: quarter`

<a id="s10"></a>
### S10. 2026 izin türlerine göre izin günü

**Beklenen:** Yıllık İzin **82**, Mazeret İzni **109**, Hastalık İzni **98,5**, Ücretsiz İzin **87**.

<a id="s45"></a>
### S45. 2026 Ocak'ta günlük Nolimit olay sayısı

**Beklenen:** gün değerleri `01.01.2026` biçiminde.

Not: timeGrain day

<a id="s58"></a>
### S58. 2026'da en çok talep haftanın hangi günü geliyor? ⏳

**Kontrol:** 7 satıra kadar gün kırılımı, en yüksek gün cevapta

<a id="s44"></a>
### S44. Ayşe Yılmaz'ın işe giriş tarihi

**Beklenen:** boyut `=Date([İşe Giriş Tarihi], 'DD MMMM YYYY')` → **15 Mart 2018**.

<a id="s61"></a>
### S61. Her çalışanın son talebinin durumu ⏳

**Kontrol:** `FirstSortedValue`; aynı gün iki farklı statü varsa boş

<a id="s74"></a>
### S74. Her çalışanın sondan ikinci talebinin durumu ⏳

**Kontrol:** Son iki talebi aynı günde olan çalışanlarda boş

<a id="s73"></a>
### S73. Her takımın çalışanlarını tek hücrede listele ⏳

**Kontrol:** Takım başına virgülle ayrılmış liste

<a id="b6"></a>
## 6. Sıralama ve ilk N

Plan tipi `topN`.

<a id="s11"></a>
### S11. 2025'te en çok izin kullanan 3 çalışan

**Beklenen:**

1. Gökçe Ateş (İş Zekâsı) **25,5**
2. İsmail Güneş (Bireysel Destek) **23**
3. Elif Şahin (Nolimit) **22,5**

(4. Fatma Koç 21. 5. sırada 20 günle üç kişi eşit olduğu için top-5 yerine top-3 kullanıldı.)

<details>
<summary>Beklenen plan</summary>

```json
{ "queryType": ["grouped", "topN"], "measures": ["IzinGun"], "dimensions": ["Calisan"], "topN": 3, "time": { "type": "year", "year": 2025 } }
```

</details>

<a id="s12"></a>
### S12. 2026'da en az olay kaydı olan 3 takım

**Beklenen:**

1. İş Zekâsı **91**
2. Ağ Operasyon **97**
3. Bireysel Destek **99**

<details>
<summary>Beklenen plan</summary>

`"sort": {"by":"measure","direction":"asc"}`

</details>

<a id="s54"></a>
### S54. Her bölgede en çok talep açan 3 takım ⏳

**Kontrol:** Bölge başına en fazla 3 takım (eşitlikte daha fazla olabilir), bölge içinde çoktan aza

<a id="s55"></a>
### S55. 2026'da Nolimit takımı olay sayısında kaçıncı sırada? ⏳

**Kontrol:** Sıra + sıralanan takım sayısı. Karşılaştırın: "2026'da takımlara göre olay sayısı" listesindeki yeri

<a id="s116"></a>
### S116. 2026'da en çok talep açan 3 takım ve diğerleri ⏳

**Kontrol:** 3 takım + sonda "Diğerleri"; her talep tek takıma bağlıysa 4 satırın toplamı **559**

<a id="b7"></a>
## 7. Dönem karşılaştırma ve dönem sırası

Plan tipi `timeCompare`; kümülatif, hareketli ortalama ve art arda artış.

<a id="s13"></a>
### S13. Bu yıl talep sayısı geçen yılın aynı dönemine göre ne kadar arttı?

**Beklenen:** Güncel **559**, önceki **445**, fark **+114**, değişim **%25,6**

Tam yıl karşılaştırması (`time: {type:"year", year:2026}`): 2026 **559**, 2025 **489** (Aralık 2025 dahil), fark **+70**, **%14,3**.

Not: YTD vs PYTD, anchor=max=30.11.2026

<details>
<summary>Beklenen plan</summary>

```json
{ "queryType": "timeCompare", "measures": ["TalepNo"], "time": { "type": "YTD" },
  "compare": { "shift": { "unit": "year", "n": 1 } } }
```

</details>

<a id="s14"></a>
### S14. Geçen yıla göre olay sayısı en çok artan 3 takım

**Beklenen:**

| Takım | 2026 | 2025 | Fark | % |
|---|---|---|---|---|
| Kurumsal Satış | 106 | 79 | +27 | %34,2 |
| Faturalama | 105 | 81 | +24 | %29,6 |
| Nolimit | 123 | 109 | +14 | %12,8 |

Diğerleri: Ağ Operasyon +10, Çağrı Merkezi +9, Bireysel Destek +7, İş Zekâsı −1 (azalan tek takım; "azalan takımlar" sorusu için).

Not: 2026 vs 2025 tam yıl

<details>
<summary>Beklenen plan</summary>

```json
{ "queryType": ["grouped", "timeCompare", "topN"], "measures": ["OlayNo"], "dimensions": ["Takim"],
  "time": { "type": "year", "year": 2026 }, "compare": { "shift": { "unit": "year", "n": 1 } },
  "sort": { "by": "measure", "on": "diff", "direction": "desc" }, "topN": 3 }
```

</details>

<a id="s28"></a>
### S28. Bölgelere göre 2026 talep sayısının 2025'e göre değişim yüzdesi

**Beklenen:** Akdeniz 96 / 86 = **%11,6**, Doğu Anadolu 73 / 65 = **%12,3**, Ege 152 / 128 = **%18,8**, Marmara 162 / 143 = **%13,3**, İç Anadolu 76 / 67 = **%13,4**.

<details>
<summary>Beklenen ayrıştırma ve plan</summary>

m1 = 2026 talep sayısı, m2 = 2025 talep sayısı, c1 = (m1 − m2) / m2 (`pct`).

</details>

<a id="s62"></a>
### S62. 2026'da 2025'e göre talep artışı en çok hangi takımlardan geldi? ⏳

**Kontrol:** Takım, iki yıl, fark, katkı; katkıların toplamı %100

<a id="s110"></a>
### S110. 2026'da aylık kümülatif talep sayısı ⏳

**Kontrol:** Aylık talep + kümülatif kolon. Son ayın kümülatifi 2026 toplamına (**559**) eşit. Hesap Qlik ifadesidir, grafik olarak gönderilebilir

<a id="s111"></a>
### S111. 2026'da aylık talep sayısı ve 3 aylık hareketli ortalaması ⏳

**Kontrol:** Ocak ve Şubat'ta hareketli ortalama boş; Mart = Ocak, Şubat ve Mart'ın ortalaması

<a id="s112"></a>
### S112. 2026'da her ay bir önceki aya göre talep sayısı değişimi ⏳

**Kontrol:** Ocak boş; diğer aylarda ay ile önceki ayın farkı

<a id="s113"></a>
### S113. Art arda 3 ay talep sayısı artan çalışanlar ⏳

**Kontrol:** Çalışan listesi. Not: 3 artış = 4 ay boyunca kesintisiz artış; kaydı olmayan ay 0

<a id="b8"></a>
## 8. Pay ve oran

Plan tipi `ratio`.

<a id="s15"></a>
### S15. 2026'da takımların toplam izin günündeki payı

**Beklenen:** Kurumsal Satış **%17,00**, Çağrı Merkezi **%16,47**, Nolimit **%16,20**, Bireysel Destek **%14,48**, Ağ Operasyon **%12,35**, Faturalama **%11,82**, İş Zekâsı **%11,69**

Not: `ratio.kind: share`, toplam 376,5

<a id="s16"></a>
### S16. Nolimit'in 2026 toplam olay sayısı içindeki payı

**Beklenen:** 123 / 745 = **%16,51**

<details>
<summary>Beklenen plan</summary>

```json
{ "queryType": "ratio", "measures": ["OlayNo"], "filters": [{ "field": "Takim", "values": ["Nolimit"] }],
  "time": { "type": "year", "year": 2026 }, "ratio": { "kind": "share", "excludeFilterFields": ["Takim"] } }
```

</details>

<a id="s17"></a>
### S17. Takım bazında 2026 izin günü / çalışma saati oranı

**Beklenen:** Kurumsal Satış **0,00907**, Bireysel Destek **0,00780**, Çağrı Merkezi **0,00701**, Nolimit **0,00687**, Ağ Operasyon **0,00668**, Faturalama **0,00638**, İş Zekâsı **0,00617**

Not: `ratio.kind: divide`

<a id="s27"></a>
### S27. Takımlara göre 2026 yüksek öncelikli talep sayısının toplam talep sayısına oranı

**Beklenen:** Nolimit 21/87 = **%24,1**, Kurumsal Satış 23/75 = **%30,7**, Bireysel Destek 21/76 = **%27,6**, Ağ Operasyon 14/73 = **%19,2**, Faturalama 19/77 = **%24,7**, Çağrı Merkezi 22/96 = **%22,9**, İş Zekâsı 20/75 = **%26,7**. Toplam 140/559 = %25,0.

<details>
<summary>Beklenen ayrıştırma ve plan</summary>

m1 = 2026 yüksek öncelikli talep sayısı, m2 = 2026 talep sayısı, c1 = m1 / m2 (`calcs kind ratio`), sonuç takımlara göre c1 (m1 ve m2 de gösterilebilir).

</details>

<a id="s60"></a>
### S60. 2026'da taleplerin %80'i hangi takımlardan geliyor? ⏳

**Kontrol:** Çoktan aza takımlar; son satırın kümülatif payı ilk kez %80'e ulaşır ya da geçer

<a id="b9"></a>
## 9. Ortalama, medyan ve en sık değer

<a id="s56"></a>
### S56. 2026'da takım başına ortalama talep sayısı / aylık ortalama talep sayısı ⏳

**Beklenen:** Tek sayı: 559 / 7 takım = **79,9** / 559 / 11 ay = **50,8**. Notta kaça bölündüğü yazar

<a id="s97"></a>
### S97. Ocak 2026'da çalışan başına ortalama talep sayısı ⏳

**Beklenen:** 50 / 30 = **1,67**; talebi olmayan 3 çalışan 0 sayılır, notta 30'a bölündüğü yazar. Devamında "yalnızca talebi olan çalışanlara göre" → 50 / 27 = **1,85**.

<a id="s114"></a>
### S114. 2026'da takımlara göre medyan izin günü ⏳

**Kontrol:** `Median([IzinGun])`, takım başına bir satır

<a id="s115"></a>
### S115. 2026'da çalışan başına medyan talep sayısı ⏳

**Kontrol:** `Median(Aggr(…, [CalisanNo]))`, tek sayı. "başına" yazılmazsa neyin başına olduğu sorulur

<a id="s72"></a>
### S72. 2026'da her takımda en sık görülen olay önceliği ⏳

**Kontrol:** Takım başına tek öncelik; eşitlikte boş. Karşılaştırın: takım ve önceliğe göre olay sayısı

<a id="b10"></a>
## 10. Koşullu sayım ve ara küme

Plan tipi `nested` ve `steps`.

<a id="s18"></a>
### S18. 2026'da aylık ortalama izni 1 günden fazla olan çalışan sayısı

**Beklenen:** **19**. Koşul > 1,5 için → **3** (Şule Doğan 22,5; Emre Aydın 18; Çağrı Kurt 18 gün / 11 ay).

Not: İzin kullanılmayan ay 0 sayılır; bölen 2026'da izin kaydı bulunan ay sayısıdır. Ortalama = 2026 toplam izni / 11. Set ifadesi iç ve dış toplamaya birlikte uygulandığı için Aggr kombinasyonları 2026 ile sınırlanır. 19 yerine farklı bir sayı gelirse ilk bakılacak yer burasıdır (ör. Aggr kombinasyonları dış set ifadesiyle sınırlanmaz ve 35 aya yayılırsa ortalama = 2026 izni / 35 olur ve sonuç **0** çıkar).

<details>
<summary>Beklenen plan</summary>

```json
{ "queryType": "nested", "time": { "type": "year", "year": 2026 },
  "nested": { "inner": { "field": "IzinGun", "agg": "sum", "by": ["CalisanNo", "YilAy"] },
              "outerAgg": "avg", "condition": { "op": ">", "value": 1 },
              "result": { "field": "CalisanNo", "agg": "countDistinct" } } }
```

</details>

<a id="s19"></a>
### S19. 2026'da 76'dan fazla talep açan takım sayısı

**Beklenen:** **3** (Çağrı Merkezi 96, Nolimit 87, Faturalama 77). Sınırda: Bireysel Destek 76, Kurumsal Satış 75, İş Zekâsı 75, Ağ Operasyon 73.

<details>
<summary>Beklenen plan</summary>

```json
{ "queryType": "nested", "time": { "type": "year", "year": 2026 },
  "nested": { "inner": { "field": "TalepNo", "agg": "countDistinct", "by": ["Takim"] },
              "condition": { "op": ">", "value": 76 } } }
```

</details>

<a id="s50"></a>
### S50. 2026'da talep sayısı 15 ile 17 arasında olan çalışanlar

**Beklenen:** koşul `between` (sınırlar dahil) → **9 çalışan**: Zeynep Demir, Emre Aydın, Burak Arslan, Hakan Aslan, Merve Çetin, Ebru Erdoğan, Nur Acar, Gökçe Ateş, Barış Kara.

<a id="s21"></a>
### S21. 2025'te 10 günden fazla hastalık izni kullanan çalışanlarım 2026 yılındaki yüksek öncelikli talepleri karşılamalarının aylara göre dağılımı nedir?

**Beklenen:** toplam **2** (Mar 2026 1, Nis 2026 1), filtre `TalepOnceligi = Yüksek` ise.

- s1 → yalnızca **Barış Kara (1029)**, 10,5 gün. Sınır testi: Emre Aydın (1008) tam **10** gün, `>` olduğu için dışarıda kalır (`>=` ile 2 çalışan).
- Ana filtre (`Oncelik = Yüksek`) s1 adımına **aktarılmamalı** (servis varsayılanı `steps.inheritFilters: false`). Aktarılırsa izin adımı boş küme döner.
- **Veri modeli notu:** `Oncelik` olayların önceliğidir (etiketi "Olay Önceliği"). Talepler için ayrı alan `TalepOnceligi` ("Talep Önceliği") vardır ve aynı değerleri taşır. Doğru filtre `TalepOnceligi = Yüksek` → toplam **2**: Mar 2026 1, Nis 2026 1. `Oncelik = Yüksek` yazılırsa sonuç **boş** döner (Qlik olay önceliğini talebe Link üzerinden bağlamaya çalışır ve eşleşen talep yoktur).
- Öncelik filtresi olmadan ("… 2026 talepleri aylara göre") → toplam **17**: Oca 1, Şub 1, Mar 3, Nis 2, Haz 3, Tem 1, Ağu 1, Eyl 2, Eki 2, Kas 1.

<details>
<summary>Beklenen ayrıştırma ve plan</summary>

ara küme s1 = 2025'te `IzinTuru = Hastalık İzni` izin günü toplamı > 10 olan `CalisanNo`'lar. Ana soru = bu çalışanların 2026 talep sayısı (`TalepNo`), `YilAy` kırılımı, ana filtre `Oncelik = Yüksek`. Aşağıdaki planda filtre soruda geçtiği gibi `Oncelik` yazılıdır; doğru alan `TalepOnceligi`'dir (bkz. veri modeli notu).

```json
{ "queryType": ["grouped", "steps"],
  "measures": [{ "field": "TalepNo", "agg": "countDistinct" }], "dimensions": ["YilAy"],
  "filters": [{ "field": "Oncelik", "op": "in", "values": ["Yüksek"] }], "time": { "type": "year", "year": 2026 },
  "steps": [{ "id": "s1", "field": "CalisanNo", "filters": [{ "field": "IzinTuru", "op": "in", "values": ["Hastalık İzni"] }],
              "time": { "type": "year", "year": 2025 }, "measure": { "field": "IzinGun", "agg": "sum" },
              "condition": { "op": ">", "value": 10 }, "filterFrom": [] }],
  "filterFrom": [{ "step": "s1", "op": "in" }] }
```

</details>

<a id="s22"></a>
### S22. 2025'te 10 günden fazla hastalık izni kullanan çalışanların 2026'daki yüksek öncelikli olaylarının aylara göre dağılımı

**Beklenen:** toplam **7**: Oca 2026 1, Nis 2026 1, May 2026 1, Ağu 2026 1, Eyl 2026 2, Kas 2026 1.

Koşul "5 günden fazla" ile → 8 çalışan (1001, 1003, 1004, 1005, 1008, 1020, 1025, 1029), toplam **52**: Oca 7, Şub 5, Mar 4, Nis 5, May 4, Haz 1, Tem 4, Ağu 5, Eyl 6, Eki 5, Kas 6.

Not: S21'in veri modeline uyan hâli: ölçü `OlayNo`

<a id="s71"></a>
### S71. 2026'da hastalık izni kullanan ya da kritik olayı olan ama ikisi birden olmayan çalışanlar ⏳

**Kontrol:** İki kümeden yalnız birinde olan çalışanlar

<a id="b11"></a>
## 11. İki ölçüyü ya da grubu kıyaslama

Her ölçü kendi dönemi ve filtresiyle ayrılmalı, ilişki kimlikle (m1 > m2) yazılmalıdır.

Talep önceliği dağılımı: 2026 → Düşük 142, Orta 142, Yüksek 140, Kritik 135 (toplam 559). 2025 → Yüksek 125, Orta 124, Kritik 122, Düşük 118.

<a id="s23"></a>
### S23. 2026 yılında düşük öncelikli taleplerinin sayısı 2025 yılındaki yüksek öncelikli taleplerinin sayısından fazla olan çalışanların bölgeleri

**Beklenen:** s1 = **11 çalışan**: Ayşe Yılmaz 5>4, Elif Şahin 7>3, Şule Doğan 5>4, Emre Aydın 6>2, Çağrı Kurt 5>3, Selin Özdemir 7>1, Serkan Polat 6>2, Ebru Erdoğan 5>3, Uğur Şimşek 4>1, Cem Bulut 6>2, Barış Kara 6>1.

Bölgeler (**5**): Akdeniz, Doğu Anadolu, Ege, Marmara, İç Anadolu (çalışan sayısı: Marmara 4, Ege 3, Akdeniz 2, İç Anadolu 1, Doğu Anadolu 1).

Kontrol: Öncelik filtresi `Oncelik` (olay önceliği) alanına bağlanırsa her iki ölçü 0 olur ve sonuç **boş** döner. "düşük" değeri m1'e, "yüksek" değeri m2'ye, 2026 m1'e, 2025 m2'ye bağlanmalıdır; ters bağlanırsa kod doğrulaması `VALUE_MISPLACED` / `TIME_MISPLACED` verir ve yapılandırıcı bir kez yeniden çağrılır.

<details>
<summary>Beklenen ayrıştırma ve plan</summary>

Şöyle anladım:
- m1 (ölçü): 2026 yılında düşük öncelikli talep sayısı
- m2 (ölçü): 2025 yılında yüksek öncelikli talep sayısı
- s1 (küme): m1 > m2 olan çalışanlar
- Sonuç: s1'deki çalışanların bölgeleri

Plan özeti: `measures` m1 (TalepNo, `TalepOnceligi = Düşük`, 2026) ve m2 (TalepNo, `TalepOnceligi = Yüksek`, 2025), ikisi de gizli (`show: []`). `steps` s1: `field CalisanNo`, `measureRef m1`, `condition {op ">", right "m2"}`. Ana sorgu: `dimensions [Bolge]`, `filterFrom [s1]`, ölçü yok (gizli yardımcı ölçü).

</details>

<a id="s24"></a>
### S24. 2026'daki düşük öncelikli talep sayısı 2025'teki yüksek öncelikli talep sayısını geçen çalışanları iki sayıyla birlikte listele

**Beklenen:** Aynı s1 (11 çalışan), `dimensions [Calisan]`, `show [m1, m2]`. Toplamlar: m1 **62**, m2 **26**.

<a id="s43"></a>
### S43. 2026'da düşük öncelikli talep sayısı 2025'tekinden fazla olan çalışanların bölgeleri

**Beklenen:** s1 = **16 çalışan**; bölgeler (**5**): Akdeniz 2, Doğu Anadolu 3, Ege 4, Marmara 5, İç Anadolu 2 (çalışan sayısı).

Kontrol: "Düşük" m2'ye aktarılmazsa m2 tüm 2025 talepleri olur ve sonuç hatalı biçimde boşalır.

Not: kıyaslanan taraf filtreyi miras alır

<details>
<summary>Beklenen ayrıştırma ve plan</summary>

Şöyle anladım:
- m1 (ölçü): 2026 yılında düşük öncelikli talep sayısı
- m2 (ölçü): m1'in 2025 yılındaki değeri
- s1 (küme): m1 > m2 olan çalışanlar
- Sonuç: s1'deki çalışanların bölgeleri

m2 = `base: m1` → `TalepNo`, `TalepOnceligi = Düşük` m1'den gelir, dönem 2025.

</details>

<a id="s29"></a>
### S29. 2026'da Nolimit takımının düşük öncelikli talepleri yüksek öncelikli taleplerinden fazla mı?

**Beklenen:** **Evet**: 22 > 21.

<details>
<summary>Beklenen ayrıştırma ve plan</summary>

m1 = Nolimit 2026 düşük öncelikli talep sayısı, m2 = Nolimit 2026 yüksek öncelikli talep sayısı, `check {kind compare, left m1, op ">", right m2}`. "Nolimit" ve 2026 her iki ölçüye ortaktır (sonuç cümlesine bağlanır).

</details>

<a id="s25"></a>
### S25. 2026'da talep sayısı kendi takımının ortalamasının üzerinde olan çalışanlar

**Beklenen:** **14 çalışan**: Nolimit (ort. 17,4): Ayşe Yılmaz 19, Mehmet Kaya 18, Elif Şahin 20 · Kurumsal Satış (18,75): Mustafa Yıldız 20, Şule Doğan 20 · Bireysel Destek (19): Fatma Koç 21, Çağrı Kurt 22 · Ağ Operasyon (18,25): Selin Özdemir 21, Oğuz Kılıç 20 · Faturalama (19,25): Serkan Polat 23 · Çağrı Merkezi (19,2): Esra Tekin 22, Cem Bulut 20 · İş Zekâsı (18,75): İlker Uçar 19, Özge Tunç 23.

<details>
<summary>Beklenen ayrıştırma ve plan</summary>

Şöyle anladım:
- m1 (ölçü): 2026 yılında talep sayısı
- s1 (küme): m1, kendi takımının ortalamasından büyük olan çalışanlar
- Sonuç: s1'deki çalışanlar

Plan özeti: s1 `condition {op ">", group {field Takim, agg avg}}` → `m1 > Avg(TOTAL <Takim> Aggr(m1, CalisanNo, Takim))`.

</details>

<a id="s26"></a>
### S26. 2026'da talep sayısı ortalamanın üzerinde olan çalışanlar

**Beklenen:** seviye yazılmadığı için **soru sorulmaz**, ortalama boyutsuz (tüm veri) hesaplanır: `m1 > Avg(TOTAL Aggr(m1, CalisanNo))`. 2026 ortalaması 559 / 30 = **18,63** → **15 çalışan**: Serkan Polat 23, Özge Tunç 23, Çağrı Kurt 22, Esra Tekin 22, Fatma Koç 21, Selin Özdemir 21, Elif Şahin 20, Mustafa Yıldız 20, Şule Doğan 20, Oğuz Kılıç 20, Cem Bulut 20, Ayşe Yılmaz 19, Derya Yıldırım 19, Uğur Şimşek 19, İlker Uçar 19. ("Kendi takımının ortalaması" denirse S25.)

<a id="b12"></a>
## 12. Bağlam zinciri ve durdurma

İlişkili soru parçacıkları, aksi söylenmedikçe dayandıkları ölçünün filtresini, dönemini ve kırılımını alır. Miras alınan kısımlar "Şöyle anladım"da `↳` ile ayrıca görünür; soru sorulmaz.

<a id="s46"></a>
### S46. 2026 1. çeyrekte mobil kanaldan gelen talep sayısı takım bazında 2. çeyreğe göre daha fazla olan takımların talep sayılarını göster

**Beklenen** (4 takım):

| Takım | Ç1 mobil | Ç2 mobil | Fark |
|---|---:|---:|---:|
| Nolimit | 7 | 4 | 3 |
| Ağ Operasyon | 7 | 3 | 4 |
| Faturalama | 6 | 4 | 2 |
| İş Zekâsı | 8 | 2 | 6 |

Yanlış okumanın işareti: sonuçta tüm zamanlar/tüm kanallar talep sayısı (Nolimit 241, Ağ Operasyon 187, Faturalama 188, İş Zekâsı 183) görünüyorsa miras uygulanmamıştır.

<details>
<summary>Beklenen ayrıştırma ve plan</summary>

- Ayrıştırma: m1 "2026 yılının 1. çeyreğinde mobil kanaldan gelen talep sayısı" · m2 "m1'in 2. çeyrekteki değeri" · s1 "m1 > m2 olan takımlar" · r "s1'deki takımlar için takım bazında m1".
- Miras: m2 → Talep Kanalı = Mobil Uygulama, dönem 2026-04-01…2026-06-30 (yıl m1'den). Sonuçta m1 kendi bağlamıyla (mobil, 2026 Ç1); kıyas yapıldığı için Ç2 ve Fark sütunları da eklenir.

</details>

<a id="s47"></a>
### S47. S46'yı "tüm kanallarda" ile sorma

**Beklenen:** kanal filtresi yok; Nolimit 24/21, Faturalama 22/19, İş Zekâsı 23/21.

Soru: "… 2026 1. çeyrekte talep sayısı tüm kanallarda 2. çeyreğe göre …"

<a id="s48"></a>
### S48. 2026 1. çeyrekte mobil talep sayısı 2025 yılındakinden fazla olan takımlar

**Beklenen:** m2 dönemi 2025-01-01…2025-03-31 olur (çeyrek m1'den, yıl kendisi).

<a id="s119"></a>
### S119. Durdur + düzelt: S46'yı durdurup "hayır, tüm kanallarda" yazma

**Beklenen:** S46'yı sorup "Şöyle anladım" göründükten sonra **Durdur**'a basın, ardından "hayır, tüm kanallarda" yazın. Soru tamamlayıcı durdurulan soruyla birleştirir ("Anlaşılan soru: … tüm kanallarda …") ve S47 sonucu gelir.

<a id="b13"></a>
## 13. Kaydı olmayanlar ve hariç tutma

S65-S68'de küme her zaman sorudaki kayda bağlanır (`[OlayNo]={"*"}`) ve dönem yalnızca kayda uygulanır, listelenen üyelere uygulanmaz.

<a id="s30"></a>
### S30. 2025'te hastalık izni kullanan ama 2026'nın ilk çeyreğinde yüksek öncelikli talebi olmayan çalışanlar

**Beklenen:** **3 çalışan**: Burak Arslan, Hakan Aslan, Ebru Erdoğan.

<details>
<summary>Beklenen ayrıştırma ve plan</summary>

s1 = 2025'te hastalık izni kullanan çalışanlar (23 kişi), s2 = 2026 Ocak–Mart yüksek öncelikli talebi olan çalışanlar; sonuç: s1'de olup s2'de olmayan çalışanlar (`from [{s1,in},{s2,not_in}]`). Dönem `range 2026-01-01 – 2026-03-31`.

</details>

<a id="s49"></a>
### S49. Ocak 2026'da hiç kritik olayı olmayan çalışanlar

**Beklenen:** s1 "Ocak 2026'da kritik öncelikli olayı olan çalışanlar", r "s1'de olmayan çalışanlar" (`[CalisanNo]-=P(…)`, Qlik E() karşılığı) → **13 çalışan**: Mehmet Kaya, Elif Şahin, Emre Aydın, Burak Arslan, Selin Özdemir, Oğuz Kılıç, Serkan Polat, Büşra Korkmaz, Uğur Şimşek, Esra Tekin, Nur Acar, Gökçe Ateş, Barış Kara.

<a id="s65"></a>
### S65. 6-8 Kasım 2026 arasında olay kaydı olmayan bölgeler

**Beklenen:** **Akdeniz, Doğu Anadolu**. İki bölgenin de o günlerde talebi vardır; cevap boş geliyorsa olay yerine herhangi bir kayda bakılıyordur.

<a id="s66"></a>
### S66. Haziran 2026'da Nolimit takımında hiç talep almamış çalışanlar

**Beklenen:** **Ayşe Yılmaz, Zeynep Demir**. Başka takımlardan isim (Şule Doğan, Tolga Aksoy …) geliyorsa takım filtresi sonuca değil kayda yazılmıştır.

<a id="s67"></a>
### S67. Haziran 2026'da olay kaydı olmayan çalışan sayısı

**Beklenen:** **3** (Cem Bulut, İlker Uçar, Barış Kara).

<a id="s68"></a>
### S68. Haziran 2026'da kaydı olmayan çalışanlar

**Beklenen:** hangi kayıt olduğu söylenmediği için sorulur (Olay Sayısı, Talep Sayısı …).

<a id="b14"></a>
## 14. Hedefler (pivot alanlı tablo)

<a id="s31"></a>
### S31. Nolimit takımının olay kapatma hedefi ne?

**Beklenen:** `Hedefler` tablo yorumunda `pivot=HedefTipi,Senaryo`; servis bunu tablodaki ölçüye (`HedefDeger`) uygular (get_metadata'da `HedefDeger` için `pivot` görünmeli). HedefTipi seçildi, **Senaryo seçilmedi** → **clarify**: "Bu ölçü için hangi Senaryo değerini kastettiniz?" seçenekler: Bütçe, Revize. "Bütçe" → **250**, "Revize" → **270**.

<a id="s32"></a>
### S32. Takımlara göre bütçe senaryosundaki talep karşılama hedefleri

**Beklenen:** iki pivot alanı da tek değer → çalışır: Nolimit 90, Kurumsal Satış 80, Bireysel Destek 85, Ağ Operasyon 70, Faturalama 88, Çağrı Merkezi 110, İş Zekâsı 75 (toplam 598).

<a id="s33"></a>
### S33. Takımların hedefleri

**Beklenen:** HedefTipi ve Senaryo seçilmedi → clarify (önce Hedef Tipi). Hedef Tipi ve Senaryo kırılım (boyut) olarak istenirse ("takım, hedef tipi ve senaryoya göre hedefler") soru sorulmaz.

<a id="b15"></a>
## 15. Aralıklar, gruplar ve histogram

Beklenen sayılar script'in veri üretimi Python'da aynen yürütülerek bulundu; gerçek Engine'de henüz doğrulanmadı. 2026'da 30 çalışanın hepsinin izni vardır (toplam 376,5 gün).

<a id="s59"></a>
### S59. 2026'da 0-5, 6-10, 10+ gün izin kullanan çalışanların dağılımı ⏳

**Beklenen:** ≤ 5 **0**, > 5 – 10 **9**, > 10 **21** (boş aralık da görünür; toplam 30)

<a id="s83"></a>
### S83. Ocak 2026'da 1, 2, 3 kez talep açan kaç çalışan var? ⏳

**Beklenen:** 1 kez **11**, 2 kez **10**, 3 kez **5**. (4 kez açan 1 kişi tabloda yoktur, notta belirtilir.)

<a id="s84"></a>
### S84. Ocak 2026'da 1, 2, 3 ve üzeri kez talep açan kaç çalışan var? ⏳

**Beklenen:** 11, 10, "3 ve üzeri" **6**.

<a id="s85"></a>
### S85. 2026'da çalışanları izin gününe göre 4 eşit gruba böl, grupların talep sayısını göster ⏳

**Beklenen:** sınırlar 9,625 / 12,25 / 14,875; talep sayısı 1. grup **160**, 2. grup **121**, 3. grup **133**, 4. grup **145** (toplam 559). Grupların çalışan sayısı 8, 7, 7, 8.

<a id="s86"></a>
### S86. 2026'da çalışanları izin gününe göre yüksek, orta, düşük diye ayır ⏳

**Beklenen:** Yüksek (> 14) **9**, Orta (> 10,5 – 14) **10**, Düşük (≤ 10,5) **11**.

<a id="s87"></a>
### S87. 2026'da izin günü ortalamanın üstünde ve altında olan çalışanların talep sayısını karşılaştır ⏳

**Beklenen:** sınır **12,55**; üstü 13 çalışan **249** talep, altı 17 çalışan **310** talep.

<a id="s88"></a>
### S88. 2026'da izin gününe göre en üst %10'luk dilimdeki çalışanlar ⏳

**Beklenen:** eşik 16,65; Şule Doğan **22,5**, Çağrı Kurt **18**, Emre Aydın **18**.

<a id="s89"></a>
### S89. 2026'da çalışanların izin günlerinin histogramı ⏳

**Beklenen:** genişlik 2 seçilir; 4 – 6'dan 22 – 24'e **1, 1, 6, 4, 7, 6, 2, 2, 0, 1**. 20 – 22 aralığı 0 ile görünmelidir. Grafik varsayılanı Histogram.

<a id="s90"></a>
### S90. S89'dan sonra "5'er gün yap" ⏳

**Beklenen:** 5 – 10 **8**, 10 – 15 **14**, 15 – 20 **7**, 20 – 25 **1**.

<a id="s91"></a>
### S91. 2026'da ortalama aylık izin kullanımlarının dağılımı ⏳

**Beklenen:** genişlik 0,2; 0,4 – 0,6'dan 2 – 2,2'ye **1, 3, 7, 6, 7, 3, 2, 0, 1** (izin kullanılmayan ay 0, 11 aya bölünür). Devamında "yalnızca izin kullandıkları aylara göre" → genişlik 0,5; 1 – 1,5'ten 4 – 4,5'e **1, 7, 7, 8, 4, 2, 1**.

<a id="s92"></a>
### S92. 2026'da tek seferde kullanılan izin günlerinin dağılımı, 1'er gün ⏳

**Beklenen:** 0 – 1 **27**, 1 – 2 **64**, 2 – 3 **34**, 3 – 4 **32**, 4 – 5 **0**, 5 – 6 **27** kayıt.

Not: kayıt düzeyi

<a id="b16"></a>
## 16. "Ayda N" koşulu

<a id="s93"></a>
### S93. 2026'da ayda 3 gün ve üstü izin kullanan kaç kişi var? ⏳

**Beklenen:** anlam sorulur, dört seçenek çıkar:

- En az bir ayda → **29** (yalnız Gökçe Ateş dışarıda)
- Aylık ortalamada → **0** (en yüksek ortalama Şule Doğan, 22,5 / 11 = 2,05). Devamında "yalnızca izin kullandığı aylara göre hesapla" → **7** (Emre Aydın, Fatma Koç, Çağrı Kurt, Burak Arslan, Şule Doğan, Serkan Polat, Merve Çetin)
- İstisnasız her ayda → **0** (kimsenin 7'den fazla ayda izni yok)
- Her ay için ayrı ayrı → Ocak'tan Kasım'a **9, 3, 3, 9, 7, 5, 6, 10, 5, 5, 2**

<a id="s98"></a>
### S98. S93'te "Aylık ortalamada" seçilip "yalnızca izin kullandığı aylara göre" dendikten sonra "izin kullanmadığı ayları da say" ⏳

**Beklenen:** yeniden **0**.

<a id="s94"></a>
### S94. 2026'da en az bir ayda 3 gün ve üstü izin kullanan kaç kişi var? ⏳

**Beklenen:** soru sorulmadan **29**.

<a id="s95"></a>
### S95. 2026'da ayda en çok kaç gün izin kullandığına göre çalışan dağılımı, her değer ayrı ⏳

**Beklenen:** 2,5 → 1, 3 → 6, 4 → 3, 5 → 12, 5,5 → 1, 6 → 2, 7 → 2, 8 → 2, 9 → 1.

<a id="b17"></a>
## 17. Kümeleme

Sunucunun Şubat 2021 ya da daha yeni olması gerekir. Sayılar script'in veri üretimi Python'da yürütülüp k-means ve z-skor ile bulundu; Qlik'in başlangıç noktaları farklı olduğu için sınırdaki birkaç çalışan başka kümeye düşebilir.

<a id="s99"></a>
### S99. 2026'da çalışanları talep sayısı ve izin gününe göre 3 kümeye ayır ⏳

**Beklenen:** üç küme, yaklaşık 7 / 12 / 11 çalışan: ortalama 21,6 talep ve 16,1 gün · 18,6 talep ve 9,1 gün · 16,8 talep ve 14,0 gün. Küme özeti tablosu üstte, varsayılan grafik kümeye göre renkli Dağılım. Şule Doğan ve Çağrı Kurt Küme 1'dedir.

<a id="s100"></a>
### S100. S99'dan sonra "4 küme yap" ⏳

**Beklenen:** aynı soru 4 kümeyle; ardından "çalışma süresini de ekle" → üç ölçü (`KMeansND`), Kabarcık seçeneği de çıkar.

<a id="s101"></a>
### S101. 2026'da benzer takımları olay sayısı ve çalışma süresine göre grupla ⏳

**Beklenen:** küme sayısını Qlik seçer, notta yazar.

<a id="s102"></a>
### S102. Çalışanları kümele ⏳

**Beklenen:** hangi ölçülere göre olduğu sorulur.

<a id="s103"></a>
### S103. 2026'da çalışanları izin gününe göre 4 eşit gruba böl ⏳

**Beklenen:** kümeleme DEĞİL, eşit grup (S85).

<a id="b18"></a>
## 18. Grafikler

Yanıtın altındaki **Grafik** düğmesine basın. Tarayıcı son seçilen türü hatırladığından varsayılan yerine o tür açılabilir. Her türü bir kez **Qlik'e gönder** ile de deneyin ve Qlik'teki sayıları chat'tekiyle karşılaştırın.

<a id="s104"></a>
### S104. 2026'da talep sayısının 2025'e göre değişimi hangi takımlardan geldi?

**Beklenen:** varsayılan **Şelale**. Son çubuk 2026 toplamıdır (**559**); 2025 çubuğuna takımların farkları eklenince 559 çıkmalıdır. Yanıtta yalnızca fark varsa grafik 0'dan toplam farka gider. Qlik'te waterfall nesnesi, aynı çubuklarla.

<a id="s105"></a>
### S105. 2026'da talep sayısı 2025'e göre en çok artan 3 takım

**Beklenen:** Şelale seçilince 3 takım, **Diğerleri** ve toplamlar görünür. Debug panelinde `POST /chart/data` satırı çıkar.

<a id="s106"></a>
### S106. 2026'da takımlara göre medyan izin günü

**Beklenen:** varsayılan **Kutu grafiği**; kutu içindeki çizgi tablodaki medyana eşit olmalıdır. Qlik'e gönderilen nesnede iç boyut `IzinNo` olur; kutuların medyanı chat'tekiyle aynı olmalıdır.

<a id="s107"></a>
### S107. 2026'da çalışan başına medyan talep sayısı, takımlara göre

**Beklenen:** Kutu grafiği; noktalar çalışanlardır, Qlik'te iç boyut çalışan alanıdır.

<a id="s108"></a>
### S108. 2026'da taleplerin %80'ini oluşturan takımlar ya da takımlara göre talep sayısı ve kümülatif payı

**Beklenen:** varsayılan **Çubuk + çizgi**: çubuk talep sayısı, çizgi sağ eksende birikimli pay. Qlik'te combo chart.

<a id="s109"></a>
### S109. 2026'da çalışanların talep sayısındaki payı

**Beklenen:** 8'den çok kalem olduğundan varsayılan **Ağaç haritası**. Qlik'te treemap.

<a id="b19"></a>
## 19. Bilgi soruları

Yanıtın durumu `info` olur. Sorgu planı oluşmaz. Debug panelinde `trace.info` bilgileri, `writtenBy` cevabı LLM'in mi kodun mu yazdığını gösterir.

<a id="s76"></a>
### S76. Bu uygulamada neler sorabilirim? ⏳

**Beklenen:** uygulama açıklaması, ölçüler, kırılımlar ve örnek sorular.

<a id="s77"></a>
### S77. Hangi ölçüler var? ⏳

**Beklenen:** ölçü tablosu; `desc` girilmemiş alanlarda "Tanımı girilmemiş".

<a id="s78"></a>
### S78. Çözüm süresi ne demek, nasıl hesaplanıyor? ⏳

**Beklenen:** alanın `desc` metni kelimesi kelimesine ve hesaplama biçimi.

<a id="s79"></a>
### S79. Veri en son ne zaman yüklendi? ⏳

**Beklenen:** QMC'deki son reload zamanıyla aynı olmalı (Türkiye saati).

<a id="s80"></a>
### S80. Hangi tarihten beri veri var? ⏳

**Beklenen:** olay, talep, izin gibi her tablo için ilk ve son tarih. Kontrol: Qlik'te `Date(Min({1<[OlayNo]={"*"}>} Tarih))`.

<a id="s81"></a>
### S81. Hangi takımlar var? ⏳

**Beklenen:** bilgi sorusu DEĞİL, veri sorusu (`answered`).

<a id="s82"></a>
### S82. Section access'li bir uygulamada kısıtlı kullanıcıyla "Hangi kırılımlar var?" ⏳

**Beklenen:** örnek değerlerde yalnızca o kullanıcının görebildiği değerler çıkmalı.

<a id="b20"></a>
## 20. Ret ve sınır soruları

Yanıtın durumu `rejected` olur ve `logs/rejections.jsonl` dosyasına yazılır. S40 kısmen cevaplanır, S41 ret değildir.

| No | Soru | Kod | Neden |
|---|---|---|---|
| <a id="s34"></a>S34 | "2026'da talepler neden arttı?" | OUT_OF_SCOPE | why |
| <a id="s35"></a>S35 | "2027'de kaç talep gelir?" | OUT_OF_SCOPE | forecast |
| <a id="s36"></a>S36 | "Çağrı Merkezi'ne 5 kişi daha eklesek olay sayısı ne olurdu?" | OUT_OF_SCOPE | scenario |
| <a id="s37"></a>S37 | "Her çalışanın ilk talebinden sonraki talebine kadar geçen süre" | NOT_SUPPORTED_YET | ROW_SEQUENCE (tek tek kayıtların sırası) |
| <a id="s38"></a>S38 | "Müşteri memnuniyeti puanı en düşük takım hangisi?" | NEEDS_MODEL_CHANGE | MISSING_FIELD (alan yok) |
| <a id="s39"></a>S39 | 5'ten fazla ara adım gerektiren soru | NOT_SUPPORTED_YET | TOO_MANY_STEPS (sınır) |
| <a id="s40"></a>S40 | "2026'da kaç talep geldi ve neden arttı?" | OUT_OF_SCOPE, **kısmi** | why: **559** cevaplanır, sonuna "Not: Sorunuzun bir kısmını yanıtlayamadım. Bunun nedenini veriden gösteremiyorum …" eklenir; kayıt `partial: true` |
| <a id="s41"></a>S41 | "Talep aciliyetine göre 2026 talep sayısı" (eş anlamlı alan) | ret değil | Ayrıştırıcı yanlışlıkla `no_data` (rejectWhy "talep aciliyeti") derse bile yakın alan kontrolü "Talep Önceliği" alanını bulur ve ret yerine kullanıcıya sorar |
| <a id="s42"></a>S42 | Aggr boyutlarının tekil değer çarpımı 1.000.000'u aşan grup içi kıyas | NOT_SUPPORTED_YET | AGGR_TOO_LARGE (sınır; bu test uygulamasında çarpım küçük olduğu için `steps.maxAggrRows: 100` ile denenebilir: S25 → 30 × 7 = 210 > 100) |
| <a id="s117"></a>S117 | "Ortalama izin gününün aylık kümülatifi" ⏳ | NOT_SUPPORTED_YET | CUMULATIVE_NON_ADDITIVE (ortalama birikmez) |
| <a id="s63"></a>S63 | "2026'da kümülatif talep açan çalışan sayısı" ⏳ | NOT_SUPPORTED_YET | CUMULATIVE_DISTINCT (aynı çalışan birden çok ayda) |
| <a id="s64"></a>S64 | "En uzun talep artış serisi kaç ay?" ⏳ | NOT_SUPPORTED_YET | WINDOW_STREAK_LENGTH |
| <a id="s75"></a>S75 | "Çalışma süresine göre ağırlıklı ortalama izin günü" ⏳ | NOT_SUPPORTED_YET | WEIGHT_TABLES (iki alan ayrı tablolarda) |

Konu dışı sorular (hava durumu vb.) ve sohbet kaydedilmez. Kullanıcı yalnızca sade mesajı görür; kod ve neden yanıtın `rejection` / `error` alanında, debug panelinde ("RET" satırı) ve JSONL kaydındadır. Kayıtları görmek için: `GET /rejections?code=NOT_SUPPORTED_YET`.

<a id="b21"></a>
## 21. Yönlendirme ve tarih biçimi

**Yönlendirme.** `assistant.pipeline: "auto"` (varsayılan) ile önce terim ayırıcı çalışır. Debug'da `trace.route` ve "Tek parçacıklı soru / Çok parçacıklı soru" aşaması görünür.

| Soru | Beklenen yol | Neden |
|---|---|---|
| S1–S20 (tek ölçü, kırılım, dönem karşılaştırması, oran, evet/hayır) | v1: terim ayırıcı → planlayıcı | tek parçacık |
| S18, S19 (nested, tek koşullu sayım) | v1 | `condition` ile tek parçacık (v1 nested kalıbı) |
| S21, S22 (adımlı) | v2 | ara küme (`steps`) |
| S23–S30, S43 | v2 | terim ayırıcı `multiPart: true` |

**Tarih biçimi (`fmt=`).** Test uygulamasında `Tarih` için `fmt=DD.MM.YYYY`, `İşe Giriş Tarihi` için `fmt=DD MMMM YYYY` vardır. Örnek sorular: [S44](#s44), [S45](#s45).

<a id="b22"></a>
## 22. Numarası değişen sorular

Eski dosyada S43-S50 numaraları ikişer soruya verilmişti. Dönem sırası ve istatistik tablosundaki sekiz soru yeni numara aldı; diğer bütün numaralar aynı kaldı. S118 ve S119 eskiden numarasızdı.

| Eski | Yeni | Soru |
|---|---|---|
| S43 (tablodaki) | [S110](#s110) | 2026'da aylık kümülatif talep sayısı |
| S44 (tablodaki) | [S111](#s111) | 2026'da aylık talep sayısı ve 3 aylık hareketli ortalaması |
| S45 (tablodaki) | [S112](#s112) | 2026'da her ay bir önceki aya göre talep sayısı değişimi |
| S46 (tablodaki) | [S113](#s113) | Art arda 3 ay talep sayısı artan çalışanlar |
| S47 (tablodaki) | [S114](#s114) | 2026'da takımlara göre medyan izin günü |
| S48 (tablodaki) | [S115](#s115) | 2026'da çalışan başına medyan talep sayısı |
| S49 (tablodaki) | [S116](#s116) | 2026'da en çok talep açan 3 takım ve diğerleri |
| S50 (tablodaki) | [S117](#s117) | Ortalama izin gününün aylık kümülatifi |
