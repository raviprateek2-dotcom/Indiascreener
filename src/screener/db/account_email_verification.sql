-- F31: existing and new accounts are unverified until the account-bound
-- verification endpoint confirms control of the current email address.
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ;

CREATE OR REPLACE FUNCTION public.clear_email_verification_on_change()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $clear$
BEGIN
  IF NEW.email IS DISTINCT FROM OLD.email THEN
    NEW.email_verified_at := NULL;
  END IF;
  RETURN NEW;
END;
$clear$;
REVOKE ALL ON FUNCTION public.clear_email_verification_on_change() FROM PUBLIC;
DROP TRIGGER IF EXISTS clear_email_verification_on_change ON public.users;
CREATE TRIGGER clear_email_verification_on_change
BEFORE UPDATE OF email ON public.users FOR EACH ROW
EXECUTE FUNCTION public.clear_email_verification_on_change();
