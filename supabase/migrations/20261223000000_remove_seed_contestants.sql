-- Hide the original development seed contestants after the platform starts using
-- approved applicant records. These exact codes are known demo fixtures.
update public.contestants
set status = 'withdrawn'
where contestant_code in (
  'TFTC-0014',
  'TFTC-0021',
  'TFTC-0008',
  'TFTC-0036',
  'TFTC-0017',
  'TFTC-0024'
)
and owner_user_id is null;
