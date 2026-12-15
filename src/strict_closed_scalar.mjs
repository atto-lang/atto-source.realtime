// Bounded, closed signed-i64 source -> constant native C entry.
// No allocation, runtime interpreter, imports, dynamic dispatch or loop lowering.
// This does NOT certify WCET, a scheduler, or any hard-real-time target.
import {skipComment,rejectRemovedPair} from './removed_rt_fail_admission.mjs';
const MIN=-(1n<<63n),MAX=(1n<<63n)-1n;
const SOURCE_CAP=16384,TOKEN_CAP=1024,NODE_CAP=128,DEPTH_CAP=32;
function deny(code,detail){const e=new Error(code+': '+detail);e.code=code;throw e;}
const unsupported=detail=>deny('E_VERIFY_UNSUPPORTED',detail);
function lex(source){
 if(typeof source!=='string'||source.length>SOURCE_CAP||Buffer.byteLength(source,'utf8')>SOURCE_CAP)deny('RT_SOURCE_LIMIT','source byte budget');
 const tokens=[];const re=/\s+|trap!(?=[ \t\r\n\v\f])|\|>|[A-Za-z_][A-Za-z_0-9]*|[0-9]+|->|>=|<=|[(){}\[\],.;=:+*\/<>-]/gy;
 let i=0;while(i<source.length){
  const next=skipComment(source,i,unsupported);if(next!==i){i=next;continue;}
  re.lastIndex=i;const m=re.exec(source);if(!m)unsupported('unadmitted token at '+i);
  i=re.lastIndex;if(m[0]==='unsafe')deny('E_UNSAFE_UNSUPPORTED','unsafe effects and native grants are unavailable');if(!/^\s+$/.test(m[0])){rejectRemovedPair(tokens,m[0]);tokens.push(m[0]);}
  if(tokens.length>TOKEN_CAP)deny('RT_TOKEN_LIMIT','token budget');
 }
 tokens.push('<eof>');return tokens;
}
export function compileStrictClosedScalar(source){
 const ts=lex(source);let i=0,nodes=0;
 const peek=()=>ts[i],take=()=>ts[i++],eat=v=>peek()===v?(i++,true):false;
 const expect=v=>{if(!eat(v))unsupported('expected '+v);};
 const name=()=>{const v=take();if(!/^[A-Z][A-Za-z_0-9]*$/.test(v??''))unsupported('nominal identifier');return v;};
 const number=(negative=false)=>{const t=take();if(!/^(0|[1-9][0-9]{0,18})$/.test(t??''))unsupported('decimal i64 literal');const n=BigInt(t)*(negative?-1n:1n);if(n<MIN||n>MAX)deny('E_VERIFY_UNPROVEN','literal outside i64');return n;};
 const bound=()=>number(eat('-'));
 const dimensions=new Set(),units=new Map(),types=new Map(),bindings=new Map(),arrays=new Map();
 const keywords=new Set(['main','match','trap','return','val','int','on','over','end','fnc','pub','as','define','declare','type','if','else','then','self','unwrap','true','false','let','const','mut','void','bool','string','float','null','none','new','actor','supervisor','state','task','await','suspends','sync','async','throw','raise','panic','defer','recover','try','catch','finally','guard','fi','do','while','for','loop','break','continue','yield','import','namespace','module','class','enum','routine','mtd','private','external','abstract','critical','and','or','not','where','unit','dimension','take','share','copy','move','borrow','pin','drop','pipe','rpipe','select','default','is','eq','neq','using','use','with','maybe','switch','case','this','super','extends','implements','interface','trait','in','of','unless','ifnot','stop','spawn','rt','gen','generator','suspend','channel','receive','init','_','Some','None','Ok','Err','Error','Array','Option','Result','Map','Tuple','String','Int','Bool','i64','Box','Vec','Set','Slice','ByteBuffer','AND','OR','XOR','And','Or','Xor','unsafe']);
 const reserved=new Set(['int','i64','bool','void','fnc','main','pub','return','val','let','type','define','dimension','unit','where','self','and','as','if','else','while','break','continue','begin','end','Array','Option','Result','Map','Tuple','Int','Bool','String']);
 const unique=n=>{if(reserved.has(n)||keywords.has(n))unsupported('reserved nominal name');if(dimensions.has(n)||units.has(n)||types.has(n))deny('E_UNIT_DUPLICATE','duplicate declaration');};
 while(eat('define')){
  if(eat('dimension')){const n=name();unique(n);if(dimensions.size>=8)deny('RT_TOKEN_LIMIT','dimension budget');dimensions.add(n);}
  else if(eat('unit')){const n=name();unique(n);expect(':');const d=name();if(!dimensions.has(d)||[...units.values()].includes(d))unsupported('base unit declaration');units.set(n,d);}
  else unsupported('only dimension and base unit declarations');
  expect(';');
 }
 while(peek()==='type'||peek()==='declare'){
  eat('declare');expect('type');
  const n=name();unique(n);if(types.size>=32)deny('RT_TOKEN_LIMIT','refinement budget');expect('=');expect('int');expect('where');expect('self');expect('>=');const lo=bound();expect('and');expect('self');expect('<=');const hi=bound();expect(';');
  if(lo>hi)deny('E_REFINEMENT_BINDING','empty interval');types.set(n,[lo,hi]);
 }
 if(!dimensions.size&&!types.size)unsupported('strict source requires verified declarations');
 expect('pub');expect('fnc');expect('main');expect('(');expect(')');expect('->');expect('int');expect('{');
 const checked=n=>{if(n<MIN||n>MAX)deny('E_VERIFY_UNPROVEN','signed overflow');return n;};
 function atom(depth){
  if(depth>DEPTH_CAP||++nodes>NODE_CAP)deny('RT_PROOF_LIMIT','expression budget');
  if(eat('(')){const v=expr(0,depth+1);expect(')');return v;}
  if(eat('-')){
   if(peek()==='9223372036854775808')return number(true);
   return checked(-atom(depth+1));
  }
  if(arrays.has(peek())){
   const cells=arrays.get(take());
   if(!eat('['))unsupported('fixed array receiver may not escape');
   const index=expr(0,depth+1);expect(']');
   if(index<0n||index>=BigInt(cells.length))deny('E_VERIFY_UNPROVEN','fixed array index outside receiver bounds');
   return cells[Number(index)];
  }
  if(bindings.has(peek()))return bindings.get(take());
  return number();
 }
 function expr(min,depth){
  if(depth>DEPTH_CAP)deny('RT_PROOF_LIMIT','expression depth');
  let a=atom(depth+1);
  for(;;){
   const op=peek(),bp=op==='+'||op==='-'?1:op==='*'||op==='/'?2:0;
   if(!bp||bp<min)break;
   take();if(++nodes>NODE_CAP)deny('RT_PROOF_LIMIT','expression budget');const b=expr(bp+1,depth+1);
   if(op==='/'&&b===0n)deny('E_VERIFY_UNPROVEN','zero divisor');
   a=checked(op==='+'?a+b:op==='-'?a-b:op==='*'?a*b:a/b);
  }
  if(min===0)while(eat('as')){
   if(++nodes>NODE_CAP)deny('RT_PROOF_LIMIT','cast budget');
   const n=name(),r=types.get(n);if(!r)unsupported('only declared scalar refinement casts');
   if(a<r[0]||a>r[1])deny('E_VERIFY_UNPROVEN','refinement cast');
  }
  return a;
 }
 // Keep the closed Option profile disjoint from ordinary scalar/array bindings.
 // This is proof-time selection of pure witnesses, not a runtime Error ABI.
 function closedOption(){
  for(const n of ['Option','Some','None','Result','Ok','Err','Error'])
   if(dimensions.has(n)||units.has(n)||types.has(n))unsupported('shadowed checked unwrap prelude');
  if(++nodes>NODE_CAP)deny('RT_PROOF_LIMIT','checked unwrap proof budget');
  expect('val');expect('Option');expect('<');expect('int');expect('>');

  const localName=detail=>{const n=take();if(!/^[a-z][a-z_0-9]*$/.test(n??'')||keywords.has(n)||reserved.has(n))unsupported(detail);return n;};
  const local=localName('checked unwrap binding identifier');
  expect('=');
  let present=false,payload=0n;
  if(eat('Some')){present=true;expect('(');payload=expr(0,0);expect(')');}
  else expect('None');
  expect(';');expect('return');
  const prefixMatch=eat('match');
  if(prefixMatch){expect('<');expect('int');expect('>');}
  if(!eat('trap!'))expect('trap');
  expect(local);expect('.');expect('unwrap');expect('(');expect(')');
  if(!prefixMatch){expect('|>');expect('match');expect('<');expect('int');expect('>');}
  expect('over');expect('on');expect('Ok');expect('(');
  const binder=localName('checked unwrap success binder');
  if(binder===local)unsupported('checked unwrap success binder');
  expect(')');expect(':');expect('int');expect('->');expect(binder);expect(',');
  expect('on');expect('Err');expect('(');expect(')');expect(':');expect('int');expect('->');
  const fallback=bound();expect(',');expect('end');
  return present?payload:fallback;
 }
 let result,profile='rt-closed-scalar-v0';
 if(peek()==='val'&&ts[i+1]==='Option'&&ts[i+2]==='<'){
  profile='rt-closed-option-unwrap-v0';result=closedOption();
 }else{
 while(eat('val')){
  if(bindings.size+arrays.size>=32||++nodes>NODE_CAP)deny('RT_PROOF_LIMIT','binding budget');
  let n=take(),type=null;
  if(eat(':'))type=take();
  else if(peek()!=='='&&peek()!==';'){type=n;n=take();}
  if(!/^[a-z_][A-Za-z_0-9]*$/.test(n??'')||keywords.has(n)||reserved.has(n)||dimensions.has(n)||units.has(n)||types.has(n)||bindings.has(n)||arrays.has(n))unsupported('invalid or duplicate immutable binding');
  if(type!==null&&type!=='int'&&type!=='i64'&&!types.has(type))unsupported('only scalar immutable types');
  if(peek()===';')deny('E_MISSING_INITIALIZER','immutable initializer required');
  expect('=');
  if(eat('Array')){
   if(type!==null)unsupported('fixed arrays require inferred immutable binding');
   expect('.');expect('of');expect('(');
   const cells=[];
   do{
    if(cells.length>=16)deny('RT_PROOF_LIMIT','fixed array cell budget');
    // Evaluate each initializer eagerly, even if never read.
    cells.push(expr(0,0));
   }while(eat(','));
   expect(')');expect(';');arrays.set(n,Object.freeze(cells));continue;
  }
  const v=expr(0,0);expect(';');
  const interval=types.get(type);
  if(interval&&(v<interval[0]||v>interval[1]))deny('E_VERIFY_UNPROVEN','immutable refinement');
  bindings.set(n,v);
 }
 expect('return');result=expr(0,0);
 }
 expect(';');expect('}');expect('<eof>');
 const literal=result===MIN?'INT64_MIN':result<0n?'(-INT64_C('+(-result)+'))':'INT64_C('+result+')';
 const c='#include <stdint.h>\nint64_t atto_rt_entry(void) { return '+literal+'; }\n';
 return Object.freeze({c,profile,value:result.toString(),proofNodes:nodes,wcetCertified:false});
}
