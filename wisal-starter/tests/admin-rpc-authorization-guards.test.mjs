import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migrations = new URL("../supabase/migrations/", import.meta.url);

async function migration(name) {
  return readFile(new URL(name, migrations), "utf8");
}

function privilegedFunction(sql, functionName) {
  const escaped = functionName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = sql.match(new RegExp(
    `CREATE\\s+OR\\s+REPLACE\\s+FUNCTION\\s+public\\.${escaped}\\s*\\([\\s\\S]*?\\$function\\$;`,
    "i"
  ));
  assert.ok(match, `expected definition for public.${functionName}`);
  const definition = match[0];
  assert.match(definition, /SECURITY\\s+DEFINER/i);
  assert.match(definition, /SET\\s+search_path\\s*(?:TO|=)\\s*''/i);
  assert.match(
    definition,
    /auth\\.uid\\(\\)\\s+IS\\s+NULL[\\s\\S]*?NOT\\s+EXISTS\\s*\\([\\s\\S]*?role\\s*=\\s*'admin'/i,
    `public.${functionName} must reject anonymous and non-admin callers`
  );
  return definition;
}

test("all exposed WISAL SECURITY DEFINER admin RPCs enforce an explicit admin check", async () => {
  const [profiles, storefront, productAdmin] = await Promise.all([
    migration("20261227193030_secure_profile_roles_and_supplier_review.sql"),
    migration("20261228030000_public_storefront_and_admin_product_reads.sql"),
    migration("20261227204716_harden_admin_product_rpc_permissions.sql"),
  ]);

  privilegedFunction(profiles, "admin_update_supplier_status");
  privilegedFunction(storefront, "wisal_admin_list_products");
  privilegedFunction(productAdmin, "wisal_admin_save_product");
  privilegedFunction(productAdmin, "wisal_admin_set_product_active");
});

test("admin RPC execution is revoked from PUBLIC and anon and granted only to authenticated sessions", async () => {
  const [profiles, storefront, productAdmin] = await Promise.all([
    migration("20261227193030_secure_profile_roles_and_supplier_review.sql"),
    migration("20261228030000_public_storefront_and_admin_product_reads.sql"),
    migration("20261227204716_harden_admin_product_rpc_permissions.sql"),
  ]);
  const allSql = [profiles, storefront, productAdmin].join("\\n");
  const signatures = [
    ["admin_update_supplier_status", "uuid, text"],
    ["wisal_admin_list_products", ""],
    ["wisal_admin_save_product", "uuid, numeric, numeric, numeric, numeric, text, text, text"],
    ["wisal_admin_set_product_active", "uuid, boolean"],
  ];

  for (const [name, args] of signatures) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const signature = new RegExp(
      `REVOKE\\s+ALL\\s+ON\\s+FUNCTION\\s+public\\.${escaped}\\s*\\(\\s*${args.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\)\\s+FROM\\s+PUBLIC\\s*,\\s*anon`,
      "i"
    );
    const grant = new RegExp(
      `GRANT\\s+EXECUTE\\s+ON\\s+FUNCTION\\s+public\\.${escaped}\\s*\\(\\s*${args.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\)\\s+TO\\s+authenticated`,
      "i"
    );
    assert.match(allSql, signature, `public.${name} must revoke PUBLIC and anon execution`);
    assert.match(allSql, grant, `public.${name} must grant execution only to authenticated sessions`);
  }

  assert.doesNotMatch(allSql, /GRANT\\s+EXECUTE\\s+ON\\s+FUNCTION[\\s\\S]{0,180}\\s+TO\\s+(?:PUBLIC|anon)/i);
});
