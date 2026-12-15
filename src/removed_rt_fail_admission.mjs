// Shared bounded comment trivia for closed real-time compiler profiles.
// Preserve the caller's source alphabet, token budget and grammar.
export function skipComment(source,start,deny){
 if(source.startsWith('//',start)){
  let at=start+2;
  while(at<source.length&&!/[\r\n\u0085\u2028\u2029]/u.test(source[at]))at++;
  return at;
 }
 if(!source.startsWith('/*',start))return start;
 let at=start+2,depth=1;
 while(at<source.length){
  if(source.startsWith('/*',at)){
   if(++depth>128)deny('comment nesting limit');
   at+=2;
  }else if(source.startsWith('*/',at)){
   at+=2;
   if(--depth===0)return at;
  }else at++;
 }
 deny('unterminated block comment');
}
export function rejectRemovedPair(tokens,word){
 if(word==='fail'&&tokens.at(-1)==='rt')
  throw Object.assign(new Error('E_REMOVED_RT_FAIL: use typed throw! or raise!'),{code:'E_REMOVED_RT_FAIL'});
}
