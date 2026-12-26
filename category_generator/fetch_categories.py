#!/usr/bin/env python3
"""Fetches category names from Finnish Wikipedia into categories.js, which the page uses.

Run again to refresh the names: python3 fetch_categories.py
"""
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

# Page group -> Wikipedia categories whose subcategories are added to it.
ROOTS = {
    'jobs': 'Ammatit|Yritykset',
    'cars': 'Autot|Automerkit|Autourheilu|Autoilu|Autotekniikka|Ajoneuvot|Moottoripyörät|Liikenne',
    'geo': 'Maantiede|Luonnonmaantiede|Vesistöt|Joet|Järvet|Saaret|Vuoret|Kaupungit|Valtiot',
    'nature': 'Eläimet|Nisäkkäät|Linnut|Kalat|Hyönteiset|Kasvit|Selkärankaiset',
    'food': 'Ruoka|Juomat|Ruokalajit|Elintarvikkeet|Leivonnaiset|Makeiset|Hedelmät|Vihannekset|Alkoholijuomat',
    'sports': 'Urheilu|Urheilulajit|Urheilijat',
    'fun': 'Elokuvat lajityypeittäin|Televisio-ohjelmat|Televisiosarjat|Pelit|Lautapelit|Musiikki|Soittimet|Yhtyeet|Tanssit',
    'science': 'Tiede|Tieteenalat|Biologia|Sairaudet|Tekniikka',
    'home': 'Vaatteet|Huonekalut|Työkalut|Kodinkoneet|Keittiövälineet',
}
MAINTENANCE = re.compile(
    r'mallin|tyng|tynkä|käyttäj|artikkel|sivu|laatik|luok|luettelo|wiki|ohjauks|lähtee|lähdemerk|poistoäänest'
    r'|public domain|pyynnöt|ttain|ttäin|mukaan|porno|eroot|pedofil|\d', re.I)
DULL = re.compile(r'histori|järjestö|palkin|henkilöt|tulevat|kuvitteelli|toteutumat|suomessa', re.I)

# Not playable: Wikipedia's own matters, chemistry, narrow taxonomy and the like.
JUNK = re.compile(
    r'talkoo|merkityt|inklusionistit|eventualistit|erilaisruokaiset|(?<!elo)(?<!sarja)kuvat$|kuvakaappaukset|sitaatit|vuodet$|maininnat'
    r'|yhdisteet$|asteroidit|cubewanot|(bromi|klori|fluori|oksi|aldehy)dit$|^(alkaa|alkee|amii|anio|keto|fenoli|eetteri|esteri)n?it$'
    r'|organo|hapot$|terpeenit|asetaatit|laasit$|feraasit|kasvit [a-z]|torjunta|levät$|diskografiat|filmografiat|tuotantokaudet'
    r'|valtuustot|valtuutetut|seurakunnat|tieteilijät$|suureet$|^seututiet|^yhdystiet|kihlakunnat', re.I)
# Dull or too narrow in the topic groups.
DROP = set((
    'Hallinnon ammatit|Muotoilualan yritykset|Yliopiston virat|Yrittäjyys|Tiedealan ammatit|Teknisen alan ammatit|Matkailualan yritykset'
    '|Autojen pohjalevyt|Autottomat alueet|Auton sähköjärjestelmät|Holden|Hyundai Motor Company|Kia Motors|Tatra|Škoda Auto'
    '|Liikennehallinto|Postiliikenne|Tietoliikenne|Hinattavat ajoneuvot|Autourheiluelokuvat'
    '|Aluemaantiede|Eliömaantiede|Fyysinen maantiede|Ihmismaantiede|Bifurkaatiojärvet|Atlanttiin laskevat vesistöt'
    '|Tyyneenmereen laskevat vesistöt|Valtioiden väliset suhteet|Vähiten kehittyneet maat|Antarktiset saaret|Maisema|Sulttaanikunnat'
    '|Elokuvat linnuista|Hyönteisten anatomia|Haikaralinnut|Kiitäjälinnut|Kyyhkylinnut|Käkilinnut|Sarvinokkalinnut|Trappilinnut'
    '|Trogonilinnut|Uikkulinnut|Ulappalinnut|Synapsidit|Liikkuminen|Kasvitalous|Eläinkunta|Megafauna|Silmälläpidettävät kasvit'
    '|Uhanalaiset kalat|Uhanalaiset kasvit|Loiskasvit|Ornitologia'
    '|Elintarviketeollisuus|Ihmisravinnoksi käytetyt kasvit|Käymisteitse valmistetut alkoholijuomat|Kala- ja äyriäistuotteet'
    '|Maajoukkueet|Palkitut urheilijat|Tarkkuuslajit|Työläisolympialaisten voittajat|Nykyaikaiset viisiottelijat|Maahockeypelaajat'
    '|Kaukalopikaluistelijat|Kilpapurjehtijat|Uimahyppääjät|Rattikelkkailijat|Ohjaskelkkailijat'
    '|Idiofonit|Kokeelliset elokuvat|Musiikin esittäminen|Musiikin teoria|Musiikin tyylilajit|Musiikkikoulutus|Musiikkitiede'
    '|Kirjat musiikista|Kilpajuoksulautapelit|Ruotsinkieliset televisio-ohjelmat|Soitinrakentajat|Yhteiskunnalliset elokuvat|Tukkilaiselokuvat'
    '|Aineenvaihduntasairaudet|Kromosomipoikkeavuudet|Umpierityssairaudet|Urologiset sairaudet|Verisairaudet|Synnynnäiset epämuodostumat'
    '|Tulehdukset|Traumat|Korvataudit|Harvinaissairaudet|Monitieteisyys|Kehitysbiologia|Evoluutiobiologia|Solubiologia|Sovellettu tiede'
    '|Suunnittelu ja innovaatio|Taksonomia|Tieteellinen menetelmä|Tekninen koulutus|Tiede ja yhteiskunta|Tuotantotekniikka'
    '|Virtaustekniikka|Turvatekniikka|Näyttämötekniikka|Taistelutekniikka|Mittaustekniikka|Lääketieteellinen tekniikka|Esineet|Elämä|Kielimallit'
    '|Japanilaiset vaatteet|Laboratoriotarvikkeet|Työkalumerkit|Univormu|Näkinpartaislevät|Viherlevät|Kalaruoat'
).split('|'))


def get(params):
    url = 'https://fi.wikipedia.org/w/api.php?' + urllib.parse.urlencode(params)
    request = urllib.request.Request(url, headers={'User-Agent': 'category-fetch/1.0'})
    for _ in range(15):
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                data = json.load(response)
            if 'error' not in data:
                return data
            if 'too-busy' not in data['error']['code']:
                raise RuntimeError(data['error'])
            wait = 15
        except urllib.error.HTTPError as err:
            if err.code not in (429, 503):
                raise
            wait = int(err.headers.get('retry-after') or 5) + 1
        print(f'  busy or rate limited, waiting {wait} s', flush=True)
        time.sleep(wait)
    raise RuntimeError('Wikipedia keeps refusing, try again later')


def query(**params):
    """Yields the query part of every page of results."""
    params = {'action': 'query', 'format': 'json', 'formatversion': 2, **params}
    more = {}
    while more is not None:
        data = get({**params, **more})
        yield data.get('query', {})
        more = data.get('continue')
        time.sleep(3)


def subcategories(roots):
    for q in query(generator='search', gsrsearch=f'incategory:"{roots}"', gsrnamespace=14, gsrlimit=500,
                   gsrinfo='', gsrprop='', prop='categoryinfo'):
        for page in q.get('pages', []):
            info = page.get('categoryinfo', {})
            name = page['title'].split(':', 1)[1]
            if info.get('size', 0) >= 15 and not info.get('hidden') and not MAINTENANCE.search(name) and not DULL.search(name) and name not in DROP:
                yield name


def big_categories():
    """All categories with at least 60 members."""
    for q in query(list='allcategories', acprop='hidden', acmin=60, aclimit=500):
        for c in q['allcategories']:
            if not c.get('hidden') and not MAINTENANCE.search(c['category']) and not JUNK.search(c['category']):
                yield c['category']


result = {}
for group, source in [*((g, subcategories(r)) for g, r in ROOTS.items()), ('all', big_categories())]:
    names = sorted(set(source))
    if not names:
        raise SystemExit(f'No names for {group}, nothing written')
    result[group] = '|'.join(names)
    print(group, len(names), flush=True)

lines = ''.join(f'  {group}: {json.dumps(names, ensure_ascii=False)},\n' for group, names in result.items())
Path(__file__).with_name('categories.js').write_text(
    '// Made by fetch_categories.py from the categories of Finnish Wikipedia (CC BY-SA 4.0).\n'
    'const WIKIPEDIA = {\n' + lines + '};\n', encoding='utf-8')
