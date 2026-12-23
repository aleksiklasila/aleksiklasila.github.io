"use strict";

// ============================================================
// SET, RANDOM, VOTE (experimental)
// ============================================================
// One rule for every setting that can be left open: the host sets it, or it is random, or the teams vote on it before
// the match. A vote is bans or picks in turn, so many a team; the turns are a snake: a random team starts, and each
// round goes back the way the last one came (A B, B A, A B). A setting with one value (the map type, the mode) is then
// drawn from what is left, or from what was picked; a list (units, turrets, economy) is what is left, or what was
// picked. The lists are groups large enough to change how a match is played, and end as MATCH_BANS, in the editable
// config, the same on every peer. A match asks it when an order to place, boost or research comes and when a tile of
// the interface is made: never in a tick or a frame.
// (el: its control in the menu, whose choices are what there is; only: the ones that are drawn or voted on; group: a
// list; mode, not: the one mode it is for, or not for.)
const VOTE_ITEMS = [
    { id: 'mode', el: 'cfg-gamemode', label: 'Game Mode', one: 'a game mode' },
    { id: 'map', el: 'cfg-map-type', label: 'Map Type', one: 'a map type' },
    { id: 'size', el: 'cfg-mapsize', label: 'Map Size', one: 'a map size', only: ['32', '64', '128', '256'], not: 'arena' },
    { id: 'void', el: 'cfg-void-density', label: 'Void Density', one: 'a void density', only: ['0', '10', '20', '30', '40', '50'] },
    { id: 'vis', el: 'cfg-full-vis', label: 'Map Visibility', one: 'a visibility' },
    { id: 'build', el: 'cfg-build-mode', label: 'Build Mode', one: 'a build mode', not: 'arena' },
    { id: 'level', el: 'cfg-unit-level', label: 'Unit Level', one: 'a unit level', only: ['1', '3', '5', '10', '15', '20'], mode: 'arena' },
    { id: 'units', group: true, label: 'Units', one: 'units' },
    { id: 'turrets', group: true, label: 'Turrets', one: 'turrets', not: 'arena' },
    { id: 'other', group: true, label: 'Economy', one: 'economy', not: 'arena' }
];
const VOTE_SECONDS_DEFAULT = 20;
const voteItem = id => VOTE_ITEMS.find(v => v.id === id);
const BAN_GROUPS = [
    { id: 'air', kind: 'units', label: 'Air', keys: ['barrack_flying'], what: 'Nothing flies: void stops everyone.' },
    { id: 'heavy', kind: 'units', label: 'Heavy units', keys: ['barrack_tank', 'barrack_boss', 'barrack_snake'], what: 'No tanks, bosses or snakes.' },
    { id: 'light', kind: 'units', label: 'Light units', keys: ['barrack_norm', 'barrack_fast'], what: 'No cheap crowds.' },
    { id: 'moles', kind: 'units', label: 'Moles', keys: ['barrack_mole'], what: 'Nobody tunnels past the front.' },
    { id: 'resistant', kind: 'units', label: 'Resistant units', keys: ['barrack_poison_resistant', 'barrack_fire_resistant', 'barrack_water_resistant', 'barrack_ice_resistant', 'barrack_laser_resistant'], what: 'The elements and lasers work on everyone.' },
    { id: 'guns', kind: 'turrets', label: 'Quick guns', keys: ['pistol', 'smg'], what: 'No cheap turrets.' },
    { id: 'long', kind: 'turrets', label: 'Snipers and lasers', keys: ['sniper', 'laser'], what: 'No long range defence.' },
    { id: 'fire', kind: 'turrets', label: 'Fire', keys: ['fire', 'lava'], what: 'No fire turrets, no lava.' },
    { id: 'cold', kind: 'turrets', label: 'Ice and water', keys: ['ice', 'ice_patch', 'water', 'water_puddle'], what: 'Nothing slows or soaks an attack.' },
    { id: 'poison', kind: 'turrets', label: 'Poison', keys: ['poison', 'poison_puddle'], what: 'No poison, in the air or on the ground.' },
    { id: 'sand', kind: 'turrets', label: 'Sand and elements', keys: ['sand_gun', 'sand', 'elements'], what: 'No sand, no elements turret.' },
    { id: 'portals', kind: 'other', label: 'Portals', keys: ['cloud_0a', 'cloud_0b', 'cloud_1a', 'cloud_1b', 'cloud_2a', 'cloud_2b', 'cloud_3a', 'cloud_3b'], what: 'Everyone walks.' },
    { id: 'farms', kind: 'other', label: 'Farms', keys: [...RESOURCE_FARM_KEYS], what: 'The mines are all there is.' },
    { id: 'areas', kind: 'other', label: 'Area upgrades', keys: ['area_upgrader'], what: 'No multiplied areas.' },
    { id: 'research', kind: 'other', label: 'Research', keys: ['research'], what: 'No labs: levels only.' },
    { id: 'boosts', kind: 'other', label: 'Boosts', keys: [], what: 'Neither \u26a1 nor \u2605 boosts.' },
    { id: 'traps', kind: 'other', label: 'Mines', keys: ['mine'], what: 'No exploding ground.' }
];
let _banned = new Set();
function thingBanned(kind, key) { return _banned.size > 0 && _banned.has(kind + ':' + key); }
function boostsBanned() { return _banned.size > 0 && _banned.has('boosts'); }

// The menu's: { seconds, out: [groups the host left out by hand], items: { id: { how: 'random' | 'vote' | 'list', way:
// 'ban' | 'pick', n } } }; a setting that is not in it is set by the host (a list: all of it).
function votesNormal(raw) {
    const R = raw && typeof raw === 'object' ? raw : {}, items = R.items && typeof R.items === 'object' ? R.items : {}, out = { seconds: Math.max(5, Math.min(120, Math.floor(Number(R.seconds)) || VOTE_SECONDS_DEFAULT)), out: [], items: {} };
    for (const v of VOTE_ITEMS) {
        const it = items[v.id];
        if (!it || !(it.how === 'random' || it.how === 'vote' || (it.how === 'list' && v.group))) continue;
        out.items[v.id] = { how: it.how, way: it.way === 'pick' ? 'pick' : 'ban', n: Math.max(1, Math.min(3, Math.floor(Number(it.n)) || 1)) };
    }
    if (Array.isArray(R.out)) out.out = [...new Set(R.out.map(String))].filter(id => BAN_GROUPS.some(g => g.id === id));
    return out;
}
// The groups of a list, with the things of them that this game has.
function voteGroups(kind) { return BAN_GROUPS.filter(g => g.kind === kind).map(g => ({ id: g.id, kind, label: g.label, what: g.what, keys: g.keys.filter(k => BASE_CARD_TYPES[k]) })).filter(g => g.keys.length || g.id === 'boosts'); }
// The running match's (from the editable config, on every peer and in the simulation's worker).
function setMatchBans(list) {
    MATCH_BANS = Array.isArray(list) ? list.map(String) : [];
    _banned = new Set();
    for (const id of MATCH_BANS) {
        const g = BAN_GROUPS.find(b => b.id === id);
        if (!g) continue;
        if (id === 'boosts') _banned.add('boosts');
        for (const k of g.keys) { _banned.add('building:' + k); }
    }
    // (A unit is out when all that makes it is.)
    const makers = {};
    for (const tab of Object.keys(BUILD_CATEGORIES)) for (const key of BUILD_CATEGORIES[tab]) {
        const unit = getSpawnedUnitTypeForBuildingKey(key);
        if (unit) (makers[unit] = makers[unit] || []).push(key);
    }
    if (_banned.size) for (const unit in makers) if (makers[unit].every(k => _banned.has('building:' + k))) _banned.add('unit:' + unit);
    // (The arena: armies alone, nothing is built.)
    if (arenaOn()) for (const k of Object.keys(BASE_CARD_TYPES)) _banned.add('building:' + k);
}

// ---- a draft ----
// { teams (how many), seconds, items: { kind: { how, way, n } }, choices: [{ id, kind, label, what }], turns: [{ t: team,
// k: kind }], at: the turn, picks: [{ id, k, t }] (t: a team, or one of the two below), drawn: { kind: value } }. Made
// and stepped by one page only (the host's), before the match: chance is free here.
const DRAFT_RANDOM = -1, DRAFT_HOST = -2;
const _draftAny = list => list[Math.floor(Math.random() * list.length)];
// (The mode is known, or as good as: the draft's, else the menu's.)
function draftFits(S, kind) { const v = voteItem(kind), mode = S.drawn.mode || S.mode; return !!v && (!v.mode || v.mode === mode) && (!v.not || v.not !== mode); }
// What can still be taken of a kind (a ban leaves one).
function draftFree(S, kind) {
    const free = S.choices.filter(c => c.kind === kind && !S.picks.some(p => p.id === c.id)).map(c => c.id);
    return free.length > (S.items[kind] && S.items[kind].way === 'pick' ? 0 : 1) ? free : [];
}
function draftNew(teams, withTurns = true) {
    const S = { teams: teams.length, seconds: VOTES.seconds, mode: gameMode, items: {}, choices: [], turns: [], at: 0, picks: [], drawn: {} };
    if (!EXPERIMENTAL_ON) return S;
    for (const v of VOTE_ITEMS) {
        const it = VOTES.items[v.id];
        if (!it) continue;
        S.items[v.id] = { ...it };
        S.choices.push(...(v.group ? voteGroups(v.id) : menuVoteChoices(v)));
        if (it.how === 'list') for (const g of voteGroups(v.id)) if (VOTES.out.includes(g.id)) S.picks.push({ id: g.id, k: v.id, t: DRAFT_HOST });
    }
    const voted = VOTE_ITEMS.filter(v => S.items[v.id] && S.items[v.id].how === 'vote');
    if (withTurns && voted.length) {
        const order = teams.slice();
        for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)), a = order[i]; order[i] = order[j]; order[j] = a; }
        let round = 0;
        for (const v of voted) for (let n = 0; n < S.items[v.id].n; n++, round++) for (let i = 0; i < order.length; i++) S.turns.push({ t: order[round % 2 ? order.length - 1 - i : i], k: v.id });
    }
    _draftSettle(S);
    return S;
}
// Past turns there is nothing to take in; a setting of one value is drawn as soon as its last turn is over.
function _draftSettle(S) {
    const open = k => S.turns.slice(S.at).some(t => t.k === k);
    const draw = () => {
        for (const v of VOTE_ITEMS) {
            const it = S.items[v.id];
            if (!it || S.drawn[v.id] !== undefined || open(v.id) || !draftFits(S, v.id)) continue;
            if (v.group) {
                if (it.how === 'random') { for (let n = 0; n < it.n; n++) { const free = draftFree(S, v.id); if (free.length) S.picks.push({ id: _draftAny(free), k: v.id, t: DRAFT_RANDOM }); } }
                S.drawn[v.id] = '';
                continue;
            }
            const taken = S.picks.filter(p => p.k === v.id).map(p => p.id), all = S.choices.filter(c => c.kind === v.id).map(c => c.id);
            const from = it.how === 'vote' && it.way === 'pick' && taken.length ? taken : all.filter(id => !taken.includes(id));
            if (from.length) S.drawn[v.id] = _draftAny(from).slice(v.id.length + 1);
        }
    };
    draw();
    while (S.at < S.turns.length && (!draftFits(S, S.turns[S.at].k) || !draftFree(S, S.turns[S.at].k).length)) { S.at++; draw(); }
}
// The turn's team takes `id` (nothing given: anything). False: not to be had.
function draftTake(S, id = null) {
    const turn = S.turns[S.at];
    if (!turn) return false;
    const free = draftFree(S, turn.k);
    if (id === null) id = _draftAny(free);
    if (!free.includes(id)) return false;
    S.picks.push({ id, k: turn.k, t: turn.t });
    S.at++;
    _draftSettle(S);
    return true;
}
// The same votes for another round: what is random is drawn again, the mode stays.
function draftAgain(S) {
    const out = { ...S, at: S.turns.length, picks: S.picks.filter(p => p.t !== DRAFT_RANDOM), drawn: S.drawn.mode !== undefined ? { mode: S.drawn.mode } : {} };
    _draftSettle(out);
    return out;
}
// The groups that are out by it: what was taken, or, where things are picked, the rest of that list.
function draftBans(S) {
    const out = [];
    for (const v of VOTE_ITEMS) {
        if (!v.group || !S.items[v.id] || !draftFits(S, v.id)) continue;
        const taken = S.picks.filter(p => p.k === v.id).map(p => p.id);
        if (S.items[v.id].how === 'vote' && S.items[v.id].way === 'pick') { if (taken.length) out.push(...S.choices.filter(c => c.kind === v.id && !taken.includes(c.id)).map(c => c.id)); }
        else out.push(...taken);
    }
    return out;
}
// "Air, Fire and 3 more"
function bansText(list, most = 4) {
    const names = list.map(id => (BAN_GROUPS.find(b => b.id === id) || {}).label).filter(Boolean);
    return names.length <= most + 1 ? names.join(', ') : `${names.slice(0, most).join(', ')} and ${names.length - most} more`;
}
