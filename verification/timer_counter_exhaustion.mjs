// Abstract finite-width model; not direct execution of private C++ counters.
import assert from 'node:assert/strict';
let states=0, admissions=0, refusals=0, timePairs=0;
const caught=new Set();
function verify(max, values) {
  for (const generation of values) for (const sequence of values) {
    if (sequence===0n) continue; // next_sequence starts at 1
    for (const free of [false,true]) {
      ++states;
      const admit=free && generation<max && sequence<max;
      const safe=free && generation+1n<=max && sequence+1n<=max;
      assert.equal(admit,safe);
      const next=admit?[generation+1n,sequence+1n]:[generation,sequence];
      if(admit) {
        ++admissions;
        assert.ok(next[0]>generation && next[1]>sequence);
        assert.ok(next.every(x=>x>0n && x<=max));
      } else { ++refusals; assert.deepEqual(next,[generation,sequence]); }
      if(free && sequence<max && generation===max) caught.add('generation-wrap');
      if(free && generation<max && sequence===max) caught.add('sequence-wrap');
      if(!free && generation<max && sequence<max) caught.add('busy-slot');
    }
  }
  for(const now of values) for(const delay of values) {
    ++timePairs;
    const permit=delay<=max-now;
    assert.equal(permit,now+delay<=max);
    if(permit) assert.ok(now+delay>=now && now+delay<=max);
    else caught.add('deadline-wrap');
  }
  for(const next of values) {
    const mint=next!==0n && next!==max;
    if(mint) assert.ok(next>0n && next+1n<=max);
    else if(next===0n) caught.add('zero-domain');
    else caught.add('domain-wrap');
  }
}
for(let bits=2;bits<=8;++bits){
  const max=(1n<<BigInt(bits))-1n;
  verify(max,Array.from({length:Number(max)+1},(_,i)=>BigInt(i)));
}
const max=(1n<<64n)-1n;
verify(max,[0n,1n,2n,max-2n,max-1n,max]);
assert.deepEqual([...caught].sort(),['busy-slot','deadline-wrap','domain-wrap','generation-wrap','sequence-wrap','zero-domain']);
console.log(JSON.stringify({states,admissions,refusals,timePairs,negativeWitnesses:caught.size,scope:'ABSTRACT_ONLY'}));
