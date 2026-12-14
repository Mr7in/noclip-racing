-- Kaardipatrull (14 Dec 2026): every signed-in player marks map faults. Made on first use too (worker patrolTables).
alter table devmarks add column uid text;               -- the marker's user id (players; the older rows only have the name)
alter table devmarks add column d text;                 -- the district (src/badges.js DISTRICTS) the car was in
alter table devmarks add column paid integer not null default 0; -- the +100 XP for the first marker is paid (crowd of 3 or fixed)
create table if not exists devmark_votes (mark text not null, user_id text not null, at integer not null, primary key (mark, user_id));
create table if not exists devmark_checks (mark text not null, user_id text not null, ok integer not null, at integer not null, primary key (mark, user_id));
create table if not exists patrol_xp (id integer primary key autoincrement, user_id text not null, n integer not null, why text not null, mark text, at integer not null, claimed integer not null default 0);
create index if not exists patrol_xp_user on patrol_xp (user_id, claimed);
