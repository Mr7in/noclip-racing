-- the fuel chains' real prices for the stations' price boards (worker/fuel.js): one row, j = { day, p }, at = last good reading, tried = last attempt
create table if not exists fuel_prices (id integer primary key check (id = 1), j text, at integer not null default 0, tried integer not null default 0);
insert or ignore into fuel_prices (id) values (1);
