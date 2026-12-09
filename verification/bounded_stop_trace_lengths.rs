//! Bounded abstract STOP trace spectrum; not runtime refinement.
use std::collections::{BTreeMap,BTreeSet};
type State=[i32;7];
fn rank(s:State)->i32{2*s[0]+s[1..].iter().sum::<i32>()}
fn valid(s:State)->bool{
    let [q,r,d,o,w,p,u]=s;
    s.iter().all(|x|*x>=0)&&q<=4&&w<=4&&q+r+d+o<=8&&r+p<=w
        &&(u==0||u==1)&&(u==1||(q==0&&d==0))
}
fn edges(s:State)->[Option<State>;9]{
    let [q,r,d,o,w,p,u]=s;
    [
        (q>0&&p>0).then(||[q-1,r+1,d,o,w,p-1,u]),
        (q>0&&u>0).then(||[q-1,r,d+1,o,w,p,u]),
        (q>0).then(||[q-1,r,d,o+1,w,p,u]),
        (d>0).then(||[q,r,d-1,o,w,p,u]),
        (o>0).then(||[q,r,d,o-1,w,p,u]),
        (r>0).then(||[q,r-1,d,o,w,p,u]),
        (p>0).then(||[q,r,d,o,w,p-1,u]),
        (w>r+p).then(||[q,r,d,o,w-1,p,u]),
        (u>0&&q==0&&d==0).then(||[q,r,d,o,w,p,0]),
    ]
}
fn lengths(s:State,omit:Option<usize>,memo:&mut BTreeMap<State,BTreeSet<i32>>)
    ->Result<BTreeSet<i32>,String>{
    if let Some(v)=memo.get(&s){return Ok(v.clone());}
    let mut result=BTreeSet::new();
    for (i,t) in edges(s).into_iter().enumerate(){
        if Some(i)==omit{continue;}
        if let Some(t)=t{
            if !valid(t)||rank(t)>=rank(s){return Err("invalid transition".into());}
            for n in lengths(t,omit,memo)?{result.insert(n+1);}
        }
    }
    if result.is_empty(){
        if s!=[0;7]{return Err(format!("nonterminal deadlock {s:?}"));}
        result.insert(0);
    }
    memo.insert(s,result.clone());Ok(result)
}
fn verify(omit:Option<usize>)->Result<(usize,usize,usize,[usize;9]),String>{
    let mut memo=BTreeMap::new();let mut states=0;let mut transitions=0;
    let mut witnesses=0;let mut kinds=[0;9];
    for q in 0..=4{for r in 0..=4{for d in 0..=8{for o in 0..=8{
    for w in 0..=4{for p in 0..=4{for u in 0..=1{
        let s=[q,r,d,o,w,p,u];if !valid(s){continue;}
        let actual=lengths(s,omit,&mut memo)?;
        let expected=((rank(s)-q.min(p))..=rank(s)).collect::<BTreeSet<_>>();
        if actual!=expected{return Err(format!("wrong length interval {s:?}"));}
        states+=1;witnesses+=actual.len();
        for (i,t) in edges(s).into_iter().enumerate(){if Some(i)!=omit&&t.is_some(){transitions+=1;kinds[i]+=1;}}
    }}}}}}}
    Ok((states,transitions,witnesses,kinds))
}
fn main(){
    let (s,t,l,k)=verify(None).expect("baseline");
    assert_eq!((s,t,l),(4235,20382,6570));assert!(k.iter().all(|x|*x>0));
    println!("STOP_TRACE_CENSUS states={s} transitions={t} length_witnesses={l} transition_types=9");
    for (i,name) in [(0,"claim"),(8,"return-own"),(5,"finish"),(3,"settle-own"),(4,"settle-other"),(7,"exit"),(6,"abandon")]{
        let e=verify(Some(i)).expect_err("undetected omission");println!("STOP_TRACE_MUTANT_DETECTED {name} {e}");
    }
    println!("STOP_TRACE_BOUNDED_PASS 7 MUTANTS ABSTRACT_ONLY");
}
