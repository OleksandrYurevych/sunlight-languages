BEGIN;
CREATE TABLE IF NOT EXISTS public.sunpoints_reward_catalog (
 project_id text NOT NULL,
 reward_id text NOT NULL,
 cost bigint NOT NULL CHECK (cost > 0),
 active boolean NOT NULL DEFAULT true,
 PRIMARY KEY(project_id,reward_id)
);
CREATE TABLE IF NOT EXISTS public.sunpoints_unlocks (
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 project_id text NOT NULL,
 reward_id text NOT NULL,
 cost bigint NOT NULL CHECK(cost > 0),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id,project_id,reward_id),
 FOREIGN KEY(project_id,reward_id) REFERENCES public.sunpoints_reward_catalog(project_id,reward_id)
);
ALTER TABLE public.sunpoints_reward_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sunpoints_unlocks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.sunpoints_reward_catalog,public.sunpoints_unlocks FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.sunpoints_reward_catalog,public.sunpoints_unlocks TO authenticated;
DROP POLICY IF EXISTS sunpoints_catalog_read ON public.sunpoints_reward_catalog;
CREATE POLICY sunpoints_catalog_read ON public.sunpoints_reward_catalog FOR SELECT TO authenticated USING(active);
DROP POLICY IF EXISTS sunpoints_own_unlocks ON public.sunpoints_unlocks;
CREATE POLICY sunpoints_own_unlocks ON public.sunpoints_unlocks FOR SELECT TO authenticated USING(user_id=auth.uid());
INSERT INTO public.sunpoints_reward_catalog(project_id,reward_id,cost)
SELECT 'sunlight-languages','guide:'||lang,750
FROM unnest(ARRAY['en','uk','pl','de','ru','ar','fr','es','it','pt','ro','hy','ka','tr','el','nl','cs','sk','hu','sv','bg','az','zh-Hans','ja','ko','he','hi','id','vi','sw','fa','ur','bn','th','ms','fil','nb','da','fi','sr']) AS lang
ON CONFLICT(project_id,reward_id) DO NOTHING;
CREATE OR REPLACE FUNCTION public.unlock_sunpoints_reward(p_project_id text,p_reward_id text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE
 v_user_id uuid := auth.uid();
 v_cost bigint;
 v_balance bigint;
BEGIN
 IF v_user_id IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
 SELECT cost INTO v_cost FROM public.sunpoints_reward_catalog
 WHERE project_id=p_project_id AND reward_id=p_reward_id AND active;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','unavailable'); END IF;
 INSERT INTO public.sunpoints_balances(user_id,project_id,balance)
 VALUES(v_user_id,p_project_id,0) ON CONFLICT(user_id,project_id) DO NOTHING;
 SELECT balance INTO v_balance FROM public.sunpoints_balances
 WHERE user_id=v_user_id AND project_id=p_project_id FOR UPDATE;
 IF EXISTS(SELECT 1 FROM public.sunpoints_unlocks WHERE user_id=v_user_id AND project_id=p_project_id AND reward_id=p_reward_id) THEN
 RETURN jsonb_build_object('status','owned','balance',v_balance);
 END IF;
 IF v_balance<v_cost THEN RETURN jsonb_build_object('status','funds','balance',v_balance); END IF;
 v_balance:=public.change_sunpoints(v_user_id,p_project_id,-v_cost,'Unlock: '||p_reward_id);
 INSERT INTO public.sunpoints_unlocks(user_id,project_id,reward_id,cost) VALUES(v_user_id,p_project_id,p_reward_id,v_cost);
 RETURN jsonb_build_object('status','ok','balance',v_balance);
END;
$$;
REVOKE ALL ON FUNCTION public.unlock_sunpoints_reward(text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.unlock_sunpoints_reward(text,text) TO authenticated;
COMMIT;
