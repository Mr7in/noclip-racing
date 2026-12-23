-- Martin's corrections to the viewpoints (src/devviews.js on /map/dev/); also made on first use by the worker
create table if not exists devviews (id text primary key, d text not null, user text not null, upd integer not null);
