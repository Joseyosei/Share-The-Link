# Complimentary admin dashboard access

This is a feature grant, not a Stripe subscription. Set the server-only Production environment variable `STL_COMPLIMENTARY_ADMIN_USER_ID` to the immutable Supabase Auth UUID verified for the intended admin account. Do not use the public handle or email as the setting. Leave it unset in shared previews. The account must already have a server-readable `super_admin` role in `admin_users`. Adding or changing the variable requires a redeploy. Removing it or revoking the role removes complimentary access.

Business-level feature checks cover Pro and Business dashboard capabilities; feature flags, provider connections, resource ownership and quota limits still apply. The grant does not add roles or subscriptions, modify current Stripe billing, change seller fees, or disable the billing portal for an existing subscriber. It prevents a complimentary account from initiating a new subscription checkout while the grant is active.

Test as the confirmed admin and a separate ordinary account before relying on the grant. Verify that the admin dashboard identifies the access as complimentary, the ordinary account's plan is unchanged, and no checkout or paid status is fabricated.
