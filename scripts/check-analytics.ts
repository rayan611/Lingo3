// The visit counter must never send ids, names or signed-in screens (src/lib/analytics.ts).
import assert from 'node:assert/strict'
import { pageKey } from '../src/lib/analytics'

assert.equal(pageKey('/'), '/')
assert.equal(pageKey('/academy'), '/academy')
assert.equal(pageKey('/academy/posts'), '/academy/posts')
assert.equal(pageKey('/academy/posts/0283bbca-937c-4628-9424-4d0cc8736c31'), '/academy/posts', 'an id is cut off')
assert.equal(pageKey('/academy/my'), null, 'signed-in area is not counted')
assert.equal(pageKey('/academy/admin/users'), null)
assert.equal(pageKey('/reset-password'), null)
assert.equal(pageKey('/invite/Maryam'), '/invite', 'a person name after /invite is cut off')
assert.equal(pageKey('/invite/maryam'), '/invite', 'also in lower case')
assert.equal(pageKey('/a/b/c/d/e'), '/a/b/c')
assert.equal(pageKey('/academy?lang=fa'), '/academy')
console.log('analytics page keys ok')
