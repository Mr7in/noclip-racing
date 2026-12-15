-- user name changes, once a week (15 Dec 2026; also made on first use by renameAt in worker/index.js)
create table if not exists renames (user_id text primary key references users (id) on delete cascade, at integer not null, old text);
