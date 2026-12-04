import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Adventure} from '../game/engine.js';

test('locked talents and old saves are supported, and chosen talents affect combat',()=>{
 const knight=new Adventure({job:'knight'});
 assert.equal(knight.setTalent(1,1),false);
 knight.s.level=3;assert.equal(knight.setTalent(0,1),true);
 knight.skill();assert.equal(knight.p.guard,1.35);
 const restored=new Adventure({state:knight.snapshot()});
 assert.ok(restored.hasTalent(0,1));assert.equal(restored.setTalent(0,0),true);
 restored.skill();assert.equal(restored.p.guard,.95);
 const mage=new Adventure({job:'mage'});
 mage.s.level=24;assert.ok(mage.setTalent(2,1));mage.skill();assert.equal(mage.p.skillCd,3.4);
 assert.ok(mage.setTalent(3,1));mage.p.hp=1;mage.heal();assert.equal(mage.p.imm,2);
});
