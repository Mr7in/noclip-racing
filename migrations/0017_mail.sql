-- Tallinn Racing: record mails (17 Dec 2026). A player in first place on a board gets a mail when someone goes past them
-- (worker beatenMail). One row per account: mails on or off, the key of the unsubscribe link, the mail language.
-- The worker also makes this table on first use (mailTable).
create table if not exists mailprefs (
  user_id text primary key references users (id) on delete cascade,
  beaten integer not null default 1,
  key text not null,
  lang text not null default 'et'
);
