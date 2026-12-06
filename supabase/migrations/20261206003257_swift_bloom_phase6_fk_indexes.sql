-- Add only the 14 advisor-confirmed missing foreign-key indexes. No grants, policies or data changes.
set lock_timeout = '2s';
create index if not exists admin_role_presets_created_by_fk_idx on public.admin_role_presets (created_by);
create index if not exists admin_settings_updated_by_fk_idx on public.admin_settings (updated_by);
create index if not exists admin_staff_invites_created_by_fk_idx on public.admin_staff_invites (created_by);
create index if not exists admin_staff_invites_linked_user_id_fk_idx on public.admin_staff_invites (linked_user_id);
create index if not exists admin_staff_invites_preset_id_fk_idx on public.admin_staff_invites (preset_id);
create index if not exists beta_draws_created_by_fk_idx on public.beta_draws (created_by);
create index if not exists beta_draws_wave_id_fk_idx on public.beta_draws (wave_id);
create index if not exists gm_admins_created_by_fk_idx on public.gm_admins (created_by);
create index if not exists mail_messages_created_by_fk_idx on public.mail_messages (created_by);
create index if not exists prebeta_save_snapshots_user_id_fk_idx on public.prebeta_save_snapshots (user_id);
create index if not exists profile_snapshots_created_by_fk_idx on public.profile_snapshots (created_by);
create index if not exists redeem_codes_created_by_fk_idx on public.redeem_codes (created_by);
create index if not exists user_blocks_blocked_id_fk_idx on public.user_blocks (blocked_id);
create index if not exists weekly_power_ranking_user_id_fk_idx on public.weekly_power_ranking (user_id);
reset lock_timeout;
