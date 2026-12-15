import test from 'node:test';
import assert from 'node:assert/strict';
import {compileStrictClosedScalar} from '../src/strict_closed_scalar.mjs';
import {compileClosedBoolean} from '../src/closed_boolean.mjs';
const wrap=(body,strict)=> (strict?'type Bounded = int where self >= 1 and self <= 42; ':'')+'pub fnc main() -> int { '+body+' }';
for(const [name,compile,strict] of [['strict',compileStrictClosedScalar,true],['bool',compileClosedBoolean,false]]){
 test(name+' rejects exact removed pair before native publication',()=>{
  for(const pair of ['rt fail','rt\tfail','rt\nfail','rt /* outer /* nested */ */ fail','rt // comment\n fail'])
   for(const prefix of ['', 'return 42; '])
    assert.throws(()=>compile(wrap(prefix+pair+'("bad"); return 42;',strict)),e=>e.code==='E_REMOVED_RT_FAIL',pair);
 });
 test(name+' preserves inert comments and rejects malformed nesting',()=>{
  const reference=compile(wrap('return 42;',strict)).c;
  for(const body of ['/* rt fail /* nested */ */ return 42;', '// rt fail\n return 42;', 'return 42; /* rt fail */'])
   assert.equal(compile(wrap(body,strict)).c,reference);
  assert.throws(()=>compile(wrap('/* unterminated',strict)),/unterminated block comment/);
  assert.throws(()=>compile(wrap('/*'.repeat(129)+'*/'.repeat(129)+' return 42;',strict)),/comment nesting limit/);
 });
}
