-- What it costs to visit a spot. 'unknown' is the honest default: the app then says "check before you go"
-- and leaves the spot out of the "Free entry" filter.
alter table public.spots
  add column entry_fee text not null default 'unknown' check (entry_fee in ('free', 'paid', 'unknown')),
  add column fee_note text not null default '' check (char_length(fee_note) <= 160);

grant update (entry_fee, fee_note) on public.spots to authenticated; -- admins only, through the existing policy
