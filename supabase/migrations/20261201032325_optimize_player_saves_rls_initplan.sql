-- player_saves is an optional legacy table, absent on fresh migration replays.
-- Existing installations keep the same ownership checks and grants.
DO $legacy$
BEGIN
  IF to_regclass('public.player_saves') IS NOT NULL THEN
    ALTER POLICY "Players can create own save" ON public.player_saves WITH CHECK ((SELECT auth.uid()) = user_id);
    ALTER POLICY "Players can read own save" ON public.player_saves USING ((SELECT auth.uid()) = user_id);
    ALTER POLICY "Players can update own save" ON public.player_saves USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
  END IF;
END;
$legacy$;
