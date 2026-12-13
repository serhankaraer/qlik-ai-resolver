#!/usr/bin/env node
/**
 * İki default.json'ı anahtar bazında karşılaştırır (ek paket gerekmez).
 *
 *   node config-diff.js <yeni default.json> <ortam default.json> [--degerler] [--tum] [--birlestir cikti.json]
 *
 *   yeni       : son sürümle gelen config/default.json
 *   ortam      : kendi ortamınıza göre değiştirdiğiniz kopya
 *   --degerler : iki dosyada da olan ama değeri farklı anahtarları da göster
 *   --tum      : "_" ile başlayan açıklama anahtarlarını da (_aciklama, _ornek…) karşılaştır
 *   --birlestir: yeni yapı + ortamdaki değerler (yalnız iki dosyada da olan anahtarlar) → cikti.json
 *   --local    : yalnız ortamda farklı olan değerler → cikti.json (config/local.json olarak kullanılabilir;
 *                servis default.json'ın üstüne local.json'ı yazar, deployment local.json'ı ezmez)
 *
 * Çıktı:
 *   + yeni anahtar (ortam dosyanızda yok; değeri yeni dosyadaki)
 *   - kaldırılan anahtar (yeni sürümde yok)
 *   ~ yapısı değişen anahtar (nesne ↔ değer, dizi ↔ değer)
 *   * değeri farklı (yalnız --degerler ile)
 */
'use strict';
const fs = require('fs');

const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const optFile = (f) => (args.indexOf(f) >= 0 ? args[args.indexOf(f) + 1] : undefined);
const outFile = optFile('--birlestir');
const localFile = optFile('--local');
const valueIdx = new Set(['--birlestir', '--local'].map((f) => args.indexOf(f)).filter((i) => i >= 0).map((i) => i + 1));
const files = args.filter((a, i) => !a.startsWith('--') && !valueIdx.has(i));
if (files.length !== 2) {
  console.log('Kullanım: node config-diff.js <yeni default.json> <ortam default.json> [--degerler] [--tum] [--birlestir cikti.json] [--local local.json]');
  process.exit(1);
}
const read = (f) => {
  try {
    return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, ''));
  } catch (e) {
    console.error(`${f} okunamadı: ${e.message}`);
    process.exit(1);
  }
};
const [newer, mine] = files.map(read);
const showValues = flag('--degerler');
const all = flag('--tum');

const kind = (v) => (v === null ? 'null' : Array.isArray(v) ? 'dizi' : typeof v === 'object' ? 'nesne' : typeof v);
const isObj = (v) => kind(v) === 'nesne';
const short = (v) => {
  const s = JSON.stringify(v);
  return s.length > 120 ? s.slice(0, 117) + '...' : s;
};
const skip = (k) => !all && k.startsWith('_');

const added = [];
const removed = [];
const changed = [];
const differs = [];
function walk(a, b, path) {
  for (const k of Object.keys(a)) {
    if (skip(k)) continue;
    const p = path ? `${path}.${k}` : k;
    if (!(k in b)) added.push([p, a[k]]);
    else if (isObj(a[k]) && isObj(b[k])) walk(a[k], b[k], p);
    else if (kind(a[k]) !== kind(b[k]) && !(a[k] === null || b[k] === null)) changed.push([p, a[k], b[k]]);
    else if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) differs.push([p, a[k], b[k]]);
  }
  for (const k of Object.keys(b)) {
    if (skip(k) || k in a) continue;
    removed.push([path ? `${path}.${k}` : k, b[k]]);
  }
}
walk(newer, mine, '');

const color = process.stdout.isTTY ? (c, s) => `\x1b[${c}m${s}\x1b[0m` : (_c, s) => s;
console.log(`Yeni: ${files[0]}\nOrtam: ${files[1]}\n`);
if (added.length) {
  console.log(color(32, `Yeni eklenen anahtarlar (${added.length}) — ortam dosyanıza ekleyin:`));
  for (const [p, v] of added) console.log(color(32, `  + ${p} = ${short(v)}`));
  console.log('');
}
if (removed.length) {
  console.log(color(31, `Kaldırılan anahtarlar (${removed.length}) — yeni sürümde yok:`));
  for (const [p, v] of removed) console.log(color(31, `  - ${p} = ${short(v)}`));
  console.log('');
}
if (changed.length) {
  console.log(color(33, `Yapısı değişen anahtarlar (${changed.length}):`));
  for (const [p, a, b] of changed) console.log(color(33, `  ~ ${p}: ${kind(b)} → ${kind(a)}  (yeni: ${short(a)}, ortam: ${short(b)})`));
  console.log('');
}
if (showValues && differs.length) {
  console.log(`Değeri farklı anahtarlar (${differs.length}):`);
  for (const [p, a, b] of differs) console.log(`  * ${p}: yeni ${short(a)} | ortam ${short(b)}`);
  console.log('');
}
if (!added.length && !removed.length && !changed.length) console.log('Anahtar yapısı aynı: eklenen, kaldırılan ya da yapısı değişen anahtar yok.');
else console.log(`Özet: ${added.length} yeni, ${removed.length} kaldırılan, ${changed.length} yapısı değişen${showValues ? `, ${differs.length} değeri farklı` : ''}.`);

if (outFile) {
  // yeni dosyanın yapısı; iki dosyada da olan ve aynı türdeki anahtarlarda ortam değeri korunur
  const merge = (a, b) => {
    if (!isObj(a) || !isObj(b)) return a;
    const o = {};
    for (const k of Object.keys(a)) {
      if (!(k in b) || k.startsWith('_')) o[k] = a[k];
      else if (isObj(a[k]) && isObj(b[k])) o[k] = merge(a[k], b[k]);
      else if (kind(a[k]) === kind(b[k]) || a[k] === null || b[k] === null) o[k] = b[k];
      else o[k] = a[k];
    }
    return o;
  };
  fs.writeFileSync(outFile, JSON.stringify(merge(newer, mine), null, 2) + '\n');
  console.log(`\nBirleştirilmiş dosya yazıldı: ${outFile} (yeni anahtarlar yeni dosyadaki değerle; kaldırılanlar atıldı)`);
}

if (localFile) {
  // yalnız ortamda farklı olan (ve yeni sürümde hâlâ olan) değerler: default.json'ın üstüne yazılacak küçük dosya
  const only = (a, b) => {
    const o = {};
    for (const k of Object.keys(a)) {
      if (!(k in b) || k.startsWith('_')) continue;
      if (isObj(a[k]) && isObj(b[k])) {
        const sub = only(a[k], b[k]);
        if (Object.keys(sub).length) o[k] = sub;
      } else if (JSON.stringify(a[k]) !== JSON.stringify(b[k]) && (kind(a[k]) === kind(b[k]) || a[k] === null || b[k] === null)) o[k] = b[k];
    }
    return o;
  };
  fs.writeFileSync(localFile, JSON.stringify(only(newer, mine), null, 2) + '\n');
  console.log(`\nYalnız farklı değerler yazıldı: ${localFile} (config/local.json olarak koyarsanız deployment'ta ezilmez)`);
}
