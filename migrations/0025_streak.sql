-- the daily streak (src/streak-core.js): n the day reached, last the day number (Europe/Tallinn) it was counted on, free days off left, hi the furthest day ever
create table if not exists streaks (user_id text primary key references users (id) on delete cascade, n integer not null, last integer not null, free integer not null, hi integer not null, at integer not null);
