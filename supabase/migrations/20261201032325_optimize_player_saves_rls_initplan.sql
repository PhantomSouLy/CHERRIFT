ALTER POLICY "Players can create own save" ON public.player_saves WITH CHECK ((SELECT auth.uid()) = user_id);
ALTER POLICY "Players can read own save" ON public.player_saves USING ((SELECT auth.uid()) = user_id);
ALTER POLICY "Players can update own save" ON public.player_saves USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
