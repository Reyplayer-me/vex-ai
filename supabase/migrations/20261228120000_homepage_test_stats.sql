-- Homepage visitors, and how many of them ran their own idea or product, per UTC day.
-- Leaves out browsers that have opened /admin, so our own visits and runs don't count.
CREATE OR REPLACE FUNCTION public.admin_homepage_days(_from date, _to date)
RETURNS TABLE (day date, visitors bigint, ran bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'not allowed';
  END IF;
  RETURN QUERY
    SELECT (e.created_at AT TIME ZONE 'utc')::date,
           count(DISTINCT e.visitor_id)::bigint,
           (count(DISTINCT e.visitor_id) FILTER (WHERE e.event = 'idea_submitted'))::bigint
    FROM public.analytics_events e
    WHERE e.path = '/'
      AND e.event IN ('page_view', 'idea_submitted')
      AND e.created_at >= (_from::timestamp AT TIME ZONE 'utc')
      AND e.created_at < (_to::timestamp AT TIME ZONE 'utc')
      AND NOT EXISTS (
        SELECT 1 FROM public.analytics_events a
        WHERE a.visitor_id = e.visitor_id AND a.path = '/admin'
      )
    GROUP BY 1
    ORDER BY 1;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.admin_homepage_days(date, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_homepage_days(date, date) TO authenticated;
