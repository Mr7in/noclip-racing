-- Benchmark (15 Dec 2026, src/bench.js): the board of devices. One row per browser (pid: the anonymous id of telemetry.js),
-- graphics level and benchmark version, holding that device's best run. Made on first use too (worker benchTable).
create table if not exists bench (pid text not null, tier integer not null, ver integer not null, user_id text, dev text not null, gpu text not null,
  w integer not null, h integer not null, hz integer, avg real not null, low real not null, p99 real, js real, gpums real, calls integer, tris integer, stalls integer,
  pts integer not null, car text, at integer not null, primary key (pid, tier, ver));
create index if not exists bench_board on bench (ver, tier, pts desc);
-- every run (16 Dec 2026): the before / after of each engine step and the run's hitch list as JSON
create table if not exists bench_run (id integer primary key autoincrement, pid text not null, tier integer not null, ver integer not null, dev text, gpu text, w integer, h integer, hz integer, avg real, low real, p99 real, js real, gpums real, calls integer, tris integer, stalls integer, pts integer, car text, hit text, at integer not null);
