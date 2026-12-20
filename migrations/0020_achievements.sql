-- achievements (src/achievements.js): one digit per achievement (0..3), the three on the profile, the title; the worker makes it on first use too
create table if not exists achievements (user_id text primary key references users (id) on delete cascade, t text not null, pins text not null, title integer not null, updated_at integer not null);
