-- Security advisor: pin search_path on the two trigger functions that
-- didn't get one at creation time (every other function already sets it).
alter function public.set_updated_at() set search_path = public;
alter function public.lock_profile_date_of_birth() set search_path = public;
