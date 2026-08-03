-- Retire the removed in-app and browser notification implementation.
-- These tables were created by historical runtime code and are not part of the
-- current MailOdi notification roadmap.

DROP TABLE IF EXISTS push_subscriptions;
DROP TABLE IF EXISTS notifications;
