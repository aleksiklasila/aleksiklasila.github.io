// Saves the drone zones of Finland to map/data/zones.json, from the file that Traficom gives to other services:
// https://www.traficom.fi/fi/miehittamaton-ilmailu/uas-ilmatilavyohykkeet-koneluettavassa-muodossa
// The map cannot ask Traficom directly: its answer does not allow browsers on other sites.
// Run with: node map/tools/update-zones.mjs
import { readFile, writeFile } from 'node:fs/promises';

const SOURCE = 'https://eservices.traficom.fi/Ilmatilasovellus/api/uas-reservations/json?lang=fi';
const FILE = new URL('../data/zones.json', import.meta.url);
const KINDS = { PROHIBITED: 'forbidden', REQ_AUTHORISATION: 'permit', CONDITIONAL: 'conditions' };

const response = await fetch(SOURCE, { headers: { 'User-Agent': 'area-research-map' } });
if (!response.ok) throw new Error(`Traficom answered ${response.status}`);
const { title, features } = await response.json();
const edition = /\d{4}-\d\d-\d\d/.exec(title)?.[0];
if (!edition) throw new Error(`No date in the title "${title}", nothing saved`);

/** Who decides, without how to reach them: those lines name people who work there. A sentence with a number, an address or a title goes. */
const CONTACT = /\(at\)|@|\d{3}[\d -]{2,}|yhteystie|yhteyden|sähköposti|puhelin|\bpuh\b|päällikkö|johtaja\b|vastaava|:\s*\p{Lu}\p{Ll}+ \p{Lu}/iu;
const NAME = /(^|myöntää )\p{Lu}[\p{L}-]+( \p{Lu}\p{Ll}+(-\p{Lu}\p{Ll}+)?)?,?\.?$|^https?:\S+$/u;
const withoutPeople = (text) => text.replace(/[\s•]+/g, ' ').trim().split(/(?<=[.!?])\s+(?=\p{Lu})/u).filter((one) => !CONTACT.test(one) && !NAME.test(one)).join(' ');
const texts = [];
const textId = (text) => { if (!text) return null; const said = withoutPeople(text); if (!said) return null; return texts.includes(said) ? texts.indexOf(said) : texts.push(said) - 1; };
const day = (time) => time?.slice(0, 10) ?? null;

// The zones that only let the members of a club, or one company, fly higher are of no use to others.
const zones = features.filter((zone) => zone.restriction !== 'NO_RESTRICTION').flatMap((zone) => zone.geometry.map((part) => {
  const kind = KINDS[zone.restriction];
  if (!kind) throw new Error(`${zone.name}: unknown restriction ${zone.restriction}, nothing saved`);
  if (part.horizontalProjection.type !== 'Polygon') throw new Error(`${zone.name}: ${part.horizontalProjection.type}, nothing saved`);
  const [when, ...more] = zone.applicability;
  if (more.length) throw new Error(`${zone.name}: several times, nothing saved`);
  const height = (value, reference) => (value ? [value, part.uomDimensions, reference] : null);
  return {
    name: zone.name.replace(/^UAS-ilmatilavyöhyke ([A-Z] )?(.*)$/, (_, letter, place) => `${place}${letter ? `, zone ${letter.trim()}` : ''}`).replace(/ UAS$/, ''),
    kind,
    lower: height(part.lowerLimit, part.lowerVerticalReference),
    upper: height(part.upperLimit, part.upperVerticalReference),
    from: day(when.startDateTime),
    until: day(when.endDateTime),
    text: textId(zone.extendedProperties?.exceptionPermit),
    rings: part.horizontalProjection.coordinates.map((ring) => ring.map(([lon, lat]) => [Number(lon.toFixed(5)), Number(lat.toFixed(5))])),
  };
}));
const before = JSON.parse(await readFile(FILE, 'utf8').catch(() => 'null'));
if (zones.length < (before?.zones.length ?? 500) * 0.7) throw new Error(`Only ${zones.length} zones, nothing saved`);

await writeFile(FILE, `{"source":"Traficom, UAS geographical zones","edition":"${edition}","texts":[\n${texts.map((text) => JSON.stringify(text)).join(',\n')}\n],"zones":[\n${zones.map((zone) => JSON.stringify(zone)).join(',\n')}\n]}\n`);
console.log(`Saved ${zones.length} of ${features.length} zones of ${edition}`);
