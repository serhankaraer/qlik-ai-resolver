# Test uygulaması: sorular ve beklenen cevaplar

`qlik-test-app.qvs` script'i ile yüklenen uygulama için. Veri deterministik üretildiği için aşağıdaki sayılar her reload'da aynıdır. Beklenen değerler script'teki formüllerin Python ile birebir yeniden hesaplanmasıyla bulundu.

## Nasıl okunur

- Sorular konuya göre gruplandı. Soru numarası "bölüm.sıra" biçimindedir: `7.3`, 7. bölümün 3. sorusudur.
- **Beklenen:** gelmesi gereken sayı, liste ya da davranış.
- **Kontrol:** kesin sonuç yazılmadı; cevabın doğru kurulduğunu nasıl anlayacağınız yazılıdır.
- ⏳ Gerçek uygulamada henüz doğrulanmadı. Doğruladığınızda işareti silin.
- Planlar ve "Şöyle anladım" ayrıntıları soruların altında kapalı durur, tıklayınca açılır. Planlar `compile_and_run` için örnektir: LLM farklı ama eşdeğer bir plan üretebilir, önemli olan sayıdır. "Şöyle anladım" cümleleri de birebir aynı olmak zorunda değildir.
- m1, m2 ölçüleri, s1, s2 ara kümeleri, c1 hesapları gösterir. Bu ayrıştırma `assistant.pipeline = "v2"` yolunda oluşur.
- Yeni soruyu bölümünün sonuna, sıradaki numarayla ekleyin; içindekilere de yazın. Yeni konu 25. bölüm olur. Bölüm numaraları ve var olan soru numaraları değişmez.

## İçindekiler

| Bölüm | Sorular |
|---|---|
| [1. Kurulum ve kontrol](#b1) |  |
| [2. Araç testi: get_metadata](#b2) |  |
| [3. Araç testi: match_values](#b3) |  |
| [4. Tek sayı ve filtreler](#b4) | [4.1](#s4-1), [4.2](#s4-2), [4.3](#s4-3), [4.4](#s4-4), [4.5](#s4-5), [4.6](#s4-6), [4.7](#s4-7), [4.8](#s4-8), [4.9](#s4-9), [4.10](#s4-10), [4.11](#s4-11), [4.12](#s4-12), [4.13](#s4-13), [4.14](#s4-14), [4.15](#s4-15) |
| [5. Kırılım, liste ve trend](#b5) | [5.1](#s5-1), [5.2](#s5-2), [5.3](#s5-3), [5.4](#s5-4), [5.5](#s5-5), [5.6](#s5-6), [5.7](#s5-7), [5.8](#s5-8), [5.9](#s5-9), [5.10](#s5-10) |
| [6. Sıralama ve ilk N](#b6) | [6.1](#s6-1), [6.2](#s6-2), [6.3](#s6-3), [6.4](#s6-4), [6.5](#s6-5) |
| [7. Dönem karşılaştırma ve dönem sırası](#b7) | [7.1](#s7-1), [7.2](#s7-2), [7.3](#s7-3), [7.4](#s7-4), [7.5](#s7-5), [7.6](#s7-6), [7.7](#s7-7), [7.8](#s7-8) |
| [8. Pay ve oran](#b8) | [8.1](#s8-1), [8.2](#s8-2), [8.3](#s8-3), [8.4](#s8-4), [8.5](#s8-5) |
| [9. Ortalama, medyan ve en sık değer](#b9) | [9.1](#s9-1), [9.2](#s9-2), [9.3](#s9-3), [9.4](#s9-4), [9.5](#s9-5) |
| [10. Koşullu sayım ve ara küme](#b10) | [10.1](#s10-1), [10.2](#s10-2), [10.3](#s10-3), [10.4](#s10-4), [10.5](#s10-5), [10.6](#s10-6) |
| [11. İki ölçüyü ya da grubu kıyaslama](#b11) | [11.1](#s11-1), [11.2](#s11-2), [11.3](#s11-3), [11.4](#s11-4), [11.5](#s11-5), [11.6](#s11-6) |
| [12. Bağlam zinciri ve durdurma](#b12) | [12.1](#s12-1), [12.2](#s12-2), [12.3](#s12-3), [12.4](#s12-4) |
| [13. Kaydı olmayanlar ve hariç tutma](#b13) | [13.1](#s13-1), [13.2](#s13-2), [13.3](#s13-3), [13.4](#s13-4), [13.5](#s13-5), [13.6](#s13-6) |
| [14. Hedefler (zorunlu seçim)](#b14) | [14.1](#s14-1), [14.2](#s14-2), [14.3](#s14-3) |
| [15. Aralıklar, gruplar ve histogram](#b15) | [15.1](#s15-1), [15.2](#s15-2), [15.3](#s15-3), [15.4](#s15-4), [15.5](#s15-5), [15.6](#s15-6), [15.7](#s15-7), [15.8](#s15-8), [15.9](#s15-9), [15.10](#s15-10), [15.11](#s15-11) |
| [16. "Ayda N" koşulu](#b16) | [16.1](#s16-1), [16.2](#s16-2), [16.3](#s16-3), [16.4](#s16-4) |
| [17. Kümeleme](#b17) | [17.1](#s17-1), [17.2](#s17-2), [17.3](#s17-3), [17.4](#s17-4), [17.5](#s17-5) |
| [18. Grafikler](#b18) | [18.1](#s18-1), [18.2](#s18-2), [18.3](#s18-3), [18.4](#s18-4), [18.5](#s18-5), [18.6](#s18-6) |
| [19. Bilgi soruları](#b19) | [19.1](#s19-1), [19.2](#s19-2), [19.3](#s19-3), [19.4](#s19-4), [19.5](#s19-5), [19.6](#s19-6), [19.7](#s19-7) |
| [20. Ret ve sınır soruları](#b20) | [20.1](#s20-1), [20.2](#s20-2), [20.3](#s20-3), [20.4](#s20-4), [20.5](#s20-5), [20.6](#s20-6), [20.7](#s20-7), [20.8](#s20-8), [20.9](#s20-9), [20.10](#s20-10), [20.11](#s20-11), [20.12](#s20-12), [20.13](#s20-13) |
| [21. Devam önerileri](#b21) | [21.1](#s21-1), [21.2](#s21-2), [21.3](#s21-3), [21.4](#s21-4), [21.5](#s21-5) |
| [22. Yanıt düzeni ve Ayarlar](#b22) | [22.1](#s22-1), [22.2](#s22-2), [22.3](#s22-3), [22.4](#s22-4) |
| [23. Birim, ölçek, biçim, yön ve varsayılan](#b23) | [23.1](#s23-1), [23.2](#s23-2), [23.3](#s23-3), [23.4](#s23-4), [23.5](#s23-5), [23.6](#s23-6), [23.7](#s23-7), [23.8](#s23-8), [23.9](#s23-9), [23.10](#s23-10), [23.11](#s23-11), [23.12](#s23-12), [23.13](#s23-13), [23.14](#s23-14), [23.15](#s23-15), [23.16](#s23-16), [23.17](#s23-17) |
| [24. Alan açıklaması ve dipnot](#b24) | [24.1](#s24-1), [24.2](#s24-2), [24.3](#s24-3), [24.4](#s24-4), [24.5](#s24-5) |
| [Ek A. Yönlendirme ve tarih biçimi](#ek-a) |  |
| [Ek B. Eski soru numaraları](#ek-b) |  |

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
| KpiKarne | 330 satır |
| Toplam IzinGun | 1231 |
| Toplam CalismaSaat | 168005 |

3. Data model viewer'da sentetik anahtar (`$Syn`) ve döngü olmamalıdır.
4. Servise uygulamanın appId'sini verin. Veri aralığı **01.01.2024 – 30.11.2026**, `Max(Tarih)` = **30.11.2026**.

Veri modeli:

```
KpiKarne ─ Takim ── Calisan ──┐ CalisanNo
Oncelik ─┐         │
Tarife ──┼─ Olaylar ─┐
           Talepler ─┼─ %LinkKey ─ Link ── Tarih ── Takvim
           Izinler ──┤               └── %StatuKod ── Statu
           Calisma ──┘
```

`KpiKarne` KPI gerçekleşenlerini ve hedefleri birlikte tutar. KPI'ların bir kısmı takım, bir kısmı bölge bazındadır; bölge bazlı satırlar `Takim` tablosunda takımı boş, bölgesi dolu kayıtlara bağlanır. Takvime bağlı değildir, bütün değerler 2026'ya aittir: KPI sorularına yıl ya da ay yazmayın. Yıl yazılırsa takım KPI'ları süzülmez, bölge KPI'ları boş gelir.

<a id="b2"></a>
## 2. Araç testi: get_metadata

| Alan | Beklenen | Neyi test eder |
|---|---|---|
| `OlayNo`, `TalepNo`, `IzinNo` | role=measure, agg=countDistinct | COMMENT FIELDS USING (sözlük) |
| `IzinGun`, `CalismaSaat` | role=measure, agg=sum | sözlük |
| `Tarih` | role=date, priority=1 | tek tek `COMMENT FIELD ... WITH` |
| `İşe Giriş Tarihi` | role=date, priority=2 | birden fazla tarih alanında öncelik: `time` alanı verilmezse `Tarih` seçilmeli |
| `CalisanNo` | role=key, agg=countDistinct | iki tabloda geçen alan, yorumla key |
| `Takim` | cardinality=7 | bölge KPI'larının takımı boş satırları sayıma girmez (`nulls=skip`) |
| `Unvan` | role=dimension, source=heuristic | yorumsuz metin alan |
| `Çözüm Süresi (saat)` | role=measure, agg=sum, source=heuristic | yorumsuz, tamsayı olmayan sayı; alan adında boşluk ve parantez |
| `KpiGerceklesen`, `KpiHedef` | unit = `{unitField: KpiBirim, scaleField: KpiOlcek}`; `fmtField: KpiFormat`; `KpiHedef`'te ayrıca `scaled: true`; `pivot: [KpiAdi, Senaryo]`; `KpiGerceklesen`'de `direction: {field: KpiYon}`, `pivot` yok; `KpiVersiyon`'da `defaults: [Kesin]` ⏳ | birim ve ölçeğin başka alandan okunması |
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

<a id="s4-1"></a>
### 4.1. Nolimit takımının 2026'da tamamlanan olay kaydı sayısı kaç?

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

<a id="s4-2"></a>
### 4.2. nolmiit ekibinin 2025 talep sayısı

**Beklenen:** **82**

Not: yazım hatalı

<a id="s4-3"></a>
### 4.3. be1001 sicilli çalışanın 2026 izin günü ve olay sayısı

**Beklenen:** İzin günü **9,5**, olay **27**

<a id="s4-4"></a>
### 4.4. Kritik öncelikli olayların 2026 ortalama çözüm süresi

**Beklenen:** **23,84 saat** (186 olay, toplam 4433,5 saat). Alan yorumsuz olduğu için varsayılan agg `sum` gelir; planlayıcının "ortalama" kelimesinden `agg: "avg"` seçmesi gerekir. `sum` seçerse sonuç 4433,5 olur.

<a id="s4-5"></a>
### 4.5. Nolimit tarifeleriyle ilgili 2026 olay sayısı

**Beklenen:** **188** (Nolimit 20GB Faturalı Tarife 95 + Nolimit Gençlik Paketi 93), `Tarife like *Nolimit*`.

<a id="s4-6"></a>
### 4.6. 2026'da açık olay sayısı

**Beklenen:** soru belirsizdir; servis `ambiguous` dönmeli. Statu = Açık: **76**. StatuGrubu = Açık: **224**. Kapalı grup: **521**.

<a id="s4-7"></a>
### 4.7. Çağrı merkezi kanalından gelen 2026 talepleri kaç?

**Beklenen:** önce `ambiguous` (Takim mı, Talep Kanalı mı). Kullanıcı "kanal" derse `Talep Kanalı = Çağrı Merkezi` → **137** (statüye göre: Tamamlandı 81, Açık 12, İşlemde 16, Beklemede 15, İptal Edildi 13).

<a id="s4-8"></a>
### 4.8. Mart 2026'dan beri gelen talep sayısı

**Beklenen:** dönem yalnızca `from` (`>=01.03.2026`) → **458**.

<a id="s4-9"></a>
### 4.9. 2026'da Haziran sonuna kadar gelen talep sayısı

**Beklenen:** `from 2026-01-01`, `to 2026-06-30` → **306**.

<a id="s4-10"></a>
### 4.10. Takımı boş olan talep sayısı

**Beklenen:** filtre `empty`: `[TalepNo]=E({1<[Takim]={"*"}>} [TalepNo])`. Test uygulamasında takımı boş talep yok, beklenen **0** (sorgu hatasız dönmeli). "Takımı dolu olan" → `[Takim]={"*"}`.

<a id="s4-11"></a>
### 4.11. Kurumsal ile başlayan / kurumsal ile biten segmentler

**Beklenen:** mock uygulama `demo-kanal`, Segment alanı: "kurumsal ile başlayan" → `Kurumsal*` (Kurumsal Altın, Kurumsal Gümüş), "kurumsal ile biten" → `*Kurumsal` (Bayi Kurumsal).

<a id="s4-12"></a>
### 4.12. Yüksek, orta ve düşük öncelikli olaylar ⏳

**Beklenen:** sınıflama DEĞİL, değer filtresi (Olay Önceliği).

<a id="s4-13"></a>
### 4.13. 2026'da kritik öncelikli veya Nolimit takımına ait olay sayısı ⏳

**Kontrol:** Kritik olaylar + Nolimit olayları − ikisi birden olanlar

<a id="s4-14"></a>
### 4.14. 2026'da Nolimit'in kritik olayları hariç kaç olay var? ⏳

**Kontrol:** 2026 olay sayısı − 2026 kritik Nolimit olayları

<a id="s4-15"></a>
### 4.15. 2026'da kritik ya da Nolimit'e ait ama ikisi birden olmayan olay sayısı ⏳

**Kontrol:** Kritik olaylar + Nolimit olayları − 2 × ikisi birden olanlar

<a id="b5"></a>
## 5. Kırılım, liste ve trend

Plan tipi `grouped`.

<a id="s5-1"></a>
### 5.1. Takım bazında 2026 izin günü ve çalışma süresi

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

<a id="s5-2"></a>
### 5.2. 2026 aylık talep sayısı (trend)

**Beklenen:**

| Oca | Şub | Mar | Nis | May | Haz | Tem | Ağu | Eyl | Eki | Kas |
|---|---|---|---|---|---|---|---|---|---|---|
| 50 | 51 | 52 | 51 | 53 | 49 | 50 | 51 | 49 | 51 | 52 |

<details>
<summary>Beklenen plan</summary>

`dimensions: [{"field":"Tarih","timeGrain":"month"}]`

</details>

<a id="s5-3"></a>
### 5.3. 2026 çeyrek bazında olay sayısı

**Beklenen:** Ç1 **203**, Ç2 **201**, Ç3 **202**, Ç4 **139** (Ç4 yalnızca Ekim-Kasım).

Not: `Ceyrek` alanı ya da `timeGrain: quarter`

<a id="s5-4"></a>
### 5.4. 2026 izin türlerine göre izin günü

**Beklenen:** Yıllık İzin **82**, Mazeret İzni **109**, Hastalık İzni **98,5**, Ücretsiz İzin **87**.

<a id="s5-5"></a>
### 5.5. 2026 Ocak'ta günlük Nolimit olay sayısı

**Beklenen:** gün değerleri `01.01.2026` biçiminde.

Not: timeGrain day

<a id="s5-6"></a>
### 5.6. 2026'da en çok talep haftanın hangi günü geliyor? ⏳

**Kontrol:** 7 satıra kadar gün kırılımı, en yüksek gün cevapta

<a id="s5-7"></a>
### 5.7. Ayşe Yılmaz'ın işe giriş tarihi

**Beklenen:** boyut `=Date([İşe Giriş Tarihi], 'DD MMMM YYYY')` → **15 Mart 2018**.

<a id="s5-8"></a>
### 5.8. Her çalışanın son talebinin durumu ⏳

**Kontrol:** `FirstSortedValue`; aynı gün iki farklı statü varsa boş

<a id="s5-9"></a>
### 5.9. Her çalışanın sondan ikinci talebinin durumu ⏳

**Kontrol:** Son iki talebi aynı günde olan çalışanlarda boş

<a id="s5-10"></a>
### 5.10. Her takımın çalışanlarını tek hücrede listele ⏳

**Kontrol:** Takım başına virgülle ayrılmış liste

<a id="b6"></a>
## 6. Sıralama ve ilk N

Plan tipi `topN`.

<a id="s6-1"></a>
### 6.1. 2025'te en çok izin kullanan 3 çalışan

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

<a id="s6-2"></a>
### 6.2. 2026'da en az olay kaydı olan 3 takım

**Beklenen:**

1. İş Zekâsı **91**
2. Ağ Operasyon **97**
3. Bireysel Destek **99**

<details>
<summary>Beklenen plan</summary>

`"sort": {"by":"measure","direction":"asc"}`

</details>

<a id="s6-3"></a>
### 6.3. Her bölgede en çok talep açan 3 takım ⏳

**Kontrol:** Bölge başına en fazla 3 takım (eşitlikte daha fazla olabilir), bölge içinde çoktan aza

<a id="s6-4"></a>
### 6.4. 2026'da Nolimit takımı olay sayısında kaçıncı sırada? ⏳

**Kontrol:** Sıra + sıralanan takım sayısı. Karşılaştırın: "2026'da takımlara göre olay sayısı" listesindeki yeri

<a id="s6-5"></a>
### 6.5. 2026'da en çok talep açan 3 takım ve diğerleri ⏳

**Kontrol:** 3 takım + sonda "Diğerleri"; her talep tek takıma bağlıysa 4 satırın toplamı **559**

<a id="b7"></a>
## 7. Dönem karşılaştırma ve dönem sırası

Plan tipi `timeCompare`; kümülatif, hareketli ortalama ve art arda artış.

<a id="s7-1"></a>
### 7.1. Bu yıl talep sayısı geçen yılın aynı dönemine göre ne kadar arttı?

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

<a id="s7-2"></a>
### 7.2. Geçen yıla göre olay sayısı en çok artan 3 takım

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

<a id="s7-3"></a>
### 7.3. Bölgelere göre 2026 talep sayısının 2025'e göre değişim yüzdesi

**Beklenen:** Akdeniz 96 / 86 = **%11,6**, Doğu Anadolu 73 / 65 = **%12,3**, Ege 152 / 128 = **%18,8**, Marmara 162 / 143 = **%13,3**, İç Anadolu 76 / 67 = **%13,4**.

<details>
<summary>Beklenen ayrıştırma ve plan</summary>

m1 = 2026 talep sayısı, m2 = 2025 talep sayısı, c1 = (m1 − m2) / m2 (`pct`).

</details>

<a id="s7-4"></a>
### 7.4. 2026'da 2025'e göre talep artışı en çok hangi takımlardan geldi? ⏳

**Kontrol:** Takım, iki yıl, fark, katkı; katkıların toplamı %100

<a id="s7-5"></a>
### 7.5. 2026'da aylık kümülatif talep sayısı ⏳

**Kontrol:** Aylık talep + kümülatif kolon. Son ayın kümülatifi 2026 toplamına (**559**) eşit. Hesap Qlik ifadesidir, grafik olarak gönderilebilir

<a id="s7-6"></a>
### 7.6. 2026'da aylık talep sayısı ve 3 aylık hareketli ortalaması ⏳

**Kontrol:** Ocak ve Şubat'ta hareketli ortalama boş; Mart = Ocak, Şubat ve Mart'ın ortalaması

<a id="s7-7"></a>
### 7.7. 2026'da her ay bir önceki aya göre talep sayısı değişimi ⏳

**Kontrol:** Ocak boş; diğer aylarda ay ile önceki ayın farkı

<a id="s7-8"></a>
### 7.8. Art arda 3 ay talep sayısı artan çalışanlar ⏳

**Kontrol:** Çalışan listesi. Not: 3 artış = 4 ay boyunca kesintisiz artış; kaydı olmayan ay 0

<a id="b8"></a>
## 8. Pay ve oran

Plan tipi `ratio`.

<a id="s8-1"></a>
### 8.1. 2026'da takımların toplam izin günündeki payı

**Beklenen:** Kurumsal Satış **%17,00**, Çağrı Merkezi **%16,47**, Nolimit **%16,20**, Bireysel Destek **%14,48**, Ağ Operasyon **%12,35**, Faturalama **%11,82**, İş Zekâsı **%11,69**

Not: `ratio.kind: share`, toplam 376,5

<a id="s8-2"></a>
### 8.2. Nolimit'in 2026 toplam olay sayısı içindeki payı

**Beklenen:** 123 / 745 = **%16,51**

<details>
<summary>Beklenen plan</summary>

```json
{ "queryType": "ratio", "measures": ["OlayNo"], "filters": [{ "field": "Takim", "values": ["Nolimit"] }],
  "time": { "type": "year", "year": 2026 }, "ratio": { "kind": "share", "excludeFilterFields": ["Takim"] } }
```

</details>

<a id="s8-3"></a>
### 8.3. Takım bazında 2026 izin günü / çalışma saati oranı

**Beklenen:** Kurumsal Satış **0,00907**, Bireysel Destek **0,00780**, Çağrı Merkezi **0,00701**, Nolimit **0,00687**, Ağ Operasyon **0,00668**, Faturalama **0,00638**, İş Zekâsı **0,00617**

Not: `ratio.kind: divide`

<a id="s8-4"></a>
### 8.4. Takımlara göre 2026 yüksek öncelikli talep sayısının toplam talep sayısına oranı

**Beklenen:** Nolimit 21/87 = **%24,1**, Kurumsal Satış 23/75 = **%30,7**, Bireysel Destek 21/76 = **%27,6**, Ağ Operasyon 14/73 = **%19,2**, Faturalama 19/77 = **%24,7**, Çağrı Merkezi 22/96 = **%22,9**, İş Zekâsı 20/75 = **%26,7**. Toplam 140/559 = %25,0.

<details>
<summary>Beklenen ayrıştırma ve plan</summary>

m1 = 2026 yüksek öncelikli talep sayısı, m2 = 2026 talep sayısı, c1 = m1 / m2 (`calcs kind ratio`), sonuç takımlara göre c1 (m1 ve m2 de gösterilebilir).

</details>

<a id="s8-5"></a>
### 8.5. 2026'da taleplerin %80'i hangi takımlardan geliyor? ⏳

**Kontrol:** Çoktan aza takımlar; son satırın kümülatif payı ilk kez %80'e ulaşır ya da geçer

<a id="b9"></a>
## 9. Ortalama, medyan ve en sık değer

<a id="s9-1"></a>
### 9.1. 2026'da takım başına ortalama talep sayısı / aylık ortalama talep sayısı ⏳

**Beklenen:** Tek sayı: 559 / 7 takım = **79,9** / 559 / 11 ay = **50,8**. Notta kaça bölündüğü yazar

<a id="s9-2"></a>
### 9.2. Ocak 2026'da çalışan başına ortalama talep sayısı ⏳

**Beklenen:** 50 / 30 = **1,67**; talebi olmayan 3 çalışan 0 sayılır, notta 30'a bölündüğü yazar. Devamında "yalnızca talebi olan çalışanlara göre" → 50 / 27 = **1,85**.

<a id="s9-3"></a>
### 9.3. 2026'da takımlara göre medyan izin günü ⏳

**Kontrol:** `Median([IzinGun])`, takım başına bir satır

<a id="s9-4"></a>
### 9.4. 2026'da çalışan başına medyan talep sayısı ⏳

**Kontrol:** `Median(Aggr(…, [CalisanNo]))`, tek sayı. "başına" yazılmazsa neyin başına olduğu sorulur

<a id="s9-5"></a>
### 9.5. 2026'da her takımda en sık görülen olay önceliği ⏳

**Kontrol:** Takım başına tek öncelik; eşitlikte boş. Karşılaştırın: takım ve önceliğe göre olay sayısı

<a id="b10"></a>
## 10. Koşullu sayım ve ara küme

Plan tipi `nested` ve `steps`.

<a id="s10-1"></a>
### 10.1. 2026'da aylık ortalama izni 1 günden fazla olan çalışan sayısı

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

<a id="s10-2"></a>
### 10.2. 2026'da 76'dan fazla talep açan takım sayısı

**Beklenen:** **3** (Çağrı Merkezi 96, Nolimit 87, Faturalama 77). Sınırda: Bireysel Destek 76, Kurumsal Satış 75, İş Zekâsı 75, Ağ Operasyon 73.

<details>
<summary>Beklenen plan</summary>

```json
{ "queryType": "nested", "time": { "type": "year", "year": 2026 },
  "nested": { "inner": { "field": "TalepNo", "agg": "countDistinct", "by": ["Takim"] },
              "condition": { "op": ">", "value": 76 } } }
```

</details>

<a id="s10-3"></a>
### 10.3. 2026'da talep sayısı 15 ile 17 arasında olan çalışanlar

**Beklenen:** koşul `between` (sınırlar dahil) → **9 çalışan**: Zeynep Demir, Emre Aydın, Burak Arslan, Hakan Aslan, Merve Çetin, Ebru Erdoğan, Nur Acar, Gökçe Ateş, Barış Kara.

<a id="s10-4"></a>
### 10.4. 2025'te 10 günden fazla hastalık izni kullanan çalışanlarım 2026 yılındaki yüksek öncelikli talepleri karşılamalarının aylara göre dağılımı nedir?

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

<a id="s10-5"></a>
### 10.5. 2025'te 10 günden fazla hastalık izni kullanan çalışanların 2026'daki yüksek öncelikli olaylarının aylara göre dağılımı

**Beklenen:** toplam **7**: Oca 2026 1, Nis 2026 1, May 2026 1, Ağu 2026 1, Eyl 2026 2, Kas 2026 1.

Koşul "5 günden fazla" ile → 8 çalışan (1001, 1003, 1004, 1005, 1008, 1020, 1025, 1029), toplam **52**: Oca 7, Şub 5, Mar 4, Nis 5, May 4, Haz 1, Tem 4, Ağu 5, Eyl 6, Eki 5, Kas 6.

Not: 10.4 numaralı sorunun veri modeline uyan hâli: ölçü `OlayNo`

<a id="s10-6"></a>
### 10.6. 2026'da hastalık izni kullanan ya da kritik olayı olan ama ikisi birden olmayan çalışanlar ⏳

**Kontrol:** İki kümeden yalnız birinde olan çalışanlar

<a id="b11"></a>
## 11. İki ölçüyü ya da grubu kıyaslama

Her ölçü kendi dönemi ve filtresiyle ayrılmalı, ilişki kimlikle (m1 > m2) yazılmalıdır.

Talep önceliği dağılımı: 2026 → Düşük 142, Orta 142, Yüksek 140, Kritik 135 (toplam 559). 2025 → Yüksek 125, Orta 124, Kritik 122, Düşük 118.

<a id="s11-1"></a>
### 11.1. 2026 yılında düşük öncelikli taleplerinin sayısı 2025 yılındaki yüksek öncelikli taleplerinin sayısından fazla olan çalışanların bölgeleri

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

<a id="s11-2"></a>
### 11.2. 2026'daki düşük öncelikli talep sayısı 2025'teki yüksek öncelikli talep sayısını geçen çalışanları iki sayıyla birlikte listele

**Beklenen:** Aynı s1 (11 çalışan), `dimensions [Calisan]`, `show [m1, m2]`. Toplamlar: m1 **62**, m2 **26**.

<a id="s11-3"></a>
### 11.3. 2026'da düşük öncelikli talep sayısı 2025'tekinden fazla olan çalışanların bölgeleri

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

<a id="s11-4"></a>
### 11.4. 2026'da Nolimit takımının düşük öncelikli talepleri yüksek öncelikli taleplerinden fazla mı?

**Beklenen:** **Evet**: 22 > 21.

<details>
<summary>Beklenen ayrıştırma ve plan</summary>

m1 = Nolimit 2026 düşük öncelikli talep sayısı, m2 = Nolimit 2026 yüksek öncelikli talep sayısı, `check {kind compare, left m1, op ">", right m2}`. "Nolimit" ve 2026 her iki ölçüye ortaktır (sonuç cümlesine bağlanır).

</details>

<a id="s11-5"></a>
### 11.5. 2026'da talep sayısı kendi takımının ortalamasının üzerinde olan çalışanlar

**Beklenen:** **14 çalışan**: Nolimit (ort. 17,4): Ayşe Yılmaz 19, Mehmet Kaya 18, Elif Şahin 20 · Kurumsal Satış (18,75): Mustafa Yıldız 20, Şule Doğan 20 · Bireysel Destek (19): Fatma Koç 21, Çağrı Kurt 22 · Ağ Operasyon (18,25): Selin Özdemir 21, Oğuz Kılıç 20 · Faturalama (19,25): Serkan Polat 23 · Çağrı Merkezi (19,2): Esra Tekin 22, Cem Bulut 20 · İş Zekâsı (18,75): İlker Uçar 19, Özge Tunç 23.

<details>
<summary>Beklenen ayrıştırma ve plan</summary>

Şöyle anladım:
- m1 (ölçü): 2026 yılında talep sayısı
- s1 (küme): m1, kendi takımının ortalamasından büyük olan çalışanlar
- Sonuç: s1'deki çalışanlar

Plan özeti: s1 `condition {op ">", group {field Takim, agg avg}}` → `m1 > Avg(TOTAL <Takim> Aggr(m1, CalisanNo, Takim))`.

</details>

<a id="s11-6"></a>
### 11.6. 2026'da talep sayısı ortalamanın üzerinde olan çalışanlar

**Beklenen:** seviye yazılmadığı için **soru sorulmaz**, ortalama boyutsuz (tüm veri) hesaplanır: `m1 > Avg(TOTAL Aggr(m1, CalisanNo))`. 2026 ortalaması 559 / 30 = **18,63** → **15 çalışan**: Serkan Polat 23, Özge Tunç 23, Çağrı Kurt 22, Esra Tekin 22, Fatma Koç 21, Selin Özdemir 21, Elif Şahin 20, Mustafa Yıldız 20, Şule Doğan 20, Oğuz Kılıç 20, Cem Bulut 20, Ayşe Yılmaz 19, Derya Yıldırım 19, Uğur Şimşek 19, İlker Uçar 19. ("Kendi takımının ortalaması" denirse 11.5 geçerlidir.)

<a id="b12"></a>
## 12. Bağlam zinciri ve durdurma

İlişkili soru parçacıkları, aksi söylenmedikçe dayandıkları ölçünün filtresini, dönemini ve kırılımını alır. Miras alınan kısımlar "Şöyle anladım"da `↳` ile ayrıca görünür; soru sorulmaz.

<a id="s12-1"></a>
### 12.1. 2026 1. çeyrekte mobil kanaldan gelen talep sayısı takım bazında 2. çeyreğe göre daha fazla olan takımların talep sayılarını göster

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

<a id="s12-2"></a>
### 12.2. 12.1 numaralı soruyu "tüm kanallarda" ile sorma

**Beklenen:** kanal filtresi yok; Nolimit 24/21, Faturalama 22/19, İş Zekâsı 23/21.

Soru: "… 2026 1. çeyrekte talep sayısı tüm kanallarda 2. çeyreğe göre …"

<a id="s12-3"></a>
### 12.3. 2026 1. çeyrekte mobil talep sayısı 2025 yılındakinden fazla olan takımlar

**Beklenen:** m2 dönemi 2025-01-01…2025-03-31 olur (çeyrek m1'den, yıl kendisi).

<a id="s12-4"></a>
### 12.4. Durdur + düzelt: 12.1 numaralı soruyu durdurup "hayır, tüm kanallarda" yazma

**Beklenen:** 12.1 numaralı soruyu sorup "Şöyle anladım" göründükten sonra **Durdur**'a basın, ardından "hayır, tüm kanallarda" yazın. Soru tamamlayıcı durdurulan soruyla birleştirir ("Anlaşılan soru: … tüm kanallarda …") ve 12.2 numaralı sorunun sonucu gelir.

<a id="b13"></a>
## 13. Kaydı olmayanlar ve hariç tutma

13.3 – 13.6 arasındaki sorularda küme her zaman sorudaki kayda bağlanır (`[OlayNo]={"*"}`) ve dönem yalnızca kayda uygulanır, listelenen üyelere uygulanmaz.

<a id="s13-1"></a>
### 13.1. 2025'te hastalık izni kullanan ama 2026'nın ilk çeyreğinde yüksek öncelikli talebi olmayan çalışanlar

**Beklenen:** **3 çalışan**: Burak Arslan, Hakan Aslan, Ebru Erdoğan.

<details>
<summary>Beklenen ayrıştırma ve plan</summary>

s1 = 2025'te hastalık izni kullanan çalışanlar (23 kişi), s2 = 2026 Ocak–Mart yüksek öncelikli talebi olan çalışanlar; sonuç: s1'de olup s2'de olmayan çalışanlar (`from [{s1,in},{s2,not_in}]`). Dönem `range 2026-01-01 – 2026-03-31`.

</details>

<a id="s13-2"></a>
### 13.2. Ocak 2026'da hiç kritik olayı olmayan çalışanlar

**Beklenen:** s1 "Ocak 2026'da kritik öncelikli olayı olan çalışanlar", r "s1'de olmayan çalışanlar" (`[CalisanNo]-=P(…)`, Qlik E() karşılığı) → **13 çalışan**: Mehmet Kaya, Elif Şahin, Emre Aydın, Burak Arslan, Selin Özdemir, Oğuz Kılıç, Serkan Polat, Büşra Korkmaz, Uğur Şimşek, Esra Tekin, Nur Acar, Gökçe Ateş, Barış Kara.

<a id="s13-3"></a>
### 13.3. 6-8 Kasım 2026 arasında olay kaydı olmayan bölgeler

**Beklenen:** **Akdeniz, Doğu Anadolu**. İki bölgenin de o günlerde talebi vardır; cevap boş geliyorsa olay yerine herhangi bir kayda bakılıyordur.

<a id="s13-4"></a>
### 13.4. Haziran 2026'da Nolimit takımında hiç talep almamış çalışanlar

**Beklenen:** **Ayşe Yılmaz, Zeynep Demir**. Başka takımlardan isim (Şule Doğan, Tolga Aksoy …) geliyorsa takım filtresi sonuca değil kayda yazılmıştır.

<a id="s13-5"></a>
### 13.5. Haziran 2026'da olay kaydı olmayan çalışan sayısı

**Beklenen:** **3** (Cem Bulut, İlker Uçar, Barış Kara).

<a id="s13-6"></a>
### 13.6. Haziran 2026'da kaydı olmayan çalışanlar

**Beklenen:** hangi kayıt olduğu söylenmediği için sorulur (Olay Sayısı, Talep Sayısı …).

<a id="b14"></a>
## 14. Hedefler (zorunlu seçim)

Hedefler `KpiKarne` tablosundadır (`KpiHedef`). Alan yorumundaki `pivot=KpiAdi,Senaryo` yüzünden KPI ve Senaryo ya tek değerle süzülmeli ya da kırılım olmalıdır. Yanıtların notunda `Kesin` versiyonun varsayıldığı da yazar; hedef iki versiyonda aynıdır.

<a id="s14-1"></a>
### 14.1. Nolimit takımının olay kapatma hedefi ne?

**Beklenen:** KPI seçildi (Olay Kapatma), **Senaryo seçilmedi** → **clarify**: "Bu ölçü için hangi Senaryo değerini kastettiniz?" seçenekler: Bütçe, Revize. "Bütçe" → **250 adet**, "Revize" → **270 adet**.

<a id="s14-2"></a>
### 14.2. Takımlara göre bütçe senaryosundaki talep karşılama hedefleri

**Beklenen:** iki zorunlu alan da tek değer → çalışır (birim adet): Nolimit 90, Kurumsal Satış 80, Bireysel Destek 85, Ağ Operasyon 70, Faturalama 88, Çağrı Merkezi 110, İş Zekâsı 75 (toplam 598).

<a id="s14-3"></a>
### 14.3. Takımların hedefleri

**Beklenen:** KPI ve Senaryo seçilmedi → clarify (önce KPI, sonra Senaryo). KPI ve Senaryo kırılım (boyut) olarak istenirse ("KPI, takım ve senaryoya göre hedefler") soru sorulmaz.

<a id="b15"></a>
## 15. Aralıklar, gruplar ve histogram

Beklenen sayılar script'in veri üretimi Python'da aynen yürütülerek bulundu; gerçek Engine'de henüz doğrulanmadı. 2026'da 30 çalışanın hepsinin izni vardır (toplam 376,5 gün).

<a id="s15-1"></a>
### 15.1. 2026'da 0-5, 6-10, 10+ gün izin kullanan çalışanların dağılımı ⏳

**Beklenen:** ≤ 5 **0**, > 5 – 10 **9**, > 10 **21** (boş aralık da görünür; toplam 30)

<a id="s15-2"></a>
### 15.2. Ocak 2026'da 1, 2, 3 kez talep açan kaç çalışan var? ⏳

**Beklenen:** 1 kez **11**, 2 kez **10**, 3 kez **5**. (4 kez açan 1 kişi tabloda yoktur, notta belirtilir.)

<a id="s15-3"></a>
### 15.3. Ocak 2026'da 1, 2, 3 ve üzeri kez talep açan kaç çalışan var? ⏳

**Beklenen:** 11, 10, "3 ve üzeri" **6**.

<a id="s15-4"></a>
### 15.4. 2026'da çalışanları izin gününe göre 4 eşit gruba böl, grupların talep sayısını göster ⏳

**Beklenen:** sınırlar 9,625 / 12,25 / 14,875; talep sayısı 1. grup **160**, 2. grup **121**, 3. grup **133**, 4. grup **145** (toplam 559). Grupların çalışan sayısı 8, 7, 7, 8.

<a id="s15-5"></a>
### 15.5. 2026'da çalışanları izin gününe göre yüksek, orta, düşük diye ayır ⏳

**Beklenen:** Yüksek (> 14) **9**, Orta (> 10,5 – 14) **10**, Düşük (≤ 10,5) **11**.

<a id="s15-6"></a>
### 15.6. 2026'da izin günü ortalamanın üstünde ve altında olan çalışanların talep sayısını karşılaştır ⏳

**Beklenen:** sınır **12,55**; üstü 13 çalışan **249** talep, altı 17 çalışan **310** talep.

<a id="s15-7"></a>
### 15.7. 2026'da izin gününe göre en üst %10'luk dilimdeki çalışanlar ⏳

**Beklenen:** eşik 16,65; Şule Doğan **22,5**, Çağrı Kurt **18**, Emre Aydın **18**.

<a id="s15-8"></a>
### 15.8. 2026'da çalışanların izin günlerinin histogramı ⏳

**Beklenen:** genişlik 2 seçilir; 4 – 6'dan 22 – 24'e **1, 1, 6, 4, 7, 6, 2, 2, 0, 1**. 20 – 22 aralığı 0 ile görünmelidir. Grafik varsayılanı Histogram.

<a id="s15-9"></a>
### 15.9. 15.8 numaralı sorudan sonra "5'er gün yap" ⏳

**Beklenen:** 5 – 10 **8**, 10 – 15 **14**, 15 – 20 **7**, 20 – 25 **1**.

<a id="s15-10"></a>
### 15.10. 2026'da ortalama aylık izin kullanımlarının dağılımı ⏳

**Beklenen:** genişlik 0,2; 0,4 – 0,6'dan 2 – 2,2'ye **1, 3, 7, 6, 7, 3, 2, 0, 1** (izin kullanılmayan ay 0, 11 aya bölünür). Devamında "yalnızca izin kullandıkları aylara göre" → genişlik 0,5; 1 – 1,5'ten 4 – 4,5'e **1, 7, 7, 8, 4, 2, 1**.

<a id="s15-11"></a>
### 15.11. 2026'da tek seferde kullanılan izin günlerinin dağılımı, 1'er gün ⏳

**Beklenen:** 0 – 1 **27**, 1 – 2 **64**, 2 – 3 **34**, 3 – 4 **32**, 4 – 5 **0**, 5 – 6 **27** kayıt.

Not: kayıt düzeyi

<a id="b16"></a>
## 16. "Ayda N" koşulu

<a id="s16-1"></a>
### 16.1. 2026'da ayda 3 gün ve üstü izin kullanan kaç kişi var? ⏳

**Beklenen:** anlam sorulur, dört seçenek çıkar:

- En az bir ayda → **29** (yalnız Gökçe Ateş dışarıda)
- Aylık ortalamada → **0** (en yüksek ortalama Şule Doğan, 22,5 / 11 = 2,05). Devamında "yalnızca izin kullandığı aylara göre hesapla" → **7** (Emre Aydın, Fatma Koç, Çağrı Kurt, Burak Arslan, Şule Doğan, Serkan Polat, Merve Çetin)
- İstisnasız her ayda → **0** (kimsenin 7'den fazla ayda izni yok)
- Her ay için ayrı ayrı → Ocak'tan Kasım'a **9, 3, 3, 9, 7, 5, 6, 10, 5, 5, 2**

<a id="s16-2"></a>
### 16.2. 16.1 numaralı soruda "Aylık ortalamada" seçilip "yalnızca izin kullandığı aylara göre" dendikten sonra "izin kullanmadığı ayları da say" ⏳

**Beklenen:** yeniden **0**.

<a id="s16-3"></a>
### 16.3. 2026'da en az bir ayda 3 gün ve üstü izin kullanan kaç kişi var? ⏳

**Beklenen:** soru sorulmadan **29**. Tek sayı döner, çalışan kırılımı olmaz. Kapsam satırında 2026 ve "en az 3" koşulu yazar.

<a id="s16-4"></a>
### 16.4. 2026'da ayda en çok kaç gün izin kullandığına göre çalışan dağılımı, her değer ayrı ⏳

**Beklenen:** 2,5 → 1, 3 → 6, 4 → 3, 5 → 12, 5,5 → 1, 6 → 2, 7 → 2, 8 → 2, 9 → 1.

<a id="b17"></a>
## 17. Kümeleme

Sunucunun Şubat 2021 ya da daha yeni olması gerekir. Sayılar script'in veri üretimi Python'da yürütülüp k-means ve z-skor ile bulundu; Qlik'in başlangıç noktaları farklı olduğu için sınırdaki birkaç çalışan başka kümeye düşebilir.

<a id="s17-1"></a>
### 17.1. 2026'da çalışanları talep sayısı ve izin gününe göre 3 kümeye ayır ⏳

**Beklenen:** üç küme, yaklaşık 7 / 12 / 11 çalışan: ortalama 21,6 talep ve 16,1 gün · 18,6 talep ve 9,1 gün · 16,8 talep ve 14,0 gün. Küme özeti tablosu üstte, varsayılan grafik kümeye göre renkli Dağılım. Şule Doğan ve Çağrı Kurt Küme 1'dedir.

<a id="s17-2"></a>
### 17.2. 17.1 numaralı sorudan sonra "4 küme yap" ⏳

**Beklenen:** aynı soru 4 kümeyle; ardından "çalışma süresini de ekle" → üç ölçü (`KMeansND`), Kabarcık seçeneği de çıkar.

<a id="s17-3"></a>
### 17.3. 2026'da benzer takımları olay sayısı ve çalışma süresine göre grupla ⏳

**Beklenen:** küme sayısını Qlik seçer, notta yazar.

<a id="s17-4"></a>
### 17.4. Çalışanları kümele ⏳

**Beklenen:** hangi ölçülere göre olduğu sorulur.

<a id="s17-5"></a>
### 17.5. 2026'da çalışanları izin gününe göre 4 eşit gruba böl ⏳

**Beklenen:** kümeleme DEĞİL, eşit grup (15.4).

<a id="b18"></a>
## 18. Grafikler

Yanıtın altındaki **Grafik** düğmesine basın. Tarayıcı son seçilen türü hatırladığından varsayılan yerine o tür açılabilir. Her türü bir kez **Qlik'e gönder** ile de deneyin ve Qlik'teki sayıları chat'tekiyle karşılaştırın.

<a id="s18-1"></a>
### 18.1. 2026'da talep sayısının 2025'e göre değişimi hangi takımlardan geldi?

**Beklenen:** varsayılan **Şelale**. Son çubuk 2026 toplamıdır (**559**); 2025 çubuğuna takımların farkları eklenince 559 çıkmalıdır. Yanıtta yalnızca fark varsa grafik 0'dan toplam farka gider. Qlik'te waterfall nesnesi, aynı çubuklarla.

<a id="s18-2"></a>
### 18.2. 2026'da talep sayısı 2025'e göre en çok artan 3 takım

**Beklenen:** Şelale seçilince 3 takım, **Diğerleri** ve toplamlar görünür. Debug panelinde `POST /chart/data` satırı çıkar.

<a id="s18-3"></a>
### 18.3. 2026'da takımlara göre medyan izin günü

**Beklenen:** varsayılan **Kutu grafiği**; kutu içindeki çizgi tablodaki medyana eşit olmalıdır. Qlik'e gönderilen nesnede iç boyut `IzinNo` olur; kutuların medyanı chat'tekiyle aynı olmalıdır.

<a id="s18-4"></a>
### 18.4. 2026'da çalışan başına medyan talep sayısı, takımlara göre

**Beklenen:** Kutu grafiği; noktalar çalışanlardır, Qlik'te iç boyut çalışan alanıdır.

<a id="s18-5"></a>
### 18.5. 2026'da taleplerin %80'ini oluşturan takımlar ya da takımlara göre talep sayısı ve kümülatif payı

**Beklenen:** varsayılan **Çubuk + çizgi**: çubuk talep sayısı, çizgi sağ eksende birikimli pay. Qlik'te combo chart.

<a id="s18-6"></a>
### 18.6. 2026'da çalışanların talep sayısındaki payı

**Beklenen:** 8'den çok kalem olduğundan varsayılan **Ağaç haritası**. Qlik'te treemap.

<a id="b19"></a>
## 19. Bilgi soruları

Yanıtın durumu `info` olur. Sorgu planı oluşmaz. Debug panelinde `trace.info` bilgileri, `writtenBy` cevabı LLM'in mi kodun mu yazdığını gösterir.

<a id="s19-1"></a>
### 19.1. Bu uygulamada neler sorabilirim? ⏳

**Beklenen:** uygulama açıklaması, ölçüler, kırılımlar ve örnek sorular.

<a id="s19-2"></a>
### 19.2. Hangi ölçüler var? ⏳

**Beklenen:** ölçü tablosu; `desc` girilmemiş alanlarda "Tanımı girilmemiş".

<a id="s19-3"></a>
### 19.3. Çözüm süresi ne demek, nasıl hesaplanıyor? ⏳

**Beklenen:** alanın `desc` metni kelimesi kelimesine ve hesaplama biçimi.

<a id="s19-4"></a>
### 19.4. Veri en son ne zaman yüklendi? ⏳

**Beklenen:** QMC'deki son reload zamanıyla aynı olmalı (Türkiye saati).

<a id="s19-5"></a>
### 19.5. Hangi tarihten beri veri var? ⏳

**Beklenen:** olay, talep, izin gibi her tablo için ilk ve son tarih. Kontrol: Qlik'te `Date(Min({1<[OlayNo]={"*"}>} Tarih))`.

<a id="s19-6"></a>
### 19.6. Hangi takımlar var? ⏳

**Beklenen:** bilgi sorusu DEĞİL, veri sorusu (`answered`).

<a id="s19-7"></a>
### 19.7. Section access'li bir uygulamada kısıtlı kullanıcıyla "Hangi kırılımlar var?" ⏳

**Beklenen:** örnek değerlerde yalnızca o kullanıcının görebildiği değerler çıkmalı.

<a id="b20"></a>
## 20. Ret ve sınır soruları

Yanıtın durumu `rejected` olur ve `logs/rejections.jsonl` dosyasına yazılır. 20.7 kısmen cevaplanır, 20.8 ret değildir.

| No | Soru | Kod | Neden |
|---|---|---|---|
| <a id="s20-1"></a>20.1 | "2026'da talepler neden arttı?" | OUT_OF_SCOPE | why |
| <a id="s20-2"></a>20.2 | "2027'de kaç talep gelir?" | OUT_OF_SCOPE | forecast |
| <a id="s20-3"></a>20.3 | "Çağrı Merkezi'ne 5 kişi daha eklesek olay sayısı ne olurdu?" | OUT_OF_SCOPE | scenario |
| <a id="s20-4"></a>20.4 | "Her çalışanın ilk talebinden sonraki talebine kadar geçen süre" | NOT_SUPPORTED_YET | ROW_SEQUENCE (tek tek kayıtların sırası) |
| <a id="s20-5"></a>20.5 | "Müşteri memnuniyeti puanı en düşük takım hangisi?" | NEEDS_MODEL_CHANGE | MISSING_FIELD (alan yok) |
| <a id="s20-6"></a>20.6 | 5'ten fazla ara adım gerektiren soru | NOT_SUPPORTED_YET | TOO_MANY_STEPS (sınır) |
| <a id="s20-7"></a>20.7 | "2026'da kaç talep geldi ve neden arttı?" | OUT_OF_SCOPE, **kısmi** | why: **559** cevaplanır, sonuna "Not: Sorunuzun bir kısmını yanıtlayamadım. Bunun nedenini veriden gösteremiyorum …" eklenir; kayıt `partial: true` |
| <a id="s20-8"></a>20.8 | "Talep aciliyetine göre 2026 talep sayısı" (eş anlamlı alan) | ret değil | Ayrıştırıcı yanlışlıkla `no_data` (rejectWhy "talep aciliyeti") derse bile yakın alan kontrolü "Talep Önceliği" alanını bulur ve ret yerine kullanıcıya sorar |
| <a id="s20-9"></a>20.9 | Aggr boyutlarının tekil değer çarpımı 1.000.000'u aşan grup içi kıyas | NOT_SUPPORTED_YET | AGGR_TOO_LARGE (sınır; bu test uygulamasında çarpım küçük olduğu için `steps.maxAggrRows: 100` ile denenebilir: 11.5 → 30 × 7 = 210 > 100) |
| <a id="s20-10"></a>20.10 | "Ortalama izin gününün aylık kümülatifi" ⏳ | NOT_SUPPORTED_YET | CUMULATIVE_NON_ADDITIVE (ortalama birikmez) |
| <a id="s20-11"></a>20.11 | "2026'da kümülatif talep açan çalışan sayısı" ⏳ | NOT_SUPPORTED_YET | CUMULATIVE_DISTINCT (aynı çalışan birden çok ayda) |
| <a id="s20-12"></a>20.12 | "En uzun talep artış serisi kaç ay?" ⏳ | NOT_SUPPORTED_YET | WINDOW_STREAK_LENGTH |
| <a id="s20-13"></a>20.13 | "Çalışma süresine göre ağırlıklı ortalama izin günü" ⏳ | NOT_SUPPORTED_YET | WEIGHT_TABLES (iki alan ayrı tablolarda) |

Konu dışı sorular (hava durumu vb.) ve sohbet kaydedilmez. Kullanıcı yalnızca sade mesajı görür; kod ve neden yanıtın `rejection` / `error` alanında, debug panelinde ("RET" satırı) ve JSONL kaydındadır. Kayıtları görmek için: `GET /rejections?code=NOT_SUPPORTED_YET`.

<a id="b21"></a>
## 21. Devam önerileri

Yanıtın altındaki düğmeler. Hepsinde debug panelinde düğmenin kaydında LLM sayısı 0 olmalı.

<a id="s21-1"></a>
### 21.1. "2026'da olay sayısı" sorusundan sonra "Olay Önceliği bazında" ⏳

**Kontrol:** Üç düğme çıkar: Olay Önceliği bazında, Bir önceki yılla kıyasla, Aylara göre. Kırılımın toplamı ilk yanıttaki sayıya eşittir.

<a id="s21-2"></a>
### 21.2. 21.1 numaralı sorudan sonra ilk satırın düğmesi ("Orta: Tarife bazında" gibi) ⏳

**Kontrol:** Toplam satırı, 21.1'deki ilk satırın sayısına eşittir. "Şöyle anladım"da öncelik filtresi görünür.

<a id="s21-3"></a>
### 21.3. "2026'da olay sayısı" yanıtındaki "Bir önceki yılla kıyasla" ⏳

**Kontrol:** Güncel sütunu ilk yanıtla, önceki sütunu "2025'te olay sayısı" sorusunun cevabıyla aynıdır.

<a id="s21-4"></a>
### 21.4. "2026'da en çok izin kullanan 5 çalışan" sorusundan sonra "En düşük 5" ⏳

**Kontrol:** Farklı beş çalışan, azdan çoğa sıralı gelir. İzni hiç olmayan çalışan listede yer almaz.

<a id="s21-5"></a>
### 21.5. Ayarlar panelinde devam önerilerini kapatıp yeni soru sorma ⏳

**Kontrol:** Var olan öneriler gizlenir, yeni yanıtta öneri çıkmaz; sayfa yenilenince tercih korunur.

<a id="b22"></a>
## 22. Yanıt düzeni ve Ayarlar

Yanıtta sıra hep aynıdır: cümle, kapsam ve veri yükleme zamanı. Tablo, grafik ve "Şöyle anladım" altta açılıp kapanır.

<a id="s22-1"></a>
### 22.1. "2026'da olay sayısı" ⏳

**Kontrol:** Cümledeki sayı Qlik'teki değerle aynıdır; cümlenin altında ayrı bir sayı kutusu yoktur. Kapsam "2026 yılı", veri yükleme zamanı uygulamanın son yüklenmesidir. Tek sayı için ayrıca tablo çıkmaz.

<a id="s22-2"></a>
### 22.2. "Geçen yıla göre olay sayısı en çok artan 3 takım" ⏳

**Kontrol:** Cümledeki takım ve sayılar tablonun ilk satırıyla aynıdır.

<a id="s22-3"></a>
### 22.3. Birkaç farklı soruda cümle denetimi ⏳

**Kontrol:** Cümledeki her sayı tabloda, toplamda ya da soruda vardır. Debug'da `summarizer` iki kez çalıştıysa ikinci isteğin sonunda "ÖNCEKİ HATA" yazar; bu sık oluyorsa hangi sayının reddedildiğini bildirin.

<a id="s22-4"></a>
### 22.4. Ayarlar panelinde Kısa, Standart, Ayrıntılı ⏳

**Kontrol:** Kısa'da ayrıntılar kapanır, Standart'ta tablo, Ayrıntılı'da tablo, grafik ve "Şöyle anladım" açık gelir. Sayfa yenilenince seçim korunur. Telefonda cümle ve kapsam kaydırmadan görünür.

<a id="b23"></a>
## 23. Birim, ölçek, biçim, yön ve varsayılan

`KpiKarne` tablosu modele takım üzerinden bağlıdır:

- **Takım bazlı:** Tahsilat Hacmi, İhracat Geliri, Kağıt Tüketimi, Olay Kapatma, Talep Karşılama. Bölgeye göre sorulunca takımlar toplanır.
- **Bölge bazlı:** Kredi Bakiyesi, Atık Miktarı, Takipteki Kredi Tutarı, Takipteki Kredi Oranı. Takıma göre değeri yoktur.

Birim `KpiBirim`, ölçek `KpiOlcek` kolonundan okunur. `KpiGerceklesen` ham, `KpiHedef` ölçeğe bölünmüş saklanır. Biçim `KpiFormat`, yön `KpiYon` kolonundadır. Soruda versiyon geçmezse `Kesin` alınır; bu, aşağıdaki her yanıtın notunda yazmalıdır.

<a id="s23-1"></a>
### 23.1. Tahsilat Hacmi KPI'ının gerçekleşeni kaç? ⏳

**Beklenen:** **20,75 milyon TL**. Grafikteki gösterge de birimiyle yazar.

<a id="s23-2"></a>
### 23.2. KPI bazında gerçekleşen ve KPI hedefi ⏳

**Beklenen:** hedefin senaryosu sorulur; "Bütçe" seçilince aşağıdaki tablo gelir. Gerçekleşen kolonu boş geliyorsa Senaryo filtresi yalnızca hedefe değil bütün sorguya yazılmıştır. Toplam satırı yazılmaz, birimlerin farklı olduğu not edilir. Oran satırı boştur: bölgelerin yüzdesi toplanmaz. **Grafik** düğmesi çıkmaz.

| KPI | Gerçekleşen | KPI Hedefi |
|---|---:|---:|
| Kredi Bakiyesi | 5,5 milyar TL | 6,0 milyar TL |
| Takipteki Kredi Tutarı | 116,9 milyon TL | 100,0 milyon TL |
| Tahsilat Hacmi | 20,75 milyon TL | 22,00 milyon TL |
| İhracat Geliri | 6,1 milyon USD | 7,0 milyon USD |
| Kağıt Tüketimi | 26,0 bin kg | 28,0 bin kg |
| Olay Kapatma | 447 adet | 1.690 adet |
| Talep Karşılama | 334 adet | 598 adet |
| Atık Miktarı | 73 ton | 70 ton |
| Takipteki Kredi Oranı | – | – |

<a id="s23-3"></a>
### 23.3. Tahsilat Hacmi'nin takımlara göre gerçekleşeni ⏳

**Beklenen:** cümlede en yüksek değer **4,50 milyon TL** (Nolimit) birimiyle yazılır. Nolimit 4,50, Faturalama 3,60, Kurumsal Satış 3,25, Çağrı Merkezi 2,90, Bireysel Destek 2,75, İş Zekâsı 2,25, Ağ Operasyon 1,50; toplam **20,75 milyon TL**. Grafikte eksen adı "Gerçekleşen (milyon TL)" olur. **Qlik'e gönder** ile oluşan nesnede de aynı sayılar olmalıdır.

<a id="s23-4"></a>
### 23.4. Tahsilat Hacmi ve Kredi Bakiyesi'nin toplam gerçekleşeni ⏳

**Beklenen:** sayı yazılmaz. Birim aynı ama ölçekler farklı (milyon, milyar): farklı KPI'lar toplanmaz, nedeni açıklanır.

<a id="s23-5"></a>
### 23.5. Tahsilat Hacmi ve Kredi Bakiyesi'nin toplam KPI hedefi ⏳

**Beklenen:** toplam yazılmaz (22 + 6 = 28 yanlış olurdu: biri milyon, öteki milyar). Hedef tek KPI için hesaplandığından hangi KPI'ın istendiği sorulur.

<a id="s23-6"></a>
### 23.6. KPI gerçekleşenlerinin toplamı kaç? ⏳

**Beklenen:** sayı yazılmaz; TL, USD, kg, ton ve adet toplanamadığı açıklanır. "Kayıt bulunamadı" denmemelidir.

<a id="s23-7"></a>
### 23.7. KPI ve bölgeye göre gerçekleşen ⏳

**Beklenen:** çapraz tablo; her hücre kendi birimiyle (Kredi Bakiyesi / Marmara **2,1 milyar TL**, Kağıt Tüketimi / Ege **7,7 bin kg**). İki seviyedeki KPI'lar da dolu gelir. Sütun toplamı yoktur.

<a id="s23-8"></a>
### 23.8. Takipteki Kredi Tutarı KPI'ında gerçekleşeni en kötü bölge ⏳

**Beklenen:** **Marmara**, **38,2 milyon TL**. Yön kolonunda `düşük` yazar, bu yüzden en yüksek değer en kötüdür. "En iyi bölge" sorulunca Doğu Anadolu, 12,6 milyon TL.

<a id="s23-9"></a>
### 23.9. Tahsilat Hacmi KPI'ında gerçekleşeni en kötü takım ⏳

**Beklenen:** **Ağ Operasyon**, **1,50 milyon TL** (yön `yüksek`: en düşük değer en kötü).

<a id="s23-10"></a>
### 23.10. Takipteki Kredi Oranı'nın bölgelere göre gerçekleşeni ⏳

**Beklenen:** Doğu Anadolu **%3,2**, Ege **%2,7**, Akdeniz **%2,2**, Marmara **%1,8**, İç Anadolu **%1,8**; toplam yazılmaz (kolonda 0,032 gibi durur, biçim `0,0%`). Kırılımsız sorulursa sayı yerine yüzdelerin toplanamayacağı açıklanır.

<a id="s23-11"></a>
### 23.11. KPI bazında gerçekleşeni en kötü 3 KPI ⏳

**Beklenen:** KPI'ların yönü farklı olduğundan iyi/kötü sıralaması yapılamadığı yazılır.

<a id="s23-12"></a>
### 23.12. Geçici versiyonda Tahsilat Hacmi'nin gerçekleşeni ⏳

**Beklenen:** **18,00 milyon TL**. Varsayılan (`Kesin`) uygulanmaz.

<a id="s23-13"></a>
### 23.13. Tüm versiyonlarda Tahsilat Hacmi'nin toplam gerçekleşeni ⏳

**Beklenen:** **38,75 milyon TL**. Varsayılan uygulanmaz.

<a id="s23-14"></a>
### 23.14. Bölgelere göre Tahsilat Hacmi'nin gerçekleşeni ⏳

**Beklenen:** takım bazlı KPI bölgeye toplanır: Marmara **7,75**, Ege **5,85**, Akdeniz **2,90**, İç Anadolu **2,75**, Doğu Anadolu **1,50 milyon TL**; toplam 20,75.

<a id="s23-15"></a>
### 23.15. Marmara bölgesinin Kredi Bakiyesi gerçekleşeni ⏳

**Beklenen:** **2,1 milyar TL**.

<a id="s23-16"></a>
### 23.16. Nolimit takımının Kredi Bakiyesi gerçekleşeni ⏳

**Beklenen:** kayıt yok; bu KPI bölge bazındadır. Marmara'nın 2,1 milyar TL'si Nolimit'e yazılmamalıdır.

<a id="s23-17"></a>
### 23.17. Nolimit takımının Olay Kapatma gerçekleşeni ⏳

**Beklenen:** **74 adet**; [4.1](#s4-1) ile aynı sayı, çünkü bu KPI olay kayıtlarından hesaplanır. Talep Karşılama sorulursa **54 adet**.

<a id="b24"></a>
## 24. Alan açıklaması ve dipnot

`KpiKarne` tablosunun dipnotu tablo yorumundadır (kaynak). `KpiGerceklesen` için açıklama ve kısıt KPI'a göre değişir, `KpiAciklama` ve `KpiDipnot` kolonlarından okunur. Metinleri LLM soruya göre yorumlar; kelimeler farklı olabilir, **anlam ve kaynak adı aynı kalmalıdır**.

<a id="s24-1"></a>
### 24.1. Tahsilat Hacmi KPI'ının gerçekleşeni kaç? ⏳

**Beklenen:** 23.1'deki sayı. Altında açık gelen **Dipnot**: kaynak kurumsal veri ambarı, KPI veri martı; 07:00; iptal edilen işlemler hariç. **Alan açıklamaları** kapalı gelir; açınca tahsil edilen toplam tutar olduğu yazar. İkisinde de "Özgün metin" açılır.

<a id="s24-2"></a>
### 24.2. KPI bazında gerçekleşen ⏳

**Beklenen:** özgün metinde "Kredi Bakiyesi, Takipteki Kredi Tutarı, Takipteki Kredi Oranı" için tek satır (gayrinakdi krediler dahil değildir), "Olay Kapatma, Talep Karşılama" için tek satır (iptal edilen kayıtlar sayılmaz), Tahsilat Hacmi ve Atık Miktarı için kendi kısıtları, sonda KPI adı olmadan kaynak. Dipnotu olmayan KPI'lar listelenmez. Satırların sırası tablodaki sıraya göredir.

<a id="s24-3"></a>
### 24.3. Kağıt Tüketimi'nin gerçekleşeni ve KPI hedefi ⏳

**Beklenen:** senaryo sorulur, seçilince yanıt gelir. Bu KPI'ın kendi dipnotu yoktur: yalnızca kaynak ve "KPI Hedefi" için hedeflerin yıl içinde değişmediği.

<a id="s24-4"></a>
### 24.4. Ayarlar panelinde Alan açıklamaları ve Dipnot ⏳

**Kontrol:** İşaretler ekrandaki yanıtlara hemen uygulanır, sayfa yenilenince korunur. Kısa'da ikisi de kapalı, Standart'ta dipnot, Ayrıntılı'da ikisi de açıktır.

<a id="s24-5"></a>
### 24.5. Birkaç farklı soruda yorumun doğruluğu ⏳

**Kontrol:** Yorumu "Özgün metin" ile karşılaştırın: kısıt atlanmamış, yeni bilgi eklenmemiş olmalı. Yorum yerine hep özgün metin geliyorsa debug'daki `trace.noteCheck` nedenini yazar.

<a id="ek-a"></a>
## Ek A. Yönlendirme ve tarih biçimi

**Yönlendirme.** `assistant.pipeline: "auto"` (varsayılan) ile önce terim ayırıcı çalışır. Debug'da `trace.route` ve "Tek parçacıklı soru / Çok parçacıklı soru" aşaması görünür.

| Soru | Beklenen yol | Neden |
|---|---|---|
| 4.1–4.7, 5.1–5.4, 6.1, 6.2, 7.1, 7.2, 8.1–8.3 (tek ölçü, kırılım, dönem karşılaştırması, oran, evet/hayır) | v1: terim ayırıcı → planlayıcı | tek parçacık |
| 10.1, 10.2 (nested, tek koşullu sayım) | v1 | `condition` ile tek parçacık (v1 nested kalıbı) |
| 10.4, 10.5 (adımlı) | v2 | ara küme (`steps`) |
| 11. bölüm, 8.4, 7.3, 13.1 | v2 | terim ayırıcı `multiPart: true` |

**Tarih biçimi (`fmt=`).** Test uygulamasında `Tarih` için `fmt=DD.MM.YYYY`, `İşe Giriş Tarihi` için `fmt=DD MMMM YYYY` vardır. Örnek sorular: [5.7](#s5-7), [5.5](#s5-5).

<a id="ek-b"></a>
## Ek B. Eski soru numaraları

Eski yazışmalarda ve notlarda geçen S numaralarının karşılığı.

| Eski | Yeni | Eski | Yeni | Eski | Yeni | Eski | Yeni | Eski | Yeni |
|---|---|---|---|---|---|---|---|---|---|
| S1 | [4.1](#s4-1) | S22 | [10.5](#s10-5) | S51 | [4.8](#s4-8) | S72 | [9.5](#s9-5) | S93 | [16.1](#s16-1) |
| S2 | [4.2](#s4-2) | S23 | [11.1](#s11-1) | S52 | [4.9](#s4-9) | S73 | [5.10](#s5-10) | S94 | [16.3](#s16-3) |
| S3 | [4.3](#s4-3) | S24 | [11.2](#s11-2) | S53 | [4.10](#s4-10) | S74 | [5.9](#s5-9) | S95 | [16.4](#s16-4) |
| S4 | [4.4](#s4-4) | S25 | [11.5](#s11-5) | S54 | [6.3](#s6-3) | S75 | [20.13](#s20-13) | S96 | [4.12](#s4-12) |
| S5 | [4.5](#s4-5) | S26 | [11.6](#s11-6) | S55 | [6.4](#s6-4) | S76 | [19.1](#s19-1) | S97 | [9.2](#s9-2) |
| S6 | [4.6](#s4-6) | S27 | [8.4](#s8-4) | S56 | [9.1](#s9-1) | S77 | [19.2](#s19-2) | S98 | [16.2](#s16-2) |
| S7 | [5.1](#s5-1) | S28 | [7.3](#s7-3) | S57 | [4.13](#s4-13) | S78 | [19.3](#s19-3) | S99 | [17.1](#s17-1) |
| S8 | [5.2](#s5-2) | S29 | [11.4](#s11-4) | S58 | [5.6](#s5-6) | S79 | [19.4](#s19-4) | S100 | [17.2](#s17-2) |
| S9 | [5.3](#s5-3) | S30 | [13.1](#s13-1) | S59 | [15.1](#s15-1) | S80 | [19.5](#s19-5) | S101 | [17.3](#s17-3) |
| S10 | [5.4](#s5-4) | S31 | [14.1](#s14-1) | S60 | [8.5](#s8-5) | S81 | [19.6](#s19-6) | S102 | [17.4](#s17-4) |
| S11 | [6.1](#s6-1) | S32 | [14.2](#s14-2) | S61 | [5.8](#s5-8) | S82 | [19.7](#s19-7) | S103 | [17.5](#s17-5) |
| S12 | [6.2](#s6-2) | S33 | [14.3](#s14-3) | S62 | [7.4](#s7-4) | S83 | [15.2](#s15-2) | S104 | [18.1](#s18-1) |
| S13 | [7.1](#s7-1) | S34 | [20.1](#s20-1) | S63 | [20.11](#s20-11) | S84 | [15.3](#s15-3) | S105 | [18.2](#s18-2) |
| S14 | [7.2](#s7-2) | S35 | [20.2](#s20-2) | S64 | [20.12](#s20-12) | S85 | [15.4](#s15-4) | S106 | [18.3](#s18-3) |
| S15 | [8.1](#s8-1) | S36 | [20.3](#s20-3) | S65 | [13.3](#s13-3) | S86 | [15.5](#s15-5) | S107 | [18.4](#s18-4) |
| S16 | [8.2](#s8-2) | S37 | [20.4](#s20-4) | S66 | [13.4](#s13-4) | S87 | [15.6](#s15-6) | S108 | [18.5](#s18-5) |
| S17 | [8.3](#s8-3) | S38 | [20.5](#s20-5) | S67 | [13.5](#s13-5) | S88 | [15.7](#s15-7) | S109 | [18.6](#s18-6) |
| S18 | [10.1](#s10-1) | S39 | [20.6](#s20-6) | S68 | [13.6](#s13-6) | S89 | [15.8](#s15-8) |  |  |
| S19 | [10.2](#s10-2) | S40 | [20.7](#s20-7) | S69 | [4.14](#s4-14) | S90 | [15.9](#s15-9) |  |  |
| S20 | [4.7](#s4-7) | S41 | [20.8](#s20-8) | S70 | [4.15](#s4-15) | S91 | [15.10](#s15-10) |  |  |
| S21 | [10.4](#s10-4) | S42 | [20.9](#s20-9) | S71 | [10.6](#s10-6) | S92 | [15.11](#s15-11) |  |  |

S43-S50 numaraları eski dosyada ikişer soruya verilmişti:

| Eski | Soru | Yeni |
|---|---|---|
| S43 | 2026'da düşük öncelikli talep sayısı 2025'tekinden fazla olan çalışanların bölgeleri | [11.3](#s11-3) |
| S43 | 2026'da aylık kümülatif talep sayısı | [7.5](#s7-5) |
| S44 | Ayşe Yılmaz'ın işe giriş tarihi | [5.7](#s5-7) |
| S44 | 2026'da aylık talep sayısı ve 3 aylık hareketli ortalaması | [7.6](#s7-6) |
| S45 | 2026 Ocak'ta günlük Nolimit olay sayısı | [5.5](#s5-5) |
| S45 | 2026'da her ay bir önceki aya göre talep sayısı değişimi | [7.7](#s7-7) |
| S46 | 2026 1. çeyrekte mobil kanaldan gelen talep sayısı takım bazında 2. çeyreğe göre daha fazla olan takımların talep sayılarını göster | [12.1](#s12-1) |
| S46 | Art arda 3 ay talep sayısı artan çalışanlar | [7.8](#s7-8) |
| S47 | Mobil talep sorusunu "tüm kanallarda" ile sorma | [12.2](#s12-2) |
| S47 | 2026'da takımlara göre medyan izin günü | [9.3](#s9-3) |
| S48 | 2026 1. çeyrekte mobil talep sayısı 2025 yılındakinden fazla olan takımlar | [12.3](#s12-3) |
| S48 | 2026'da çalışan başına medyan talep sayısı | [9.4](#s9-4) |
| S49 | Ocak 2026'da hiç kritik olayı olmayan çalışanlar | [13.2](#s13-2) |
| S49 | 2026'da en çok talep açan 3 takım ve diğerleri | [6.5](#s6-5) |
| S50 | 2026'da talep sayısı 15 ile 17 arasında olan çalışanlar | [10.3](#s10-3) |
| S50 | Ortalama izin gününün aylık kümülatifi | [20.10](#s20-10) |
