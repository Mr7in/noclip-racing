-- Map health (19 Dec 2026, scripts/health/store.mjs, score.mjs; project doc claude/kaardiagent-skoop.md "Raamistik 2"):
-- the map agents' results live here, not in git (two runs wrote the same files and conflicted).
-- map_squares: one detector's raw result for one square (key "ix_iz"), as that detector's JSON.
create table if not exists map_squares (det text not null, key text not null, x real, z real, at text not null, rev text, city text, n integer not null default 0, data text not null, primary key (det, key));
-- map_score: the day's headline per detector set (one row a day, the latest run of the day wins)
create table if not exists map_score (day text primary key, at text not null, rev text, tested_km real, clean_km real, total_km real, city_km real, places integer, squares integer, squares_all integer, extra text);
-- map_lease: one agent run at a time ships map changes (row id 1); a holder that has not renewed for 150 min has gone
create table if not exists map_lease (id integer primary key check (id = 1), holder text not null, what text, at integer not null);
-- map_verdicts: a find judged once (not_a_fault, real, fixed, blocked, stale), keyed "x_z" as in the old verdicts.json
create table if not exists map_verdicts (key text primary key, det text, verdict text not null, why text, day text);
create table if not exists map_kv (k text primary key, v text not null); -- k 'key': the write key of POST /api/map/health, made in D1 (lower(hex(randomblob(24)))), read with the D1 connector
