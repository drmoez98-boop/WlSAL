import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const route = await readFile(
  new URL("../app/api/supplier/restaurant-menu/route.ts", import.meta.url),
  "utf8",
);
const migration = await readFile(
  new URL("../supabase/migrations/20270102190000_restaurant_menu_foundation.sql", import.meta.url),
  "utf8",
);

test("restaurant menu API requires a verified bearer session and approved restaurant ownership", () => {
  assert.match(route, /authClient\.auth\.getUser\(token\)/);
  assert.match(route, /\.eq\("user_id", data\.user\.id\)/);
  assert.match(route, /supplier\.status !== "approved"/);
  assert.match(route, /supplier\.business_type !== "restaurant"/);
  assert.match(route, /restaurantId: supplier\.id/);
  assert.doesNotMatch(route, /body\.restaurant_id|body\.restaurantId/);
});

test("restaurant menu API scopes reads, updates and deletes to the authenticated restaurant", () => {
  assert.match(route, /\.eq\("restaurant_id", restaurantId\)/);
  assert.match(route, /\.eq\("restaurant_id", auth\.restaurantId\)/);
  assert.match(route, /\.eq\("id", body\.id\)\.eq\("restaurant_id", auth\.restaurantId\)/);
});

test("menu API validates JSON and bounds partner-supplied values", () => {
  assert.match(route, /MAX_BODY_BYTES = 16_384/);
  assert.match(route, /application\\\/json/);
  assert.match(route, /field === "max_selections" \? 1/);
  assert.match(route, /kind === "option_choice" \? 100/);
  assert.match(route, /url\.protocol === "https:"/);
});

test("composite foreign keys prevent cross-restaurant section, item and option references", () => {
  assert.match(migration, /FOREIGN KEY \(section_id, restaurant_id\)[\s\S]*REFERENCES public\.restaurant_menu_sections\(id, restaurant_id\)/);
  assert.match(migration, /FOREIGN KEY \(menu_item_id, restaurant_id\)[\s\S]*REFERENCES public\.restaurant_menu_items\(id, restaurant_id\)/);
  assert.match(migration, /FOREIGN KEY \(option_group_id, restaurant_id\)[\s\S]*REFERENCES public\.restaurant_menu_option_groups\(id, restaurant_id\)/);
});

test("DELETE endpoint requires JSON content type and does not activate order or payment flows", () => {
  const deleteHandler = route.slice(route.indexOf("export async function DELETE"));
  assert.match(deleteHandler, /application\\\/json/);
  assert.match(deleteHandler, /readJson\(request\)/);
  assert.doesNotMatch(route, /local-order-requests|checkout|payment_intent|courier_dispatch/i);
});
