-- map faults: kind may hold several tags (comma list); wide = 1: fix the same fault all over the map, not only here
alter table devmarks add column wide integer not null default 0;
