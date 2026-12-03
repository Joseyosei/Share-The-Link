# Connector staging pilot

This synthetic-only staging branch is not a merge candidate. It uses the Share The Link MCP implementation from the connector review, with a dedicated Supabase hostname and no access to production integrations. Do not reuse production credentials. Enable only with `STL_MCP_PILOT_ENABLED=true` and the staging public key `STL_MCP_STAGING_PUBLISHABLE_KEY`.
