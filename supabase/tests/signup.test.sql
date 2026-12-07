-- The profile every new account gets from the handle_new_user trigger,
-- made from what was typed at sign-up.

do $$
declare
  new_id uuid;
  p public.profiles;
begin
  -- An ordinary sign-up: name and username land on the profile.
  insert into auth.users (email, raw_user_meta_data)
  values ('yeni@test.local', '{"display_name": "Yeni Okur", "username": "yeni.okur"}')
  returning auth.users.id into new_id;
  select * into p from public.profiles where profiles.id = new_id;
  perform tests.check(p.name = 'Yeni Okur' and p.handle = 'yeni.okur', 'name and username are kept');

  -- A username in capitals is kept in small letters.
  insert into auth.users (email, raw_user_meta_data)
  values ('buyuk@test.local', '{"display_name": "Büyük", "username": "BUYUK_harf"}')
  returning auth.users.id into new_id;
  perform tests.check((select handle from public.profiles where profiles.id = new_id) = 'buyuk_harf', 'a username is kept in small letters');

  -- Someone else got the username first: the account is still made, without one.
  insert into auth.users (email, raw_user_meta_data)
  values ('ikinci@test.local', '{"display_name": "İkinci", "username": "yeni.okur"}')
  returning auth.users.id into new_id;
  select * into p from public.profiles where profiles.id = new_id;
  perform tests.check(p.id is not null and p.handle is null and p.name = 'İkinci', 'a taken username is left empty');

  -- A username the rules refuse is left empty too.
  insert into auth.users (email, raw_user_meta_data)
  values ('kural@test.local', '{"display_name": "Kural", "username": "ırmak arı"}')
  returning auth.users.id into new_id;
  perform tests.check((select handle from public.profiles where profiles.id = new_id) is null, 'a username against the rules is left empty');

  -- Nothing given at all (an account made elsewhere).
  insert into auth.users (email) values ('bos@test.local') returning auth.users.id into new_id;
  select * into p from public.profiles where profiles.id = new_id;
  perform tests.check(p.name = '' and p.handle is null, 'an account with nothing given still gets a profile');

  -- A long name is cut at 40.
  insert into auth.users (email, raw_user_meta_data)
  values ('uzun@test.local', jsonb_build_object('display_name', repeat('a', 60)))
  returning auth.users.id into new_id;
  perform tests.check((select char_length(name) from public.profiles where profiles.id = new_id) = 40, 'a long name is cut at 40');

  -- Anyone may ask whether a username is free, before having an account.
  execute 'set local role anon';
  perform tests.check(not public.username_available('Yeni.Okur'), 'the new username is now taken');
  perform tests.check(public.username_available('kimsenin.adi'), 'a free username is free');
  execute 'reset role';
end;
$$;
