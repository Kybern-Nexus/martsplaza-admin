import {test} from 'node:test';
import assert from 'node:assert/strict';
import {allowedSections,accessLabel} from '../src/utils/permissions.ts';
test('staff directory permission does not grant finance, operations or audit sections',()=>{assert.deepEqual(allowedSections(['staff.read']),['team']);assert.equal(accessLabel(['staff.read']),'Verified staff');});
test('finance readers do not become staff administrators',()=>{assert.deepEqual(allowedSections(['finance.read']),['overview','finance']);assert.notEqual(accessLabel(['finance.read']),'Staff administrator');});
test('missing or unknown permissions never unlock sections',()=>{assert.deepEqual(allowedSections([]),[]);assert.deepEqual(allowedSections(['SUPER_ADMIN']),[]);});
