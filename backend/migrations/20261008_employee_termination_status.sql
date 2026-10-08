-- Allow the employee profile and linked login to represent a terminated status.

alter table if exists users
  drop constraint if exists users_status_check;

alter table if exists users
  add constraint users_status_check
  check (status in ('active','inactive','terminated'));

alter table if exists employees
  drop constraint if exists employees_status_check;

alter table if exists employees
  add constraint employees_status_check
  check (status in ('active','onleave','absent','resigned','terminated'));
