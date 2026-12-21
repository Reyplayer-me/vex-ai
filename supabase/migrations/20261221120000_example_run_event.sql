-- Count runs started from the homepage's one-click examples apart from
-- people's own ideas, so idea_submitted means "ran their own idea".
ALTER TABLE public.analytics_events DROP CONSTRAINT IF EXISTS analytics_events_event_check;
ALTER TABLE public.analytics_events ADD CONSTRAINT analytics_events_event_check CHECK (event IN (
  'page_view', 'idea_submitted', 'example_submitted', 'verdict_shown', 'share_card_downloaded',
  'share_link_copied', 'email_submitted', 'full_report_requested',
  'full_report_viewed', 'price_intent_yes', 'price_intent_maybe',
  'price_intent_no', 'idea_tracker_created', 'return_visit_7d'
));
