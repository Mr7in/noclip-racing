-- The account's save (src/cloudsave.js, GET / POST /api/save): the player's settings, garage and progress as one JSON
-- object per account, { key: [ changed at (ms), the value as the game stored it ] }. Also made on first use (worker savesTable).
create table if not exists saves (user_id text primary key, data text not null, updated_at integer not null);
