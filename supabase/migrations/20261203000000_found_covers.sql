-- A book with no cover gets the one Open Library has for its ISBN, once a
-- reader's phone has found that cover on the book's page. Anyone may fill
-- the gap, not only whoever first shelved the book, but nobody may choose
-- the address: it is made here from the book's own ISBN, and a cover the
-- book already has is never replaced.
create function public.fill_book_cover(book text)
returns text
language plpgsql
security definer set search_path = ''
as $$
declare
  filled text;
begin
  if (select auth.uid()) is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  update public.books b
  set cover_url = 'https://covers.openlibrary.org/b/isbn/' || b.isbn || '-M.jpg?default=false'
  where b.id = fill_book_cover.book
    and b.cover_url is null
    and b.cover_path is null
    and b.isbn ~ '^(97[89][0-9]{10}|[0-9]{9}[0-9Xx])$'
  returning b.cover_url into filled;
  return filled;
end;
$$;

revoke execute on function public.fill_book_cover(text) from public, anon;
grant execute on function public.fill_book_cover(text) to authenticated;
