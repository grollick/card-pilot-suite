CREATE TABLE public.receptionist_hits (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  visitor_hash text NOT NULL,
  card_id uuid NOT NULL REFERENCES public.cards(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.receptionist_hits TO service_role;
ALTER TABLE public.receptionist_hits ENABLE ROW LEVEL SECURITY;
CREATE INDEX receptionist_hits_visitor_idx ON public.receptionist_hits (visitor_hash, created_at DESC);
CREATE INDEX receptionist_hits_card_idx ON public.receptionist_hits (card_id);
CREATE INDEX receptionist_hits_created_idx ON public.receptionist_hits (created_at);

CREATE OR REPLACE FUNCTION public.purge_receptionist_chats()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_n integer;
BEGIN
  DELETE FROM public.receptionist_hits WHERE created_at < now() - interval '1 day';
  DELETE FROM public.receptionist_chats WHERE lead_id IS NULL AND created_at < now() - interval '30 days';
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RETURN v_n;
END $$;