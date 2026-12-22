-- NESTRA Migration 011: Comprehensive Row Level Security (RLS) Policies
-- Zero public access to private business or personal tables.
-- Never disable RLS to fix API errors.

-- 1. Enable RLS across ALL exposed public tables
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'roles', 'permissions', 'role_permissions', 'profiles', 'access_grants',
    'organizations', 'organization_members', 'workspaces', 'workspace_members',
    'properties', 'buildings', 'floors', 'units', 'rooms', 'beds', 'amenities',
    'property_media', 'room_availability', 'pricing_rules',
    'listings', 'listing_publications', 'listing_distribution_grants',
    'favorites', 'compare_sets', 'saved_searches', 'rental_requests',
    'rental_applications', 'rental_passports', 'passport_consents',
    'appointments', 'tour_plans', 'tour_stops', 'tour_room_selections',
    'conversations', 'conversation_members', 'messages', 'rental_offers', 'rental_journeys',
    'rental_groups', 'rental_group_members', 'group_votes', 'expense_splits',
    'operator_authorizations', 'broker_agencies', 'broker_profiles',
    'broker_leads', 'referral_attributions', 'commission_policies', 'commission_records',
    'service_providers', 'service_catalog', 'service_requests', 'service_request_items',
    'service_quotations', 'service_bookings', 'service_reviews',
    'product_categories', 'products', 'product_orders', 'product_order_items',
    'notifications', 'support_tickets', 'moderation_reports', 'audit_logs',
    'integration_events', 'integration_consents', 'mutation_records',
    'commercial_plans', 'subscriptions', 'payment_orders', 'payment_transactions',
    'payment_webhook_events', 'payment_reconciliations', 'payment_refunds', 'payment_audit_logs'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;

-- 2. Public reference catalogs (read-only)
DROP POLICY IF EXISTS roles_public_read ON public.roles;
CREATE POLICY roles_public_read ON public.roles FOR SELECT USING (true);

DROP POLICY IF EXISTS amenities_public_read ON public.amenities;
CREATE POLICY amenities_public_read ON public.amenities FOR SELECT USING (true);

DROP POLICY IF EXISTS product_categories_public_read ON public.product_categories;
CREATE POLICY product_categories_public_read ON public.product_categories FOR SELECT USING (true);

DROP POLICY IF EXISTS commercial_plans_public_read ON public.commercial_plans;
CREATE POLICY commercial_plans_public_read ON public.commercial_plans FOR SELECT USING (active = true OR public.nestra_is_platform_admin());

-- 3. Profiles (strict self read/update; platform admin read)
DROP POLICY IF EXISTS profiles_self_select ON public.profiles;
CREATE POLICY profiles_self_select ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.nestra_is_platform_admin());

DROP POLICY IF EXISTS profiles_self_update ON public.profiles;
CREATE POLICY profiles_self_update ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid()) WITH CHECK (id = auth.uid());

-- 4. Organizations & Workspaces (member-scoped isolation)
DROP POLICY IF EXISTS orgs_member_select ON public.organizations;
CREATE POLICY orgs_member_select ON public.organizations FOR SELECT TO authenticated
  USING (public.nestra_is_org_member(id) OR public.nestra_is_platform_admin());

DROP POLICY IF EXISTS orgs_owner_insert ON public.organizations;
CREATE POLICY orgs_owner_insert ON public.organizations FOR INSERT TO authenticated
  WITH CHECK (owner_user_id = auth.uid());

DROP POLICY IF EXISTS orgs_owner_update ON public.organizations;
CREATE POLICY orgs_owner_update ON public.organizations FOR UPDATE TO authenticated
  USING (owner_user_id = auth.uid() OR public.nestra_is_platform_admin());

DROP POLICY IF EXISTS org_members_select ON public.organization_members;
CREATE POLICY org_members_select ON public.organization_members FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.nestra_is_org_member(organization_id) OR public.nestra_is_platform_admin());

DROP POLICY IF EXISTS workspaces_member_select ON public.workspaces;
CREATE POLICY workspaces_member_select ON public.workspaces FOR SELECT TO authenticated
  USING (public.nestra_is_workspace_member(id) OR public.nestra_is_org_member(organization_id) OR public.nestra_is_platform_admin());

DROP POLICY IF EXISTS ws_members_select ON public.workspace_members;
CREATE POLICY ws_members_select ON public.workspace_members FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.nestra_is_workspace_member(workspace_id) OR public.nestra_is_platform_admin());

-- 5. Public Listing Discovery (anon + authenticated can read PUBLISHED only)
DROP POLICY IF EXISTS listings_public_read ON public.listings;
CREATE POLICY listings_public_read ON public.listings FOR SELECT
  USING (
    status = 'PUBLISHED'
    OR (auth.uid() IS NOT NULL AND public.nestra_is_org_member(organization_id))
    OR (auth.uid() IS NOT NULL AND public.nestra_is_platform_admin())
  );

DROP POLICY IF EXISTS listings_org_insert ON public.listings;
CREATE POLICY listings_org_insert ON public.listings FOR INSERT TO authenticated
  WITH CHECK (public.nestra_has_org_role(organization_id, ARRAY['landlord', 'property_owner', 'rental_operator', 'org_admin']));

DROP POLICY IF EXISTS listings_org_update ON public.listings;
CREATE POLICY listings_org_update ON public.listings FOR UPDATE TO authenticated
  USING (public.nestra_has_org_role(organization_id, ARRAY['landlord', 'property_owner', 'rental_operator', 'org_admin']) OR public.nestra_is_platform_admin());

-- 6. Property Inventory (org-isolated; public read only when linked to published listing)
DROP POLICY IF EXISTS properties_org_all ON public.properties;
CREATE POLICY properties_org_all ON public.properties FOR ALL TO authenticated
  USING (public.nestra_is_org_member(organization_id) OR owner_user_id = auth.uid() OR public.nestra_is_platform_admin())
  WITH CHECK (public.nestra_is_org_member(organization_id) OR owner_user_id = auth.uid());

DROP POLICY IF EXISTS buildings_org_all ON public.buildings;
CREATE POLICY buildings_org_all ON public.buildings FOR ALL TO authenticated
  USING (public.nestra_is_org_member(organization_id) OR public.nestra_is_platform_admin())
  WITH CHECK (public.nestra_is_org_member(organization_id));

DROP POLICY IF EXISTS rooms_select ON public.rooms;
CREATE POLICY rooms_select ON public.rooms FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.listings l WHERE l.room_id = rooms.id AND l.status = 'PUBLISHED')
    OR (auth.uid() IS NOT NULL AND public.nestra_is_org_member(organization_id))
    OR (auth.uid() IS NOT NULL AND public.nestra_is_platform_admin())
  );

DROP POLICY IF EXISTS rooms_org_write ON public.rooms;
CREATE POLICY rooms_org_write ON public.rooms FOR ALL TO authenticated
  USING (public.nestra_is_org_member(organization_id))
  WITH CHECK (public.nestra_is_org_member(organization_id));

-- 7. Personal Marketplace Items (strict owner isolation)
DROP POLICY IF EXISTS favorites_self_all ON public.favorites;
CREATE POLICY favorites_self_all ON public.favorites FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS compare_sets_self_all ON public.compare_sets;
CREATE POLICY compare_sets_self_all ON public.compare_sets FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS saved_searches_self_all ON public.saved_searches;
CREATE POLICY saved_searches_self_all ON public.saved_searches FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS rental_requests_self_all ON public.rental_requests;
CREATE POLICY rental_requests_self_all ON public.rental_requests FOR ALL TO authenticated
  USING (user_id = auth.uid() OR public.nestra_is_platform_admin())
  WITH CHECK (user_id = auth.uid());

-- 8. Rental Passports & Consent-gated sharing
DROP POLICY IF EXISTS passports_read_with_consent ON public.rental_passports;
CREATE POLICY passports_read_with_consent ON public.rental_passports FOR SELECT TO authenticated
  USING (
    owner_user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.passport_consents c
      WHERE c.passport_id = rental_passports.id
        AND c.recipient_user_id = auth.uid()
        AND c.revoked_at IS NULL
        AND (c.expires_at IS NULL OR c.expires_at > timezone('utc', now()))
    )
  );

DROP POLICY IF EXISTS passports_self_write ON public.rental_passports;
CREATE POLICY passports_self_write ON public.rental_passports FOR ALL TO authenticated
  USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());

DROP POLICY IF EXISTS passport_consents_scoped ON public.passport_consents;
CREATE POLICY passport_consents_scoped ON public.passport_consents FOR ALL TO authenticated
  USING (owner_user_id = auth.uid() OR recipient_user_id = auth.uid())
  WITH CHECK (owner_user_id = auth.uid());

-- 9. Appointments, Applications, Offers (party-scoped ONLY)
DROP POLICY IF EXISTS appointments_party_select ON public.appointments;
CREATE POLICY appointments_party_select ON public.appointments FOR SELECT TO authenticated
  USING (seeker_user_id = auth.uid() OR public.nestra_is_org_member(organization_id) OR public.nestra_is_platform_admin());

DROP POLICY IF EXISTS rental_applications_party_all ON public.rental_applications;
CREATE POLICY rental_applications_party_all ON public.rental_applications FOR ALL TO authenticated
  USING (applicant_user_id = auth.uid() OR public.nestra_is_org_member(organization_id) OR public.nestra_is_platform_admin())
  WITH CHECK (applicant_user_id = auth.uid() OR public.nestra_is_org_member(organization_id));

DROP POLICY IF EXISTS rental_offers_party_select ON public.rental_offers;
CREATE POLICY rental_offers_party_select ON public.rental_offers FOR SELECT TO authenticated
  USING (seeker_user_id = auth.uid() OR public.nestra_is_org_member(organization_id) OR public.nestra_is_platform_admin());

-- 10. Conversations & Messages (strict conversation membership ONLY)
DROP POLICY IF EXISTS conversations_member_select ON public.conversations;
CREATE POLICY conversations_member_select ON public.conversations FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.conversation_members cm WHERE cm.conversation_id = conversations.id AND cm.user_id = auth.uid())
  );

DROP POLICY IF EXISTS conv_members_select ON public.conversation_members;
CREATE POLICY conv_members_select ON public.conversation_members FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.conversation_members cm WHERE cm.conversation_id = conversation_members.conversation_id AND cm.user_id = auth.uid())
  );

DROP POLICY IF EXISTS messages_member_select ON public.messages;
CREATE POLICY messages_member_select ON public.messages FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.conversation_members cm WHERE cm.conversation_id = messages.conversation_id AND cm.user_id = auth.uid())
  );

DROP POLICY IF EXISTS messages_member_insert ON public.messages;
CREATE POLICY messages_member_insert ON public.messages FOR INSERT TO authenticated
  WITH CHECK (
    sender_user_id = auth.uid()
    AND EXISTS (SELECT 1 FROM public.conversation_members cm WHERE cm.conversation_id = messages.conversation_id AND cm.user_id = auth.uid())
  );

-- 11. Commissions & Broker Leads (prevent cross-broker/org leakage)
DROP POLICY IF EXISTS broker_leads_scoped ON public.broker_leads;
CREATE POLICY broker_leads_scoped ON public.broker_leads FOR ALL TO authenticated
  USING (broker_user_id = auth.uid() OR public.nestra_is_org_member(organization_id) OR public.nestra_is_platform_admin())
  WITH CHECK (broker_user_id = auth.uid() OR public.nestra_is_org_member(organization_id));

DROP POLICY IF EXISTS commission_records_select ON public.commission_records;
CREATE POLICY commission_records_select ON public.commission_records FOR SELECT TO authenticated
  USING (broker_user_id = auth.uid() OR public.nestra_is_org_member(organization_id) OR public.nestra_is_platform_admin());

-- 12. Living Marketplace (public providers/services/products; private requests/bookings)
DROP POLICY IF EXISTS service_providers_public_read ON public.service_providers;
CREATE POLICY service_providers_public_read ON public.service_providers FOR SELECT
  USING (status = 'ACTIVE' OR (auth.uid() IS NOT NULL AND public.nestra_is_org_member(organization_id)));

DROP POLICY IF EXISTS service_catalog_public_read ON public.service_catalog;
CREATE POLICY service_catalog_public_read ON public.service_catalog FOR SELECT
  USING (active = true OR (auth.uid() IS NOT NULL AND public.nestra_is_org_member(organization_id)));

DROP POLICY IF EXISTS products_public_read ON public.products;
CREATE POLICY products_public_read ON public.products FOR SELECT
  USING (active = true OR (auth.uid() IS NOT NULL AND public.nestra_is_org_member(organization_id)));

DROP POLICY IF EXISTS service_requests_scoped ON public.service_requests;
CREATE POLICY service_requests_scoped ON public.service_requests FOR ALL TO authenticated
  USING (requester_user_id = auth.uid() OR public.nestra_is_platform_admin())
  WITH CHECK (requester_user_id = auth.uid());

DROP POLICY IF EXISTS service_bookings_scoped ON public.service_bookings;
CREATE POLICY service_bookings_scoped ON public.service_bookings FOR SELECT TO authenticated
  USING (customer_user_id = auth.uid() OR public.nestra_is_org_member(organization_id) OR public.nestra_is_platform_admin());

-- 13. Notifications & Support (strict self isolation)
DROP POLICY IF EXISTS notifications_self_all ON public.notifications;
CREATE POLICY notifications_self_all ON public.notifications FOR ALL TO authenticated
  USING (recipient_user_id = auth.uid()) WITH CHECK (recipient_user_id = auth.uid());

DROP POLICY IF EXISTS support_tickets_self_all ON public.support_tickets;
CREATE POLICY support_tickets_self_all ON public.support_tickets FOR ALL TO authenticated
  USING (user_id = auth.uid() OR public.nestra_is_platform_admin())
  WITH CHECK (user_id = auth.uid());

-- 14. Payments (STRICTLY read-only for owner/admin; ALL mutations go through server service role!)
DROP POLICY IF EXISTS payment_orders_read_only ON public.payment_orders;
CREATE POLICY payment_orders_read_only ON public.payment_orders FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.nestra_is_platform_admin());

DROP POLICY IF EXISTS payment_tx_read_only ON public.payment_transactions;
CREATE POLICY payment_tx_read_only ON public.payment_transactions FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.payment_orders o
      WHERE o.id = payment_transactions.payment_order_id
        AND (o.user_id = auth.uid() OR public.nestra_is_platform_admin())
    )
  );

DROP POLICY IF EXISTS payment_webhook_admin_read ON public.payment_webhook_events;
CREATE POLICY payment_webhook_admin_read ON public.payment_webhook_events FOR SELECT TO authenticated
  USING (public.nestra_is_platform_admin());

DROP POLICY IF EXISTS payment_reconciliations_admin_read ON public.payment_reconciliations;
CREATE POLICY payment_reconciliations_admin_read ON public.payment_reconciliations FOR SELECT TO authenticated
  USING (public.nestra_is_platform_admin());

DROP POLICY IF EXISTS payment_refunds_scoped_read ON public.payment_refunds;
CREATE POLICY payment_refunds_scoped_read ON public.payment_refunds FOR SELECT TO authenticated
  USING (requested_by = auth.uid() OR public.nestra_is_platform_admin());

DROP POLICY IF EXISTS payment_audit_logs_scoped_read ON public.payment_audit_logs;
CREATE POLICY payment_audit_logs_scoped_read ON public.payment_audit_logs FOR SELECT TO authenticated
  USING (
    public.nestra_is_platform_admin()
    OR (
      payment_order_id IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.payment_orders o
        WHERE o.id = payment_audit_logs.payment_order_id AND o.user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS audit_logs_scoped_read ON public.audit_logs;
CREATE POLICY audit_logs_scoped_read ON public.audit_logs FOR SELECT TO authenticated
  USING (
    public.nestra_is_platform_admin()
    OR (organization_id IS NOT NULL AND public.nestra_is_org_member(organization_id))
  );
