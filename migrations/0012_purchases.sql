-- Tallinn Racing: paid unlocks (what = 'cars': every car at once). Written by the Stripe webhook only (worker/index.js).
create table if not exists purchases (
  user_id text not null,
  what text not null,
  session text not null unique,          -- Stripe checkout session id
  amount integer,                        -- cents
  currency text,
  at integer not null,
  primary key (user_id, what)
);
