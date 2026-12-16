-- Warnungen unterwegs nur aufs Handy: Gerätetyp (mobile) und eigene Wahl je Gerät (warn: 'on' / 'off', leer = automatisch)
alter table rb_devices add column if not exists mobile boolean;
alter table rb_devices add column if not exists warn text check (warn in ('on','off'));
