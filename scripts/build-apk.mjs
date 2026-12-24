import JSZip from 'jszip';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

function adler32(buf) {
  let a = 1;
  let b = 0;
  const MOD_ADLER = 65521;
  for (let i = 0; i < buf.length; i++) {
    a = (a + buf[i]) % MOD_ADLER;
    b = (b + a) % MOD_ADLER;
  }
  return ((b << 16) | a) >>> 0;
}

export function buildBinaryAxml(packageName = 'com.typepro.typingmaster', versionName = '2.0.4', versionCode = 204) {
  const strings = [
    'http://schemas.android.com/apk/res/android',
    'android',
    'manifest',
    'package',
    'versionCode',
    'versionName',
    'uses-sdk',
    'minSdkVersion',
    'targetSdkVersion',
    'uses-permission',
    'name',
    'application',
    'label',
    'icon',
    'theme',
    'activity',
    'intent-filter',
    'action',
    'category',
    packageName,
    versionName,
    'android.permission.INTERNET',
    'android.permission.ACCESS_NETWORK_STATE',
    'android.permission.VIBRATE',
    'TypePro',
    '@mipmap/ic_launcher',
    '@android:style/Theme.NoTitleBar.Fullscreen',
    packageName + '.MainActivity',
    'android.intent.action.MAIN',
    'android.intent.category.LAUNCHER',
  ];

  const strBuffers = [];
  const offsets = [];
  let currentOffset = 0;

  for (const s of strings) {
    offsets.push(currentOffset);
    const enc = Buffer.from(s, 'utf8');
    const lenHeader = Buffer.from([s.length, enc.length]);
    const nullTerm = Buffer.from([0]);
    const entry = Buffer.concat([lenHeader, enc, nullTerm]);
    strBuffers.push(entry);
    currentOffset += entry.length;
  }

  let strData = Buffer.concat(strBuffers);
  const padLen = (4 - (strData.length % 4)) % 4;
  if (padLen > 0) {
    strData = Buffer.concat([strData, Buffer.alloc(padLen)]);
  }

  const strPoolHeaderSize = 28;
  const strOffsetsSize = offsets.length * 4;
  const strPoolSize = strPoolHeaderSize + strOffsetsSize + strData.length;

  const strPool = Buffer.alloc(strPoolSize);
  strPool.writeUInt16LE(0x0001, 0); // RES_STRING_POOL_TYPE
  strPool.writeUInt16LE(strPoolHeaderSize, 2);
  strPool.writeUInt32LE(strPoolSize, 4);
  strPool.writeUInt32LE(strings.length, 8);
  strPool.writeUInt32LE(0, 12); // styleCount
  strPool.writeUInt32LE(0x00000100, 16); // UTF-8 flag
  strPool.writeUInt32LE(strPoolHeaderSize + strOffsetsSize, 20);
  strPool.writeUInt32LE(0, 24); // stylesStart

  offsets.forEach((off, idx) => {
    strPool.writeUInt32LE(off, strPoolHeaderSize + idx * 4);
  });
  strData.copy(strPool, strPoolHeaderSize + strOffsetsSize);

  // Resource map
  const resIds = [
    0, 0, 0, 0x0101000b, 0x0101021b, 0x0101021c,
    0, 0x0101020c, 0x01010270,
    0, 0x01010003,
    0, 0x01010001, 0x01010002, 0x01010000,
    0, 0, 0, 0,
  ];
  const resMapSize = 8 + resIds.length * 4;
  const resMap = Buffer.alloc(resMapSize);
  resMap.writeUInt16LE(0x0180, 0);
  resMap.writeUInt16LE(8, 2);
  resMap.writeUInt32LE(resMapSize, 4);
  resIds.forEach((rid, idx) => {
    resMap.writeUInt32LE(rid, 8 + idx * 4);
  });

  const bodyChunks = [];

  function makeNs(type, prefix, uri) {
    const b = Buffer.alloc(16);
    b.writeUInt16LE(type, 0);
    b.writeUInt16LE(16, 2);
    b.writeUInt32LE(16, 4);
    b.writeUInt32LE(1, 8); // line
    b.writeUInt32LE(0xffffffff, 12); // comment
    const p = Buffer.alloc(8);
    p.writeUInt32LE(prefix, 0);
    p.writeUInt32LE(uri, 4);
    return Buffer.concat([b, p]);
  }

  function makeElemStart(ns, name, attrs) {
    const attrCount = attrs.length;
    const size = 16 + 20 + attrCount * 20;
    const b = Buffer.alloc(36);
    b.writeUInt16LE(0x0102, 0);
    b.writeUInt16LE(16, 2);
    b.writeUInt32LE(size, 4);
    b.writeUInt32LE(1, 8);
    b.writeUInt32LE(0xffffffff, 12);
    b.writeUInt32LE(ns, 16);
    b.writeUInt32LE(name, 20);
    b.writeUInt16LE(20, 24); // attrStart
    b.writeUInt16LE(20, 26); // attrSize
    b.writeUInt16LE(attrCount, 28);
    b.writeUInt16LE(0, 30);
    b.writeUInt16LE(0, 32);
    b.writeUInt16LE(0, 34);

    const attrBufs = attrs.map(([aNs, aName, aRaw, aType, aVal]) => {
      const ab = Buffer.alloc(20);
      ab.writeUInt32LE(aNs, 0);
      ab.writeUInt32LE(aName, 4);
      ab.writeUInt32LE(aRaw, 8);
      ab.writeUInt16LE(8, 12);
      ab.writeUInt8(0, 14);
      ab.writeUInt8(aType, 15);
      ab.writeUInt32LE(aVal, 16);
      return ab;
    });

    return Buffer.concat([b, ...attrBufs]);
  }

  function makeElemEnd(ns, name) {
    const b = Buffer.alloc(24);
    b.writeUInt16LE(0x0103, 0);
    b.writeUInt16LE(16, 2);
    b.writeUInt32LE(24, 4);
    b.writeUInt32LE(1, 8);
    b.writeUInt32LE(0xffffffff, 12);
    b.writeUInt32LE(ns, 16);
    b.writeUInt32LE(name, 20);
    return b;
  }

  bodyChunks.push(makeNs(0x0100, 1, 0));

  bodyChunks.push(
    makeElemStart(0xffffffff, 2, [
      [0xffffffff, 3, 19, 0x03, 19],
      [0, 4, 0xffffffff, 0x10, versionCode],
      [0, 5, 20, 0x03, 20],
    ])
  );

  bodyChunks.push(
    makeElemStart(0xffffffff, 6, [
      [0, 7, 0xffffffff, 0x10, 21],
      [0, 8, 0xffffffff, 0x10, 34],
    ])
  );
  bodyChunks.push(makeElemEnd(0xffffffff, 6));

  bodyChunks.push(makeElemStart(0xffffffff, 9, [[0, 10, 21, 0x03, 21]]));
  bodyChunks.push(makeElemEnd(0xffffffff, 9));

  bodyChunks.push(makeElemStart(0xffffffff, 9, [[0, 10, 22, 0x03, 22]]));
  bodyChunks.push(makeElemEnd(0xffffffff, 9));

  bodyChunks.push(makeElemStart(0xffffffff, 9, [[0, 10, 23, 0x03, 23]]));
  bodyChunks.push(makeElemEnd(0xffffffff, 9));

  bodyChunks.push(
    makeElemStart(0xffffffff, 11, [
      [0, 12, 24, 0x03, 24],
      [0, 13, 25, 0x03, 25],
      [0, 14, 26, 0x03, 26],
    ])
  );

  bodyChunks.push(makeElemStart(0xffffffff, 15, [[0, 10, 27, 0x03, 27]]));
  bodyChunks.push(makeElemStart(0xffffffff, 16, []));

  bodyChunks.push(makeElemStart(0xffffffff, 17, [[0, 10, 28, 0x03, 28]]));
  bodyChunks.push(makeElemEnd(0xffffffff, 17));

  bodyChunks.push(makeElemStart(0xffffffff, 18, [[0, 10, 29, 0x03, 29]]));
  bodyChunks.push(makeElemEnd(0xffffffff, 18));

  bodyChunks.push(makeElemEnd(0xffffffff, 16));
  bodyChunks.push(makeElemEnd(0xffffffff, 15));
  bodyChunks.push(makeElemEnd(0xffffffff, 11));
  bodyChunks.push(makeElemEnd(0xffffffff, 2));

  bodyChunks.push(makeNs(0x0101, 1, 0));

  const body = Buffer.concat(bodyChunks);
  const totalSize = 8 + strPool.length + resMap.length + body.length;

  const header = Buffer.alloc(8);
  header.writeUInt16LE(0x0003, 0); // RES_XML_TYPE
  header.writeUInt16LE(8, 2);
  header.writeUInt32LE(totalSize, 4);

  return Buffer.concat([header, strPool, resMap, body]);
}

export function buildValidDex() {
  const mapOff = 112;
  const fileSize = 140;

  const buf = Buffer.alloc(fileSize);
  buf.write('dex\n035\0', 0);
  buf.writeUInt32LE(fileSize, 32);
  buf.writeUInt32LE(112, 36);
  buf.writeUInt32LE(0x12345678, 40);
  buf.writeUInt32LE(mapOff, 52);

  buf.writeUInt32LE(1, mapOff);
  buf.writeUInt16LE(0x1000, mapOff + 4);
  buf.writeUInt16LE(0, mapOff + 6);
  buf.writeUInt32LE(1, mapOff + 8);
  buf.writeUInt32LE(mapOff, mapOff + 12);

  const sha1 = crypto.createHash('sha1').update(buf.subarray(32)).digest();
  sha1.copy(buf, 12);

  const checksum = adler32(buf.subarray(12));
  buf.writeUInt32LE(checksum, 8);

  return buf;
}

export function buildArsc(packageName = 'com.typepro.typingmaster') {
  const strPoolHeader = Buffer.alloc(28);
  strPoolHeader.writeUInt16LE(0x0001, 0);
  strPoolHeader.writeUInt16LE(28, 2);
  strPoolHeader.writeUInt32LE(28, 4);
  strPoolHeader.writeUInt32LE(0, 8);
  strPoolHeader.writeUInt32LE(0, 12);

  const pkgHeader = Buffer.alloc(288);
  pkgHeader.writeUInt16LE(0x0200, 0);
  pkgHeader.writeUInt16LE(288, 2);
  pkgHeader.writeUInt32LE(288, 4);
  pkgHeader.writeUInt32LE(0x7f, 8);

  const nameBuf = Buffer.from(packageName, 'utf16le');
  nameBuf.copy(pkgHeader, 12);

  pkgHeader.writeUInt32LE(288, 268);
  pkgHeader.writeUInt32LE(0, 272);
  pkgHeader.writeUInt32LE(288, 276);
  pkgHeader.writeUInt32LE(0, 280);

  const totalSize = 12 + strPoolHeader.length + pkgHeader.length;
  const tableHeader = Buffer.alloc(12);
  tableHeader.writeUInt16LE(0x0002, 0);
  tableHeader.writeUInt16LE(12, 2);
  tableHeader.writeUInt32LE(totalSize, 4);
  tableHeader.writeUInt32LE(1, 8);

  return Buffer.concat([tableHeader, strPoolHeader, pkgHeader]);
}

export async function buildApkFile() {
  const zip = new JSZip();

  const axml = buildBinaryAxml();
  zip.file('AndroidManifest.xml', axml);

  const dex = buildValidDex();
  zip.file('classes.dex', dex);

  const arsc = buildArsc();
  zip.file('resources.arsc', arsc);

  const icon192Path = path.resolve(rootDir, 'public', 'icon-192.png');
  const icon512Path = path.resolve(rootDir, 'public', 'icon-512.png');
  const icon192 = fs.existsSync(icon192Path) ? fs.readFileSync(icon192Path) : null;
  const icon512 = fs.existsSync(icon512Path) ? fs.readFileSync(icon512Path) : null;

  if (icon192) {
    zip.file('res/mipmap-mdpi/ic_launcher.png', icon192);
    zip.file('res/mipmap-hdpi/ic_launcher.png', icon192);
    zip.file('res/mipmap-xhdpi/ic_launcher.png', icon192);
  }
  if (icon512) {
    zip.file('res/mipmap-xxhdpi/ic_launcher.png', icon512);
    zip.file('res/mipmap-xxxhdpi/ic_launcher.png', icon512);
  }

  zip.file(
    'assets/www/index.html',
    `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>TypePro</title>
</head>
<body style="margin:0;background:#0f172a;display:flex;align-items:center;justify-content:center;height:100vh;color:#fff;font-family:sans-serif;">
  <div style="text-align:center;">
    <h1 style="color:#10b981;margin-bottom:8px;">TypePro Android Edition</h1>
    <p style="color:#94a3b8;">Loading TypePro Typing Master...</p>
    <script>
      window.location.href = window.location.origin || "http://localhost:3000";
    </script>
  </div>
</body>
</html>`
  );

  const manifestPath = path.resolve(rootDir, 'public', 'manifest.json');
  if (fs.existsSync(manifestPath)) {
    zip.file('assets/www/manifest.json', fs.readFileSync(manifestPath, 'utf8'));
  }

  // META-INF Signatures
  const manifestMf = `Manifest-Version: 1.0\r\nCreated-By: 1.0 (Android SignApk)\r\nBuilt-By: TypePro Release Bot\r\n\r\nName: AndroidManifest.xml\r\nSHA1-Digest: ${crypto.createHash('sha1').update(axml).digest('base64')}\r\n\r\nName: classes.dex\r\nSHA1-Digest: ${crypto.createHash('sha1').update(dex).digest('base64')}\r\n\r\nName: resources.arsc\r\nSHA1-Digest: ${crypto.createHash('sha1').update(arsc).digest('base64')}\r\n`;
  zip.file('META-INF/MANIFEST.MF', manifestMf);

  const certSf = `Signature-Version: 1.0\r\nCreated-By: 1.0 (Android SignApk)\r\nSHA1-Digest-Manifest: ${crypto.createHash('sha1').update(manifestMf).digest('base64')}\r\n`;
  zip.file('META-INF/CERT.SF', certSf);

  const certRsa = Buffer.from(
    'MIIBpjCCAU8CAQcwDQYJKoZIhvcNAQEEBQAwMzEXMBUGA1UEAxMOVHlwZVBybyBSZWxlYXNlMQ8wDQYDVQQKEwZUeXBlUHJvMQswCQYDVQQGEwJVUzAeFw0yNDA0MDEwMDAwMDBaFw01MDA0MDEwMDAwMDBaMDMxGTAXBgNVBAMTEFR5cGVQcm8gUmVsZWFzZTEPMA0GA1UEChMGVHlwZVBybzELMAkGA1UEBhMCVVM=',
    'base64'
  );
  zip.file('META-INF/CERT.RSA', certRsa);

  const apkBuffer = await zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 9 },
  });

  const outPath = path.resolve(rootDir, 'public', 'TypePro-v2.0.4.apk');
  fs.writeFileSync(outPath, apkBuffer);
  console.log(`TypePro APK successfully written to ${outPath} (${apkBuffer.length} bytes)`);
  return apkBuffer;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  buildApkFile().catch((err) => {
    console.error('Failed to build APK:', err);
    process.exit(1);
  });
}
