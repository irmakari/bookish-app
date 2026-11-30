-- Journal photos are private: only their owner can list, read or get a
-- signed link to them. Before this any signed-in reader could list every
-- reader's journal folder. The app only ever loads the reader's own photos,
-- so nothing it shows changes.

drop policy if exists "Journal photos are visible to signed-in readers" on storage.objects;

create policy "Readers see their own journal photos"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'journal'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
