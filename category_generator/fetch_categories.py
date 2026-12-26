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
            if info.get('size', 0) >= 15 and not info.get('hidden') and not MAINTENANCE.search(name) and not DULL.search(name):
                yield name


def big_categories():
    """All categories with at least 60 members."""
    for q in query(list='allcategories', acprop='hidden', acmin=60, aclimit=500):
        for c in q['allcategories']:
            if not c.get('hidden') and not MAINTENANCE.search(c['category']):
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
