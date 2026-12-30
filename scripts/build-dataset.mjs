import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const RAW_DIR = path.join(ROOT, 'data-raw');
const OUT_FILE = path.join(ROOT, 'src', 'data', 'sky-dataset.generated.json');

const HYG_PATH = path.join(RAW_DIR, 'hygdata_v41.csv');
const LINES_PATH = path.join(RAW_DIR, 'constellations.lines.json');
const MAG_LIMIT = 5.5;
const MATCH_TOLERANCE_DEG = 0.25;

// 88 official IAU constellations: [code, nameLat, nameIt]
const IAU_NAMES = [
  ['And', 'Andromeda', 'Andromeda'],
  ['Ant', 'Antlia', 'Macchina Pneumatica'],
  ['Aps', 'Apus', 'Uccello del Paradiso'],
  ['Aqr', 'Aquarius', 'Acquario'],
  ['Aql', 'Aquila', 'Aquila'],
  ['Ara', 'Ara', 'Altare'],
  ['Ari', 'Aries', 'Ariete'],
  ['Aur', 'Auriga', 'Auriga'],
  ['Boo', 'Boötes', 'Boote'],
  ['Cae', 'Caelum', 'Bulino'],
  ['Cam', 'Camelopardalis', 'Giraffa'],
  ['Cnc', 'Cancer', 'Cancro'],
  ['CVn', 'Canes Venatici', 'Cani da Caccia'],
  ['CMa', 'Canis Major', 'Cane Maggiore'],
  ['CMi', 'Canis Minor', 'Cane Minore'],
  ['Cap', 'Capricornus', 'Capricorno'],
  ['Car', 'Carina', 'Carena'],
  ['Cas', 'Cassiopeia', 'Cassiopea'],
  ['Cen', 'Centaurus', 'Centauro'],
  ['Cep', 'Cepheus', 'Cefeo'],
  ['Cet', 'Cetus', 'Balena'],
  ['Cha', 'Chamaeleon', 'Camaleonte'],
  ['Cir', 'Circinus', 'Compasso'],
  ['Col', 'Columba', 'Colomba'],
  ['Com', 'Coma Berenices', 'Chioma di Berenice'],
  ['CrA', 'Corona Australis', 'Corona Australe'],
  ['CrB', 'Corona Borealis', 'Corona Boreale'],
  ['Crv', 'Corvus', 'Corvo'],
  ['Crt', 'Crater', 'Cratere'],
  ['Cru', 'Crux', 'Croce del Sud'],
  ['Cyg', 'Cygnus', 'Cigno'],
  ['Del', 'Delphinus', 'Delfino'],
  ['Dor', 'Dorado', 'Dorado'],
  ['Dra', 'Draco', 'Dragone'],
  ['Equ', 'Equuleus', 'Cavallino'],
  ['Eri', 'Eridanus', 'Eridano'],
  ['For', 'Fornax', 'Fornace'],
  ['Gem', 'Gemini', 'Gemelli'],
  ['Gru', 'Grus', 'Gru'],
  ['Her', 'Hercules', 'Ercole'],
  ['Hor', 'Horologium', 'Orologio'],
  ['Hya', 'Hydra', 'Idra'],
  ['Hyi', 'Hydrus', 'Idra Maschio'],
  ['Ind', 'Indus', 'Indiano'],
  ['Lac', 'Lacerta', 'Lucertola'],
  ['Leo', 'Leo', 'Leone'],
  ['LMi', 'Leo Minor', 'Leone Minore'],
  ['Lep', 'Lepus', 'Lepre'],
  ['Lib', 'Libra', 'Bilancia'],
  ['Lup', 'Lupus', 'Lupo'],
  ['Lyn', 'Lynx', 'Lince'],
  ['Lyr', 'Lyra', 'Lira'],
  ['Men', 'Mensa', 'Mensa'],
  ['Mic', 'Microscopium', 'Microscopio'],
  ['Mon', 'Monoceros', 'Unicorno'],
  ['Mus', 'Musca', 'Mosca'],
  ['Nor', 'Norma', 'Regolo'],
  ['Oct', 'Octans', 'Ottante'],
  ['Oph', 'Ophiuchus', 'Ofiuco'],
  ['Ori', 'Orion', 'Orione'],
  ['Pav', 'Pavo', 'Pavone'],
  ['Peg', 'Pegasus', 'Pegaso'],
  ['Per', 'Perseus', 'Perseo'],
  ['Phe', 'Phoenix', 'Fenice'],
  ['Pic', 'Pictor', 'Pittore'],
  ['Psc', 'Pisces', 'Pesci'],
  ['PsA', 'Piscis Austrinus', 'Pesce Australe'],
  ['Pup', 'Puppis', 'Poppa'],
  ['Pyx', 'Pyxis', 'Bussola'],
  ['Ret', 'Reticulum', 'Reticolo'],
  ['Sge', 'Sagitta', 'Freccia'],
  ['Sgr', 'Sagittarius', 'Sagittario'],
  ['Sco', 'Scorpius', 'Scorpione'],
  ['Scl', 'Sculptor', 'Scultore'],
  ['Sct', 'Scutum', 'Scudo'],
  ['Ser', 'Serpens', 'Serpente'],
  ['Sex', 'Sextans', 'Sestante'],
  ['Tau', 'Taurus', 'Toro'],
  ['Tel', 'Telescopium', 'Telescopio'],
  ['Tri', 'Triangulum', 'Triangolo'],
  ['TrA', 'Triangulum Australe', 'Triangolo Australe'],
  ['Tuc', 'Tucana', 'Tucano'],
  ['UMa', 'Ursa Major', 'Orsa Maggiore'],
  ['UMi', 'Ursa Minor', 'Orsa Minore'],
  ['Vel', 'Vela', 'Vele'],
  ['Vir', 'Virgo', 'Vergine'],
  ['Vol', 'Volans', 'Pesce Volante'],
  ['Vul', 'Vulpecula', 'Volpetta'],
];

const round3 = (n) => Math.round(n * 1000) / 1000;
const round2 = (n) => Math.round(n * 100) / 100;

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function normRaDeg(deg) {
  const x = ((deg % 360) + 360) % 360;
  return x >= 360 ? 0 : x;
}

function angularSepDeg(ra1, dec1, ra2, dec2) {
  const r = Math.PI / 180;
  const d1 = dec1 * r;
  const d2 = dec2 * r;
  const dra = (ra1 - ra2) * r;
  const cosAngle = Math.sin(d1) * Math.sin(d2) + Math.cos(d1) * Math.cos(d2) * Math.cos(dra);
  return Math.acos(Math.max(-1, Math.min(1, cosAngle))) / r;
}

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function normalizeIauCode(raw) {
  if (!raw) return '';
  if (raw === 'Ser1' || raw === 'Ser2') return 'Ser';
  return raw;
}

function main() {
  const hygBuf = fs.readFileSync(HYG_PATH);
  const linesBuf = fs.readFileSync(LINES_PATH);
  const hygSha = sha256(hygBuf);
  const linesSha = sha256(linesBuf);

  const hygText = hygBuf.toString('utf8');
  const csvLines = hygText.split(/\r?\n/);
  const header = parseCsvLine(csvLines[0]);
  const col = (name) => header.indexOf(name);

  const iId = col('id');
  const iRa = col('ra');
  const iDec = col('dec');
  const iMag = col('mag');
  const iProper = col('proper');
  const iBayer = col('bayer');
  const iCon = col('con');

  const allStars = [];
  for (let i = 1; i < csvLines.length; i++) {
    const line = csvLines[i];
    if (!line) continue;
    const parts = parseCsvLine(line);
    const id = Number(parts[iId]);
    const raHr = Number(parts[iRa]);
    const decDeg = Number(parts[iDec]);
    const mag = Number(parts[iMag]);
    const con = normalizeIauCode(parts[iCon]?.trim());
    if (!Number.isFinite(id) || id === 0) continue; // skip Sol (id=0)
    if (!Number.isFinite(raHr) || !Number.isFinite(decDeg) || !Number.isFinite(mag)) continue;
    const raDeg = normRaDeg(raHr * 15);
    const proper = parts[iProper]?.trim() || null;
    const bayer = parts[iBayer]?.trim() || null;
    allStars.push({ id, raDeg, decDeg, mag, proper, bayer, iau: con });
  }

  // Build selected set: mag <= 5.5
  const selectedById = new Map();
  for (const s of allStars) {
    if (s.mag <= MAG_LIMIT) {
      selectedById.set(s.id, s);
    }
  }

  // Helper to find nearest HYG star for a d3-celestial endpoint
  function findNearestStar(raDeg, decDeg) {
    let best = null;
    let bestSep = MATCH_TOLERANCE_DEG;
    for (const s of allStars) {
      if (Math.abs(s.decDeg - decDeg) > MATCH_TOLERANCE_DEG) continue;
      const sep = angularSepDeg(raDeg, decDeg, s.raDeg, s.decDeg);
      if (sep < bestSep) {
        bestSep = sep;
        best = s;
      }
    }
    return best;
  }

  const linesGeo = JSON.parse(linesBuf.toString('utf8'));
  const rawSegmentsByCode = new Map();
  let unmatchedLineEndpoints = 0;

  for (const feature of linesGeo.features) {
    const code = normalizeIauCode(feature.id);
    if (!rawSegmentsByCode.has(code)) rawSegmentsByCode.set(code, []);
    const segList = rawSegmentsByCode.get(code);
    for (const polyline of feature.geometry.coordinates) {
      for (let i = 0; i < polyline.length - 1; i++) {
        const [lon1, lat1] = polyline[i];
        const [lon2, lat2] = polyline[i + 1];
        const s1 = findNearestStar(normRaDeg(lon1), lat1);
        const s2 = findNearestStar(normRaDeg(lon2), lat2);
        if (!s1 || !s2) {
          unmatchedLineEndpoints += (!s1 ? 1 : 0) + (!s2 ? 1 : 0);
          continue;
        }
        if (s1.id === s2.id) continue;
        // Include line stars even if fainter than MAG_LIMIT
        if (!selectedById.has(s1.id)) selectedById.set(s1.id, s1);
        if (!selectedById.has(s2.id)) selectedById.set(s2.id, s2);
        segList.push([s1.id, s2.id]);
      }
    }
  }

  // Deterministic sort by star ID
  const selectedStars = Array.from(selectedById.values()).sort((a, b) => a.id - b.id);
  const indexById = new Map();
  selectedStars.forEach((s, idx) => indexById.set(s.id, idx));

  const compactStars = selectedStars.map((s) => [
    s.id,
    round3(s.raDeg),
    round3(s.decDeg),
    round2(s.mag),
    s.proper,
    s.bayer,
    s.iau,
  ]);

  let totalSegments = 0;
  const constellations = IAU_NAMES.map(([code, nameLat, nameIt]) => {
    const segIds = rawSegmentsByCode.get(code) ?? [];
    const lines = segIds.map(([id1, id2]) => [indexById.get(id1), indexById.get(id2)]);
    totalSegments += lines.length;

    // Brightest star in constellation
    let brightestIdx = -1;
    let brightestMag = Infinity;
    for (let i = 0; i < compactStars.length; i++) {
      if (compactStars[i][6] === code && compactStars[i][3] < brightestMag) {
        brightestMag = compactStars[i][3];
        brightestIdx = i;
      }
    }
    return {
      code,
      nameLat,
      nameIt,
      brightestStarIndex: brightestIdx,
      lines,
    };
  });

  const dataset = {
    meta: {
      version: '1.0.0',
      epoch: 'J2000',
      raUnit: 'degrees',
      decUnit: 'degrees',
      magLimit: MAG_LIMIT,
      starCount: compactStars.length,
      segmentCount: totalSegments,
      constellationCount: constellations.length,
      unmatchedLineEndpoints,
      sources: {
        hyg: {
          file: 'hygdata_v41.csv',
          sha256: hygSha,
          license: 'CC BY-SA 4.0',
        },
        lines: {
          file: 'constellations.lines.json',
          sha256: linesSha,
          license: 'BSD-3-Clause',
        },
      },
    },
    stars: compactStars,
    constellations,
  };

  fs.writeFileSync(OUT_FILE, JSON.stringify(dataset));
  console.log(
    `Generated ${OUT_FILE}: ${compactStars.length} stars, ${totalSegments} segments, ${constellations.length} constellations, ${unmatchedLineEndpoints} unmatched endpoints.`,
  );
}

main();
