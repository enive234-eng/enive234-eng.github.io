import test from "node:test";
import assert from "node:assert/strict";
import { themeAt, appearanceSettings } from "../../js/appearance.js";

const local = (hour,minute=0) => new Date(2026, 1, 5, hour, minute);

test("default schedule changes at 07:00 and 19:00 local time", () => {
  for (const [h,m,theme] of [[0,0,"dark"],[6,59,"dark"],[7,0,"light"],[18,59,"light"],[19,0,"dark"],[23,59,"dark"]]) {
    assert.equal(themeAt({},local(h,m)),theme);
  }
});

test("a custom schedule supports minute precision and overnight windows", () => {
  const site={light_start:"20:15",dark_start:"05:30"};
  assert.equal(themeAt(site,local(20,14)),"dark");
  assert.equal(themeAt(site,local(20,15)),"light");
  assert.equal(themeAt(site,local(3)),"light");
  assert.equal(themeAt(site,local(5,30)),"dark");
});

test("fixed appearance overrides the clock and invalid schedules fall back safely", () => {
  assert.equal(themeAt({auto_theme:false},local(23)),"light");
  assert.equal(themeAt({auto_theme:false,fixed_theme:"dark"},local(12)),"dark");
  assert.deepEqual(appearanceSettings({light_start:"30:10", dark_start:"bad"}),appearanceSettings());
  assert.deepEqual(appearanceSettings({light_start:"10:00", dark_start:"10:00"}),appearanceSettings());
});
