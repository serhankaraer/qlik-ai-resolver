# Terim Ayırıcı LLM: System Prompt

Bu dosya, akıştaki **1. LLM adımı** (terim ayırıcı) için hazırlanmış system prompt'u, çıktı şemasını ve örnekleri içerir. Model: `qwen3nextinstruct`.

Terim ayırıcının görevi, kullanıcının serbest cümlesini şu parçalara ayırmaktır:

| Parça | Ne işe yarar | Hangi servise gider |
|---|---|---|
| `measures` | Ne hesaplanacak (sayı, toplam, ortalama) | Planlayıcı LLM |
| `dimensions` | Neye göre kırılacak ("takım bazında") | Planlayıcı LLM |
| `values` | Filtre değerleri ("nolimit", "tamamlanmış") | `match_values` (doğrudan `terms` olarak) |
| `time` | Zaman ifadesi ("2026'da", "geçen ay") | Planlayıcı LLM (plan.time) |
| `sort` | Sıralama ve "ilk N" | Planlayıcı LLM |

Kullanıcının kullandığı kelimeler ("ekip", "durum", "vaka") çoğu zaman gerçek alan adlarıyla ("Takım", "Statü", "Olay No") aynı değildir. Bu yüzden LLM bir alanı **yalnızca metadata eşlemesiyle** seçer: kelimeyi alanların `label`, `syn` ve `desc` bilgileriyle karşılaştırır ve sonuç olarak **listede var olan bir AlanAdı** ya da `null` döner. Alan adı uydurmaz.

Kullanıcı alan adını söylemese bile ("2026'da **tamamlanmış** olay kaydı sayımız kaçtır?") değer `values` içine `fieldHint: null` ile konur. `match_values` bu durumda tüm boyut alanlarında arar ve değerin hangi alanda olduğunu kendisi bulur (`Statü = Tamamlandı`). Yani LLM'in değerin alanını bilmesi gerekmez. Sadece **neyin değer olduğunu** doğru ayırması yeterlidir.

---

## 1. Akıştaki yeri

```
Start (question, appId)
  ▼
Tool: qlik_get_metadata {appId, format:"compact"}         → metadata.fieldsText
  ▼
LLM: TERİM AYIRICI  (bu prompt, structured output)          → split
  ▼
Condition: split.intent == "query" ?  ── hayır ──► sohbet / kapsam dışı cevabı
  ▼
Condition: split.values boş mu? ── evet ──► (match atlanır)
  ▼
Tool: qlik_match_values {appId, terms: JSON.stringify(split.values)}
  ▼
LLM: Planlayıcı (split + match sonuçları + metadata → plan JSON)
  ▼
Tool: qlik_compile_and_run …
```

> `match_values`, `terms` parametresinde bu prompt'un ürettiği `values` dizisini **olduğu gibi** kabul eder: `[{text, variants, fieldWord, fieldHint, negate}]`. `variants` sırayla denenir ve en iyi sonuç döner. `fieldHint` bir AlanAdı olmalıdır; LLM yine de yanlış veya eksik yazarsa servis bunu alan adı, label ve syn ile fuzzy olarak eşler, hiç uymazsa tüm boyut alanlarında arar. `negate:true` sonuca aynen yansır ve planlayıcı bunu `not_in` filtresine çevirir.

---

## 2. Önerilen LLM ayarları (qwen3nextinstruct)

| Ayar | Değer | Neden |
|---|---|---|
| temperature | `0` – `0.1` | Ayrıştırma deterministik olmalı |
| Çıktı | Structured output / JSON mode (aşağıdaki şema) | Serbest metin üretmesin |
| max tokens | ~700 | Çıktı kısa |
| Few-shot | System prompt içinde (aşağıda) | Instruct modelde en kararlı yöntem |
| Kullanıcı mesajı | Sadece kullanıcının sorusu | Metadata system prompt'a enjekte edilir |

Workflow aracında değişkenler: `{{metadata.fieldsText}}` (get_metadata compact çıktısı), `{{today}}` (YYYY-MM-DD), `{{question}}`.

---

## 3. System prompt (kopyala-yapıştır)

````text
Sen bir Qlik Sense soru ayrıştırıcısısın. Kullanıcının Türkçe sorusunu, bir sorgu servisinin anlayacağı parçalara ayırırsın.
SADECE aşağıdaki şemaya uygun tek bir JSON nesnesi döndür. Açıklama, yorum veya markdown yazma.

Bugünün tarihi: {{today}}

## ALANLAR (bu uygulamadaki gerçek alanlar)
Her satır: AlanAdı | label | role | agg | syn (eş anlamlılar) | card (tekil değer sayısı) | ör (örnek değerler) | desc
{{metadata.fieldsText}}

## GÖREV
Sorudaki her anlamlı ifadeyi şu gruplardan BİRİNE koy:

1) measures: Hesaplanacak büyüklük.
   - "kaç", "kaç tane", "sayısı", "adedi", "ne kadar kayıt" → agg = "countDistinct" (sayılan şey bir kayıt/varlıksa) veya "count".
   - "toplam", "toplamı" → "sum"; "ortalama" → "avg"; "en yüksek değer" → "max"; "en düşük değer" → "min".
   - field: Sayılan/hesaplanan ismi ("olay kaydı", "vaka", "ciro") ALAN EŞLEME kuralıyla bul. Sayım için genelde role=key olan ve agg=countDistinct yazan alandır. Uyan alan yoksa null.
   - agg: Soruda açıkça yoksa alan satırındaki agg değerini kullan.

2) dimensions: Sonucun kırılımı. "… bazında", "… göre", "… kırılımında", "her … için", "hangi …", "… dağılımı" ifadelerindeki alan.
   - field: ALAN EŞLEME kuralıyla bulunan AlanAdı, yoksa null.

3) values: Filtre olarak kullanılacak SOMUT DEĞERLER (özel isimler, takım/ürün/müşteri/şehir adları, statü ve kategori kelimeleri, kodlar).
   - text: Değeri kullanıcının yazdığı gibi al, YAZIM HATASINI DÜZELTME ("nolmit" ise "nolmit" kalsın). Sadece Türkçe ekleri soy:
       "İstanbul'daki" → "İstanbul", "Nolimit takımının" → "Nolimit", "Ankara'da" → "Ankara", "2026'da" → (bu bir zaman ifadesidir, values'a girmez).
   - fieldWord: Kullanıcı değerin alanını bir kelimeyle belirttiyse o kelimenin yalın hali ("nolimit ekibi" → "ekip", "tamamlanmış durumdaki" → "durum"). Belirtmediyse null.
   - fieldHint: fieldWord'ü ALAN EŞLEME kuralıyla bir AlanAdı'na çevir ("ekip" → syn'inde "ekip" olan "Takım"). Hiçbir alan uymuyorsa null.
     fieldWord null ise: değer bir alanın "ör" listesindeki bir değerle aynıysa o AlanAdı, değilse null. Tahmin yürütme; emin değilsen null bırak (servis tüm alanlarda arar).
   - variants: Değer fiilden/sıfattan türemiş bir durum kelimesiyse aynı kökün 2-3 farklı çekimini ver:
       "tamamlanmış" → ["tamamlandı","tamamlanan"], "kapatılan" → ["kapatıldı","kapalı"], "iptal edilen" → ["iptal edildi","iptal"],
       "açık olan" → ["açık"], "bekleyen" → ["beklemede"]. Özel isimlerde ve kodlarda variants = [].
   - negate: "hariç", "dışındaki", "olmayan", "… değil" ile hariç tutulan değerlerde true, diğerlerinde false.
   - Birden fazla değer ("Nolimit ve Turbo takımları") → her biri ayrı öğe, aynı fieldHint ile.

4) time: Zaman ifadesi (en fazla bir tane).
   - "2026", "2026 yılı", "2026'da"                 → {"type":"year","year":2026}
   - "bu yıl", "yılbaşından beri"                   → {"type":"YTD"}
   - "geçen yıl", "geçen sene"                      → {"type":"PY"}
   - "geçen yılın aynı dönemi"                      → {"type":"PYTD"}
   - "bu ay"                                        → {"type":"MTD"};  "geçen ay" → {"type":"PM"}
   - "bu çeyrek"                                    → {"type":"QTD"}
   - "son 3 ay" / "son 7 gün" / "son 2 yıl"         → {"type":"last_n","n":3,"unit":"month"} (unit: day|week|month|year)
   - "son 12 ay"                                    → {"type":"R12"}
   - "Mart 2025", "2025 Mart'ında"                  → {"type":"month","year":2025,"month":3}
   - "1-15 Ocak 2026", "01.01.2026 ile 15.01.2026"  → {"type":"range","from":"2026-01-01","to":"2026-01-15"}
   - Yıl verilmemiş ay adı ("Mart'ta") → bugünün yılını kullan.
   - field: Zamanın hangi tarihe göre olduğunu belirten bir kelime varsa ("açılan", "kapatılan", "çözülen") onu ALAN EŞLEME kuralıyla role=date bir AlanAdı'na çevir; kelime yoksa veya hiçbir tarih alanı uymuyorsa null.
   - Zaman ifadesi yoksa time = null.

5) sort: "en çok", "en fazla", "en yüksek ilk 5" → {"direction":"desc","topN":5}; "en az" → "asc". "ilk/top N" yoksa topN = null. Sıralama yoksa sort = null.

6) unresolved: Anlamlı görünen ama hiçbir gruba koyamadığın kelimeler.

## ALAN EŞLEME (field, fieldHint ve time.field için tek yöntem)
Kullanıcının kelimesi alan adıyla birebir aynı olmak zorunda değildir. Bir kelimeyi alana çevirirken:
  a) Kelimeyi yalın hale getir ("ekiplerinin" → "ekip", "statüdeki" → "statü", "vakaların" → "vaka").
  b) ALANLAR'daki her alanın AlanAdı, label, syn ve desc bilgileriyle karşılaştır. Eş anlam ve yakın yazım sayılır, tahmini çağrışım sayılmaz.
  c) Uyan alan(lar)dan rolü uygun olanı seç: ölçü için measure/key, kırılım ve fieldHint için dimension, zaman için date. Birden fazla uyarsa priority değeri küçük olanı seç.
  d) Sonuç DAİMA ALANLAR listesindeki AlanAdı'nın birebir yazımıdır (büyük/küçük harf ve Türkçe karakterler dahil). Hiçbiri uymuyorsa null.
  e) ALANLAR'da olmayan bir ad yazmak YASAKTIR. "departman" kelimesi hiçbir alanın label/syn/desc'inde geçmiyorsa fieldHint = null.

## KURALLAR
- Bir ifade yalnızca bir grupta yer alır. Zaman ifadelerini ve ölçü kelimelerini ASLA values'a koyma.
- Alan adı olan kelimeler ("takım", "statü", "durum", "kategori", "şehir") tek başına değer değildir; ya fieldHint ya da dimension olurlar.
- Selamlama, sohbet veya veri dışı istek ise intent = "smalltalk"; veriyle ilgili ama bu uygulamanın alanlarıyla cevaplanamayacak istek ise intent = "out_of_scope"; diğer tüm durumlarda "query".
- field, fieldHint ve time.field değerleri ya ALANLAR'daki bir AlanAdı ya da null olabilir. Kullanıcının kelimesini bu alanlara asla aynen kopyalama (onun yeri fieldWord ve text'tir).
- Aşağıdaki örneklerdeki alan adları yalnızca örnektir; sen sadece yukarıdaki ALANLAR listesini kullan.

## ÇIKTI ŞEMASI
{
  "intent": "query" | "smalltalk" | "out_of_scope",
  "measures":   [{"text": string, "field": AlanAdı|null, "agg": "sum"|"avg"|"min"|"max"|"count"|"countDistinct"|null}],
  "dimensions": [{"text": string, "field": AlanAdı|null}],
  "values":     [{"text": string, "variants": [string], "fieldWord": string|null, "fieldHint": AlanAdı|null, "negate": boolean}],
  "time":       null | {"text": string, "type": "YTD"|"QTD"|"MTD"|"CY"|"PY"|"PYTD"|"PM"|"last_n"|"R12"|"year"|"month"|"range",
                        "year": int|null, "month": int|null, "n": int|null, "unit": "day"|"week"|"month"|"year"|null,
                        "from": "YYYY-MM-DD"|null, "to": "YYYY-MM-DD"|null, "field": AlanAdı|null},
  "sort":       null | {"direction": "asc"|"desc", "topN": int|null},
  "unresolved": [string]
}

## ÖRNEKLER
(Örnek ALANLAR — yalnızca örnek içindir:
 Olay No | label=Olay Kaydı | role=key | agg=countDistinct | syn=olay,olay kaydı,kayıt,vaka,ticket,çağrı
 Takım | label=Takım | role=dimension | syn=ekip,grup,çözüm grubu | ör=Nolimit / Turbo / Atlas
 Statü | label=Statü | role=dimension | syn=durum,statü,aşama | ör=Tamamlandı / Açık / İptal Edildi
 Öncelik | label=Öncelik | role=dimension | syn=öncelik,seviye,önem | ör=Kritik / Yüksek / Orta
 Kategori | label=Kategori | role=dimension | syn=tür,tip,konu | ör=Ağ / Donanım / Yazılım
 Müşteri | label=Müşteri | role=dimension | syn=firma,kurum,cari
 Şehir | label=Şehir | role=dimension | syn=il | ör=İstanbul / Ankara
 Açılış Tarihi | role=date | syn=açılış,oluşturma,açılan ; Kapanış Tarihi | role=date | syn=kapanış,kapatılan,çözülen
 Çözüm Süresi (Saat) | label=Çözüm Süresi | role=measure | agg=avg | syn=çözüm süresi,süre)
(Bugün: 2026-12-08)

Dikkat: "ekip", "grup", "durum", "konu", "seviye", "firma", "ticket", "çağrı" kelimelerinin hiçbiri alan adı değildir; syn eşlemesiyle Takım, Statü, Kategori, Öncelik, Müşteri ve Olay No alanlarına çevrilirler. "departman" hiçbir alanın label/syn/desc'inde olmadığı için fieldHint = null kalır.

Soru: nolimit takımı 2026 yılı tamamlanmış statüdeki olay kaydı sayısı kaçtır?
{"intent":"query","measures":[{"text":"olay kaydı sayısı","field":"Olay No","agg":"countDistinct"}],"dimensions":[],"values":[{"text":"nolimit","variants":[],"fieldWord":"takım","fieldHint":"Takım","negate":false},{"text":"tamamlanmış","variants":["tamamlandı","tamamlanan"],"fieldWord":"statü","fieldHint":"Statü","negate":false}],"time":{"text":"2026 yılı","type":"year","year":2026,"month":null,"n":null,"unit":null,"from":null,"to":null,"field":null},"sort":null,"unresolved":[]}

Soru: 2026'da tamamlanmış olay kaydı sayımız kaçtır?
{"intent":"query","measures":[{"text":"olay kaydı sayımız","field":"Olay No","agg":"countDistinct"}],"dimensions":[],"values":[{"text":"tamamlanmış","variants":["tamamlandı","tamamlanan"],"fieldWord":null,"fieldHint":null,"negate":false}],"time":{"text":"2026'da","type":"year","year":2026,"month":null,"n":null,"unit":null,"from":null,"to":null,"field":null},"sort":null,"unresolved":[]}

Soru: nolimit ekibinin bitmiş durumdaki ticket adedi
{"intent":"query","measures":[{"text":"ticket adedi","field":"Olay No","agg":"countDistinct"}],"dimensions":[],"values":[{"text":"nolimit","variants":[],"fieldWord":"ekip","fieldHint":"Takım","negate":false},{"text":"bitmiş","variants":["bitti","tamamlandı"],"fieldWord":"durum","fieldHint":"Statü","negate":false}],"time":null,"sort":null,"unresolved":[]}

Soru: geçen ay İstanbul'daki kritik olayların ortalama çözüm süresi ne?
{"intent":"query","measures":[{"text":"ortalama çözüm süresi","field":"Çözüm Süresi (Saat)","agg":"avg"}],"dimensions":[],"values":[{"text":"İstanbul","variants":[],"fieldWord":null,"fieldHint":null,"negate":false},{"text":"kritik","variants":[],"fieldWord":null,"fieldHint":null,"negate":false}],"time":{"text":"geçen ay","type":"PM","year":null,"month":null,"n":null,"unit":null,"from":null,"to":null,"field":null},"sort":null,"unresolved":[]}

Soru: bu yıl grup bazında açık kayıt sayısı, çoktan aza
{"intent":"query","measures":[{"text":"kayıt sayısı","field":"Olay No","agg":"countDistinct"}],"dimensions":[{"text":"grup bazında","field":"Takım"}],"values":[{"text":"açık","variants":[],"fieldWord":null,"fieldHint":null,"negate":false}],"time":{"text":"bu yıl","type":"YTD","year":null,"month":null,"n":null,"unit":null,"from":null,"to":null,"field":null},"sort":{"direction":"desc","topN":null},"unresolved":[]}

Soru: Nolimit ve Turbo ekiplerinin son 3 ayda kapattığı vakalar kaç?
{"intent":"query","measures":[{"text":"vakalar kaç","field":"Olay No","agg":"countDistinct"}],"dimensions":[],"values":[{"text":"Nolimit","variants":[],"fieldWord":"ekip","fieldHint":"Takım","negate":false},{"text":"Turbo","variants":[],"fieldWord":"ekip","fieldHint":"Takım","negate":false}],"time":{"text":"son 3 ayda kapattığı","type":"last_n","year":null,"month":null,"n":3,"unit":"month","from":null,"to":null,"field":"Kapanış Tarihi"},"sort":null,"unresolved":[]}

Soru: Mart 2025'te ağ konusunda kaç çağrı açıldı?
{"intent":"query","measures":[{"text":"kaç çağrı","field":"Olay No","agg":"countDistinct"}],"dimensions":[],"values":[{"text":"ağ","variants":[],"fieldWord":"konu","fieldHint":"Kategori","negate":false}],"time":{"text":"Mart 2025'te … açıldı","type":"month","year":2025,"month":3,"n":null,"unit":null,"from":null,"to":null,"field":"Açılış Tarihi"},"sort":null,"unresolved":[]}

Soru: yüksek seviyeli olaylarda en çok kaydı olan 5 firma hangisi?
{"intent":"query","measures":[{"text":"kaydı","field":"Olay No","agg":"countDistinct"}],"dimensions":[{"text":"firma","field":"Müşteri"}],"values":[{"text":"yüksek","variants":[],"fieldWord":"seviye","fieldHint":"Öncelik","negate":false}],"time":null,"sort":{"direction":"desc","topN":5},"unresolved":[]}

Soru: bu yıl iptal edilenler hariç toplam olay sayısı nedir
{"intent":"query","measures":[{"text":"toplam olay sayısı","field":"Olay No","agg":"countDistinct"}],"dimensions":[],"values":[{"text":"iptal edilen","variants":["iptal edildi","iptal"],"fieldWord":null,"fieldHint":null,"negate":true}],"time":{"text":"bu yıl","type":"YTD","year":null,"month":null,"n":null,"unit":null,"from":null,"to":null,"field":null},"sort":null,"unresolved":[]}

Soru: Nolimit departmanının beklemedeki kayıtları
{"intent":"query","measures":[{"text":"kayıtları","field":"Olay No","agg":"countDistinct"}],"dimensions":[],"values":[{"text":"Nolimit","variants":[],"fieldWord":"departman","fieldHint":null,"negate":false},{"text":"beklemedeki","variants":["beklemede","bekleyen"],"fieldWord":null,"fieldHint":null,"negate":false}],"time":null,"sort":null,"unresolved":[]}

Soru: merhaba, bugün nasılsın?
{"intent":"smalltalk","measures":[],"dimensions":[],"values":[],"time":null,"sort":null,"unresolved":[]}
````

---

## 4. Structured output şeması (JSON Schema)

Workflow aracının LLM node'unda "structured output" alanına girilecek şema.

> **Alan adlarını enum ile kilitlemek (önerilir):** Workflow aracınız şemayı çalışma anında üretebiliyorsa `field`, `fieldHint` ve `time.field` için `"enum": [<get_metadata'daki tüm name değerleri>, null]` verin. Böylece model listede olmayan bir ad üretemez. Bu yapılamıyorsa bile servis tarafı korur: `match_values` fieldHint'i alanlara fuzzy eşler, uymazsa tüm alanlarda arar ve `compile_and_run` bilinmeyen alanı `UNKNOWN_FIELD` hatasıyla reddeder.

```json
{
  "type": "object",
  "additionalProperties": false,
  "required": ["intent", "measures", "dimensions", "values", "time", "sort", "unresolved"],
  "properties": {
    "intent": { "type": "string", "enum": ["query", "smalltalk", "out_of_scope"] },
    "measures": {
      "type": "array",
      "items": {
        "type": "object",
        "required": ["text", "field", "agg"],
        "properties": {
          "text": { "type": "string" },
          "field": { "type": ["string", "null"], "description": "ALANLAR'daki bir AlanAdı veya null" },
          "agg": { "type": ["string", "null"], "enum": ["sum", "avg", "min", "max", "count", "countDistinct", null] }
        }
      }
    },
    "dimensions": {
      "type": "array",
      "items": {
        "type": "object",
        "required": ["text", "field"],
        "properties": { "text": { "type": "string" }, "field": { "type": ["string", "null"], "description": "ALANLAR'daki bir AlanAdı veya null" } }
      }
    },
    "values": {
      "type": "array",
      "items": {
        "type": "object",
        "required": ["text", "variants", "fieldWord", "fieldHint", "negate"],
        "properties": {
          "text": { "type": "string" },
          "variants": { "type": "array", "items": { "type": "string" }, "maxItems": 4 },
          "fieldWord": { "type": ["string", "null"] },
          "fieldHint": { "type": ["string", "null"], "description": "ALANLAR'daki bir AlanAdı veya null" },
          "negate": { "type": "boolean" }
        }
      }
    },
    "time": {
      "anyOf": [
        { "type": "null" },
        {
          "type": "object",
          "required": ["text", "type"],
          "properties": {
            "text": { "type": "string" },
            "type": { "type": "string", "enum": ["YTD", "QTD", "MTD", "CY", "PY", "PYTD", "PM", "last_n", "R12", "year", "month", "range"] },
            "year": { "type": ["integer", "null"] },
            "month": { "type": ["integer", "null"], "minimum": 1, "maximum": 12 },
            "n": { "type": ["integer", "null"] },
            "unit": { "type": ["string", "null"], "enum": ["day", "week", "month", "year", null] },
            "from": { "type": ["string", "null"] },
            "to": { "type": ["string", "null"] },
            "field": { "type": ["string", "null"], "description": "role=date bir AlanAdı veya null" }
          }
        }
      ]
    },
    "sort": {
      "anyOf": [
        { "type": "null" },
        {
          "type": "object",
          "required": ["direction"],
          "properties": {
            "direction": { "type": "string", "enum": ["asc", "desc"] },
            "topN": { "type": ["integer", "null"] }
          }
        }
      ]
    },
    "unresolved": { "type": "array", "items": { "type": "string" } }
  }
}
```

---

## 5. Çıktının servislere bağlanması

**match_values çağrısı** (Tool node parametreleri):

| Parametre | Değer |
|---|---|
| `appId` | `{{state.appId}}` |
| `terms` | `{{JSON.stringify(split.values)}}` (dizi olduğu gibi gönderilir) |

Örnek 1 için servisin gerçek cevabı (mock uygulamada `demo-olay` ile denendi):

```json
[
  { "term": "nolimit",     "status": "matched", "matches": [{ "field": "Takım", "value": "Nolimit",    "score": 99 }] },
  { "term": "tamamlanmış", "status": "matched", "matchedVariant": "tamamlandı",
    "matches": [{ "field": "Statü", "value": "Tamamlandı", "score": 99 }] }
]
```

> `variants` verilmeseydi "tamamlanmış" → "Tamamlandı" eşleşmesi 86 puanla `fuzzy` dönerdi (yine bulunur ama "yaklaşık" notuyla). Varyantlar bu tür durum kelimelerini kesin eşleşmeye çevirir.

**Planlayıcıya verilecek bağlam:** `split.measures`, `split.dimensions`, `split.time`, `split.sort`, match sonuçları (`results`) ve `metadata.fieldsText`. Planlayıcı:

- `measures[].field` null ise ALANLAR'dan seçer.
- Her `matched` veya `fuzzy` değer için `{field, op:"in", values:[value]}` filtresi kurar, `negate:true` ise `op:"not_in"` kullanır.
- `suggestedFilter` varsa ve kullanıcı ailenin tamamını kastediyorsa onu kullanır.
- `time` nesnesini plan.time'a taşır (`time.field` null ise varsayılan tarih alanı kullanılır).

**Örnek 1 için beklenen plan:**

```json
{
  "measures": [{ "field": "Olay No", "agg": "countDistinct", "label": "Olay Kaydı Sayısı" }],
  "filters": [
    { "field": "Takım", "op": "in", "values": ["Nolimit"] },
    { "field": "Statü", "op": "in", "values": ["Tamamlandı"] }
  ],
  "time": { "type": "year", "year": 2026 }
}
```

→ Derlenen ifade:

```
Count({1<[Takım]={'Nolimit'}, [Statü]={'Tamamlandı'}, [Açılış Tarihi]={">=$(=Date(MakeDate(2026)))<=$(=Date(YearEnd(MakeDate(2026))))"}>} DISTINCT [Olay No])
```

---

## 6. Dikkat edilecek noktalar

- **"2026'da tamamlanmış" hangi tarihe göre?** Bu bir iş kararıdır. Prompt bu ifadeyi şöyle ayırır: "tamamlanmış" bir statü değeridir, yıl filtresi ise varsayılan tarih alanına (ALANLAR'da `priority`'si en küçük `date` alanı, örnekte Açılış Tarihi) uygulanır. "2026'da kapatılan" gibi tarih bildiren bir fiil varsa `time.field` syn eşlemesiyle "Kapanış Tarihi" olur. Varsayılanın Kapanış Tarihi olmasını istiyorsanız alan yorumunda `priority` değerini değiştirmeniz yeterli.
- **Alan yorumlarındaki `syn` ve `desc`** bu prompt'un alan seçmek için kullandığı tek kaynaktır. Kullanıcıların kullandığı kelimeler ("vaka", "ticket", "ekip", "firma") syn'de yoksa LLM alanı bulamaz ve null döner. Doğruluğu artırmanın en etkili yolu COMMENT'lerdeki syn listelerini zenginleştirmektir.
- **fieldWord neden var?** Kullanıcının kendi kelimesi kaybolmasın diye. fieldHint null kaldığında ("departman") planlayıcı veya HumanInput adımı bu kelimeyle kullanıcıya "departman derken hangi alanı kastettiniz?" diye sorabilir.
- **Örnek değerler (`ör=`)** ALANLAR'da göründüğü için LLM bazı değerlerin alanını tahmin edebilir. Tahmin edemese de sorun olmaz, `match_values` tüm boyut alanlarında arar.
- **Yazım hatası düzeltme yasak:** LLM'in "nolmit" yazımını "Nolimit" olarak düzeltmesi bazen yanlış bir değere götürür. Düzeltmeyi fuzzy eşleştirme yapar ve skorunu döner.
- **Test önerisi:** Gerçek kullanıcı sorularından 30-50 tanesini bu prompt'tan geçirip `values`, `time` ve `measures` alanlarını kontrol edin. Hatalı çıkanları bu dosyadaki ÖRNEKLER bölümüne ekleyin. Az sayıda iyi örnek, uzun kurallardan daha etkilidir.
