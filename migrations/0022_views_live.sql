-- the viewpoints published from the work map (POST /api/dev/publish); the newest row counts. Also made on first use by the worker
create table if not exists views_live (at integer primary key, user text not null, d text not null);
