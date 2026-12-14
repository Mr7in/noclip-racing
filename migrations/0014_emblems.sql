-- Player emblems (14 Dec 2026): the picture a player builds from shapes (src/emblem.js), shown as their avatar and as a
-- sticker on their car. Made on first use too (worker emblemTable).
create table if not exists emblems (user_id text primary key references users (id) on delete cascade, code text not null, updated_at integer not null);
