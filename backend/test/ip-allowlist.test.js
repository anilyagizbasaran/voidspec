import test from 'node:test';
import assert from 'node:assert/strict';
import { compileAllowlist, isIpAllowed } from '../src/lib/ip-allowlist.js';
test('IPv4/IPv6 exact, CIDR, boundaries and mapped IPv4', () => {
  const ranges = compileAllowlist('192.168.1.0/24, 2001:db8::/32, ::1, 10.0.0.1');
  for (const ip of ['192.168.1.0','192.168.1.255','::ffff:192.168.1.4','2001:db8:ffff::1','::1','10.0.0.1']) assert.equal(isIpAllowed(ip, ranges), true, ip);
  for (const ip of ['192.168.2.0','2001:db9::','10.0.0.2','invalid','::']) assert.equal(isIpAllowed(ip, ranges), false, ip);
  assert.equal(isIpAllowed('anything', compileAllowlist('')), true);
  assert.equal(isIpAllowed('abcd::1', compileAllowlist('::/0')), true);
  assert.equal(isIpAllowed('1.2.3.4', compileAllowlist('0.0.0.0/0')), true);
  for (const bad of ['bad','1.2.3.4/33','::/129','::/-1','::/','::/64/1','1.2.3.4,']) assert.throws(() => compileAllowlist(bad));
});
