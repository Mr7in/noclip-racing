-- Mapillary boxes the junction builder may read (GET /api/mly/job); rows are written by hand in D1, no route writes them
create table if not exists mly_jobs (id text primary key, x0 real not null, y0 real not null, x1 real not null, y1 real not null, note text, until integer not null);
