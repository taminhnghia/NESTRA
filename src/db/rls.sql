-- NESTRA PostgreSQL Row-Level Security (RLS) Policies
-- Requires transaction-local session vars set via set_config():
--   app.current_user_uid
--   app.current_org_id

ALTER TABLE master_leases ENABLE ROW LEVEL SECURITY;
ALTER TABLE commission_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE approval_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE approval_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE settlement_statements ENABLE ROW LEVEL SECURITY;
ALTER TABLE contracts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS master_leases_org_isolation ON master_leases;
CREATE POLICY master_leases_org_isolation ON master_leases
  USING (
    organization_id = current_setting('app.current_org_id', true)
    AND EXISTS (
      SELECT 1 FROM organization_members m
      WHERE m.organization_id = master_leases.organization_id
        AND m.user_id = current_setting('app.current_user_uid', true)
        AND m.active = true
    )
  )
  WITH CHECK (
    organization_id = current_setting('app.current_org_id', true)
    AND EXISTS (
      SELECT 1 FROM organization_members m
      WHERE m.organization_id = master_leases.organization_id
        AND m.user_id = current_setting('app.current_user_uid', true)
        AND m.active = true
    )
  );

DROP POLICY IF EXISTS commission_policies_org_isolation ON commission_policies;
CREATE POLICY commission_policies_org_isolation ON commission_policies
  USING (
    organization_id = current_setting('app.current_org_id', true)
    AND EXISTS (
      SELECT 1 FROM organization_members m
      WHERE m.organization_id = commission_policies.organization_id
        AND m.user_id = current_setting('app.current_user_uid', true)
        AND m.active = true
    )
  )
  WITH CHECK (
    organization_id = current_setting('app.current_org_id', true)
    AND EXISTS (
      SELECT 1 FROM organization_members m
      WHERE m.organization_id = commission_policies.organization_id
        AND m.user_id = current_setting('app.current_user_uid', true)
        AND m.active = true
    )
  );

DROP POLICY IF EXISTS approval_requests_org_isolation ON approval_requests;
CREATE POLICY approval_requests_org_isolation ON approval_requests
  USING (
    organization_id = current_setting('app.current_org_id', true)
    AND EXISTS (
      SELECT 1 FROM organization_members m
      WHERE m.organization_id = approval_requests.organization_id
        AND m.user_id = current_setting('app.current_user_uid', true)
        AND m.active = true
    )
  )
  WITH CHECK (
    organization_id = current_setting('app.current_org_id', true)
    AND EXISTS (
      SELECT 1 FROM organization_members m
      WHERE m.organization_id = approval_requests.organization_id
        AND m.user_id = current_setting('app.current_user_uid', true)
        AND m.active = true
    )
  );

DROP POLICY IF EXISTS approval_steps_org_isolation ON approval_steps;
CREATE POLICY approval_steps_org_isolation ON approval_steps
  USING (
    organization_id = current_setting('app.current_org_id', true)
    AND EXISTS (
      SELECT 1 FROM organization_members m
      WHERE m.organization_id = approval_steps.organization_id
        AND m.user_id = current_setting('app.current_user_uid', true)
        AND m.active = true
    )
  )
  WITH CHECK (
    organization_id = current_setting('app.current_org_id', true)
    AND EXISTS (
      SELECT 1 FROM organization_members m
      WHERE m.organization_id = approval_steps.organization_id
        AND m.user_id = current_setting('app.current_user_uid', true)
        AND m.active = true
    )
  );

DROP POLICY IF EXISTS settlement_statements_org_isolation ON settlement_statements;
CREATE POLICY settlement_statements_org_isolation ON settlement_statements
  USING (
    organization_id = current_setting('app.current_org_id', true)
    AND EXISTS (
      SELECT 1 FROM organization_members m
      WHERE m.organization_id = settlement_statements.organization_id
        AND m.user_id = current_setting('app.current_user_uid', true)
        AND m.active = true
    )
  )
  WITH CHECK (
    organization_id = current_setting('app.current_org_id', true)
    AND EXISTS (
      SELECT 1 FROM organization_members m
      WHERE m.organization_id = settlement_statements.organization_id
        AND m.user_id = current_setting('app.current_user_uid', true)
        AND m.active = true
    )
  );

DROP POLICY IF EXISTS contracts_org_isolation ON contracts;
CREATE POLICY contracts_org_isolation ON contracts
  USING (
    organization_id = current_setting('app.current_org_id', true)
    AND (
      tenant_user_id = current_setting('app.current_user_uid', true)
      OR EXISTS (
        SELECT 1 FROM organization_members m
        WHERE m.organization_id = contracts.organization_id
          AND m.user_id = current_setting('app.current_user_uid', true)
          AND m.active = true
      )
    )
  )
  WITH CHECK (
    organization_id = current_setting('app.current_org_id', true)
    AND EXISTS (
      SELECT 1 FROM organization_members m
      WHERE m.organization_id = contracts.organization_id
        AND m.user_id = current_setting('app.current_user_uid', true)
        AND m.active = true
    )
  );
